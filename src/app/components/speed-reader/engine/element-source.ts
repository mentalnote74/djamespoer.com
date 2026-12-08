import type { ReadableBlock, ReadableBlockKind, ReadableContent } from './readable-content';

/**
 * Reads rendered semantic HTML into ReadableContent without changing it.
 *
 * Every visible text node in the root belongs to exactly one block, so
 * meaningful content is never silently dropped and never read twice.
 * Navigation, controls and anything marked hidden are skipped. Images are
 * represented by their captions, as they are for sighted readers.
 */

/** Elements that each start their own block, and the kind they read as. */
const BLOCK_KINDS: Readonly<Record<string, ReadableBlockKind>> = {
  H1: 'heading',
  H2: 'heading',
  H3: 'heading',
  H4: 'heading',
  H5: 'heading',
  H6: 'heading',
  P: 'paragraph',
  FIGCAPTION: 'paragraph',
  LI: 'list-item',
  DT: 'list-item',
  DD: 'list-item',
  TH: 'table-cell',
  TD: 'table-cell',
  CAPTION: 'paragraph',
  BLOCKQUOTE: 'quote',
  PRE: 'code',
};

/** Content that is not part of the article's reading flow. */
const SKIPPED =
  'nav, button, form, input, select, textarea, script, style, template, noscript, svg, ' +
  '[hidden], [aria-hidden="true"], [inert], [data-speed-reader-skip]';

/** Phrasing elements that never own a block on their own. */
const INLINE_TAGS = new Set([
  'A',
  'ABBR',
  'B',
  'BDI',
  'BDO',
  'CITE',
  'CODE',
  'DATA',
  'DFN',
  'EM',
  'I',
  'KBD',
  'MARK',
  'Q',
  'S',
  'SAMP',
  'SMALL',
  'SPAN',
  'STRONG',
  'SUB',
  'SUP',
  'TIME',
  'U',
  'VAR',
  'WBR',
]);

export interface ElementSource {
  readonly content: ReadableContent;
  /** The element each block was read from, for return-to-article. */
  readonly elements: ReadonlyMap<string, Element>;
}

export function contentFromElement(root: Element, idPrefix = 'speed-reader'): ElementSource {
  const groups = collectTextGroups(root);
  const elements = new Map<string, Element>();
  const sections: { id: string; heading?: string; blocks: ReadableBlock[] }[] = [];
  let generated = 0;

  const uniqueId = (owner: Element): string => {
    if (owner.id && !elements.has(owner.id)) return owner.id;
    generated += 1;
    return `${idPrefix}-${generated}`;
  };

  for (const group of groups) {
    const text = collapseWhitespace(group.text);
    if (!text) continue;

    const kind = blockKind(group.owner);
    const id = uniqueId(group.owner);
    elements.set(id, group.owner);

    // A heading opens a new section; anything before the first heading
    // lives in an opening section of its own.
    if (kind === 'heading') sections.push({ id, heading: text, blocks: [] });
    else if (sections.length === 0) sections.push({ id: `${idPrefix}-start`, blocks: [] });

    sections[sections.length - 1].blocks.push({ id, kind, text });
  }

  const lang = root.closest('[lang]')?.getAttribute('lang') ?? undefined;
  return { content: { lang, sections }, elements };
}

interface TextGroup {
  owner: Element;
  text: string;
}

/** Walks text in document order, grouping consecutive text by owning block. */
function collectTextGroups(root: Element): TextGroup[] {
  const document = root.ownerDocument;
  const show = 0x1 | 0x4; // NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT
  const walker = document.createTreeWalker(root, show, {
    acceptNode: (node) =>
      node.nodeType === 1 && (node as Element).matches(SKIPPED)
        ? 2 // NodeFilter.FILTER_REJECT skips the whole subtree
        : 1, // NodeFilter.FILTER_ACCEPT
  });

  const groups: TextGroup[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const isBreak = node.nodeType === 1 && (node as Element).tagName === 'BR';
    if (node.nodeType !== 3 && !isBreak) continue;

    const owner = blockOwner(node, root);
    const text = isBreak ? ' ' : (node.nodeValue ?? '');
    const last = groups[groups.length - 1];
    if (last?.owner === owner) last.text += text;
    else groups.push({ owner, text });
  }
  return groups;
}

/** The nearest block element above a node, or its nearest non-inline parent. */
function blockOwner(node: Node, root: Element): Element {
  let fallback: Element | null = null;
  for (let element = node.parentElement; element; element = element.parentElement) {
    if (element.tagName in BLOCK_KINDS) return element;
    if (!fallback && !INLINE_TAGS.has(element.tagName)) fallback = element;
    if (element === root) break;
  }
  return fallback ?? root;
}

function blockKind(owner: Element): ReadableBlockKind {
  const kind = BLOCK_KINDS[owner.tagName] ?? 'paragraph';
  if (kind === 'paragraph' && owner.closest('blockquote')) return 'quote';
  return kind;
}

function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}
