import { volunteersGap } from './employer-copy.ts';
import { type ApplicationHomepage, introParagraphs, applicationRecordMaxBytes, parseApplicationHomepage } from '../../src/app/content/application-intro.ts';
import { publishedHomepageCampaigns } from '../../src/app/content/campaign-path.ts';
import { boundedBytes, EvidenceInputError } from './evidence-validation.ts';
import type { OriginalBucket } from './original-storage.ts';
import { PDFDict, PDFDocument, PDFName, PDFString } from 'pdf-lib';

export interface ApplicationRegistry {
  get(key: string): Promise<{ etag: string; customMetadata?: Record<string, string>; arrayBuffer(): Promise<ArrayBuffer> } | null>;
  put(key: string, value: Uint8Array, options: {
    onlyIf: { etagMatches: string } | { etagDoesNotMatch: string };
    customMetadata: Record<string, string>;
  }): Promise<unknown | null>;
}

const root = 'dottie-applications/v1/';
const createOnly = { onlyIf: { etagDoesNotMatch: '*' } };
const uuid = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(value);
const bytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));
const read = async <T>(object: { arrayBuffer(): Promise<ArrayBuffer> }): Promise<T> =>
  JSON.parse(new TextDecoder().decode(await object.arrayBuffer()));
const digest = async (value: unknown) => Array.from(
  new Uint8Array(await crypto.subtle.digest('SHA-256', bytes(value))),
  byte => byte.toString(16).padStart(2, '0'),
).join('');

type Application = {
  applicationId: string;
  code: string;
  fallback: string | null;
  cleanLink?: true;
};
export type ApplicationEvaluation = Application & {
  evaluationId: string;
  liveUrl: string;
};
const cleanUrl = (code: string) => 'https://djamespoer.com/' + code;
const legacyUrl = (code: string) => cleanUrl(code) + '?utm_source=dottie&utm_medium=resume&utm_campaign=job-search';
const publicUrl = (application: Application, repairedCodes: readonly string[]) =>
  application.cleanLink || repairedCodes.includes(application.code) ? cleanUrl(application.code) : legacyUrl(application.code);

export function applicationLink(evaluation: ApplicationEvaluation, repairedCodes: readonly string[]) {
  return repairedCodes.includes(evaluation.code) ? cleanUrl(evaluation.code) : evaluation.liveUrl;
}

