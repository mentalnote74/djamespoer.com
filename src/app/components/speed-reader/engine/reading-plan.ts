import type { ReadableBlock, ReadableBlockKind, ReadableContent } from './readable-content';

/**
 * Turns ReadableContent into an immutable reading plan: every token with its
 * focal letter and timing weight already worked out, so playback does no text
 * work at all. Built once per reading session.
 *
 * Timing weights are measured in "words": the plan is normalized so the
 * weights add up to the word count. At any speed, the plan's duration is
 * exactly words ÷ WPM, which keeps the shown estimate honest.
 */

export interface ReaderToken {
  /** The exact source characters shown for this token. */
  readonly text: string;
  /** The token split around its focal letter, for fixed-position display. */
  readonly before: string;
  readonly focal: string;
  readonly after: string;
  /** True when a long word was split and continues in the next token. */
  readonly joinsNext: boolean;
  /** Display time in words, after normalization. */
  readonly weight: number;
  readonly blockIndex: number;
  /** First token of a sentence (or of a block). */
  readonly sentenceStart: boolean;
}

export interface ReaderBlockMark {
  readonly id: string;
  readonly kind: ReadableBlockKind;
  readonly sectionIndex: number;
  readonly firstToken: number;
}

export interface ReaderSectionMark {
  readonly id: string;
  readonly heading?: string;
  readonly firstToken: number;
}

export interface ReadingPlan {
  readonly tokens: readonly ReaderToken[];
  readonly blocks: readonly ReaderBlockMark[];
  /** Only sections that contain at least one token. */
  readonly sections: readonly ReaderSectionMark[];
  readonly wordCount: number;
  /** starts[i] is the weight before token i; starts[tokens.length] is the total. */
  readonly starts: Float64Array;
  readonly sentenceStarts: Int32Array;
}

/** Longer words are split so the eye never has to scan inside one token. */
export const MAX_TOKEN_GRAPHEMES = 13;
/** Target size for the pieces of a split word. */
const SPLIT_PIECE_GRAPHEMES = 10;

/** Extra time per letter beyond this length, in words. */
const LONG_WORD_FROM = 6;
const LONG_WORD_EXTRA = 0.04;
/** Pauses after punctuation, in words. */
const SENTENCE_PAUSE = 1;
const CLAUSE_PAUSE = 0.5;
/** Code is read more slowly than prose. */
const CODE_EXTRA = 0.3;
/** Pauses after the last token of each kind of block, in words. */
const BLOCK_PAUSE: Readonly<Record<ReadableBlockKind, number>> = {
  heading: 1.5,
  paragraph: 1,
  quote: 1,
  code: 1,
  'list-item': 0.6,
  'table-cell': 0.4,
};

const SENTENCE_END = /[.!?…‼⁇⁈⁉。！？]$/u;
const CLAUSE_END = /[,;:–—、，；：]$/u;
/** Closing quotes and brackets that may follow the punctuation that matters. */
const TRAILING_CLOSERS = /[)\]}"'”’»›]+$/u;
const LETTER_OR_NUMBER = /[\p{L}\p{N}]/u;
const SPLIT_AFTER = /[-‐–—/]$/u;

export function buildReadingPlan(content: ReadableContent): ReadingPlan {
  const graphemes = graphemeSplitter(content.lang);
  const tokens: ReaderToken[] = [];
  const rawWeights: number[] = [];
  const blocks: ReaderBlockMark[] = [];
  const sections: ReaderSectionMark[] = [];
  let wordCount = 0;

  for (const section of content.sections) {
    const sectionStart = tokens.length;
    const sectionIndex = sections.length;

    for (const block of readingBlocks(section.heading, section.id, section.blocks)) {
      const words = block.text.split(/\s+/).filter((word) => word.length > 0);
      if (words.length === 0) continue;

      const blockIndex = blocks.length;
      blocks.push({ id: block.id, kind: block.kind, sectionIndex, firstToken: tokens.length });
      wordCount += words.length;

      words.forEach((word, wordIndex) => {
        const pieces = splitLongWord(graphemes(word));
        const lastWordOfBlock = wordIndex === words.length - 1;

        pieces.forEach((piece, pieceIndex) => {
          const joinsNext = pieceIndex < pieces.length - 1;
          const text = piece.join('');
          const previous = tokens[tokens.length - 1];
          const sentenceStart =
            tokens.length === blocks[blockIndex].firstToken ||
            (!previous.joinsNext && endsSentence(previous.text));

          tokens.push({
            text,
            ...splitAtFocus(piece),
            joinsNext,
            weight: 0, // normalized below, once the total is known
            blockIndex,
            sentenceStart,
          });
          rawWeights.push(
            rawWeight(piece, text, joinsNext, block.kind, lastWordOfBlock && !joinsNext),
          );
        });
      });
    }

    if (tokens.length > sectionStart) {
      sections.push({ id: section.id, heading: section.heading, firstToken: sectionStart });
    }
  }

  return finishPlan(tokens, rawWeights, blocks, sections, wordCount);
}

/** Total plan duration at a given speed. */
export function planDurationMs(plan: ReadingPlan, wordsPerMinute: number): number {
  return (plan.starts[plan.tokens.length] * 60_000) / wordsPerMinute;
}

/** The index of the sentence start at or before a token. */
export function sentenceStartAt(plan: ReadingPlan, tokenIndex: number): number {
  const starts = plan.sentenceStarts;
  let low = 0;
  let high = starts.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (starts[middle] <= tokenIndex) low = middle;
    else high = middle - 1;
  }
  return starts[low] ?? 0;
}

