import { contentFromText, type ReadableContent } from './readable-content';
import {
  MAX_TOKEN_GRAPHEMES,
  buildReadingPlan,
  planDurationMs,
  sentenceStartAt,
  sentenceText,
  type ReadingPlan,
} from './reading-plan';

/** Rebuilds the text the reader shows, to prove nothing is lost or repeated. */
function readBack(plan: ReadingPlan): string {
  return plan.tokens
    .map((token) => token.text + (token.joinsNext ? '' : ' '))
    .join('')
    .trim();
}

const ARTICLE: ReadableContent = {
  lang: 'en',
  sections: [
    {
      id: 'opening',
      heading: 'Why speed matters',
      blocks: [
        {
          id: 'p1',
          kind: 'paragraph',
          text: 'Reading is “work.” Readers skim, pause, and return.',
        },
        {
          id: 'p2',
          kind: 'paragraph',
          text: 'Internationalization is a state-of-the-art-engineering-practice!',
        },
      ],
    },
    {
      id: 'details',
      heading: 'Details',
      blocks: [
        { id: 'details', kind: 'heading', text: 'Details' },
        { id: 'li1', kind: 'list-item', text: 'Café crème' },
        { id: 'li2', kind: 'list-item', text: 'Family 👨‍👩‍👧 emoji' },
        { id: 'td1', kind: 'table-cell', text: 'Cell one' },
        { id: 'code1', kind: 'code', text: 'npm run build' },
      ],
    },
    { id: 'empty', heading: '', blocks: [{ id: 'blank', kind: 'paragraph', text: '   ' }] },
  ],
};

describe('Speedreader reading plan', () => {
  const plan = buildReadingPlan(ARTICLE);

  it('reads every word once, in order, including a missing section heading', () => {
    expect(readBack(plan)).toBe(
      'Why speed matters Reading is “work.” Readers skim, pause, and return. ' +
        'Internationalization is a state-of-the-art-engineering-practice! ' +
        'Details Café crème Family 👨‍👩‍👧 emoji Cell one npm run build',
    );
  });

  it('does not read a heading twice when a heading block carries it', () => {
    expect(readBack(plan).match(/Details/g)).toHaveLength(1);
  });

  it('keeps only sections that have words, with their first token', () => {
    expect(plan.sections.map((section) => section.id)).toEqual(['opening', 'details']);
    expect(plan.tokens[plan.sections[1].firstToken].text).toBe('Details');
  });

  it('splits long words into short pieces that rejoin exactly', () => {
    const pieces = plan.tokens.filter((token) => token.text.length > 0);
    expect(pieces.every((token) => [...token.text].length <= MAX_TOKEN_GRAPHEMES)).toBe(true);

    const start = plan.tokens.findIndex((token) => token.text.startsWith('Internatio'));
    expect(plan.tokens[start].joinsNext).toBe(true);
    expect(plan.tokens[start].text + plan.tokens[start + 1].text).toBe('Internationalization');

    // Hyphenated compounds break at their own hyphens.
    expect(plan.tokens.some((token) => token.text === 'state-')).toBe(true);
  });

  it('keeps a grapheme cluster whole and marks the focal letter', () => {
    const family = plan.tokens.find((token) => token.text === '👨‍👩‍👧');
    expect(family).toBeDefined();
    expect(family?.focal).toBe('👨‍👩‍👧');

    const reading = plan.tokens.find((token) => token.text === 'Reading');
    expect([reading?.before, reading?.focal, reading?.after]).toEqual(['Re', 'a', 'ding']);

    // Leading punctuation does not shift the focal letter.
    const quoted = plan.tokens.find((token) => token.text === '“work.”');
    expect([quoted?.before, quoted?.focal]).toEqual(['“w', 'o']);
  });

  it('pauses longer after sentences than clauses, and after blocks', () => {
    const weight = (text: string) => plan.tokens.find((token) => token.text === text)?.weight ?? 0;
    expect(weight('return.')).toBeGreaterThan(weight('skim,'));
    expect(weight('skim,')).toBeGreaterThan(weight('is'));
    expect(weight('crème')).toBeGreaterThan(weight('Café'));
  });

  it('normalizes timing so the duration is words divided by speed', () => {
    const total = plan.starts[plan.tokens.length];
    expect(total).toBeCloseTo(plan.wordCount, 9);
    expect(planDurationMs(plan, 250)).toBeCloseTo((plan.wordCount / 250) * 60_000, 6);
  });

  it('finds sentence starts and sentence text for paused context', () => {
    const skim = plan.tokens.findIndex((token) => token.text === 'skim,');
    expect(plan.tokens[sentenceStartAt(plan, skim)].text).toBe('Readers');
    expect(sentenceText(plan, skim)).toBe('Readers skim, pause, and return.');
  });

  it('reads plain text as a second source with no anchors', () => {
    const text = buildReadingPlan(contentFromText('One two.\n\nThree four five.'));
    expect(readBack(text)).toBe('One two. Three four five.');
    expect(text.blocks.map((block) => block.id)).toEqual(['paragraph-1', 'paragraph-2']);
  });

  it('builds an empty plan from empty content', () => {
    const empty = buildReadingPlan({ sections: [] });
    expect(empty.tokens).toHaveLength(0);
    expect(planDurationMs(empty, 250)).toBe(0);
  });
});
