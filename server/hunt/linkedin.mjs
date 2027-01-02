import { getText, htmlToText, checkPage } from './common.mjs';
export async function list(arg) {
  // LinkedIn's public (signed-out) job search: remote, United States, last 24 hours.
  const jobs = [];
  let http = 0;
  for (let start = 0; start < 100; start += 25) {
    const r = await getText(
      'https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=' +
        encodeURIComponent(arg) +
        '&location=United%20States&f_TPR=r86400&f_WT=2&start=' +
        start,
    );
    http = r.http;
    if (!r.body) break;
    const cards = r.body.split('<li>').slice(1);
    if (!cards.length) break;
    for (const c of cards) {
      const url =
        (c.match(/href="(https:\/\/[^"]*linkedin\.com\/jobs\/view\/[^"?]+)/) || [])[1] || '';
      if (!url) continue;
      const pick = (re) => htmlToText((c.match(re) || [])[1] || '');
      jobs.push({
        url,
        company: pick(/base-search-card__subtitle[^>]*>([\s\S]*?)<\/h4>/),
        title: pick(/base-search-card__title[^>]*>([\s\S]*?)<\/h3>/),
        location: pick(/job-search-card__location[^>]*>([\s\S]*?)<\/span>/),
        updated: (c.match(/datetime="([^"]+)"/) || [])[1] || null,
      });
    }
  }
  return { http, jobs };
}
export async function check(url) {
  let m = url.match(/linkedin\.com\/jobs\/view\/(?:[^/?#]*-)?(\d{6,})/);
  if (m) {
    const { http, body } = await getText(
      'https://www.linkedin.com/jobs-guest/jobs/api/jobPosting/' + m[1],
    );
    if (http === 404 || http === 410) return { open: 0, http };
    if (!body) return { open: null, http };
    if (/no longer accepting applications/i.test(body)) return { open: 0, http };
    const pick = (re) => htmlToText((body.match(re) || [])[1] || '');
    const company = pick(/topcard__org-name-link[^>]*>([\s\S]*?)<\/a>/);
    return {
      open: 1,
      http,
      title: pick(/topcard__title[^>]*>([\s\S]*?)<\/h2>/),
      company,
      location: pick(/topcard__flavor--bullet[^>]*>([\s\S]*?)<\/span>/),
      posted: null,
      text: htmlToText(
        (body.match(/show-more-less-html__markup[^>]*>([\s\S]*?)<\/div>/) || [])[1] || '',
      ),
    };
  }
  return checkPage(url);
}
export function id(url) {
  let m = url.match(/linkedin\.com\/jobs\/view\/(?:[^/?#]*-)?(\d{6,})/);
  if (m) return 'li:' + m[1];
  return null;
}
