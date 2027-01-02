import { getJson, htmlToText, checkPage } from './common.mjs';
const WORKDAY_EVERY_MS = 90 * 60 * 1000;
const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();
// Workday says "Posted Today", "Posted Yesterday", "Posted 3 Days Ago", "Posted 30+ Days Ago".
function workdayPosted(s) {
  if (!s) return null;
  if (/today/i.test(s)) return daysAgo(0);
  if (/yesterday/i.test(s)) return daysAgo(1);
  const m = s.match(/(\d+)\+?\s*day/i);
  return m ? daysAgo(+m[1] + (/\+/.test(s) ? 30 : 0)) : null;
}
// Two searches per visit, taking turns, so Workday is asked for less at a time.
const WORKDAY_QUERIES = [
  ['front end', 'product designer'],
  ['angular', 'user experience'],
  ['web developer', 'UI engineer'],
];
export async function list(token) {
  const [host, tenant, site] = token.split('|');
  const base = 'https://' + host + '/wday/cxs/' + tenant + '/' + site;
  const jobs = new Map();
  let http = 0;
  for (const searchText of WORKDAY_QUERIES[
    Math.floor(Date.now() / WORKDAY_EVERY_MS) % WORKDAY_QUERIES.length
  ]) {
    const r = await getJson(base + '/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ appliedFacets: {}, limit: 20, offset: 0, searchText }),
    });
    http = r.http;
    if (!r.data) break;
    for (const j of r.data.jobPostings || [])
      if (j.externalPath)
        jobs.set(j.externalPath, {
          url: 'https://' + host + '/' + site + j.externalPath,
          title: j.title,
          location: j.locationsText,
          updated: workdayPosted(j.postedOn),
        });
  }
  return { http, jobs: [...jobs.values()] };
}
export async function check(url) {
  let m = url.match(
    /^https:\/\/([^/]+\.myworkdayjobs\.com)\/(?:[a-z]{2}-[A-Z]{2}\/)?([^/]+)(\/job\/.+)$/,
  );
  if (m) {
    const { http, data } = await getJson(
      'https://' + m[1] + '/wday/cxs/' + m[1].split('.')[0] + '/' + m[2] + m[3],
    );
    if (http === 404 || http === 410) return { open: 0, http };
    const p = data?.jobPostingInfo;
    if (!p) return { open: null, http };
    if (p.canApply === false) return { open: 0, http };
    return {
      open: 1,
      http,
      title: p.title,
      location:
        [p.location, ...(p.additionalLocations || [])].join('; ') +
        (p.remoteType ? ' [' + p.remoteType + ']' : ''),
      posted: p.startDate || workdayPosted(p.postedOn),
      text: htmlToText(p.jobDescription || ''),
    };
  }
  return checkPage(url);
}
export function id(url) {
  let m = url.match(/myworkdayjobs\.com\/.*_([A-Za-z0-9-]+)(?:[?#]|$)/);
  if (m) return 'wd:' + url.split('/')[2].split('.')[0] + ':' + m[1].toLowerCase();
  return null;
}
