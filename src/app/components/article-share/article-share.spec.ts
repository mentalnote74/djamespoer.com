import { articleIds } from '../../content/campaign-path';
﻿import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { ArticleShare } from './article-share';
import { PublicAnalytics } from '../../services/public-analytics';

describe('article share campaign links', () => {
  it('encodes each intent once and tags the native and clipboard destinations', async () => {
    vi.useFakeTimers();
    try {
      const share = vi.fn().mockResolvedValue(undefined);
      const writeText = vi.fn().mockResolvedValue(undefined);
      const track = vi.fn();
      const document = Object.create(globalThis.document, {
        defaultView: { value: { navigator: { share, clipboard: { writeText } } } },
      });
      TestBed.configureTestingModule({
        imports: [ArticleShare],
        providers: [{ provide: PublicAnalytics, useValue: { track } }],
      });
      TestBed.overrideComponent(ArticleShare, {
        add: { providers: [{ provide: DOCUMENT, useValue: document }] },
      });
      const fixture = TestBed.createComponent(ArticleShare);
      fixture.componentRef.setInput('slug', 'flex');
      fixture.componentRef.setInput('title', 'Flex & friends');
      const component = fixture.componentInstance;
      const origin = 'https://djamespoer.com/blognostisphere/flex?campaign=c-s' + articleIds['flex'];
      const decoded = Object.fromEntries(
        component.links().map(({ network, href }) => {
          const params = new URL(href).searchParams;
          return [
            network,
            network === 'bluesky'
              ? params.get('text')
              : params.get(network === 'facebook' ? 'u' : 'url'),
          ];
        }),
      );
      expect(decoded).toEqual({
        linkedin: origin + '7k',
        x: origin + '9v',
        facebook: origin + '3j',
        bluesky: 'Flex & friends ' + origin + '6p',
      });
      await component.share();
      await component.copy();
      expect(share).toHaveBeenCalledWith({ title: 'Flex & friends', url: origin + 'c9' });
      expect(writeText).toHaveBeenCalledWith(origin + 'n7');
      writeText.mockRejectedValueOnce(new Error('Clipboard denied'));
      await component.copy();
      expect(component.status()).toContain(origin + 'n7');
      expect(track.mock.calls).toEqual([
        ['article_share', { location: 'page-content', network: 'native' }],
        ['article_share', { location: 'page-content', network: 'copy' }],
      ]);
    } finally {
      vi.useRealTimers();
    }
  });
});