/** The index of the first sentence start after a token, or -1 in the last sentence. */
export function nextSentenceStartAfter(plan: ReadingPlan, tokenIndex: number): number {
  const starts = plan.sentenceStarts;
  let low = 0;
  let high = starts.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (starts[middle] <= tokenIndex) low = middle + 1;
    else high = middle;
  }
  return low < starts.length ? starts[low] : -1;
}

/** The text of the sentence containing a token, for paused context. */
export function sentenceText(plan: ReadingPlan, tokenIndex: number): string {
  const start = sentenceStartAt(plan, tokenIndex);
  let text = '';
  for (let index = start; index < plan.tokens.length; index += 1) {
    const token = plan.tokens[index];
    if (index > start && token.sentenceStart) break;
    text += token.text + (token.joinsNext ? '' : ' ');
  }
  return text.trim();
}

/** The section containing a token. */
export function sectionIndexAt(plan: ReadingPlan, tokenIndex: number): number {
  const token = plan.tokens[tokenIndex];
  return token ? plan.blocks[token.blockIndex].sectionIndex : 0;
}

/**
 * A section heading is read as part of its section unless a heading block
 * already carries it, so it is never omitted and never read twice.
 */
function readingBlocks(
  heading: string | undefined,
  sectionId: string,
  blocks: readonly ReadableBlock[],
): readonly ReadableBlock[] {
  const hasHeadingBlock = blocks.some((block) => block.kind === 'heading');
  if (!heading || hasHeadingBlock) return blocks;
  return [{ id: sectionId, kind: 'heading', text: heading }, ...blocks];
}

/**
 * Splits a word longer than MAX_TOKEN_GRAPHEMES, at its own hyphens and
 * slashes first, then into even pieces. Pieces always rejoin to the word.
 */
function splitLongWord(word: string[]): string[][] {
  if (word.length <= MAX_TOKEN_GRAPHEMES) return [word];

  const parts: string[][] = [[]];
  for (const grapheme of word) {
    parts[parts.length - 1].push(grapheme);
    if (SPLIT_AFTER.test(grapheme)) parts.push([]);
  }
  if (parts[parts.length - 1].length === 0) parts.pop();

  return parts.flatMap((part) => {
    if (part.length <= MAX_TOKEN_GRAPHEMES) return [part];
    const count = Math.ceil(part.length / SPLIT_PIECE_GRAPHEMES);
    const size = Math.ceil(part.length / count);
    const pieces: string[][] = [];
    for (let start = 0; start < part.length; start += size) {
      pieces.push(part.slice(start, start + size));
    }
    return pieces;
  });
}

/**
 * The optimal recognition point: a little left of center, counted on the
 * letters and numbers only, so leading quotes or brackets don't shift it.
 */
function splitAtFocus(piece: string[]): { before: string; focal: string; after: string } {
  const first = piece.findIndex((grapheme) => LETTER_OR_NUMBER.test(grapheme));
  let focus = 0;
  if (first >= 0) {
    let last = first;
    for (let index = piece.length - 1; index > first; index -= 1) {
      if (LETTER_OR_NUMBER.test(piece[index])) {
        last = index;
        break;
      }
    }
    focus = Math.min(first + focusOffset(last - first + 1), last);
  }
  return {
    before: piece.slice(0, focus).join(''),
    focal: piece[focus] ?? '',
    after: piece.slice(focus + 1).join(''),
  };
}

function focusOffset(length: number): number {
  if (length <= 1) return 0;
  if (length <= 5) return 1;
  if (length <= 9) return 2;
  if (length <= 13) return 3;
  return 4;
}

function rawWeight(
  piece: string[],
  text: string,
  joinsNext: boolean,
  kind: ReadableBlockKind,
  endsBlock: boolean,
): number {
  let weight = 1 + Math.max(0, piece.length - LONG_WORD_FROM) * LONG_WORD_EXTRA;
  if (kind === 'code') weight += CODE_EXTRA;
  if (joinsNext) return weight;

  const punctuation = endsSentence(text) ? SENTENCE_PAUSE : endsClause(text) ? CLAUSE_PAUSE : 0;
  const blockPause = endsBlock ? BLOCK_PAUSE[kind] : 0;
  return weight + Math.max(punctuation, blockPause);
}

function endsSentence(text: string): boolean {
  return SENTENCE_END.test(text.replace(TRAILING_CLOSERS, ''));
}

function endsClause(text: string): boolean {
  return CLAUSE_END.test(text.replace(TRAILING_CLOSERS, ''));
}

function finishPlan(
  tokens: ReaderToken[],
  rawWeights: number[],
  blocks: ReaderBlockMark[],
  sections: ReaderSectionMark[],
  wordCount: number,
): ReadingPlan {
  const rawTotal = rawWeights.reduce((sum, weight) => sum + weight, 0);
  const scale = rawTotal > 0 ? wordCount / rawTotal : 0;
  const starts = new Float64Array(tokens.length + 1);
  const sentenceStarts: number[] = [];

  const normalized = tokens.map((token, index): ReaderToken => {
    const weight = rawWeights[index] * scale;
    starts[index + 1] = starts[index] + weight;
    if (token.sentenceStart) sentenceStarts.push(index);
    return { ...token, weight };
  });

  return {
    tokens: normalized,
    blocks,
    sections,
    wordCount,
    starts,
    sentenceStarts: Int32Array.from(sentenceStarts),
  };
}

/** Splits text into user-perceived characters, so emoji and accents stay whole. */
function graphemeSplitter(lang: string | undefined): (text: string) => string[] {
  if (typeof Intl === 'undefined' || typeof Intl.Segmenter !== 'function') {
    return (text) => Array.from(text);
  }
  const segmenter = new Intl.Segmenter(lang, { granularity: 'grapheme' });
  return (text) => Array.from(segmenter.segment(text), (part) => part.segment);
}
