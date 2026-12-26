import { volunteersGap } from './employer-copy.ts';
import { PDFDocument, PDFString, StandardFonts, rgb } from 'pdf-lib';
import type { PDFFont, PDFPage } from 'pdf-lib';
import { EvaluationUnavailable } from './jd-contract.ts';
import type { EvaluatedRequirement, EvaluationTruth } from './jd-contract.ts';
import { boundedBytes } from './evidence-validation.ts';

/** SCRUM-194: a JD-tailored résumé composed ONLY from canonical truths. The model selects,
 * orders and words; the server keeps only what canonical statements support. */
export const RESUME_POLICY = 'scrum-406-v3';

export const RESUME_CONTACT = {
  name: 'D. James Poer',
  line: 'djamespoer@djamespoer.com  |  djamespoer.com  |  linkedin.com/in/djamespoer',
};

export interface TailoredResume {
  headline: string;
  summary: string;
  skills: string[];
  education?: string[];
  selectedEvidence?: string[];
  roles: { employer: string; title: string; dates: string; bullets: string[] }[];
}

const refs = { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 6 };
export const resumeSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['headline', 'summary', 'summaryRefs', 'skills', 'education', 'roles'],
  properties: {
    headline: { type: 'string' },
    summary: { type: 'string' },
    summaryRefs: refs,
    skills: { type: 'array', items: { type: 'string' }, maxItems: 24 },
    education: {
      type: 'array',
      maxItems: 6,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['text', 'refs'],
        properties: { text: { type: 'string' }, refs },
      },
    },
    roles: {
      type: 'array',
      maxItems: 8,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['employer', 'title', 'dates', 'headingRefs', 'bullets'],
        properties: {
          employer: { type: 'string' },
          title: { type: 'string' },
          dates: { type: 'string' },
          headingRefs: refs,
          bullets: {
            type: 'array',
            maxItems: 6,
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['text', 'refs'],
              properties: { text: { type: 'string' }, refs: refs },
            },
          },
        },
      },
    },
  },
};

