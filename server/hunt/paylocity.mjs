import { checkPage as check, getText } from './common.mjs';
export { check };
export function id(url) {
  const match = url.match(
    /^https:\/\/recruiting\.paylocity\.com\/recruiting\/jobs\/details\/(\d+)/i,
  );
  return match ? 'paylocity:' + match[1] : null;
}
export async function list(token) {
  if (!/^[\da-f-]{36}$/i.test(token)) return { http: 400, jobs: [] };
  const root = 'https://recruiting.paylocity.com/Recruiting/Jobs/';
  const { http, body } = await getText(root + 'All/' + token);
  if (http !== 200) return { http, jobs: [] };
  const data = JSON.parse(body.match(/window\.pageData\s*=\s*(\{.*\})/)[1]);
  return {
    http,
    jobs: data.Jobs.filter((j) => j.IsInternal === false && Number.isInteger(j.JobId)).map((j) => ({
      url: root + 'Details/' + j.JobId,
      title: j.JobTitle,
      location: j.LocationName,
      updated: j.PublishedDate,
    })),
  };
}
