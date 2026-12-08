import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { validateArticle } from '../../content/articles/schema.mts';
import {
  ARTICLES,
  publicPageForPath,
  structuredDataForPage,
} from '../../src/app/content/public-pages.ts';
import { readArticleContent } from '../../src/app/content/readable-article.ts';
import {
  articleRevision,
  generateArticles,
  isStaleTranslation,
  renderElement,
  toSummary,
} from './generate-canonical.mjs';

const flex = JSON.parse(
  await readFile(new URL('../../content/articles/flex.json', import.meta.url), 'utf8'),
);

test('canonical source is valid and checked-in outputs are current', async () => {
  await generateArticles(true);
  for (const summary of ARTICLES) {
    const article = JSON.parse(
      await readFile(
        new URL('../../content/articles/' + summary.slug + '.json', import.meta.url),
        'utf8',
      ),
    );
    validateArticle(article);
    assert.deepEqual(summary, JSON.parse(JSON.stringify(toSummary(article))));
    const page = publicPageForPath('/blognostisphere/' + summary.slug);
    assert.equal(page.article, summary);
    const graph = structuredDataForPage(page)['@graph'];
    assert.equal(graph[0].alternateName, article.author);
    const posting = graph.find((node) => node.mainEntity?.['@type'] === 'BlogPosting').mainEntity;
    assert.equal(posting.headline, article.title);
    assert.equal(posting.dateModified, article.modifiedDate);
  }
});

test('a readable article retains table cells, section boundaries and links through the same output', () => {
  const body = flex.blocks.map(renderElement).join('\n');
  const document = new JSDOM('').window.document;
  const fragment = JSDOM.fragment(body);
  const segments = readArticleContent(body, document);
  assert.equal(
    fragment.querySelector('table caption').textContent,
    'Thingamajob Lighthouse results',
  );
  const table = fragment.querySelector('table');
  assert(
    segments.some((item) => item.anchor === table.id && item.text === 'Agentic Browsing 4/4 4/4'),
  );
  const heading = fragment.querySelector('h2');
  const section = segments.find((item) => item.anchor === heading.id);
  assert.deepEqual(section.section, { title: heading.textContent, anchor: heading.id, level: 2 });
  assert(segments.some((item) => item.section === section.section && item.anchor !== heading.id));
  assert(segments.every((item) => document.getElementById(item.anchor) === null));
  assert(segments.every((item) => fragment.querySelector('#' + item.anchor)));
  assert.equal(segments[0].text, fragment.querySelector('p').textContent);
});

test('readable output keeps nested list sequence, Unicode, captions, link labels and image alt', () => {
  const document = new JSDOM('').window.document;
  const fixture =
    '<ol id="list"><li>First <a href="/about">Résumé</a><ul><li>Nested</li></ul>Last.</li></ol>' +
    '<figure id="image"><img src="/example.webp" alt="An em dash —"><figcaption>Caption</figcaption></figure>';
  assert.deepEqual(
    readArticleContent(fixture, document).map(({ text }) => text),
    ['First Résumé', 'Nested', 'Last.', 'An em dash —', 'Caption'],
  );
});

test('schema rejects unsafe links, duplicate anchors and reordered locale blocks count as stale', () => {
  const duplicate = structuredClone(flex);
  duplicate.blocks[1].id = duplicate.blocks[0].id;
  assert.throws(() => validateArticle(duplicate), /blocks.1.id/);
  const unsafe = structuredClone(flex);
  unsafe.blocks[0].children = [{ tag: 'a', attributes: { href: 'javascript:alert(1)' } }];
  assert.throws(() => validateArticle(unsafe), /link/);
  const translated = {
    ...structuredClone(flex),
    locale: 'ar',
    dir: 'rtl',
    translationOf: {
      articleId: flex.articleId,
      locale: 'en',
      sourceRevision: articleRevision(flex),
    },
  };
  validateArticle(translated);
  assert.equal(isStaleTranslation(translated, flex), false);
  assert.equal(isStaleTranslation(translated, { ...flex, title: 'Changed original' }), true);
  translated.blocks.reverse();
  assert.equal(isStaleTranslation(translated, flex), true);
});
