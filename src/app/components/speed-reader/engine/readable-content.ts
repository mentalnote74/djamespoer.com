/**
 * The shape of content Speedreader can read.
 *
 * Speedreader never imports a content schema. Any source (the canonical
 * article adapter from SCRUM-301, a rendered element, plain text) is turned
 * into this structure first, and the engine only ever sees this structure.
 */

export type ReadableBlockKind =
  'heading' | 'paragraph' | 'list-item' | 'table-cell' | 'quote' | 'code';

export interface ReadableBlock {
  /** Stable id. For page sources it is the DOM anchor used by return-to-article. */
  readonly id: string;
  readonly kind: ReadableBlockKind;
  /** Plain text: no markup, entities decoded, link text kept, URLs dropped. */
  readonly text: string;
}

export interface ReadableSection {
  readonly id: string;
  /** Plain-text label for section navigation. */
  readonly heading?: string;
  /** Blocks in reading order. */
  readonly blocks: readonly ReadableBlock[];
}

export interface ReadableContent {
  /** BCP 47 language tag, used for grapheme segmentation. */
  readonly lang?: string;
  readonly sections: readonly ReadableSection[];
}

/** One blank line or more separates paragraphs in a plain-text source. */
const PARAGRAPH_BREAK = /\n\s*\n/;

/**
 * Reads a plain string as one section of paragraphs. Ids are positional
 * because plain text has no anchors to return to.
 */
export function contentFromText(text: string, lang?: string): ReadableContent {
  const blocks = text
    .split(PARAGRAPH_BREAK)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0)
    .map((paragraph, index): ReadableBlock => ({
      id: `paragraph-${index + 1}`,
      kind: 'paragraph',
      text: paragraph,
    }));

  return { lang, sections: [{ id: 'text', blocks }] };
}
