import { TestBed } from '@angular/core/testing';
import { ExternalLinks } from './external-links';

describe('ExternalLinks', () => {
  const click = (href: string, attrs: Record<string, string> = {}): HTMLAnchorElement => {
    const link = document.createElement('a');
    link.href = href;
    for (const [name, value] of Object.entries(attrs)) link.setAttribute(name, value);
    document.body.append(link);
    link.addEventListener('click', (event) => event.preventDefault());
    link.click();
    link.remove();
    return link;
  };

  beforeAll(() => TestBed.inject(ExternalLinks).start());

  it('opens off-site links in a new tab without the opener', () => {
    const link = click('https://github.com/mentalnote74/djamespoer.com', { rel: 'external' });
    expect(link.target).toBe('_blank');
    expect(link.rel.split(' ')).toEqual(expect.arrayContaining(['external', 'noopener']));
  });

  it('keeps on-site, absolute-site and non-web links in place', () => {
    expect(click('/about').target).toBe('');
    expect(click('https://djamespoer.com/resume').target).toBe('');
    expect(click('mailto:someone@example.com').target).toBe('');
  });
});
