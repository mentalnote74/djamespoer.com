import { expect, it } from 'vitest';
import { analyticsCampaign } from './campaign-path';

it('keeps only approved recruiter tags and attributes clean and tagged links by path', () => {
  const code = 'agy-' + 'a'.repeat(32);
  const clean = new URL('https://djamespoer.com/recruiters/' + code);
  const tags = '?utm_source=recruiter&utm_medium=email&utm_campaign=agency';
  const content = 'utm_content=' + code;
  expect(analyticsCampaign(clean)).toBe('?' + content);
  expect(analyticsCampaign(new URL(tags + '&' + content, clean))).toBe(tags + '&' + content);
  const spoofed = '?utm_source=unknown&utm_medium=email&utm_campaign=other&utm_content=fake&utm_term=extra';
  expect(analyticsCampaign(new URL(spoofed, clean))).toBe('?utm_medium=email&' + content);
});
