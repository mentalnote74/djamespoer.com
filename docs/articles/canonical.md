# Canonical Blognostisphere articles

`content/articles/` is the publishing source. Each primary article is one JSON document
and `index.json` lists the source files in stable catalog order. The public index sorts
by publication date descending and retains catalog order for ties.

## Authoring and building

1. Edit the article JSON. Keep its `articleId`, public `slug`, and existing block IDs
   stable. When inserting a block, choose a new ID without renumbering existing blocks.
   Increment the article's `modifiedDate` for editorial changes.
2. For a new article, add its slug to `index.json`. The article is published through the
   same lazy Blognostisphere route, title and metadata pipeline as existing articles.
3. Run `npm run articles:generate` and review the generated files. CI and the production
   build check that the checked-in projections match their source.

The version 1 contract lives in `content/articles/schema.mts`. A document contains article
identity, locale and direction, author, title, deck, optional SEO description and subtitle,
publication dates, source links, and an array of ordered semantic blocks. A block has a
unique, stable fragment ID, an allowed HTML tag, optional allowlisted attributes, and
recursive text or element children. Use native headings, list items, table headers and
captions, figures and links. Provide an `alt` attribute for images, using empty alt only
for decorative images. Format text with inline nodes such as `em`, `strong`, `a`, and
`code`. Raw HTML strings and executable attributes are outside the schema.

## Projections and consumers

- The build-time renderer validates the element and attribute allowlists and escapes
  strings. The article route trusts only that generated HTML projection so fragment
  IDs survive Angular sanitization. Prerendering and Angular share the same native
  document, including the existing headings, links, lists and tables.
- The small generated summary catalog feeds existing metadata, structured data,
  navigation, archive ordering and sitemap. Each article body stays behind a separate
  lazy import. Canonical JSON and a separate reading transcript are absent from the
  browser build.
- `readArticleContent(body, document)` from `src/app/content/readable-article.ts` takes
  the same article body's HTML string. Call it on activation. It parses a detached
  template and returns ordered segments of `{ text, anchor, section }`, with fragment
  IDs suitable for return navigation. A section is `null` before the first heading,
  then `{ title, anchor, level }`. Several list items or table rows can share the same
  source block anchor. The adapter adds no live accessibility tree and does no I/O.
  Consumers own controls, playback and typography.
- For another build-time channel, consume validated canonical JSON directly. Keep
  channel-specific presentation outside the source contract.

## Locale variants

A future translation specifies its own BCP 47 `locale` and `dir` and retains the
original article's identity and ordered block IDs. Its `translationOf` records the
original article ID, locale, and SHA-256 `sourceRevision`. The build helper
`articleRevision` calculates that revision from the parsed original record.
`isStaleTranslation` detects changed source content, mismatched provenance or changed
block alignment. The current public catalog still contains only primary articles.

## Migration

All eight legacy Blognostisphere articles were converted from their published HTML
and summaries. The migration comparison matched their semantic element trees and
article metadata. Existing URL slugs and publication dates were retained.
