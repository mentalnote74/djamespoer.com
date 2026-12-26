import test from 'node:test';
import assert from 'node:assert/strict';
import { EvaluationUnavailable, requiredPostingLines, validateEvaluation } from './jd-contract.ts';
import { resumeFailureMarker } from './jd-harness.ts';

const pin = 'a'.repeat(64), digest = 'b'.repeat(64);
const spec = pin + ':' + digest + ':';
const lines = Array.from({ length: 193 }, (_, i) => 'Perform distinct duty ' + (i + 1));
const jd = lines.join('\n');
const row = (jdQuote, i) => ({
  id: 'r' + i, sourceLine: i + 1, requirement: jdQuote, jdQuote,
  importance: 'required', outcome: 'UNKNOWN', kind: 'professional_qualification',
  basis: 'insufficient_evidence', currentEvidenceRequired: false, materialGaps: [],
  evidence: [], reasoning: 'No supporting citation in this fixture.', question: null, publicWhy: null,
});
const run = (requirements, required = [], lookup = true) =>
  validateEvaluation({ requirements }, jd, [], undefined, lookup, required).requirements;
const approved = n => requiredPostingLines(spec + '1-' + n, pin, digest, jd);
const rows = n => lines.slice(0, n).map(row);

test('normal and exact posting boundaries preserve every distinct row', () => {
  assert.equal(run(rows(60)).length, 60);
  for (const n of [61, 73, 158, 192]) {
    assert.throws(() => run(rows(n)), { code: 'requirement_count' });
    assert.throws(() => run(rows(n), approved(n), false), { code: 'requirement_count' });
    const verified = run(rows(n), approved(n));
    assert.deepEqual(verified.map(r => r.jdQuote), lines.slice(0, n));
    assert(verified.every(r => r.outcome === 'UNKNOWN'));
  }
});

test('nonmatching pins and malformed ranges cannot expand scope', () => {
  for (const [a,b] of [[digest,pin],[pin,undefined],[digest,digest],[pin,pin]])
    assert.deepEqual(requiredPostingLines(spec + '1-73', a, b, jd), []);
  for (const list of ['1-60','1-193','1-73,73','1-73,194','2-1','1-73,*','0-73'])
    assert.throws(() => requiredPostingLines(spec + list, pin, digest, jd), { code: 'coverage_config' });
});

test('reject missing or substituted lines, duplicate ids, invalid tail rows and false citations', () => {
  const scope = approved(73);
  assert.throws(() => run(rows(72), scope), { code: 'requirement_coverage' });
  for (const [change, code] of [
    [{ jdQuote: lines[0] }, 'jd_reference'], [{ jdQuote: 'missing' }, 'jd_citation'],
    [{ id: 'r0' }, 'jd_citation'], [{ requirement: '' }, 'output_string'],
    [{ evidence: [{ truthId: 'absent', quote: 'invented', relation: 'meets' }] }, 'truth_citation'],
  ]) {
    const values = rows(73);
    Object.assign(values[72], change);
    assert.throws(() => run(values, scope), { code });
  }
  const values = rows(73);
  Object.assign(values[72], { outcome: 'MET', basis: 'supported' });
  assert.equal(run(values, scope)[72].outcome, 'UNKNOWN');
});

test('rejected counts are exact and only sanitized numeric metadata survives', () => {
  for (const [value, count] of [[[],0],[rows(193),193],[null,undefined],['secret',undefined]]) {
    assert.throws(() => run(value, approved(73)), e => {
      assert.equal(e.code, 'requirement_count');
      const marker = resumeFailureMarker('verify_evaluation', e, 7);
      assert.equal(marker.rejectedRequirementCount, count);
      assert(!JSON.stringify(marker).includes('duty'));
      return true;
    });
  }
  for (const value of [-1,1.1,NaN,Infinity,2 ** 32,'73','private']) {
    const e = new EvaluationUnavailable('requirement_count', { rejectedRequirementCount: value });
    assert(!('rejectedRequirementCount' in resumeFailureMarker('verify_evaluation', e, 1)));
  }
});

import { PDFDocument, decodePDFRawStream } from 'pdf-lib';
import { assembleResumeFromRefs, renderResumePdf } from './jd-resume.ts';
import { evaluationCard } from './jd-summary.ts';

test('framework fallback respects both ceilings without dropping a supplied criterion', () => {
  for (const n of [60, 73, 192]) {
    const posting = jd + '\nExperience using React';
    const verify = () => validateEvaluation({requirements: rows(n)}, posting, [], undefined, true,
      n === 60 ? [] : approved(n));
    if (n !== 73) assert.throws(verify, {code: 'named_framework_coverage'});
    else {
      const checked = verify().requirements;
      assert.equal(checked.length, 74);
      assert.equal(checked.at(-1).outcome, 'UNKNOWN');
    }
  }
});

