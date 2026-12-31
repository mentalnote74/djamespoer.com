export type SlideVisualKind =
  | 'perspective'
  | 'creative'
  | 'thingamajob'
  | 'exl'
  | 'buildometer'
  | 'ips'
  | 'conservatory'
  | 'consulting'
  | 'sunset'
  | 'moonlight'
  | 'blognostisphere'
  | 'tcc-pig'
  | 'big-dumb-bass'
  | 'shady-white-van'
  | 'the-tyranny-of-good-enough'
  | 'flex-hero';
export interface HeroCopyZone {
  width: number;
  alignment: 'start' | 'center' | 'end';
  mobileWidth: number;
  mobileAlignment: 'start' | 'center' | 'end';
  ink?: 'dark';
  shade?: boolean;
}
const LEFT: HeroCopyZone = {
  width: 47,
  alignment: 'center',
  mobileWidth: 66,
  mobileAlignment: 'start',
};
const HERO_COPY: Record<SlideVisualKind, HeroCopyZone> = {
  'flex-hero': LEFT,
  'shady-white-van': LEFT,
  perspective: LEFT,
  creative: {
    ...LEFT,
    width: 58,
    alignment: 'end',
    mobileWidth: 75,
    mobileAlignment: 'end',
    shade: true,
  },
  thingamajob: LEFT,
  exl: LEFT,
  buildometer: LEFT,
  ips: LEFT,
  // Full width, so the one-word title never breaks.
  conservatory: { ...LEFT, width: 100, mobileWidth: 100 },
  consulting: LEFT,
  sunset: { ...LEFT, width: 100, mobileWidth: 100, mobileAlignment: 'end' },
  moonlight: { ...LEFT, width: 100, mobileWidth: 100, mobileAlignment: 'end' },
  blognostisphere: {
    ...LEFT,
    width: 65,
    alignment: 'end',
    mobileWidth: 78,
    mobileAlignment: 'end',
  },
  'tcc-pig': { ...LEFT, mobileWidth: 47, mobileAlignment: 'center', ink: 'dark' },
  'big-dumb-bass': { ...LEFT, width: 27, mobileWidth: 27, mobileAlignment: 'center' },
  // The factory's dark copy field is the left 29% of the 2172 canvas.
  'the-tyranny-of-good-enough': {
    ...LEFT,
    width: 29,
    mobileWidth: 100,
    mobileAlignment: 'start',
  },
};
export interface PortfolioSlideDefinition {
  id: string;
  label: string;
  destination: string;
  visual: SlideVisualKind;
  perspective?: 'engineering' | 'ux' | 'accessibility' | 'ai' | 'impact';
  family?: 'djp';
  heroCopy?: HeroCopyZone;
}

