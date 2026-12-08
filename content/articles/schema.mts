export type ArticleTag =
  | 'a'
  | 'blockquote'
  | 'br'
  | 'caption'
  | 'code'
  | 'em'
  | 'figcaption'
  | 'figure'
  | 'h2'
  | 'h3'
  | 'h4'
  | 'h5'
  | 'h6'
  | 'hr'
  | 'img'
  | 'li'
  | 'ol'
  | 'p'
  | 'pre'
  | 'strong'
  | 'table'
  | 'tbody'
  | 'td'
  | 'th'
  | 'thead'
  | 'tr'
  | 'ul';

export interface ArticleElement {
  tag: ArticleTag;
  attributes?: Record<string, string>;
  children?: (string | ArticleElement)[];
}

export interface ArticleBlock extends ArticleElement {
  id: string;
}

export interface CanonicalArticle {
  schemaVersion: 1;
  kind?: 'case-study';
  articleId: string;
  slug: string;
  locale: string;
  dir: 'ltr' | 'rtl';
  author: string;
  title: string;
  dek: string;
  description?: string;
  subtitle?: string;
  heading?: string;
  byline?: string;
  signoff?: string;
  coffeeTip?: boolean;
  publishedDate: string;
  modifiedDate: string;
  sources: { label: string; url: string }[];
  blocks: ArticleBlock[];
  translationOf?: {
    articleId: string;
    locale: string;
    sourceRevision: string;
  };
}

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const blockIdPattern = /^[a-z][a-z0-9-]*$/;
const localePattern = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;
const attributesByTag: Record<ArticleTag, readonly string[]> = {
  a: ['href', 'rel'],
  blockquote: [],
  br: [],
  caption: [],
  code: [],
  em: [],
  figcaption: [],
  figure: [],
  h2: [],
  h3: [],
  h4: [],
  h5: [],
  h6: [],
  hr: [],
  img: ['src', 'alt', 'width', 'height', 'loading'],
  li: [],
  ol: ['start'],
  p: [],
  pre: [],
  strong: [],
  table: [],
  tbody: [],
  td: ['colspan', 'rowspan'],
  th: ['scope', 'colspan', 'rowspan'],
  thead: [],
  tr: [],
  ul: [],
};
const blockTags = new Set([
  'blockquote',
  'figure',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'hr',
  'img',
  'ol',
  'p',
  'pre',
  'table',
  'ul',
]);
const voidTags = new Set(['br', 'hr', 'img']);

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function text(value: unknown): value is string {
  return typeof value === 'string' && !!value['trim']();
}

function date(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().startsWith(value)
  );
}

function link(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    !/[\\\u0000-\u0020]/.test(value) &&
    /^(?:https?:\/\/[^/]|mailto:[^@]+@|\/(?!\/)|#[^#])/.test(value)
  );
}

function requireValid(condition: unknown, field: string): asserts condition {
  if (!condition) throw new Error('Invalid canonical article ' + field);
}

function validateElement(node: unknown, field: string, root = false): void {
  requireValid(
    object(node) && typeof node['tag'] === 'string' && Object.hasOwn(attributesByTag, node['tag']),
    field + '.tag',
  );
  requireValid(
    Object.keys(node).every(
      (key) => ['tag', 'children', 'attributes'].includes(key) || (root && key === 'id'),
    ),
    field + '.fields',
  );
  const tag = node['tag'] as ArticleTag;
  const attrs = node['attributes'] ?? {};
  requireValid(object(attrs), field + '.attributes');
  for (const [name, value] of Object.entries(attrs)) {
    requireValid(
      typeof value === 'string' && (name === 'class' || attributesByTag[tag].includes(name)),
      field + '.attributes.' + name,
    );
  }
  if (tag === 'a') requireValid(link(attrs['href']), field + '.link');
  if (tag === 'img') {
    requireValid(link(attrs['src']) && typeof attrs['alt'] === 'string', field + '.image');
  }
  if (node['children'] !== undefined) {
    requireValid(Array.isArray(node['children']) && !voidTags.has(tag), field + '.children');
    node['children'].forEach((child, index) => {
      if (typeof child !== 'string') validateElement(child, field + '.children.' + index);
    });
  }
}

export function validateArticle(value: unknown): asserts value is CanonicalArticle {
  requireValid(object(value) && value['schemaVersion'] === 1, 'schemaVersion');
  for (const key of ['articleId', 'slug']) {
    requireValid(text(value[key]) && slugPattern.test(value[key]), key);
  }
  requireValid(value['kind'] === undefined || value['kind'] === 'case-study', 'kind');
  requireValid(text(value['locale']) && localePattern.test(value['locale']), 'locale');
  requireValid(value['dir'] === 'ltr' || value['dir'] === 'rtl', 'dir');
  for (const key of ['author', 'title', 'dek']) requireValid(text(value[key]), key);
  for (const key of ['description', 'subtitle', 'heading', 'byline', 'signoff']) {
    requireValid(value[key] === undefined || text(value[key]), key);
  }
  requireValid(
    value['coffeeTip'] === undefined || typeof value['coffeeTip'] === 'boolean',
    'coffeeTip',
  );
  requireValid(
    date(value['publishedDate']) &&
      date(value['modifiedDate']) &&
      value['modifiedDate'] >= value['publishedDate'],
    'dates',
  );
  requireValid(
    Array.isArray(value['sources']) &&
      value['sources'].every(
        (source) => object(source) && text(source['label']) && link(source['url']),
      ),
    'sources',
  );
  if (value['translationOf'] !== undefined) {
    const source = value['translationOf'];
    requireValid(
      object(source) &&
        source['articleId'] === value['articleId'] &&
        typeof source['locale'] === 'string' &&
        localePattern.test(source['locale']) &&
        source['locale'] !== value['locale'] &&
        typeof source['sourceRevision'] === 'string' &&
        /^[a-f0-9]{64}$/.test(source['sourceRevision']),
      'translationOf',
    );
  }
  requireValid(Array.isArray(value['blocks']) && value['blocks'].length > 0, 'blocks');
  const ids = new Set<string>();
  value['blocks'].forEach((block, index) => {
    const field = 'blocks.' + index;
    validateElement(block, field, true);
    requireValid(
      object(block) && typeof block['tag'] === 'string' && blockTags.has(block['tag']),
      field + '.tag',
    );
    requireValid(
      typeof block['id'] === 'string' && blockIdPattern.test(block['id']) && !ids.has(block['id']),
      field + '.id',
    );
    ids.add(block['id']);
  });
}
