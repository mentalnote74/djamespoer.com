import { getText, htmlToText, checkPage, pageId } from './common.mjs';
export async function list(arg) {
  const remote = (loc) => (loc || 'Remote') + ' (remote)';
  const { http, body } = await getText('https://weworkremotely.com/categories/' + arg + '.rss');
  const items = body.split('<item>').slice(1);
  const tag = (s, t) =>
    ((s.match(new RegExp('<' + t + '>([\\s\\S]*?)</' + t + '>')) || [])[1] || '')
      .replace(/<!\[CDATA\[|\]\]>/g, '')
      .trim();
  return {
    http,
    jobs: items.map((s) => {
      const [company, ...rest] = tag(s, 'title').split(': ');
      return {
        url: tag(s, 'link') || tag(s, 'guid'),
        company,
        title: rest.join(': ') || company,
        location: remote(tag(s, 'region')),
        updated: tag(s, 'pubDate') ? new Date(tag(s, 'pubDate')).toISOString() : null,
        text: htmlToText(tag(s, 'description').replace(/&lt;/g, '<').replace(/&gt;/g, '>')),
      };
    }),
  };
}
export const check = checkPage;
export const id = pageId;
