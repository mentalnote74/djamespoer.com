import { getJson, htmlToText, checkPage } from './common.mjs';
export async function list(token) {
  const { http, data } = await getJson(
    'https://api.smartrecruiters.com/v1/companies/' + token + '/postings?limit=100',
  );
  return {
    http,
    jobs: (data?.content || []).map((j) => ({
      url: 'https://jobs.smartrecruiters.com/' + token + '/' + j.id,
      company: j.company?.name,
      title: j.name,
      location:
        (j.location?.fullLocation ||
          [j.location?.city, j.location?.region, j.location?.country].filter(Boolean).join(', ')) +
        (j.location?.remote ? ' (remote)' : ''),
      updated: j.releasedDate,
    })),
  };
}
export async function check(url) {
  let m = url.match(/jobs\.smartrecruiters\.com\/([^/]+)\/(\d+)/);
  if (m) {
    const { http, data } = await getJson(
      'https://api.smartrecruiters.com/v1/companies/' + m[1] + '/postings/' + m[2],
    );
    if (http === 404 || http === 410 || (data && data.active === false)) return { open: 0, http };
    if (!data) return { open: null, http };
    const s = data.jobAd?.sections || {};
    return {
      open: 1,
      http,
      title: data.name,
      location:
        (data.location?.fullLocation ||
          [data.location?.city, data.location?.region, data.location?.country]
            .filter(Boolean)
            .join(', ')) + (data.location?.remote ? ' (remote)' : ''),
      posted: data.releasedDate,
      text: ['companyDescription', 'jobDescription', 'qualifications', 'additionalInformation']
        .map((k) => (s[k] ? (s[k].title || '') + '\n' + htmlToText(s[k].text || '') : ''))
        .join('\n'),
    };
  }
  return checkPage(url);
}
export function id(url) {
  let m = url.match(/smartrecruiters\.com\/[^/]+\/(\d+)/);
  if (m) return 'sr:' + m[1];
  return null;
}
