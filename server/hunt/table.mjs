import { getText, htmlToText } from './common.mjs';
export async function table(endpoint, path, place) {
  const { http, body } = await getText(endpoint);
  const jobs = new Map();
  for (const row of body.split(/<tr\b/i).slice(1)) {
    const link = row.match(path);
    if (!link) continue;
    const url = new URL(link[1].replaceAll('&amp;', '&'), endpoint).href;
    jobs.set(url, {
      url,
      title: htmlToText(link[2]),
      location: htmlToText(row.match(place)?.[1] || '')
        .replace(/\s+/g, ' ')
        .trim(),
    });
  }
  return { http: http === 200 && !jobs.size ? 503 : http, jobs: [...jobs.values()] };
}
