import { HEADERS, htmlToText, placeLabel, checkPage, request } from './common.mjs';
export async function list(token) {
  const endpoint = 'https://api.lever.co/v0/postings/' + token + '?mode=json';
  const r = await request(endpoint, { headers: HEADERS, signal: AbortSignal.timeout(20000) });
  if (!r.ok) return { http: r.status, jobs: [] };
  const data = await r.json();
  return {
    http: 200,
    jobs: data.map((j) => ({
      url: j.hostedUrl,
      title: j.text,
      location: placeLabel(j.categories?.location, j.workplaceType),
      updated: j.createdAt ? new Date(j.createdAt).toISOString() : null,
      text: [
        j.descriptionPlain || '',
        ...(j.lists || []).map((l) => l.content || ''),
        j.additionalPlain || '',
      ].join('\n'),
    })),
  };
}
export async function check(url) {
  let m = url.match(/jobs\.lever\.co\/([^/?#]+)\/([0-9a-f-]{36})/);
  if (m) {
    const r = await request('https://api.lever.co/v0/postings/' + m[1] + '/' + m[2], {
      headers: HEADERS,
    });
    if (r.status === 404) return { open: 0, http: 404 };
    if (!r.ok) return { open: null, http: r.status };
    const j = await r.json();
    const lists = (j.lists || [])
      .map((l) => l.text + '\n' + htmlToText(l.content || ''))
      .join('\n');
    return {
      open: 1,
      http: r.status,
      title: j.text,
      location: placeLabel(j.categories?.location, j.workplaceType),
      posted: j.createdAt ? new Date(j.createdAt).toISOString() : null,
      text: [
        j.descriptionPlain || htmlToText(j.description || ''),
        lists,
        j.additionalPlain || '',
      ].join('\n'),
    };
  }
  return checkPage(url);
}
export function id(url) {
  let m = url.match(/jobs\.lever\.co\/[^/?#]+\/([0-9a-f-]{36})/);
  if (m) return 'lv:' + m[1].toLowerCase().slice(0, 8);
  return null;
}
