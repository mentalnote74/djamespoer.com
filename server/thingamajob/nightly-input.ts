import { extractText } from 'unpdf';
import { evaluationCard } from './jd-summary.ts';
import { hash, type Packet } from './nightly-guidance.ts';
import type { JdHarnessEnvironment } from './jd-harness.ts';

type Rows = string[][];
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const digest = /^[a-f0-9]{64}$/;
async function request(url: string, options: RequestInit) {
  const response = await fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw Error('connector');
  return response;
}
export async function google(env: JdHarnessEnvironment) {
  const { client_id, client_secret, refresh_token } = JSON.parse(env.FEEDBACK_GOOGLE!);
  const response = await request('https://oauth2.googleapis.com/token', {
    method: 'POST', body: new URLSearchParams({ client_id, client_secret, refresh_token, grant_type:'refresh_token' }),
  });
  const token = (await response.json() as { access_token: string }).access_token;
  if (!token) throw Error('oauth');
  const headers = { Authorization: 'Bearer ' + token };
  const drive = 'https://www.googleapis.com/drive/v3/files';
  return {
    async read(...ranges: string[]) {
      const params = new URLSearchParams();
      for (const range of ranges) params.append('ranges', range);
      const response = await request('https://sheets.googleapis.com/v4/spreadsheets/' +
        encodeURIComponent(env.FEEDBACK_TRACKER!) + '/values:batchGet?' + params, { headers });
      return (await response.json() as { valueRanges: { values?: Rows }[] }).valueRanges.map(r => r.values ?? []);
    },
    async pdf(link: string, name: string, sha: string) {
      const match = /^https:\/\/drive\.google\.com\/file\/d\/([\w-]+)(?:\/|$)/.exec(link);
      let id = match?.[1];
      if (!id && name && name.length < 240 && !/['\\]/.test(name)) {
        const query = new URLSearchParams({ q: "trashed=false and mimeType='application/pdf' and name='" + name + "'",
          fields:'files(id,sha256Checksum)' });
        const result = await request(drive + '?' + query, { headers });
        const files = (await result.json() as { files: { id: string; sha256Checksum: string }[] }).files;
        id = files.find(file => file.sha256Checksum === sha)?.id;
      }
      if (!id || !/^[\w-]+$/.test(id)) throw Error('missing');
      const response = await request(drive + '/' + id + '?alt=media', { headers });
      if (Number(response.headers.get('Content-Length') ?? Infinity) > 4_000_000) throw Error('size');
      return response.arrayBuffer();
    },
  };
}
const issue = 'https://djamespoer.atlassian.net/rest/api/3/issue/SCRUM-';
export async function jira(env: JdHarnessEnvironment, message?: string) {
  const headers = { Authorization: 'Basic ' + btoa(env.FEEDBACK_JIRA!), 'Content-Type':'application/json' };
  if (message) {
    await request(issue + '406/comment', { headers, method:'POST', body: JSON.stringify({
      body:{ type:'doc',version:1,content:[{type:'paragraph',content:[{type:'text',text:message}]}] },
    }) });
    return [];
  }
  const returns: string[] = [];
  for (const key of [413,384]) {
    const r = await request(issue + key + '/comment?orderBy=-created&maxResults=100', { headers });
    const comments = (await r.json() as { comments: { id:string; body:unknown }[] }).comments;
    for (const c of comments) returns.push('c' + c.id + ' ' + prose(c.body));
  }
  return returns;
}
function prose(node: unknown): string {
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(prose).join(' ');
  if (!node || typeof node !== 'object') return '';
  const o = node as Record<string,unknown>;
  return prose(o.text ?? o.content ?? o.children);
}
type Reader = Awaited<ReturnType<typeof google>>;
export async function index(reader: Reader) {
  // H309 and earlier were adjudicated in c13953. Only new receipts qualify for automatic comparison.
  const [archive, history, hashes] = await reader.read("'Sent Résumé Archive'!A2:J",
    "'Application History'!A310:U", "'Résumé QA Pilot'!P2:S");
  const candidates = [];
  for (const [i, a] of archive.entries()) {
    const h = history[Number(a[0])-310], row = Number(a[9]), q = hashes[row-2];
    if (!Number.isSafeInteger(row) || row < 2 || !h || !q || !a[8] || !h[7] ||
        !/^(confirmed|sent|submitted)$/i.test(h[3]) || !uuid.test(h[6]) || !uuid.test(q[3]) ||
        !a[3] || h[4] !== a[3] || a[7] !== h[10] || !/^https:\/\/djamespoer\.com\/c-[\w-]+$/.test(a[7]) ||
        !/^[1-9]\d*$/.test(h[11]) || !digest.test(a[6]) || q[0] !== a[6] || q[1] !== a[6] || q[2] !== 'MATCH') continue;
    const key = await hash(JSON.stringify([h[6],q[3],a[6],h[11]]));
    candidates.push({ key, row, archiveRow:i+2, a, h, id:q[3] });
  }
  const matched = new Set(candidates.map(e => Number(e.a[0])));
  const skipped = history.filter((row, i) => /^(confirmed|sent|submitted)$/i.test(row[3]) && !matched.has(i+310)).length;
  if (skipped) console.log(JSON.stringify({event:'evaluator-unmatched-sends', skipped}));
  return candidates;
}
type Entry = Awaited<ReturnType<typeof index>>[number];
const json = async (object?: { arrayBuffer(): Promise<ArrayBuffer> } | null) => {
  if (!object) throw Error('missing');
  return JSON.parse(new TextDecoder().decode(await object.arrayBuffer()));
};
export async function lines(bytes: ArrayBuffer) {
  if (bytes.byteLength > 4_000_000 || new TextDecoder().decode(bytes.slice(0,5)) !== '%PDF-') throw Error('pdf');
  const { text } = await extractText(new Uint8Array(bytes), { mergePages: false });
  // PDF.js represents visual wrapping as newlines. Preserve actual bullet boundaries
  // before rejoining wraps, including a sentence continuing on the next page.
  const units = text.join('\n').split(/[•‣▪●]|\n\s*[-–]\s+/u)
    .flatMap(block => block.replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+(?=[A-Z])/u))
    .filter(Boolean);
  if (!units.length || units.length > 2000 || units.join('').length > 80000) throw Error('extraction');
  return units;
}
export async function expiresAt(env: JdHarnessEnvironment, entry: Entry) {
  const week = 7 * 24 * 60 * 60 * 1000;
  const received = Date.parse(entry.h[7]);
  // A generation predates the receipt. The send time is only an upper bound
  // when the original was already evicted before the first comparison.
  const fallback = (Number.isFinite(received) ? received : Date.now()) + week;
  try {
    const saved = await json(await env.DOTTIE_RESUMES!.get('dottie-resumes/v1/prod/' + entry.id + '/request.json'));
    if (saved.workspaceId === env.TEST_REFERENCE_WORKSPACE && saved.application?.evaluationId === entry.id &&
      saved.dataMode === 'PROD' && Number.isSafeInteger(saved.createdAt)) return Math.min(fallback, saved.createdAt + week);
  } catch { /* Missing original or temporary storage error. */ }
  return fallback;
}
export async function compare(env: JdHarnessEnvironment, reader: Reader, entry: Entry, returns: string[]): Promise<Packet> {
  const { row, archiveRow, h, a, id } = entry;
  const [[q],[arch]] = await reader.read("'Résumé QA Pilot'!A"+row+':X'+row,
    "'Sent Résumé Archive'!A"+archiveRow+':K'+archiveRow);
  if (!q[8] || q[18] !== id || q[15] !== a[6] || q[16] !== a[6] || q[17] !== 'MATCH' ||
    JSON.stringify(arch.slice(0,10)) !== JSON.stringify(a)) throw Error('changed');
  const bucket = env.DOTTIE_RESUMES!;
  const path = 'dottie-resumes/v1/prod/' + id + '/';
  const saved = await json(await bucket.get(path+'request.json'));
  const report = await json(await bucket.get(path+'owner-report.json'));
  const code = a[7].split('/').pop()!;
  if (saved.workspaceId !== env.TEST_REFERENCE_WORKSPACE || saved.dataMode !== 'PROD' ||
    saved.application?.applicationId !== h[6] || saved.application.code !== code || saved.application.evaluationId !== id ||
    report.portfolioUrl !== a[7] || report.applicationId !== h[6] || report.routeCode !== code || report.evaluationId !== id ||
    report.dataMode !== 'PROD' || !digest.test(report.truthDigest) || !report.jobDescription ||
    await hash(report.jobDescription) !== saved.postingDigest) throw Error('binding');
  const original = await bucket.get(path+'resume.pdf');
  const live = await env.HOMEPAGE_APPLICATIONS!.get(code+'.json');
  const revision = Number(h[11]), latest = Number(live?.customMetadata?.revision);
  if (!original || live?.customMetadata?.owner !== await hash(JSON.stringify(h[6])) ||
    !Number.isSafeInteger(latest) || latest < revision) throw Error('issuer');
  const card = await json(latest === revision ? live :
    await bucket.get('dottie-applications/v1/history/'+h[6]+'/'+revision));
  if (card.code !== code || !card.intro || !card.fit?.strengths?.length ||
      (latest === revision && card.publisherRevision !== revision)) throw Error('card');
  // Private exact-byte fallback for Library-only links, under the same retention as the original.
  const archived = await bucket.get(path + 'approved-' + a[6] + '.pdf');
  const final = archived ? await archived.arrayBuffer() : arch[10]?.startsWith('BASE64-PDF:') ?
    Uint8Array.from(atob(arch[10].slice(11).trim()), c => c.charCodeAt(0)).buffer :
    await reader.pdf(arch[10] ?? '', a[5], a[6]);
  if (await hash(final) !== a[6]) throw Error('hash');
  const reasons = [q[9], q[19], q[20], q[22], h[19], h[20]].filter(Boolean).join(' ');
  const references = new Set(reasons.match(/\bc\d{4,}\b/g));
  const related = returns.filter(s => references.has(s.split(' ')[0]) ||
    new RegExp('\\bQA\\s*#?'+row+'\\b','i').test(s) || s.includes(id));
  return {
    row, posting:report.jobDescription, reasons:[reasons,...related].join(' '),
    resume:{ before:await lines(await original.arrayBuffer()), after:await lines(final) },
    // Compare only candidate prose. The strength text is the employer's requirement.
    guardOnly:[card.intro.title,card.intro.subtitle,prose(card.intro.children),card.fit.summary,
      ...card.fit.strengths.map((x:{resumeSection?:string}) => x.resumeSection)].filter(Boolean),
    card:{ before:evaluationCard(report.evaluation).strengths.map(x => x.why ?? '').filter(Boolean),
      after:card.fit.strengths.map((x:{why:string}) => x.why).filter(Boolean) },
  };
}
