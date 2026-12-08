import { buildReadingPlan } from '../speed-reader/engine/reading-plan';
import { articleReadableContent } from './article-readable';

const BODY = [
  '<p id="article-block-001">Opening line before any heading.</p>',
  '<h2 id="article-block-002">First section</h2>',
  '<p id="article-block-003">Body with a <a href="/x">link</a>.</p>',
  '<ul id="article-block-004"><li>One item</li><li>Two item</li></ul>',
  '<h2 id="article-block-005">Second section</h2>',
  '<p id="article-block-006">Last words.</p>',
].join('\n');

describe('Blognostisphere article to Speedreader', () => {
  const content = articleReadableContent(BODY, document);

  it('groups the canonical segments into sections, in order', () => {
    expect(content.sections.map((section) => [section.id, section.heading])).toEqual([
      ['article-start', undefined],
      ['article-block-002', 'First section'],
      ['article-block-005', 'Second section'],
    ]);
  });

  it('keeps block anchors and marks each heading once', () => {
    const blocks = content.sections.flatMap((section) => section.blocks);
    expect(blocks.map((block) => [block.id, block.kind, block.text])).toEqual([
      ['article-block-001', 'paragraph', 'Opening line before any heading.'],
      ['article-block-002', 'heading', 'First section'],
      ['article-block-003', 'paragraph', 'Body with a link.'],
      ['article-block-004', 'paragraph', 'One item'],
      ['article-block-004', 'paragraph', 'Two item'],
      ['article-block-005', 'heading', 'Second section'],
      ['article-block-006', 'paragraph', 'Last words.'],
    ]);
  });

  it('reads each heading once in the reading plan', () => {
    const plan = buildReadingPlan(content);
    const words = plan.tokens.map((token) => token.text);
    expect(words.filter((word) => word === 'First')).toHaveLength(1);
    expect(plan.sections.map((section) => section.heading)).toEqual([
      undefined,
      'First section',
      'Second section',
    ]);
  });
});