test('separate fictional evidence survives validation, card projection and paginated PDF', async () => {
  for (const n of [73,158,192]) {
    const truths = rows(n).map((_, i) => ({
      truthId: 't'+i, qualifications: [], state: 'accepted',
      statement: 'Implemented distinct duty EXAMPLE'+String(i).padStart(3,'0')+' at Fictional Studio.',
    }));
    const requirements = rows(n).map((r,i) => ({
      ...r, outcome: 'MET', basis: 'supported', reasoning: 'Direct fictional example.',
      evidence: [{truthId: truths[i].truthId, quote: truths[i].statement, relation: 'meets'}],
    }));
    const result = validateEvaluation({requirements}, jd, truths, undefined, true, approved(n));
    assert.equal(evaluationCard(result, truths).strengths.length,n);
    const resume = assembleResumeFromRefs(truths,result.requirements,jd);
    assert.equal(resume.selectedEvidence.length,n);
    const bytes = await renderResumePdf(resume,{source:'dottie',resumeId: crypto.randomUUID()});
    const pages = (await PDFDocument.load(bytes)).getPages();
    const text = pages.flatMap(page => page.node.Contents().asArray().flatMap(ref => {
      const operators = new TextDecoder().decode(decodePDFRawStream(page.doc.context.lookup(ref)).decode());
      return Array.from(operators.matchAll(/<([A-F0-9]+)> Tj/g), match =>
        Buffer.from(match[1],'hex').toString('latin1'));
    })).join(' ');
    assert.equal(new Set(text.match(/EXAMPLE\d{3}/g)).size,n);
    console.log('Fictional rows',n,'card strengths',n,'distinct PDF markers',n,'pages',pages.length);
  }
});

test('singletons select exactly one position, including the final source line', () => {
  const read = ranges => requiredPostingLines(spec + ranges, pin, digest, jd);
  assert.deepEqual(read('1-73,75'), [...approved(73),75]);
  assert.deepEqual(read('1,3-61,63,65-66,193'),
    [1,...Array.from({length:59}, (_,i) => i+3),63,65,66,193]);
  assert.deepEqual(read(approved(73).join(',')), approved(73));
  for (const ranges of ['1-73,75,75','1-73,75,74','1-73,75,75-77','1-73,75,74-76',
    '1-73,194','1-73,75,9999','1-73,75,78-77','1-73,75,0','1-73,75,','1-192,193'])
    assert.throws(() => read(ranges), {code:'coverage_config'});
});

test('additional distinct clauses are allowed only in source order and never imply a match', () => {
  const selected = requiredPostingLines(spec+'2-62,64',pin,digest,jd);
  const values = rows(65);
  const extra = {...values[1],id:'extra',requirement:'Second clause',outcome:'MET',basis:'supported'};
  values.splice(2,0,extra);
  const checked = run(values,selected);
  assert.deepEqual(checked.map(r=>r.sourceLine),values.map(r=>r.sourceLine));
  assert.equal(checked[2].outcome,'UNKNOWN');
  const copy = structuredClone(values);
  copy[2].requirement = '  PERFORM   distinct duty 2 ';
  assert.throws(()=>run(copy,selected),{code:'requirement_duplicate'});
  for (const [i,j] of [[0,1],[1,3],[62,63],[64,65]]) {
    const shuffled = structuredClone(values);
    [shuffled[i],shuffled[j]] = [shuffled[j],shuffled[i]];
    assert.throws(()=>run(shuffled,selected),{code:'requirement_order'});
  }
  for (const bad of [undefined,0,-1,2.1,'2',194,NaN]) {
    const changed = structuredClone(values);
    changed[1].sourceLine = bad;
    assert.throws(()=>run(changed,selected),{code:'jd_reference'});
  }
});

test('a synthetic UNKNOWN is inserted in place, never used to fill a required position', () => {
  const source = lines.slice(0,64);
  source[2] = 'Experience with React';
  const posting = source.join('\n');
  const values = source.map(row).filter(r=>r.sourceLine !== 3);
  const check = ranges => validateEvaluation({requirements: values},posting,[],undefined,true,
    requiredPostingLines(spec+ranges,pin,digest,posting));
  const result = check('1-2,4-64');
  assert.deepEqual(result.requirements.map(r=>r.sourceLine),approved(64));
  assert.equal(result.requirements[2].outcome,'UNKNOWN');
  assert.throws(()=>check('1-64'),{code:'requirement_coverage'});
});
