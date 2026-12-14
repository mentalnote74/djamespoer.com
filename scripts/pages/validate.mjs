import { access, readFile, readdir } from 'node:fs/promises';
import { isCampaignId, publishedHomepageCampaigns } from '../../src/app/content/campaign-path.ts';

const root = new URL('../../content/pages/', import.meta.url);
const read = async (file) => JSON.parse(await readFile(new URL(file, root), 'utf8'));
const text = (value) => typeof value === 'string' && value.trim() !== '';
const slug = /^[a-z][a-z0-9-]*$/;
const allowedTags = new Set(
  'section div article h2 h3 p strong em code ul ol li table thead tbody tr th td nav a'.split(' '),
);
const icons = ['arrow', 'file', 'mail'];
const safeLink = (value) =>
  text(value) &&
  /^(?:\/(?![\/\\])[^\\\s]*|#[a-z][a-z0-9-]*|mailto:[^\s@]+@[^\s@]+|https:\/\/(?:www\.linkedin\.com\/in\/|github\.com\/)[a-zA-Z0-9-]+)$/.test(
    value,
  );

async function validate(page, file) {
  const fail = (detail) => {
    throw new Error(file + ': ' + detail);
  };
  if (
    page?.schemaVersion !== 2 ||
    page.pageId !== 'home' ||
    page.locale !== 'en' ||
    page.dir !== 'ltr'
  ) {
    fail('invalid page identity');
  }
  const ids = new Set(['site-footer', 'home-profile-name', 'home-carousel-slides']);
  const references = [];
  function visit(node, isInline = false) {
    if (typeof node === 'string') return;
    if (
      !node ||
      !allowedTags.has(node.tag) ||
      !Array.isArray(node.children) ||
      !node.children.length
    ) {
      fail('invalid element: ' + node?.tag);
    }
    if (isInline && !['strong', 'em', 'code'].includes(node.tag)) fail('invalid intro markup');
    for (const [key, value] of Object.entries(node.attrs ?? {})) {
      if (!text(value)) fail('empty attribute: ' + key);
      if (key === 'id' && slug.test(value) && !ids.has(value)) ids.add(value);
      else if (key === 'class' && value.split(' ').every((part) => slug.test(part))) continue;
      else if (key === 'href' && node.tag === 'a' && safeLink(value)) {
        if (value.startsWith('#')) references.push(value.slice(1));
      } else if (key === 'icon' && node.tag === 'a' && icons.includes(value)) continue;
      else if (key === 'scope' && node.tag === 'th' && value === 'col') continue;
      else if (key === 'aria-label' && node.tag === 'nav') continue;
      else if (key === 'aria-labelledby' && node.tag === 'section' && slug.test(value))
        references.push(value);
      else fail('unsupported attribute: ' + key + ' on ' + node.tag);
    }
    if (node.tag === 'a' && !node.attrs?.href) fail('link missing destination');
    for (const child of node.children) visit(child, isInline);
  }

  const { intro, body } = page;
  if (
    !intro ||
    ![page.role, intro.title, intro.subtitle].every(text) ||
    !Array.isArray(intro.children) ||
    !intro.children.length ||
    !Array.isArray(body) ||
    !body.length
  )
    fail('missing intro or body');
  for (const node of intro.children) visit(node, true);
  for (const node of body) visit(node);
  if (
    !Array.isArray(intro.actions) ||
    intro.actions.length !== 3 ||
    intro.actions.some(
      (action) => !text(action.label) || !safeLink(action.href) || !icons.includes(action.icon),
    )
  ) {
    fail('invalid intro actions');
  }
  for (const action of intro.actions) {
    if (action.href.startsWith('#')) references.push(action.href.slice(1));
  }
  for (const id of references) {
    if (!ids.has(id)) fail('missing target: ' + id);
  }
  if (intro.portrait !== null) {
    const { src, width, height, alt } = intro.portrait ?? {};
    if (
      !text(src) ||
      !/^\/assets\/[a-z0-9/._-]+\.(avif|webp|png|jpe?g)$/i.test(src) ||
      src.split('/').includes('..') ||
      ![width, height].every((size) => Number.isSafeInteger(size) && size > 0) ||
      !text(alt)
    )
      fail('invalid portrait');
    await access(new URL('../../public' + src, import.meta.url));
  }
}

const campaigns = (await readdir(root)).filter(
  (file) => file.startsWith('home-c-') && file.endsWith('.json'),
);
const registry = await readFile(
  new URL('../../src/app/content/home-campaign-content.ts', import.meta.url),
  'utf8',
);
if (
  campaigns.length !== publishedHomepageCampaigns.length ||
  !publishedHomepageCampaigns.every((code) => campaigns.includes('home-' + code + '.json'))
) {
  throw new Error('Published campaign codes and homepage JSON files differ.');
}
for (const file of campaigns) {
  if (!isCampaignId(file.slice(5, -5)) || !registry.includes('/content/pages/' + file + "'")) {
    throw new Error('Unregistered or invalid homepage campaign: ' + file);
  }
}
for (const file of ['home.json', ...campaigns]) await validate(await read(file), file);
console.log('Validated the default homepage and ' + campaigns.length + ' campaign views.');
