import { HEADERS, htmlToText, checkPage, request } from './common.mjs';
export async function list(token) {
  const endpoint = 'https://boards-api.greenhouse.io/v1/boards/' + token + '/jobs';
  const r = await request(endpoint, { headers: HEADERS, signal: AbortSignal.timeout(20000) });
  if (!r.ok) return { http: r.status, jobs: [] };
  const data = await r.json();
  return {
    http: 200,
    jobs: (data.jobs || []).map((j) => ({
      url: 'https://job-boards.greenhouse.io/' + token + '/jobs/' + j.id,
      title: j.title,
      location: j.location?.name,
      updated: j.first_published || j.updated_at,
    })),
  };
}
export async function check(url) {
  let m = url.match(/(?:job-boards|boards)(?:\.eu)?\.greenhouse\.io\/([^/?#]+)\/jobs\/(\d+)/);
  if (m) {
    const r = await request(
      'https://boards-api.greenhouse.io/v1/boards/' + m[1] + '/jobs/' + m[2] + '?content=true',
      { headers: HEADERS },
    );
    if (r.status === 404) return { open: 0, http: 404 };
    if (!r.ok) return { open: null, http: r.status };
    const j = await r.json();
    return {
      open: 1,
      http: r.status,
      title: j.title,
      location: j.location?.name,
      posted: j.first_published || j.updated_at,
      text: htmlToText(
        j.content
          ?.replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"')
          .replace(/&amp;/g, '&') || '',
      ),
    };
  }
  return checkPage(url);
}
export function id(url) {
  let m = url.match(/greenhouse\.io\/[^/?#]+\/jobs\/(\d+)/) || url.match(/[?&]gh_jid=(\d+)/);
  if (m) return 'gh:' + m[1];
  return null;
}
