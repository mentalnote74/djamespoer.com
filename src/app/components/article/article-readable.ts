import { readArticleContent } from '../../content/readable-article';
import type { ReadableBlock, ReadableContent } from '../speed-reader/engine/readable-content';

/**
 * Hands a Blognostisphere article to Speedreader.
 *
 * Reads the canonical article body through the shared content adapter
 * (SCRUM-301) and groups its segments into sections. Speedreader never sees
 * the article schema, and the article never imports Speedreader's engine.
 * Loaded only when a visitor opens the reader.
 */
export function articleReadableContent(body: string, document: Document): ReadableContent {
  const sections: { id: string; heading?: string; blocks: ReadableBlock[] }[] = [];
  let current: (typeof sections)[number] | undefined;

  for (const segment of readArticleContent(body, document)) {
    // Text before the first heading belongs to an opening section.
    const sectionId = segment.section?.anchor ?? 'article-start';
    if (current?.id !== sectionId) {
      current = { id: sectionId, heading: segment.section?.title, blocks: [] };
      sections.push(current);
    }
    // A heading's own segment carries its section's anchor.
    const isHeading = segment.anchor === segment.section?.anchor;
    current.blocks.push({
      id: segment.anchor,
      kind: isHeading ? 'heading' : 'paragraph',
      text: segment.text,
    });
  }

  return { lang: document.documentElement.lang || undefined, sections };
}
