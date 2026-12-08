export interface ReadableArticleSection {
  title: string;
  anchor: string;
  level: number;
}

export interface ReadableArticleSegment {
  text: string;
  anchor: string;
  section: ReadableArticleSection | null;
}

const segmentTags = new Set(['p', 'li', 'tr', 'caption', 'figcaption', 'pre']);

/** Read the canonical HTML projection on demand; the live article DOM stays untouched. */
export function readArticleContent(body: string, document: Document): ReadableArticleSegment[] {
  const source = document.createElement('template');
  source.innerHTML = body;
  const result: ReadableArticleSegment[] = [];
  let section: ReadableArticleSection | null = null;

  for (const block of Array.from(source.content.children)) {
    const anchor = block.id;
    if (!anchor) continue;
    let buffer = '';
    const flush = () => {
      const text = buffer.replace(/\s+/g, ' ').trim();
      if (text) result.push({ text, anchor, section });
      buffer = '';
    };
    const visit = (node: Node) => {
      if (node.nodeType === 3) {
        buffer += node.nodeValue ?? '';
        return;
      }
      if (node.nodeType !== 1) return;
      const element = node as Element;
      const tag = element.localName;
      if (tag === 'img') {
        const alt = element.getAttribute('alt');
        if (alt) buffer += ' ' + alt + ' ';
        return;
      }
      if (tag === 'br') {
        buffer += ' ';
        return;
      }
      const boundary = segmentTags.has(tag);
      if (boundary) flush();
      element.childNodes.forEach(visit);
      if (tag === 'th' || tag === 'td') buffer += ' ';
      if (boundary) flush();
    };

    const heading = /^h([2-6])$/.exec(block.localName);
    if (heading) {
      visit(block);
      section = { title: buffer.replace(/\s+/g, ' ').trim(), anchor, level: Number(heading[1]) };
    } else {
      visit(block);
    }
    flush();
  }

  return result;
}
