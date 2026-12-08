import { contentFromElement } from './element-source';
import { buildReadingPlan } from './reading-plan';

function article(html: string): HTMLElement {
  const root = document.createElement('article');
  root.setAttribute('lang', 'en');
  root.innerHTML = html;
  return root;
}

describe('Speedreader element source', () => {
  const root = article(`
    <nav><a href="/">Home</a></nav>
    <p id="intro">Before the <a href="/x">first</a> heading.<br>New line.</p>
    <h2 id="lists">Lists and tables</h2>
    <ul>
      <li>Outer item
        <ul><li id="nested">Nested item</li></ul>
      </li>
    </ul>
    <table><tr><th>Name</th><td>Value</td></tr></table>
    <button type="button">Share</button>
    <p aria-hidden="true">Decorative</p>
    <figure><img src="x.png" alt="ignored"><figcaption>A caption.</figcaption></figure>
    <blockquote><p>Quoted words.</p></blockquote>
    <pre>const x = 1;</pre>
    <div data-speed-reader-skip>Cookie banner</div>
  `);
  const { content, elements } = contentFromElement(root);
  const blocks = content.sections.flatMap((section) => section.blocks);

  it('reads every content block in document order without duplicates', () => {
    expect(blocks.map((block) => block.text)).toEqual([
      'Before the first heading. New line.',
      'Lists and tables',
      'Outer item',
      'Nested item',
      'Name',
      'Value',
      'A caption.',
      'Quoted words.',
      'const x = 1;',
    ]);
  });

  it('skips navigation, controls, hidden and opted-out content', () => {
    const text = blocks.map((block) => block.text).join(' ');
    for (const skipped of ['Home', 'Share', 'Decorative', 'Cookie banner']) {
      expect(text).not.toContain(skipped);
    }
  });

  it('keeps kinds, sections and existing ids as anchors', () => {
    expect(content.lang).toBe('en');
    expect(content.sections.map((section) => section.id)).toEqual(['speed-reader-start', 'lists']);
    expect(blocks.map((block) => block.kind)).toEqual([
      'paragraph',
      'heading',
      'list-item',
      'list-item',
      'table-cell',
      'table-cell',
      'paragraph',
      'quote',
      'code',
    ]);
    expect(blocks[0].id).toBe('intro');
    expect(elements.get('nested')?.textContent).toBe('Nested item');
  });

  it('leaves the source markup unchanged', () => {
    const before = root.innerHTML;
    contentFromElement(root);
    expect(root.innerHTML).toBe(before);
    expect(root.querySelector('[id^="speed-reader"]')).toBeNull();
  });

  it('feeds the same reading plan as any other source', () => {
    const plan = buildReadingPlan(content);
    expect(plan.sections.map((section) => section.heading)).toEqual([
      undefined,
      'Lists and tables',
    ]);
    expect(plan.tokens[0].text).toBe('Before');
  });
});
