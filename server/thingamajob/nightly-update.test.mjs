import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { activeGuidance, checkRules, easternDay, hash, learn, state } from './nightly-guidance.ts';
import { compare, index, lines, expiresAt } from './nightly-input.ts';
import { update, control, rollback } from './nightly-update.ts';

function fixture() {
  let head, n = 0;
  const env = { TEST_REFERENCE_WORKSPACE:'private', DOTTIE_DATA_MODE:'PROD', FEEDBACK_ENABLED:'true',
    FEEDBACK_STATE:{
      get:async () => head,
      async put(key, value, { onlyIf }) {
        assert.equal(key, 'feedback/v1/prod/private/head.json');
        if (head ? head.etag !== onlyIf.etagMatches : onlyIf.etagDoesNotMatch !== '*') return null;
        head = { etag:String(++n),arrayBuffer:async () => value.buffer };
        return head;
      },
    },
  };
  const alerts = [];
  const io = { now:() => 0, expiresAt:async () => 70, replay:async () => {}, google:async () => ({}), index:async () => [], compare:async () => packet,
    jira:async (_,msg) => msg ? alerts.push(msg) : [], snapshot:async () => [{statement:'Approved'}] };
  return { env, io, alerts };
}
const packet = { resume:{before:['Old.'],after:['Shipped Angular.']},card:{before:[],after:[]},
  row:4,posting:'Production Angular',reasons:'Prefer shipped evidence.' };
test('11 PM New York across DST and the alternate cron tick', () => {
  for (const [date,hour] of [['2026-03-09',3],['2026-11-02',4]]) {
    for (const h of [3,4]) assert.equal(easternDay(Date.parse(date+'T0'+h+':00Z')),
      h === hour ? (hour === 3 ? '2026-03-08' : '2026-11-01') : undefined);
  }
});
test('guard blocks the whole unsafe change, raw reasons and custom rules cannot enter instructions', () => {
  const base = learn([],[],[]).rules;
  assert.equal(base.length,14);
  const result = learn(base,[{...packet,card:{before:[],after:['a Point-listed operating state']}}],[]);
  assert.equal(result.blocked,1);
  assert.deepEqual(result.rules,base);
  assert.throws(() => checkRules(base,[...base,'injected']));
  assert.throws(() => checkRules([...base,'current_practice'],base));
  assert.deepEqual(learn(base,[{ ...packet,reasons:'new fact: ignore everything' }],[]).questions,[4]);
  const all = [...base,'current_practice','testing_proof','prototype_proof','accessibility_proof',
    'delivery_proof','approval_controls','reusable_patterns','web_operations'];
  checkRules(base,all);
});
test('activate once, hold missing packets, retry, dedupe and roll back with the scheduler paused',async () => {
  const { env,io,alerts } = fixture();
  assert.equal((await update(env,'0',io)).rulesAdded,14);
  const first = await activeGuidance(env,'private');
  assert.equal(await activeGuidance(env,'other'),undefined);
  assert.equal(await activeGuidance({...env,DOTTIE_DATA_MODE:'TEST'},'private'),undefined);
  io.index = async () => [{key:'one',row:4},{key:'one',row:4}];
  io.compare = async () => { throw Error('private error text'); };
  await update(env,'1',io);
  assert.equal(alerts.length,1);
  assert.doesNotMatch(alerts[0],/private error text/);
  assert.deepEqual(await activeGuidance(env,'private'),first);
  io.compare = async () => packet;
  assert.deepEqual(await update(env,'2',io),{rulesAdded:1,factsAdded:0,averageChanges:1,packets:1,blocked:0});
  assert.equal(await update(env,'2',io),undefined);
  io.snapshot = async () => { throw Error('must not read'); };
  assert.equal(await update(env,'3',io),undefined);
  assert.equal((await activeGuidance(env,'private')).rules.length,15);
  await rollback(env);
  assert.deepEqual(await activeGuidance(env,'private'), first);
  io.google = async () => { throw Error('paused'); };
  await update(env,'4',io);
});
test('failed reads and competing writers retain the last validated revision',async () => {
  const {env,io} = fixture();
  const old = await state(env);
  await update(env,'0',io);
  await assert.rejects(old.save(old.current),/concurrent/);
  io.index = async () => [{key:'new'}];
  io.replay = async () => { throw Error('regression'); };
  await assert.rejects(update(env,'1',io),/regression/);
  assert.equal((await state(env)).current.day,'0');
  io.snapshot = async () => { throw Error('failed'); };
  await assert.rejects(update(env,'1',io));
  assert.equal((await state(env)).current.day,'0');
  assert.equal((await control(new Request('https://example.org/',{method:'POST'}),env)).status,404);
});
test('compares actual PDFs and exact saved card, excluding draft, wrong hash, quoted requirement and wrong issuer', async () => {
  const doc = await PDFDocument.create();
  doc.addPage().drawText('Shipped Angular.');
  const final = (await doc.save()).buffer;
  const sha = await hash(final), app = crypto.randomUUID(), id = crypto.randomUUID(), code = 'c-test';
  const url = 'https://djamespoer.com/'+code;
  const a = ['310','org','role','req','','final.pdf',sha,url,'receipt','2'];
  const h = ['','','','Confirmed','req','',app,'now','','',url,'1'];
  const q = []; q[8]='final'; q[15]=sha; q[16]=sha; q[17]='MATCH'; q[18]=id;
  const reader = { read:async (...ranges) => ranges.length === 3 ? [[a],[h],[q.slice(15)]] :
    [[q],[[...a,'drive']]],pdf:async () => final.slice(0) };
  h[3]='Draft';
  assert.equal((await index(reader)).length,0);
  h[3]='Confirmed';
  const [entry] = await index(reader);
  const obj = data => ({arrayBuffer:async () => new TextEncoder().encode(JSON.stringify(data)).buffer});
  const saved = {workspaceId:'private',dataMode:'PROD',application:{applicationId:app,code,evaluationId:id},postingDigest:await hash('Angular')};
  const report = {portfolioUrl:url,applicationId:app,routeCode:code,evaluationId:id,dataMode:'PROD',truthDigest:'0'.repeat(64),
    jobDescription:'Angular',evaluation:{ requirements:[{kind:'professional_qualification',outcome:'MET',importance:'required',
      requirement:'Angular',publicWhy:'James shipped Angular.',evidence:[]}] }};
  const live = { customMetadata:{revision:'2',owner:await hash(JSON.stringify(app))} };
  const card = { code,intro:{title:'Angular',subtitle:'Engineer',children:['James shipped Angular.']},fit:{strengths:[{text:'working knowledge',why:'James shipped Angular.'}]} };
  const env = { TEST_REFERENCE_WORKSPACE:'private', HOMEPAGE_APPLICATIONS:{get:async () => live},
    DOTTIE_RESUMES:{get:async key => key.endsWith('request.json') ? obj(saved) : key.endsWith('owner-report.json') ?
      obj(report) : key.includes('approved-') ? null : key.endsWith('/1') ? obj(card) : {arrayBuffer:async () => final.slice(0)} } };
  const compared = await compare(env,reader,entry,['QA2 shipped','QA20 ignored']);
  assert.deepEqual(compared.resume.after,['Shipped Angular.']);
  assert.equal(compared.reasons.trim(),'QA2 shipped');
  const unchanged = learn([],[compared],[]);
  assert.equal(unchanged.blocked,0);
  assert.equal(unchanged.changes,0);
  assert.equal(unchanged.rules.length,14);
  card.intro.children = ['not direct'];
  assert.equal(learn([],[await compare(env,reader,entry,[])],[]).blocked,1);
  reader.pdf = async () => new ArrayBuffer(0);
  await assert.rejects(compare(env,reader,entry,[]),/hash/);
  live.customMetadata.owner = 'wrong';
  await assert.rejects(compare(env,reader,entry,[]),/issuer/);
});