function portfolioLinks(pdf: PDFDocument) {
  return pdf.getPages().flatMap(page => {
    const annotations = page.node.Annots();
    const result: { action: PDFDict; url: string }[] = [];
    for (let index = 0; annotations && index < annotations.size(); index++) {
      const annotation = annotations.lookupMaybe(index, PDFDict);
      const action = annotation?.lookupMaybe(PDFName.of('A'), PDFDict);
      const uri = action?.lookupMaybe(PDFName.of('URI'), PDFString)?.decodeText();
      if (action && uri && /^https:\/\/(?:www\.)?djamespoer\.com(?:[/?#]|$)/i.test(uri))
        result.push({ action, url: uri });
    }
    return result;
  });
}

/** Keep the saved résumé and all its content. Cache a link-only correction for approved unsent codes. */
export async function applicationPdf(
  bucket: OriginalBucket, key: string, evaluation: ApplicationEvaluation, repairedCodes: readonly string[],
) {
  const original = await bucket.get(key);
  const target = applicationLink(evaluation, repairedCodes);
  if (!original || target === evaluation.liveUrl) return original;
  const repairedKey = key + '.clean-link';
  const cached = await bucket.get(repairedKey);
  if (cached) return cached;
  const pdf = await PDFDocument.load(await original.arrayBuffer(), { updateMetadata: false });
  const links = portfolioLinks(pdf);
  if (links.length && links.every(({ url }) => url === target)) return original;
  if (!links.length || links.some(({ url }) => url !== legacyUrl(evaluation.code)))
    throw new ApplicationError(422, 'The saved PDF does not match its issued application link.');
  for (const { action } of links) action.set(PDFName.of('URI'), PDFString.of(target));
  await bucket.put(repairedKey, await pdf.save(), createOnly);
  const repaired = await bucket.get(repairedKey);
  if (!repaired) throw new ApplicationError(503, 'The corrected PDF could not be saved.');
  return repaired;
}

export async function reserveApplication(
  privateBucket: OriginalBucket,
  registry: ApplicationRegistry,
  input: { requestKey: string; applicationId?: string; fallback?: string | null; postingDigest: string; truthDigest: string },
  isCurrentRevision?: (truthDigest: string) => Promise<boolean>,
  repairedCodes: readonly string[] = [],
  placement?: { requisitionKey: string; source: string },
): Promise<ApplicationEvaluation & { duplicateSource?: true }> {
  const { requestKey, applicationId, fallback, postingDigest, truthDigest } = input;
  if (!uuid(requestKey) || (applicationId !== undefined && !uuid(applicationId)) ||
      !/^[a-f0-9]{64}$/.test(postingDigest ?? '') || !/^[a-f0-9]{64}$/.test(truthDigest ?? '') ||
      (!applicationId && fallback !== null && !publishedHomepageCampaigns.includes(fallback ?? '')))
    throw new ApplicationError(400, 'Supply a stable request key and a valid role fallback or application ID.');

  const key = root + 'reservations/' + (placement ? await digest(['placement', placement.requisitionKey]) : requestKey);
  if (isCurrentRevision) {
    const prior = await privateBucket.get(key);
    const evaluation = prior ? (await read<{ evaluation: ApplicationEvaluation }>(prior)).evaluation : undefined;
    const started = evaluation && await privateBucket.get(
      'dottie-resumes/v1/prod/' + evaluation.evaluationId + '/request.json',
    );
    if (!started && !(await isCurrentRevision(truthDigest)))
      throw new ApplicationError(412, 'The canonical revision changed. Verify the revision before submitting.');
  }
  const source = applicationId ? await privateBucket.get(root + 'applications/' + applicationId) : null;
  if (applicationId && !source) throw new ApplicationError(404, 'Application reservation was not found.');
  const application = source ? await read<Application>(source) : {
    applicationId: crypto.randomUUID(), code: 'c-' + crypto.randomUUID().replaceAll('-', '').slice(0, 16),
    fallback: fallback ?? null, cleanLink: true as const,
  };
  const proposed = { ...application, evaluationId: crypto.randomUUID(), liveUrl: publicUrl(application, repairedCodes) };
  const identity = { applicationId: applicationId ?? null, fallback: application.fallback, postingDigest, truthDigest };
  await privateBucket.put(key, bytes({ identity, evaluation: proposed, origin: placement?.source }), createOnly);
  const saved = await privateBucket.get(key);
  if (!saved) throw new ApplicationError(503, 'Could not read the application reservation. Retry the same request key.');
  const reservation = await read<{ identity: typeof identity; evaluation: ApplicationEvaluation; origin?: string }>(saved);
  if (JSON.stringify(reservation.identity) !== JSON.stringify(identity))
    throw new ApplicationError(409, placement
      ? 'This requisition already has a different posting or pinned revision. Review the existing application.'
      : 'This request key belongs to another application.');
  const evaluation = reservation.evaluation;
  await privateBucket.put(root + 'applications/' + evaluation.applicationId, bytes({
    applicationId: evaluation.applicationId, code: evaluation.code, fallback: evaluation.fallback,
    ...(evaluation.cleanLink && { cleanLink: true }),
  }), createOnly);
  const owner = await digest(evaluation.applicationId);
  await registry.put(evaluation.code + '.json', bytes({
    code: evaluation.code, fallback: evaluation.fallback, intro: null,
  }), { ...createOnly, customMetadata: { owner, revision: '0' } });
  const current = await registry.get(evaluation.code + '.json');
  if (current?.customMetadata?.owner !== owner)
    throw new ApplicationError(503, 'The reserved role page could not be verified.');
  await privateBucket.put(root + 'evaluations/' + evaluation.evaluationId, bytes(evaluation), createOnly);
  return { ...evaluation, liveUrl: applicationLink(evaluation, repairedCodes),
    ...(placement && reservation.origin !== placement.source && { duplicateSource: true }) };
}

export async function reservedEvaluation(bucket: OriginalBucket, evaluationId: string) {
  const saved = await bucket.get(root + 'evaluations/' + evaluationId);
  return saved ? read<ApplicationEvaluation>(saved) : undefined;
}

function checkCardCopy({ intro, fit, sections }: ApplicationHomepage) {
  const lines = [];
  if (intro) {
    lines.push(intro.title, intro.subtitle, ...intro.actions.map(action => action.label));
    for (const paragraph of introParagraphs(intro.children)) {
      lines.push(paragraph.map(node => typeof node === 'string' ? node : node.children?.join('')).join(''));
    }
  }
  // strength.text is the employer's requirement. Only the response is ours.
  if (fit) {
    lines.push(fit.summary);
    for (const strength of fit.strengths) lines.push(strength.why, strength.resumeSection);
  }
  for (const section of Object.values(sections ?? {})) {
    lines.push(section.heading, ...(section.paragraphs ?? []), ...(section.bullets ?? []),
      ...(section.links ?? []).map(link => link.label));
  }
  const blocked = lines.find(line => line && volunteersGap(line));
  if (blocked) throw new ApplicationError(422, 'Remove the volunteered gap from this line: ' + blocked);
}

class ApplicationError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function applicationAction(
  request: Request, privateBucket?: OriginalBucket, registry?: ApplicationRegistry,
  isCurrentRevision?: (truthDigest: string) => Promise<boolean>,
  repairedCodes: readonly string[] = [],
  agencyParentCodes: readonly string[] = [],
): Promise<Response> {
  const reply = (status: number, body: object) => Response.json(body, {
    status, headers: { 'Cache-Control': 'no-store' },
  });
  if (!privateBucket || !registry) return reply(503, { error: 'The application publisher is unavailable.' });
  try {
    const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(
      await boundedBytes(request.body, 24_576),
    ));
    if (data?.action === 'reserve')
      return reply(200, await reserveApplication(privateBucket, registry, data, isCurrentRevision, repairedCodes));
    if (data?.action === 'reserve-placement') {
      const { parentCode, requisitionKey } = data;
      // The caller supplies a digest of the canonical ATS board and requisition (or canonical URL).
      if (typeof requisitionKey !== 'string' || !/^[a-f0-9]{64}$/.test(requisitionKey) ||
          data.applicationId !== undefined || data.fallback !== null ||
          (parentCode !== undefined && (typeof parentCode !== 'string' || !/^c-[a-f0-9]{16}$/.test(parentCode) ||
            !agencyParentCodes.includes(parentCode))))
        return reply(400, { error: 'Supply a canonical requisition key and an approved agency route, when applicable.' });
      if (parentCode !== undefined) {
        const parent = await registry.get(parentCode + '.json');
        const card = parent && parseApplicationHomepage(await read(parent), parentCode);
        if (!parent?.customMetadata?.owner || !card?.intro || !card.fit)
          return reply(409, { error: 'The agency parent does not have an active published card.' });
      }
      const source = parentCode ?? 'direct';
      const evaluation = await reserveApplication(privateBucket, registry, data, isCurrentRevision, repairedCodes,
        { requisitionKey, source });
      const key = root + 'placements/' + evaluation.applicationId + '/' + source;
      await privateBucket.put(key, bytes({ source, applicationId: evaluation.applicationId,
        evaluationId: evaluation.evaluationId, requisitionKey, recordedAt: new Date().toISOString() }), createOnly);
      if (!await privateBucket.get(key)) return reply(503, { error: 'Could not record placement provenance. Retry the same request.' });
      return reply(200, evaluation);
    }
    const { action, applicationId, expectedRevision, previewHash } = data ?? {};
    if (!uuid(applicationId) || !['read', 'preview', 'publish', 'rollback', 'verify'].includes(action))
      return reply(400, { error: 'Supply one private application ID and a valid action.' });
    const owner = await digest(applicationId);
    const saved = await privateBucket.get(root + 'applications/' + applicationId);
    if (!saved) return reply(404, { error: 'No application was reserved for this ID.' });
    const application = await read<Application>(saved);
    const { code, fallback } = application;
    const liveUrl = publicUrl(application, repairedCodes);
    const registryKey = code + '.json';
    const current = await registry.get(registryKey);
    if (!current || current.customMetadata?.owner !== owner)
      return reply(409, { error: 'This record is not managed by the application publisher.' });
    const revision = Number(current.customMetadata.revision);
    const card = parseApplicationHomepage(await read(current), code);
    if (!card) return reply(503, { error: 'The saved homepage record is invalid.' });
    if (action === 'read') return reply(200, { liveUrl, revision, card });
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0)
      return reply(400, { error: 'Supply the current revision from read or preview.' });

    if (action === 'publish' && revision === expectedRevision + 1 &&
        typeof previewHash === 'string' && current.customMetadata.operation === previewHash) {
      const retry = parseApplicationHomepage({ ...data.card, code, fallback }, code);
      if (!retry?.intro || !retry.fit || await digest({ applicationId, expectedRevision, card: retry }) !== previewHash)
        return reply(409, { error: 'This preview no longer matches the submitted card.' });
      return reply(200, { liveUrl, revision, card, replay: true });
    }
    if (action === 'rollback' && revision === expectedRevision + 1 &&
        current.customMetadata.operation === 'rollback-' + expectedRevision)
      return reply(200, { liveUrl, revision, card, replay: true });
    if (expectedRevision !== revision)
      return reply(409, { error: 'The live revision changed. Read it, then create a new preview.', liveUrl, revision });
    if (action === 'verify') {
      const { evaluationId, trackerUrl, websiteUrl } = data;
      if (!uuid(evaluationId) || trackerUrl !== liveUrl || (websiteUrl !== undefined && websiteUrl !== liveUrl))
        return reply(422, { error: 'The evaluation, tracker link and optional employer website link must match the reserved application.' });
      const evaluation = await reservedEvaluation(privateBucket, evaluationId);
      if (evaluation?.applicationId !== applicationId || evaluation.code !== code || !card.intro || !card.fit)
        return reply(409, { error: 'That evaluation has no matching published application card.' });
      const pdfObject = await applicationPdf(privateBucket, 'dottie-resumes/v1/prod/' + evaluationId + '/resume.pdf', evaluation, repairedCodes);
      if (!pdfObject) return reply(409, { error: 'The final PDF has not been generated.' });
      const pdfBytes = await pdfObject.arrayBuffer();
      const pdf = await PDFDocument.load(pdfBytes);
      const links = portfolioLinks(pdf);
      if (!links.length || links.some(({ url }) => url !== liveUrl))
        return reply(422, { error: 'The final PDF does not contain only the approved portfolio URL.' });
      const publicResponse = await fetch(liveUrl, { redirect: 'manual', cache: 'no-store' });
      const publicBody = publicResponse.ok ? await publicResponse.text() : '';
      const publicPayload = /<script type="application\/json" id="portfolio-application-card" data-code="[^"]+">([^<]+)<\/script>/.exec(publicBody)?.[1];
      if (!publicPayload || JSON.stringify(parseApplicationHomepage(JSON.parse(publicPayload), code)) !== JSON.stringify(card))
        return reply(409, { error: 'A signed-out request did not receive the current approved card.' });
      const pdfSha256 = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', pdfBytes)),
        byte => byte.toString(16).padStart(2, '0')).join('');
      const receipt = { applicationId, evaluationId, liveUrl, revision, pdfSha256 };
      await privateBucket.put(root + 'verified/' + applicationId + '/' + evaluationId + '/' + revision +
        (evaluation.liveUrl !== liveUrl ? '/clean-link' : ''), bytes(receipt), createOnly);
      return reply(200, receipt);
    }

    const records = root + 'history/' + applicationId + '/';
    let candidate;
    let operation;
    if (action === 'rollback') {
      const previous = await privateBucket.get(records + (revision - 1));
      if (!previous) return reply(409, { error: 'No previous version is available.' });
      candidate = parseApplicationHomepage(await read(previous), code);
      if (!candidate) return reply(409, { error: 'The previous card is invalid.' });
      checkCardCopy(candidate);
      operation = 'rollback-' + revision;
    } else {
      candidate = parseApplicationHomepage({ ...data.card, code, fallback }, code);
      if (!candidate?.intro || !candidate.fit || bytes(candidate).byteLength > applicationRecordMaxBytes)
        return reply(422, { error: 'Supply an approved Me card and JD-ordered fit list in the documented format.' });
      checkCardCopy(candidate);
      operation = await digest({ applicationId, expectedRevision, card: candidate });
      if (action === 'preview') return reply(200, { liveUrl, revision, card: candidate, previewHash: operation });
      if (previewHash !== operation) return reply(409, { error: 'Preview and approve this exact card before publishing.' });
    }

    await privateBucket.put(records + revision, bytes(card), createOnly);
    const written = await registry.put(registryKey, bytes({ ...(candidate as object), publisherRevision: revision + 1 }), {
      onlyIf: { etagMatches: current.etag },
      customMetadata: { owner, revision: String(revision + 1), operation },
    });
    if (!written) return reply(409, { error: 'The record changed during publication. Read the live revision.' });
    const verified = await registry.get(registryKey);
    if (!verified || Number(verified.customMetadata?.revision) !== revision + 1 ||
        verified.customMetadata?.operation !== operation ||
        JSON.stringify(parseApplicationHomepage(await read(verified), code)) !== JSON.stringify(candidate))
      return reply(503, { error: 'Publication could not be verified. Read before trying again.' });
    return reply(200, { liveUrl, revision: revision + 1, card: candidate });
  } catch (error) {
    if (error instanceof ApplicationError) return reply(error.status, { error: error.message });
    if (error instanceof EvidenceInputError) return reply(error.status, { error: 'Supply application JSON within the size limit.' });
    if (error instanceof SyntaxError) return reply(400, { error: 'Send valid application JSON.' });
    return reply(503, { error: 'The application operation could not be completed. Read the live revision before retrying.' });
  }
}