export const resumeInstructions = `You write a one-to-two page résumé for James that sells him for the supplied job description. Its purpose is to get James the interview.
Present James as a senior practitioner, never as a junior or a slouch. Lead with his judgment across the whole development process (problem, people, architecture, implementation, delivery, maintenance); treat specific frameworks and tools as supporting evidence, not his identity. Where the job names technology he has not used, the summary may draw on his documented record of learning new technology to a professional level.
Use ONLY the supplied canonical truths about James. Every fact must come from them. Select exact contiguous excerpts from canonical statements for each summary, bullet and education item. Copy a supported headline and skills verbatim. Cite the fact containing each excerpt.
Never invent employers, titles, dates, durations, metrics, numbers, technologies, credentials or outcomes. Copy employer names, job titles and date ranges exactly as written in the truths you cite in headingRefs. Use exact durations only when the source directly states that duration for that work or technology. Never compute duration from employment dates. Keep bullets under the employer and period stated in the cited fact. Use a shipped example for a required technology when there is evidence, and include a verified degree when the posting requires one.
Order roles reverse-chronologically with current work first. Omit career-pause explanations and preserve verified employment dates exactly.
The résumé is employer-facing. Lead with the verified strength and stop. Omit unsupported requirements. Never volunteer a gap or invent a skill. Use positive, substantiated evidence and omit match scores, evaluation commentary, and lists of missing qualifications.
headline: a short professional title that fits the target role and is supported by the truths. summary: one exact excerpt aimed at this role; cite it in summaryRefs.
skills: up to 24 skills, most relevant to the job first; use only skills named in the truths.
For each bullet, cite every truth it relies on in refs (tN references). Prefer accomplishments and concrete implementation over duties. Up to 6 bullets per role, most relevant first. Return only the strict schema.`;

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[‐-―]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
const pause = /^\s*career pause\b/i;
const education = /\b(?:bachelor|master(?:['’]s)? (?:degree|of)|doctorate|ph\.?d|associate degree|b\.[as]|bsc|mba|mfa)\b/i;
const internalAssessment = /\b(?:career pause|not met|missing qualification|skills? gap|match score|lacks? experience)\b/i;

export function resumeEvidence(truths: EvaluationTruth[]) {
  return truths.filter(({ statement }) => !pause.test(statement) && !internalAssessment.test(statement));
}

const month = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';
const date = '(?:(?:' + month + ')\\.?\\s+|(?:0?[1-9]|1[0-2])/)?(?:19|20)\\d{2}';
const employmentRange = new RegExp(
  '\\b' + date + '(?:\\s*[-–—]\\s*|\\s+(?:to|through)\\s+)(?:' + date + '|present|current)\\b',
  'gi',
);

function containsExcerpt(source: string, excerpt: string) {
  const text = norm(source);
  const phrase = norm(excerpt);
  if (!phrase) return false;
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp('(?<![\\p{L}\\p{N}])' + escaped + '(?![\\p{L}\\p{N}])', 'u').test(text);
}

type Claim = { text?: unknown; refs?: unknown };

/** Every exported phrase is anchored to canonical evidence before it reaches PDF layout. */
export function validateResume(
  raw: unknown,
  truths: EvaluationTruth[],
  requirements: EvaluatedRequirement[] = [],
): TailoredResume {
  const value = raw as {
    headline?: unknown;
    summary?: unknown;
    summaryRefs?: unknown;
    skills?: unknown;
    education?: Claim[];
    roles?: unknown;
  };
  const available = resumeEvidence(truths).filter(({ statement }) => !volunteersGap(statement));
  const byId = new Map(available.map((fact) => [fact.truthId, fact.statement]));
  const cited = (ids: unknown) =>
    Array.isArray(ids) ? ids.map((id) => byId.get(String(id))).filter((s): s is string => !!s) : [];
  const line = (input: unknown, max = 400) => {
    const text = typeof input === 'string' ? input.replace(/\s+/g, ' ').trim() : '';
    return text.length <= max && !internalAssessment.test(text) && !volunteersGap(text) ? text : '';
  };
  const exact = (text: string, sources: string[]) =>
    Boolean(text) && sources.some((statement) => containsExcerpt(statement, text));
  const allFacts = [...byId.values()];
  const claimText = (claim: Claim, sources: string[]) => {
    const text = line(claim?.text);
    return exact(text, sources) ? text : '';
  };

  const offeredHeadline = line(value.headline, 120);
  const headline = exact(offeredHeadline, allFacts) ? offeredHeadline : '';
  const summaryText = line(value.summary, 900);
  const summary = exact(summaryText, cited(value.summaryRefs)) ? summaryText : '';
  const skills = (Array.isArray(value.skills) ? value.skills : [])
    .map((skill) => line(skill, 60))
    .filter((skill, index, list) => exact(skill, allFacts) && list.indexOf(skill) === index);
  const degrees = (Array.isArray(value.education) ? value.education : [])
    .map((claim) => claimText(claim, cited(claim?.refs)))
    .filter((text) => education.test(text));

  const roles = (Array.isArray(value.roles) ? value.roles : [])
    .map((role: Record<string, unknown>) => {
      const employer = line(role?.['employer'], 120);
      const title = line(role?.['title'], 120);
      const dates = line(role?.['dates'], 60);
      const scope = (source: string) => {
        const ranges = source.replace(/\s+/g, ' ').match(employmentRange);
        return ranges?.length === 1 && ranges[0] === dates
          && containsExcerpt(source, employer) && containsExcerpt(source, title);
      };
      if (!employer || !title || !dates || !cited(role?.['headingRefs']).some(scope)) return null;
      const bullets = (Array.isArray(role['bullets']) ? role['bullets'] : [])
        .map((claim: Claim) => {
          const clauses = cited(claim?.refs).flatMap((source) => source.split(/;\s*|[.!?]\s+(?=[A-Z])/));
          return claimText(claim, clauses.filter(scope));
        })
        .filter(Boolean);
      return bullets.length ? { employer, title, dates, bullets: [...new Set(bullets)] } : null;
    })
    .filter((role): role is TailoredResume['roles'][number] => role !== null);

  const selectedEvidence: string[] = [];
  const displayed = [summary, ...degrees, ...roles.flatMap((role) => role.bullets)];
  for (const requirement of requirements) {
    if (requirement.importance !== 'required' || requirement.outcome !== 'MET'
      || requirement.kind !== 'professional_qualification') continue;
    const proof = requirement.evidence
      .filter((citation) => citation.relation === 'meets')
      .map(({ truthId, quote }) => {
        const fact = byId.get(truthId);
        const excerpt = line(quote);
        if (!fact || !exact(excerpt, [fact])) return '';
        const completeFact = line(fact);
        return completeFact || (/\s/.test(excerpt) ? excerpt : '');
      })
      .filter(Boolean);
    // Omit withheld evidence without treating a missing citation as valid.
    if (!proof.length && requirement.evidence.some(({ truthId, relation, quote }) =>
      relation === 'meets' && quote && truths.some((fact) => fact.truthId === truthId
        && volunteersGap(fact.statement) && containsExcerpt(fact.statement, quote)))) continue;
    if (!proof.length) throw new EvaluationUnavailable('resume_coverage');
    if (proof.some((excerpt) => displayed.some((text) => containsExcerpt(text, excerpt)))) continue;
    const excerpt = proof.find((text) => education.test(text)) ?? proof[0];
    (education.test(excerpt) ? degrees : selectedEvidence).push(excerpt);
    displayed.push(excerpt);
  }
  if (!roles.length && !selectedEvidence.length && !degrees.length) throw new EvaluationUnavailable('resume_unsupported');
  return {
    headline, summary, skills, roles,
    education: [...new Set(degrees)],
    selectedEvidence: [...new Set(selectedEvidence)],
  };
}

const employmentHeadings = [
  /^James works on (?<employer>djamespoer\.com) as (?<title>[^,]+),/i,
  /^James worked at (?<employer>EXL \/ LifePRO) .+?; the canonical employer title was (?<title>[^,;]+)(?:[,;.]|$)/i,
  /^James worked at (?<employer>TCC Software Solutions) .+?; source title variants include (?<title>.+?) within that one employment period\./i,
];
const sourceNote = /\b(?:canonical|source (?:title|note|material|record|wording)|earlier resume material|regression fixture|supported by|the (?:owner|candidate) (?:states|reports)|rather than)\b/i;
const currentAngular = /\bAngular\s+22\b/i;
const resumeSkillLabels = [/\bReact(?:\.js|JS)?\b(?!\s+Native\b)(?!\s+to\b)/i,
  /\bNext(?:\.js|JS)\b/i, /\bTypeScript\b/i, /\bJavaScript\b/i, /\bRxJS\b/i,
  /\bNgRx\b/i, /\bSection\s+508\b/i, /\bWCAG(?:\s+\d+(?:\.\d+)?)?\b/i];

function verifiedEmployment(truths: EvaluationTruth[]) {
  return employmentHeadings.flatMap((pattern) => {
    const fact = truths.find(({ statement }) => pattern.test(statement) && statement.match(employmentRange)?.length === 1);
    const fields = fact?.statement.match(pattern)?.groups;
    const dates = fact?.statement.match(employmentRange)?.[0];
    return fact && dates && fields?.['employer'] && fields['title']
      ? [{ fact, dates, employer: fields['employer'], title: fields['title'], bullets: [] as string[] }] : [];
  });
}

function employerBullet(statement: string) {
  const excerpt = statement.split(/;\s*/)[0]
    .replace(/^James(?: Poer)?\s+/i, '')
    .replace(/\s+rather than\b.*$/i, '')
    .trim();
  return !excerpt || sourceNote.test(excerpt) || internalAssessment.test(excerpt)
    ? '' : excerpt[0].toUpperCase() + excerpt.slice(1);
}

/** Resolve the evaluator's verified IDs locally. Keep unscoped claims out of employer headings. */
export function assembleResumeFromRefs(
  truths: EvaluationTruth[], requirements: EvaluatedRequirement[], posting = '', requireWorkHistory = false,
) {
  const supported = requirements.filter((requirement) => requirement.outcome === 'MET'
    && requirement.kind === 'professional_qualification');
  const required = supported.filter(({ importance }) => importance === 'required');
  const selected = required.length ? required : supported.slice(0, 6).map((requirement) => ({
    ...requirement, importance: 'required' as const,
  }));
  const available = resumeEvidence(truths).filter(({ statement }) => !volunteersGap(statement));
  const degree = available.find(({ statement }) => education.test(statement) && statement.length <= 400);
  const facts = degree ? [{ text: degree.statement, refs: [degree.truthId] }] : [];
  const resume = validateResume({ education: facts }, truths, selected);
  const employment = verifiedEmployment(available);
  if (requireWorkHistory && employment.length !== employmentHeadings.length)
    throw new EvaluationUnavailable('resume_employment_coverage');
  resume.roles = employment.map(({ employer, title, dates, bullets }) => ({
    employer, title: requireWorkHistory && employer.toLowerCase() === 'djamespoer.com' ? 'Owner' : title,
    dates, bullets,
  }));

  const angular = /\bAngular\b/i.test(posting) && available.find(({ statement }) =>
    currentAngular.test(statement) && /\bproduction\b/i.test(statement) && /djamespoer\.com/i.test(statement));
  const angularBullet = angular ? employerBullet(angular.statement) : '';
  if (angularBullet) {
    const owner = resume.roles.find(({ employer }) => employer === 'djamespoer.com');
    if (owner) owner.bullets.push(angularBullet);
    resume.skills.push('Angular 22');
  }
  const availableById = new Map(available.map((fact) => [fact.truthId, fact.statement]));
  const positiveEvidence = (skill: RegExp) => selected.filter(({ requirement }) => skill.test(requirement)).flatMap(({ evidence }) => evidence).filter(({ truthId, quote, relation }) =>
    relation === 'meets' && availableById.get(truthId)?.includes(quote) && Boolean(employerBullet(quote)));
  for (const skill of resumeSkillLabels) {
    if (!skill.test(posting)) continue;
    const verified = positiveEvidence(skill).map(({ quote }) => quote.match(skill)?.[0]).find(Boolean);
    if (verified && !resume.skills.some((item) => norm(item) === norm(verified))) resume.skills.push(verified);
  }
  resume.selectedEvidence = [...new Set((resume.selectedEvidence ?? []).map(employerBullet).filter(Boolean))]
    .filter((bullet) => bullet !== angularBullet);
  resume.education = [...new Set((resume.education ?? []).map(employerBullet).filter(Boolean))];
  if (!resume.selectedEvidence.length && !resume.education.length && !angularBullet)
    throw new EvaluationUnavailable('resume_coverage');
  return resume;
}

/** One structured call through the existing Responses API pattern. */
export async function composeResume(
  key: string,
  model: string,
  jd: string,
  truths: EvaluationTruth[],
  audit?: (metadata: Record<string, string | number | null>, body: unknown) => Promise<void>,
  transport: typeof fetch = fetch,
): Promise<unknown> {
  const references = new Map(truths.map((t, i) => ['t' + (i + 1), t.truthId]));
  const schema = structuredClone(resumeSchema) as typeof resumeSchema;
  const constrained = { type: 'array', items: { type: 'string', enum: [...references.keys()] }, minItems: 1, maxItems: 6 };
  Object.assign(schema.properties, { summaryRefs: constrained });
  Object.assign(schema.properties.education.items.properties, { refs: constrained });
  Object.assign(schema.properties.roles.items.properties, { headingRefs: constrained });
  Object.assign(schema.properties.roles.items.properties.bullets.items.properties, { refs: constrained });
  const response = await transport('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(150000),
    body: JSON.stringify({
      model,
      instructions: resumeInstructions,
      input: JSON.stringify({
        jobDescription: jd,
        canonicalTruths: truths.map((t, i) => ({ ...t, truthId: 't' + (i + 1) })),
      }),
      store: false,
      reasoning: { effort: 'low' },
      max_output_tokens: 12000,
      text: { format: { type: 'json_schema', name: 'tailored_resume', strict: true, schema } },
    }),
  });
  const requestId = response.headers.get('x-request-id')?.slice(0, 100) ?? null;
  if (!response.ok) {
    const failure = await response.json().catch(() => null) as { error?: { code?: unknown } } | null;
    const code = failure?.error?.code;
    const providerCode = typeof code === 'string' && /^[a-z0-9_-]{1,80}$/i.test(code) ? code : null;
    const metadata = { httpStatus: response.status, requestId, model, providerCode };
    await audit?.(metadata, null);
    throw new EvaluationUnavailable('provider_http', metadata);
  }
  const body = JSON.parse(new TextDecoder().decode(await boundedBytes(response.body, 2_000_000))) as {
    status?: string;
    model?: string;
    usage?: { input_tokens?: number; output_tokens?: number; total_tokens?: number };
    output?: { type: string; content?: { type: string; text?: string }[] }[];
  };
  const metadata = {
    requestId,
    model: body.model ?? model,
    status: body.status ?? 'missing',
    inputTokens: body.usage?.input_tokens ?? null,
    outputTokens: body.usage?.output_tokens ?? null,
    totalTokens: body.usage?.total_tokens ?? null,
  };
  await audit?.(metadata, body);
  if (body.status !== 'completed') throw new EvaluationUnavailable('provider_incomplete', metadata);
  const text = (body.output ?? [])
    .filter((o) => o.type === 'message')
    .flatMap((o) => o.content ?? [])
    .filter((c) => c.type === 'output_text')
    .map((c) => c.text ?? '')
    .join('');
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new EvaluationUnavailable('provider_output', metadata);
  }
  // Map request-local tN references back to canonical truth IDs.
  const map = (ids: unknown) => (Array.isArray(ids) ? ids.map((id) => references.get(String(id)) ?? '') : []);
  parsed['summaryRefs'] = map(parsed['summaryRefs']);
  for (const item of (parsed['education'] as Record<string, unknown>[]) ?? []) {
    item['refs'] = map(item['refs']);
  }
  for (const role of (parsed['roles'] as Record<string, unknown>[]) ?? []) {
    role['headingRefs'] = map(role['headingRefs']);
    for (const bullet of (role['bullets'] as Record<string, unknown>[]) ?? [])
      bullet['refs'] = map(bullet['refs']);
  }
  return parsed;
}

// WinAnsi-safe text for the standard PDF fonts.
const ansi = (s: string) =>
  s
    .replace(/[‐-―]/g, (c) => (c === '—' ? '—' : c === '–' ? '–' : '-'))
    .replace(/[→➔]/g, '->')
    .replace(/[≤]/g, '<=')
    .replace(/[≥]/g, '>=')
    .replace(/[^\x20-\x7e -ÿ–—‘’“”•…€]/g, '');

export type ResumeSource = 'website' | 'shared-brief' | 'dottie';

export async function renderResumePdf(
  resume: TailoredResume,
  attribution: { source: ResumeSource; resumeId: string; campaignTag?: string; portfolioUrl?: string },
): Promise<Uint8Array> {
  // Cached drafts and direct render calls also cross this boundary.
  const claims = [resume.headline, resume.summary, ...resume.skills, ...(resume.education ?? []),
    ...(resume.selectedEvidence ?? []), ...resume.roles.flatMap(({ employer, title, dates, bullets }) =>
      [employer, title, dates, ...bullets])];
  if (claims.some(volunteersGap)) throw new EvaluationUnavailable('resume_unsupported');
  const pdf = await PDFDocument.create();
  pdf.setTitle(RESUME_CONTACT.name + ' — Résumé');
  pdf.setAuthor(RESUME_CONTACT.name);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const [width, height, margin] = [612, 792, 54];
  const ink = rgb(0.1, 0.1, 0.12);
  const accent = rgb(0.13, 0.33, 0.55);
  let page: PDFPage = pdf.addPage([width, height]);
  let y = height - margin;
  const room = (needed: number) => {
    if (y - needed >= margin) return;
    page = pdf.addPage([width, height]);
    y = height - margin;
  };
  const wrap = (text: string, font: PDFFont, size: number, max: number) => {
    const lines: string[] = [];
    let current = '';
    const words = ansi(text).split(' ');
    for (const word of words) {
      if (font.widthOfTextAtSize(word, size) > max) {
        if (current) lines.push(current);
        current = '';
        for (const character of word) {
          if (font.widthOfTextAtSize(current + character, size) > max) {
            lines.push(current);
            current = '';
          }
          current += character;
        }
        continue;
      }
      const next = current ? current + ' ' + word : word;
      if (font.widthOfTextAtSize(next, size) > max && current) {
        lines.push(current);
        current = word;
      } else current = next;
    }
    if (current) lines.push(current);
    return lines;
  };
  const write = (text: string, font: PDFFont, size: number, options: { x?: number; color?: ReturnType<typeof rgb>; gap?: number } = {}) => {
    const x = options.x ?? margin;
    for (const l of wrap(text, font, size, width - margin - x)) {
      room(size + 3);
      page.drawText(l, { x, y: y - size, size, font, color: options.color ?? ink });
      y -= size + 3;
    }
    y -= options.gap ?? 0;
  };
  const section = (title: string) => {
    room(30);
    y -= 8;
    write(title.toUpperCase(), bold, 10.5, { color: accent });
    page.drawLine({ start: { x: margin, y: y + 1 }, end: { x: width - margin, y: y + 1 }, thickness: 0.8, color: accent });
    y -= 6;
  };

  write(RESUME_CONTACT.name, bold, 22, { gap: 2 });
  if (resume.headline) write(resume.headline, regular, 12.5, { color: accent, gap: 2 });
  const contactSize = 9.5;
  const siteText = 'djamespoer.com';
  const contactPrefix = RESUME_CONTACT.line.slice(0, RESUME_CONTACT.line.indexOf('  |  ') + 5);
  const siteLeft = margin + regular.widthOfTextAtSize(contactPrefix, contactSize);
  const siteRight = siteLeft + regular.widthOfTextAtSize(siteText, contactSize);
  const siteBottom = y - contactSize;
  write(RESUME_CONTACT.line, regular, contactSize, { gap: 4 });

  const site = new URL('https://djamespoer.com/');
  site.search = new URLSearchParams({
    utm_source: attribution.source,
    utm_medium: attribution.source === 'website' ? 'resume_download' : 'resume',
    utm_campaign: 'job-search',
    utm_content: attribution.campaignTag ? 'header-site.' + attribution.campaignTag : 'header-site',
    utm_term: attribution.resumeId,
  }).toString();
  const link = pdf.context.obj({
    Type: 'Annot',
    Subtype: 'Link',
    Rect: [siteLeft, siteBottom - 2, siteRight, siteBottom + contactSize],
    Border: [0, 0, 0],
    A: { Type: 'Action', S: 'URI', URI: PDFString.of(attribution.portfolioUrl ?? site.href) },
  });
  page.node.addAnnot(pdf.context.register(link));
  if (resume.summary) {
    section('Summary');
    write(resume.summary, regular, 10.5, { gap: 2 });
  }
  if (resume.skills.length) {
    section('Skills');
    write(resume.skills.join('  •  '), regular, 10, { gap: 2 });
  }
  const bulletLines = (bullet: string) => wrap(bullet, regular, 10, width - 2 * margin - 14);
  const writeBullet = (lines: string[]) => {
    room(lines.length * 13);
    page.drawText('•', { x: margin + 2, y: y - 10, size: 10, font: regular, color: ink });
    for (const line of lines) {
      page.drawText(line, { x: margin + 14, y: y - 10, size: 10, font: regular, color: ink });
      y -= 13;
    }
  };
  const writeEvidence = (title: string, evidence: string[]) => {
    if (!evidence.length) return;
    room(30 + bulletLines(evidence[0]).length * 13);
    section(title);
    for (const item of evidence) writeBullet(bulletLines(item));
  };

  for (const [index, role] of resume.roles.entries()) {
    const heading = [role.title, role.employer].filter(Boolean).join(' — ');
    const dates = ansi(role.dates);
    const fullWidth = width - 2 * margin;
    const dateWidth = regular.widthOfTextAtSize(dates, 10);
    const dateOnOwnLine = dateWidth > fullWidth / 3;
    const headingLines = wrap(heading, bold, 11, dateOnOwnLine ? fullWidth : fullWidth - dateWidth - 12);
    const dateLines = dateOnOwnLine ? wrap(dates, regular, 10, fullWidth) : [];
    const bullets = role.bullets.map(bulletLines);
    const headingHeight = (headingLines.length + dateLines.length) * 14;
    const sectionHeight = index === 0 ? 30 : 0;
    const roleHeight = sectionHeight + headingHeight + bullets.reduce((sum, lines) => sum + lines.length * 13, 0);
    const firstBulletHeight = (bullets[0]?.length ?? 0) * 13;
    room(roleHeight <= height - 2 * margin
      ? roleHeight
      : sectionHeight + headingHeight + firstBulletHeight);
    if (index === 0) section('Experience');
    const writeRoleHeading = () => {
      for (const [lineIndex, line] of headingLines.entries()) {
        page.drawText(line, { x: margin, y: y - 11, size: 11, font: bold, color: ink });
        if (lineIndex === 0 && dates && !dateOnOwnLine) {
          page.drawText(dates, { x: width - margin - dateWidth, y: y - 11, size: 10, font: regular, color: ink });
        }
        y -= 14;
      }
      for (const line of dateLines) {
        page.drawText(line, { x: margin, y: y - 10, size: 10, font: regular, color: ink });
        y -= 14;
      }
    };
    writeRoleHeading();
    for (const lines of bullets) {
      if (y - lines.length * 13 < margin) {
        room(headingHeight + lines.length * 13);
        writeRoleHeading();
      }
      writeBullet(lines);
    }
    y -= 6;
  }
  writeEvidence('Selected work', resume.selectedEvidence ?? []);
  writeEvidence('Education', resume.education ?? []);
  return pdf.save();
}

export function resumeFileName(headline: string) {
  const role = headline.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
  return 'D-James-Poer-Resume' + (role ? '-' + role : '') + '.pdf';
}