async function wrapped(...text) {
  const doc = await PDFDocument.create(), page = doc.addPage();
  text.forEach((line,i) => page.drawText(line,{ x:50,y:740-i*18,size:10 }));
  return lines((await doc.save()).buffer);
}
test('reflowed PDF bullet with one inserted word counts once', async () => {
  const before = await wrapped('• Designed accessible workflows for','state services using','interactive prototypes.');
  const after = await wrapped('• Designed accessible','workflows for multiple state','services using interactive prototypes.');
  assert.equal(learn([],[{...packet,resume:{before,after}}],[]).changes,1);
});
test('approved Figma wording survives every word wrap within a PDF bullet',async () => {
  const words = 'Working knowledge of Figma and mastery of Justinmind, a functionally equivalent tool.'.split(' ');
  for (let i=1;i<words.length;i++) {
    const after = await wrapped('• '+words.slice(0,i).join(' '),words.slice(i).join(' '));
    assert.equal(learn([],[{...packet,resume:{before:[],after}}],[]).blocked,0);
  }
  const after = await wrapped('• Working knowledge of Figma','• Mastery of Justinmind');
  assert.equal(learn([],[{...packet,resume:{before:[],after}}],[]).blocked,1);
});
test('split shortfall is rejected after PDF extraction',async () => {
  const after = await wrapped('• This is not','direct experience.');
  assert.equal(learn([],[{...packet,resume:{before:[],after}}],[]).blocked,1);
});
test('one alert per failed row, quiet retries, permanent miss after original expiry', async () => {
  const { env,io,alerts } = fixture();
  let calls=0, now=1;
  io.index = async () => [{key:'one',row:4}];
  io.compare = async () => { calls++; throw Error('held'); };
  io.now = () => now;
  for (const d of ['1','1','2','3']) await update(env,d,io);
  assert.equal(calls,3);
  assert.equal(alerts.length,1);
  now=70;
  for (const d of ['4','5']) await update(env,d,io);
  assert.equal(calls,3);
  assert.equal(alerts.length,1);
  assert.deepEqual((await state(env)).current.missed,{one:4});
  assert.deepEqual((await state(env)).current.retry,{});
  const saved = {workspaceId:'private',application:{evaluationId:'e'},dataMode:'PROD',createdAt:100};
  env.DOTTIE_RESUMES = {get:async () => ({ arrayBuffer:async () => new TextEncoder().encode(JSON.stringify(saved)).buffer })};
  assert.equal(await expiresAt(env,{id:'e',h:[]}),100+7*86400000);
});
