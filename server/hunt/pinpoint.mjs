import { getJson, htmlToText, placeLabel, checkPage } from './common.mjs';
export async function list(token) {
  const { http, data } = await getJson('https://' + token + '.pinpointhq.com/postings.json');
  return {
    http,
    jobs: (data?.data || []).map((j) => ({
      url: j.url,
      company: token,
      title: j.title,
      direct: true,
      updated: null,
      location: placeLabel(j.location?.name, j.workplace_type),
      pay: j.compensation_visible ? j.compensation : null,
      text: htmlToText(
        [j.description, j.key_responsibilities, j.skills_knowledge_expertise, j.benefits]
          .filter(Boolean)
          .join('\n'),
      ),
    })),
  };
}
export const check = checkPage;
export function id(url) {
  const match = url.match(/([\w-]+)\.pinpointhq\.com\/(?:[\w-]+\/)?postings\/([\w-]+)/i);
  return match ? 'pp:' + match[1] + ':' + match[2] : null;
}