// Shared carousel/destination relationship. Rejected old TCC and D&R art stays excluded.
// Keep the prerendered djp.c opener stable; shuffle the remainder after hydration.
const definitions: readonly PortfolioSlideDefinition[] = [
  {
    id: 'djp-conservatory',
    label: 'djamespoer.com',
    destination: '/work/djamespoer',
    visual: 'conservatory',
    family: 'djp',
  },
  {
    id: 'engineering',
    label: 'Engineering',
    destination: '/engineering',
    visual: 'perspective',
    perspective: 'engineering',
  },
  {
    id: 'ux',
    label: 'UX & Product',
    destination: '/ux-product',
    visual: 'perspective',
    perspective: 'ux',
  },
  {
    id: 'accessibility',
    label: 'Accessibility',
    destination: '/accessibility',
    visual: 'perspective',
    perspective: 'accessibility',
  },
  {
    id: 'ai',
    label: 'AI & Innovation',
    destination: '/ai',
    visual: 'perspective',
    perspective: 'ai',
  },
  // SCRUM-418: the conservatory art stands in on /creative until it gets its own graphic.
  { id: 'creative', label: 'Creative Design', destination: '/creative', visual: 'conservatory' },
  {
    id: 'impact',
    label: 'Impact',
    destination: '/impact',
    visual: 'perspective',
    perspective: 'impact',
  },
  {
    id: 'shady-white-van',
    label: 'Shady White Van',
    destination: '/case-studies/shady-white-van',
    visual: 'shady-white-van',
  },
  { id: 'thingamajob', label: 'Thingamajob', destination: '/thingamajob', visual: 'thingamajob' },
  { id: 'exl', label: 'EXL LifePRO', destination: '/case-studies/exl', visual: 'exl' },
  { id: 'buildometer', label: 'Buildometer', destination: '/buildometer', visual: 'buildometer' },
  { id: 'ips', label: 'IPS / PowerSchool', destination: '/case-studies/ips', visual: 'ips' },
  {
    id: 'djp-sunset',
    label: 'djamespoer.com — Sunset beach',
    destination: '/work/djamespoer',
    visual: 'sunset',
    family: 'djp',
  },
  {
    id: 'djp-moonlight',
    label: 'djamespoer.com — Moonlit beach',
    destination: '/work/djamespoer',
    visual: 'moonlight',
    family: 'djp',
  },
  {
    id: 'blognostisphere',
    label: 'Blognostisphere',
    destination: '/blognostisphere',
    visual: 'blognostisphere',
  },
  {
    id: 'tcc-ux-pig',
    label: 'TCC — UX philosophy',
    destination: '/case-studies/tcc',
    visual: 'tcc-pig',
  },
  {
    id: 'big-dumb-bass',
    label: 'Like a Big Dumb Bass',
    destination: '/blognostisphere/like-a-big-dumb-bass',
    visual: 'big-dumb-bass',
  },
  {
    id: 'flex-hero',
    label: 'Flexbox. Flex Bots. Flex.',
    destination: '/blognostisphere/flex',
    visual: 'flex-hero',
  },
  {
    id: 'the-tyranny-of-good-enough',
    label: 'The Tyranny of Good Enough',
    destination: '/blognostisphere/the-tyranny-of-good-enough',
    visual: 'the-tyranny-of-good-enough',
  },
  { id: 'consulting', label: 'Consulting services', destination: '/consulting', visual: 'consulting' },
];
export const PORTFOLIO_SLIDES: readonly PortfolioSlideDefinition[] = definitions.map(
  (slide): PortfolioSlideDefinition => ({ ...slide, heroCopy: HERO_COPY[slide.visual] }),
);

const BLOG_DESTINATION_SLIDES = PORTFOLIO_SLIDES.filter(slide =>
  slide.destination === '/blognostisphere' || slide.destination.startsWith('/blognostisphere/'),
);

export const BLOG_SLIDES = BLOG_DESTINATION_SLIDES.filter(
  slide => slide.id !== 'flex-hero',
);

export const HOMEPAGE_SLIDES = PORTFOLIO_SLIDES.filter(slide =>
  !BLOG_DESTINATION_SLIDES.includes(slide) && !['tcc-ux-pig', 'ips', 'buildometer', 'exl', 'creative'].includes(slide.id),
);

export function destinationSlides(destination: string): readonly PortfolioSlideDefinition[] {
  return PORTFOLIO_SLIDES.filter((slide) => slide.destination === destination);
}

export function chooseSlide(
  slides: readonly PortfolioSlideDefinition[],
  random = Math.random,
): PortfolioSlideDefinition {
  return slides[Math.floor(random() * slides.length)];
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const deck = [...items];
  // Fisher–Yates.
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/**
 * Keeps the djp.c opener first and shuffles the rest. The other djp.c variants (the beach
 * slides) never sit next to each other or next to the opener, including where the deck wraps
 * from the last slide back to the first: each one takes its own gap between two other slides.
 */
export function shufflePortfolioDeck(
  slides: readonly PortfolioSlideDefinition[],
  random = Math.random,
): PortfolioSlideDefinition[] {
  const opening = slides[0];
  if (opening?.family !== 'djp') throw new Error('Portfolio deck requires a djp.c opener.');
  const rest = slides.slice(1);
  const others = shuffled(rest.filter((slide) => slide.family !== 'djp'), random);
  const variants = shuffled(rest.filter((slide) => slide.family === 'djp'), random);
  // Gap k sits between others[k - 1] and others[k]; the gaps after the opener and before
  // the wrap are excluded.
  const gaps = shuffled(Array.from({ length: Math.max(others.length - 1, 0) }, (_, i) => i + 1), random)
    .slice(0, variants.length)
    .sort((a, b) => b - a);
  for (const [i, gap] of gaps.entries()) others.splice(gap, 0, variants[i]);
  // Not enough room to keep every variant apart: the leftovers go last rather than vanish.
  return [opening, ...others, ...variants.slice(gaps.length)];
}
