import { readFile, access } from 'node:fs/promises';
import { isCampaignId } from '../../src/app/content/campaign-path.ts';

const read = async (file) => JSON.parse(await readFile(new URL(file, import.meta.url), 'utf8'));
const text = (value) => typeof value === 'string' && value.trim() !== '';
const pageLink = (value) => text(value) && /^\/(?![\/\\])[^\\\s]*$/.test(value);
const labelAndLink = (link, validHref = pageLink) =>
  link && text(link.label) && validHref(link.href);
const inline = (node) =>
  typeof node === 'string' ||
  (node &&
    Array.isArray(node.children) &&
    node.children.length > 0 &&
    node.children.every(text) &&
    (node.tag === 'strong' || (node.tag === 'a' && pageLink(node.href))));
const inlines = (children) =>
  Array.isArray(children) && children.length > 0 && children.every(inline);

async function validate(page, name) {
  const reject = (field) => {
    throw new Error(name + ': invalid ' + field);
  };
  if (
    page?.schemaVersion !== 1 ||
    page.pageId !== 'home' ||
    page.locale !== 'en' ||
    page.dir !== 'ltr'
  ) {
    reject('page identity');
  }
  const { intro, blocks, footerLinks } = page;
  if (
    !intro ||
    ![intro.title, intro.subtitle, page.workHeading, page.evidenceHeading].every(text) ||
    !inlines(intro.children)
  )
    reject('intro or headings');

  if (
    !Array.isArray(intro.actions) ||
    intro.actions.length !== 3 ||
    !intro.actions.every(
      (action, index) =>
        action?.id === ['work', 'resume', 'contact'][index] &&
        labelAndLink(
          action,
          index === 2 ? (href) => /^mailto:[^\s@]+@[^\s@]+$/.test(href) : pageLink,
        ),
    )
  )
    reject('intro actions');

  if (intro.portrait !== null) {
    const { src, width, height, alt } = intro.portrait ?? {};
    if (
      !text(src) ||
      !/^\/assets\/[a-z0-9/._-]+\.(avif|webp|png|jpe?g)$/i.test(src) ||
      src.split('/').includes('..') ||
      ![width, height].every((size) => Number.isSafeInteger(size) && size > 0) ||
      !text(alt)
    )
      reject('portrait');
    await access(new URL('../../public' + src, import.meta.url));
  }
  if (
    !Array.isArray(blocks) ||
    !blocks.length ||
    !blocks.every(
      (block) =>
        block &&
        /^[a-z][a-z0-9-]*$/.test(block.id) &&
        ['h3', 'p'].includes(block.tag) &&
        inlines(block.children),
    ) ||
    new Set(blocks.map(({ id }) => id)).size !== blocks.length
  )
    reject('evidence blocks');
  if (!Array.isArray(footerLinks) || !footerLinks.every((link) => labelAndLink(link))) {
    reject('footer links');
  }
}

await validate(await read('../../content/pages/home.json'), 'home.json');
const campaigns = await read('../../content/pages/home-campaigns.json');
if (!campaigns || typeof campaigns !== 'object' || Array.isArray(campaigns)) {
  throw new Error('Expected an object keyed by published homepage campaign ID.');
}
for (const [id, page] of Object.entries(campaigns)) {
  if (!isCampaignId(id)) throw new Error('Invalid published homepage campaign ID: ' + id);
  await validate(page, id);
}
console.log('Homepage JSON and published campaign catalogue validated.');
