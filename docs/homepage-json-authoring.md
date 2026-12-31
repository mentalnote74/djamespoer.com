# Authoring homepage JSON

The Me card and the full homepage use different authoring shapes. Both render through the shared homepage template and Sass.

The default and six role homepage URLs are live. For the current application handoff, see [Dottie’s instructions in SCRUM-384](https://djamespoer.atlassian.net/browse/SCRUM-384?focusedCommentId=11266).

## Per-submission Me card

Dottie selects the approved role or default view and writes the complete employer-specific package alongside the résumé in the first tailored application pass. The publisher previews and promotes approved fields through the existing approval flow.

Save one intro object in `Homepage intro JSON`, column Q of the Dottie tab. Use the submitted application's lead claim and strongest proof.

| Field | What to enter | What appears |
| --- | --- | --- |
| `title` | The employer-specific hook, up to 110 characters | `h2.home-profile__subtitle` |
| `subtitle` | The approved professional identity line, up to 110 characters | Required for compatibility. The template supplies the visible name and title. |
| `children` | One short lede in an array of text strings and optional `strong`, `em`, or `code` nodes | One paragraph |
| `actions` | Two links with distinct destinations. Use `label`, `href`, and `icon`. | Proof and contact links inside `nav.profile-actions` |

The template supplies `section.home-profile`, the leading `h1#home-profile-name`, the official responsive headshot, and the action markup. Use `arrow` for the lead proof link and `mail` for `mailto:djamespoer@djamespoer.com`. Omit the résumé action until the employer card can point to the exact submitted PDF. Older records with a résumé action still load and omit that action when rendered. Write local links as absolute site paths such as `/work/djamespoer`. Omit `attrs`, CSS classes, raw HTML, and portrait data from the application intro. Inline nodes take exactly one text child.

Keep the reserved application code and fallback code in columns O and P. Use Q41 for the Morpheus One example. The approved intro applies to the reserved path, and the rest of the page comes from the selected role homepage.

The default and six role homepages share the Me card and its collapsed Thingamajob widget. A saved employer card supplies the tailored introduction. Its reviewed fit list and summary replace the Thingamajob widget when available.

## Per-submission fit evidence

Write the reviewed public fit projection in `Homepage fit reasons JSON`, column T. Save the application job title in `jobTitle` and the evidence in `strengths`. Each strength has the requirement in `text`, the approved public reason in `why`, and optionally an exact submitted résumé section label in `resumeSection`. Keep the strengths in the original posting order, including the order inside grouped requirements. Use one direct, verified reason per item. An optional `summary` provides the employer-specific accordion label.

The publisher attaches this object as `fit` beside `intro` in the reserved application record. The template prints the job title in the h1 and renders the reasons in a collapsed disclosure above the actions. The employer hook is the h2. For existing drafts with James's name in `title`, the template uses `subtitle` as that hook.

Dottie reviews the matched evaluation against the submitted résumé. The reviewed projection controls the public wording. Submit evaluator corrections separately through the private Thingamajob feedback and owner-review path. Keep raw report fields, private notes, evidence IDs, and the submitted PDF out of the homepage record.

## Optional employer-specific sections

In the same pass, paste one JSON object into `Homepage custom sections JSON` (column U). Leave it blank when the Me card and fit evidence cover the application. The publisher attaches this object as `sections` on the approved record for the reserved application code.

| Key | Placement |
| --- | --- |
| `after-me` | Directly after the Me card, before the carousel. Use a quiet contextual link or a short bridge into the work. |
| `featured-evidence` | After the first editorial section on the selected version that discusses a featured project. The selected version supplies this marker. |
| `before-contact` | Immediately before the selected version's closing contact section. |

Each entry supports a `heading`, `paragraphs` (array of strings), `bullets` (array of strings), and `links` (array of objects with `label` and a verified site-relative `href`). Body slots require a heading. Use only the entries you need. Unknown slots and invalid links fail validation. Use existing site destinations and verify that they work in preview. An unlisted destination is readable by anyone with its link. Keep private notes, applicant records, and internal identifiers out of the public payload.

The route owns layout, Sass and heading levels. Add a new named placement to the route contract when an approved design needs one. The authored JSON never supplies raw HTML, class names or selectors.

## Full homepage body

Use `projectCards` to select and order the cards in the left column. List each selected ID once, in display order. Available IDs are `consulting`, `engineering`, `thingamajob`, `van`, `town`, `agents`, `writing`, `meter`, and `a-to-z`. Omit a card ID to hide it. Use an empty array for a copy-only version. The `body` array flows independently in the right column. The gallery owns the card markup, colors, and marks. Narrow screens show the copy before the card list, as on the current homepage. The `poll` and `comments` nodes each render one shared component. Use a second `poll` node with `attrs.name` set to `delight-feedback` to render the two-question poll about “delight” and the emoji. The Daily Scrum Brief follows the gallery and copy in the shared homepage layout. The first section heading appears above the gallery on desktop and before the copy on narrow screens. A `coffee` node with the approved action label opens the existing drawer.

| Element | Class | What it does |
| --- | --- | --- |
| `section` | `campaign-section` | Groups related evidence. Point `aria-labelledby` to the ID on its `h2`. |
| `article` | Omit the class | Groups a piece of evidence in the editorial flow. Use an `h3` for a titled item. |
| `ol` | `campaign-steps` | Keeps the sequence in the markup and hides visible list numbers. |
| `li` | `campaign-step` | One step inside that list. |
| `p` | `campaign-kicker` | Short category text above an evidence heading, where needed. |
| `nav` | `campaign-actions` | Groups related links. Give the nav an `aria-label`. |

Use stable IDs for link targets and preserve the heading order. The shared gallery reserves `#current-work`. The `carouselSlides` array controls full-page slide membership. Keep `djp-conservatory` first. Only the general homepage uses the text-only `consulting` slide and first gallery card.

The original gallery uses `src/styles/components/_project-card.scss`. The editorial body uses the shared `editorial-content` layout and the spacing in `src/app/components/home/home-view.scss`. Run `node scripts/pages/validate.mjs` for full-page JSON and check the INTERNAL preview before review.
