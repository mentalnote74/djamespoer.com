import '../recruiters/registry.mjs';
import { access, readFile, readdir } from 'node:fs/promises';
import { HOMEPAGE_SLIDES } from '../../src/app/content/portfolio-slides.ts';
import { AUDIENCE_ROUTES, homepageApplicationFallbacks, isCampaignId, publishedHomepageCampaigns } from '../../src/app/content/campaign-path.ts';

import { pollDefinitions, pagePolls } from '../../src/app/content/polls.ts';
import { PUBLIC_PAGES } from '../../src/app/content/public-pages.ts';

const root = new URL('../../content/pages/', import.meta.url);
const read = async (file) => JSON.parse(await readFile(new URL(file, root), 'utf8'));
const text = (value) => typeof value === 'string' && value.trim() !== '';
const slug = /^[a-z][a-z0-9-]*$/;
const allowedTags = new Set(
  'section div article h2 h3 p strong em code ul ol li table thead tbody tr th td nav a comments poll coffee slot'.split(' '),
);
const icons = ['arrow', 'file', 'mail'];
const pollKey = /^[a-zA-Z0-9_-]{1,48}$/;
for (const [poll, revisions] of Object.entries(pollDefinitions)) {
  if (!pollKey.test(poll) || !Object.keys(revisions).length) throw Error('Invalid poll: ' + poll);
  for (const [revision, definition] of Object.entries(revisions)) {
    if (!pollKey.test(revision) || !text(definition.title) || !Array.isArray(definition.questions) || !definition.questions.length) {
      throw Error('Invalid poll revision: ' + poll + '/' + revision);
    }
    const questions = new Set();
    for (const { id, text: question, answers } of definition.questions) {
      if (!text(id) || !pollKey.test(id) || !text(question) || questions.has(id) ||
          !Array.isArray(answers) || answers.length < 2 ||
          answers.some(answer => !Array.isArray(answer) || answer.length !== 2 ||
            !text(answer[0]) || !pollKey.test(answer[0]) || !text(answer[1])) ||
          new Set(answers.map(([key]) => key)).size !== answers.length) {
        throw Error('Invalid poll question: ' + poll + '/' + revision + '/' + id);
      }
      questions.add(id);
    }
  }
}
const publicPaths = new Set(PUBLIC_PAGES.map(({ path }) => '/' + path));
for (const [path, assignment] of Object.entries(pagePolls)) {
  if (!publicPaths.has(path) || ['/', '/a-z'].includes(path) ||
      !assignment || !Object.hasOwn(pollDefinitions, assignment.poll) ||
      !Object.hasOwn(pollDefinitions[assignment.poll], assignment.revision)) {
    throw Error('Invalid page poll assignment: ' + path);
  }
}
const safeLink = (value) =>
  text(value) &&
  /^(?:\/(?![\/\\])[^\\\s]*|#[a-z][a-z0-9-]*|mailto:[^\s@]+@[^\s@]+|https:\/\/(?:www\.linkedin\.com\/in\/|github\.com\/)[a-zA-Z0-9-]+(?:\/djamespoer\.com(?:\/tree\/main\/src\/styles)?)?)$/.test(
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
  const ids = new Set(['site-footer', 'home-profile-name', 'home-carousel-slides', 'current-work', 'homepage-comments']);
  const references = [];
  const galleryCards = ['consulting', 'engineering', 'thingamajob', 'van', 'town', 'agents', 'writing', 'meter', 'a-to-z'];
  const placements = [];
  const slots = ['poll', 'comments'];
  function visit(node, isInline = false) {
    if (typeof node === 'string') return;
    if (
      !node ||
      !allowedTags.has(node.tag) ||
      !Array.isArray(node.children) ||
      (!node.children.length && !slots.includes(node.tag) && node.tag !== 'slot')
    ) {
      fail('invalid element: ' + node?.tag);
    }
    if (isInline && !['strong', 'em', 'code'].includes(node.tag)) fail('invalid intro markup');
    if (slots.includes(node.tag)) {
      if (node.children.length) fail('unexpected content inside ' + node.tag);
      placements.push(node.tag === 'poll' ? node.attrs?.name ?? 'poll' : node.tag);
    }
    for (const [key, value] of Object.entries(node.attrs ?? {})) {
      if (!text(value)) fail('empty attribute: ' + key);
      if (key === 'id' && slug.test(value) && !ids.has(value)) ids.add(value);
      else if (node.tag === 'poll' && key === 'name' && value === 'delight-feedback') continue;
      else if (node.tag === 'slot' && key === 'name' &&
        ['featured-evidence', 'before-contact'].includes(value)) continue;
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

  const { intro, body, carouselSlides } = page;
  if (!Array.isArray(carouselSlides) || carouselSlides[0] !== 'djp-conservatory' ||
      new Set(carouselSlides).size !== carouselSlides.length ||
      !carouselSlides.every(id => HOMEPAGE_SLIDES.some(slide => slide.id === id))) {
    fail('carouselSlides must start with djp-conservatory and contain unique professional slide IDs');
  }
  // The djp.c slides never sit next to each other, including where the carousel wraps around.
  const djp = id => id.startsWith('djp-');
  if (carouselSlides.length > 1 &&
      carouselSlides.some((id, i) => djp(id) && djp(carouselSlides[(i + 1) % carouselSlides.length]))) {
    fail('carouselSlides must not place two djp.c slides next to each other');
  }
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
  if (body[0]?.tag !== 'section' || body[0].children?.[0]?.tag !== 'h2' ||
    !body[0].children[0].attrs?.id) fail('opening section must lead with a named heading');
  for (const node of body) visit(node);
  for (const name of ['featured-evidence', 'before-contact']) {
    if (body.filter(node => node.tag === 'slot' && node.attrs?.name === name).length !== 1)
      fail('expected one top-level application slot: ' + name);
  }
  const cards = page.projectCards;
  if (!Array.isArray(cards) || new Set(cards).size !== cards.length ||
    !cards.every(card => galleryCards.includes(card)))
    fail('projectCards must contain only known card IDs without duplicates');
  for (const slot of ['poll', 'comments']) {
    if (placements.filter((placement) => placement === slot).length !== 1)
      fail('expected one ' + slot);
  }
  if (placements.filter((placement) => placement === 'delight-feedback').length > 1)
    fail('expected at most one delight-feedback poll');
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
    const variants = intro.portrait.variants;
    if (variants !== undefined) {
      if (!Array.isArray(variants) || variants.length < 2) fail('invalid portrait variants');
      let previousWidth = 0;
      for (const variant of variants) {
        if (!variant || !Number.isSafeInteger(variant.width) || variant.width <= previousWidth)
          fail('portrait variant widths must be positive and ascending');
        for (const format of ['avif', 'webp']) {
          const path = variant[format];
          if (!text(path) || !/^\/assets\/[a-z0-9/_-]+\.(avif|webp)$/i.test(path) ||
              !path.endsWith('.' + format)) fail('invalid portrait variant');
          await access(new URL('../../public' + path, import.meta.url));
        }
        previousWidth = variant.width;
      }
    }
  }
}

const campaigns = (await readdir(root)).filter(
  (file) => file.startsWith('home-c-') && file.endsWith('.json'),
);
const registry = await readFile(
  new URL('../../src/app/content/home-campaign-content.ts', import.meta.url),
  'utf8',
);
// Audience cards are defined in resume-cards.ts; every other published code needs its homepage JSON.
const audienceCodes = new Set(AUDIENCE_ROUTES.map(({ code }) => code));
const jsonCampaigns = publishedHomepageCampaigns.filter((code) => !audienceCodes.has(code));
if (
  campaigns.length !== jsonCampaigns.length ||
  !jsonCampaigns.every((code) => campaigns.includes('home-' + code + '.json'))
) {
  throw new Error('Published campaign codes and homepage JSON files differ.');
}
for (const [code, fallback] of Object.entries(homepageApplicationFallbacks)) {
  if (!isCampaignId(code) || publishedHomepageCampaigns.includes(code) || !publishedHomepageCampaigns.includes(fallback)) {
    throw new Error('Invalid reserved homepage route or fallback: ' + code);
  }
}
for (const file of campaigns) {
  if (!isCampaignId(file.slice(5, -5)) || !registry.includes('/content/pages/' + file + "'")) {
    throw new Error('Unregistered or invalid homepage campaign: ' + file);
  }
}
for (const file of ['home.json', ...campaigns]) await validate(await read(file), file);
console.log('Validated the default homepage and ' + campaigns.length + ' campaign views.');
