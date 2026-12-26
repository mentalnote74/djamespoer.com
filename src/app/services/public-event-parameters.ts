import { roleDimensions } from '../content/campaign-path';
import { RESUME_VERSIONS } from '../content/resume-versions';
import { COOKIE_TRAIL } from '../features/cookie-hunt/cookie-trail';
import { PORTFOLIO_SLIDES } from '../content/portfolio-slides';
import { MAX_WPM, MIN_WPM, WPM_STEP } from '../components/speed-reader/engine/speed';
import type { EventParameters } from './public-analytics';

const locations = [
  'primary-navigation',
  'hero',
  'home-thingamajob',
  'page-content',
  'footer',
  'carousel',
  'rigby',
  'coffee-drawer',
];
const sources = [
  'navigation',
  'homepage',
  'work',
  'case-study',
  'thingamajob-brief',
  'carousel',
  'hero',
  'page-content',
  'footer',
];
const employers = ['djamespoer', 'exl', 'ips', 'tcc', 'dr'];
const resumeAssets = [
  'public-current',
  'tailored',
  ...RESUME_VERSIONS.map(version => version.assetId),
];
const briefSurfaces = ['widget', 'brief', 'sample'];
// Every speed the Speedreader slider can produce, and nothing else.
const readingSpeeds = Array.from(
  { length: (MAX_WPM - MIN_WPM) / WPM_STEP + 1 },
  (_, step) => String(MIN_WPM + step * WPM_STEP),
);
const readingProgress = ['0-25', '25-50', '50-75', '75-100'];
const methods = ['text', 'url', 'file'];
const testSets = ['mobile', 'desktop', 'all'];
const testSources = ['connection', 'prompt'];
const homepagePollContext = {
  view_id: ['default', ...Object.values(roleDimensions)],
  content_revision: ['2026-12-15'],
  placement_id: ['homepage-feedback', 'delight-feedback'],
  poll_revision: ['1'],
};
const azExperimentContext = {
  revision: ['1'],
  variant: ['A', 'Z'],
  question_id: ['clarity'],
};
const rules: Record<keyof EventParameters, Record<string, readonly string[]>> = {
  az_variant_view: { revision: azExperimentContext.revision, variant: azExperimentContext.variant },
  az_test_assigned: azExperimentContext,
  az_poll_exposure: azExperimentContext,
  az_poll_answer: { ...azExperimentContext, answer_id: ['clear', 'somewhat_clear', 'unclear'] },
  homepage_block_exposure: { block_id: ['me-card', 'after-me', 'featured-evidence', 'before-contact'] },
  homepage_poll_exposure: homepagePollContext,
  homepage_poll_answer: {
    ...homepagePollContext,
    question_id: ['helpfulness', 'audience', 'delight-overuse', 'emoji-taste'],
    answer_id: ['found', 'some', 'missing', 'browsing', 'recruiter', 'hiring', 'tech', 'friend',
      'family', 'project', 'other', 'undisclosed', 'yes', 'no', 'somewhat', 'poor-taste', 'neutral',
      'totally-appropriate'],
  },
  rigby_encounter: {
    action: ['shown', 'fed', 'dismissed', 'enabled', 'brought_back', 'saved_off'],
  },
  rigby_play: { action: ['play', 'sit', 'shake', 'beg', 'roll', 'meet'] },
  rigby_cookie: { action: ['collected', 'fed'], cookie_id: COOKIE_TRAIL.map((stop) => stop.id) },
  resume_download: { asset_name: resumeAssets, resume_id: resumeAssets },
  thingamajob_sample_open: {},
  brief_share: { method: ['clipboard', 'manual'] },
  brief_open: { state: ['active', 'expired'] },
  brief_contact: { surface: briefSurfaces },
  contact_click: { contact_method: ['email'] },
  thingamajob_open: { source: sources, destination_path: ['/thingamajob'] },
  case_study_open: { employer: employers, source: sources },
  work_open: { employer: employers, source: sources },
  carousel_exposure: { slide: ['shady-white-van'] },
  external_project_click: { project: ['shady-white-van'] },
  carousel_cta_click: { slide: PORTFOLIO_SLIDES.map((slide) => slide.id) },
  navigation_click: {},
  cookie_settings_open: {},
  external_profile_click: { profile: ['linkedin', 'github', 'x', 'facebook', 'bluesky'] },
  evaluation_input_selected: { input_method: methods },
  evaluation_file_selected: { input_method: ['file'] },
  evaluation_input_prepared: { input_method: methods },
  evaluation_submitted: { input_method: methods },
  evaluation_completed: { input_method: methods },
  evaluation_failed: { input_method: methods },
  evaluation_result_viewed: { input_method: methods },
  evaluation_job_details: {},
  evaluation_job_text: {},
  evidence_view: {
    evidence: [
      'engineering',
      'ux-product',
      'accessibility',
      'ai',
      'creative',
      'impact',
      'buildometer',
    ],
  },
  case_study_view: { employer: employers },
  coffee_open: {},
  coffee_submitted: { test_set: testSets, test_source: testSources },
  coffee_solo_scan: {
    trigger: ['button', 'own_url'],
    test_set: testSets,
    test_source: testSources,
  },
  coffee_retest: { test_set: testSets },
  coffee_result: {
    verdict: ['visitor_buys', 'james_buys', 'tie', 'solo'],
    test_set: testSets,
    test_source: testSources,
  },
  coffee_error: {
    error_type: [
      'invalid_url',
      'unreachable',
      'rate_limited',
      'timeout',
      'browser_quota',
      'runner_unavailable',
      'psi_down',
      'self_failed',
      'test_mismatch',
    ],
  },
  coffee_book_click: { verdict: ['visitor_buys', 'james_buys', 'tie', 'no_verdict', 'solo'] },
  tip_start: {},
  tip_completed: {},
  tip_cancelled: {},
  sign_in: { method: ['passkey', 'email'] },
  sign_up: { method: ['passkey', 'email'] },
  article_share: { network: ['native', 'linkedin', 'bluesky', 'x', 'facebook', 'copy'] },
  refer_open: {},
  referral_created: {},
  referral_share: { network: ['native', 'copy'] },
  speed_reader: {
    action: ['open', 'start', 'pause', 'rewind', 'speed', 'complete', 'exit', 'return'],
  },
};
const coffeeScores = ['visitor', 'james'].flatMap((side) =>
  ['mobile', 'desktop'].flatMap((test) =>
    ['performance', 'accessibility', 'best_practices', 'seo'].map((c) => `${side}_${test}_${c}`),
  ),
);
const coffeeMatchups = ['matchups_won_visitor', 'matchups_won_james', 'matchups_tied'];
// A bare lowercase hostname: no scheme, path, query, fragment, port or credentials can pass.
const siteHost = /^(?=.{4,253}$)[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;

/** SCRUM-197: GA must never receive personal data (James's rule and Google's policy). Job text
 * loses contact lines, email addresses, links and phone numbers before it leaves the browser. */
export function withoutPersonalData(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) =>
      /\b(recruiter|recruiting contact|hiring manager|contact|reach out|questions\?|apply to|send (your )?(resume|cv))\b/i.test(
        line,
      )
        ? '[contact line removed]'
        : line,
    )
    .join('\n')
    .replace(/[^\s@<>()]+@[^\s@<>()]+\.[a-z]{2,}/gi, '[email]')
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, '[link]')
    .replace(/(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]?\d{3}[\s.-]?\d{4}\b/g, '[phone]');
}

/** Runtime boundary: copy only finite known fields, never spread caller data into GA. */
export function publicEventParameters(
  event: keyof EventParameters,
  value: unknown,
  publicPath: (path: string) => string,
): Record<string, string | number> | null {
  if (!Object.hasOwn(rules, event) || !value || typeof value !== 'object' || Array.isArray(value))
    return null;
  const input = value as Record<string, unknown>;
  if (typeof input['location'] !== 'string' || !locations.includes(input['location'])) return null;
  const output: Record<string, string | number> = { location: input['location'] };
  for (const [key, allowed] of Object.entries(rules[event])) {
    if (event === 'case_study_open' && input['source'] === 'thingamajob-brief' &&
        key === 'employer' && input[key] === undefined) continue;
    const field = input[key];
    if (typeof field !== 'string' || !allowed.includes(field)) return null;
    output[key] = field;
  }
  if (event === 'rigby_cookie') {
    const stop = COOKIE_TRAIL.find((stop) => stop.id === input['cookie_id']);
    if (!stop || input['cookie_flavor'] !== stop.flavor) return null;
    output['cookie_flavor'] = stop.flavor;
  }
  if (event === 'rigby_encounter' && input['surface'] !== undefined) {
    if (!['encounter', 'companion', 'greeting'].includes(String(input['surface']))) return null;
    output['surface'] = String(input['surface']);
  }
  // SCRUM-281: a résumé downloaded from a hiring brief says which brief; site downloads don't.
  if (event === 'resume_download' && input['surface'] !== undefined) {
    if (!briefSurfaces.includes(String(input['surface']))) return null;
    output['surface'] = String(input['surface']);
  }
  // SCRUM-299: optional speed on the 25-WPM grid and a coarse progress band, nothing finer.
  if (event === 'speed_reader') {
    const speed = input['reading_speed'];
    if (speed !== undefined) {
      if (!readingSpeeds.includes(String(speed))) return null;
      output['reading_speed'] = String(speed);
    }
    const progress = input['reading_progress'];
    if (progress !== undefined) {
      if (!readingProgress.includes(String(progress))) return null;
      output['reading_progress'] = String(progress);
    }
  }
  if (event === 'evaluation_failed' && input['failure_stage'] !== undefined) {
    if (!['input', 'evaluation'].includes(String(input['failure_stage']))) return null;
    output['failure_stage'] = String(input['failure_stage']);
  }
  if (event === 'evaluation_job_details' || event === 'evaluation_job_text') {
    const id = input['evaluation_id'];
    if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) return null;
    output['evaluation_id'] = id;
    const texts = event === 'evaluation_job_text' ? ['job_text'] : ['job_title', 'company'];
    const counts =
      event === 'evaluation_job_text'
        ? ['chunk_index', 'chunk_count']
        : ['met'];
    for (const key of texts) {
      const text = input[key];
      // GA rejects parameter values over 100 characters.
      if (typeof text !== 'string' || text.length > 100) return null;
      output[key] = text;
    }
    for (const key of counts) {
      const count = input[key];
      if (!Number.isInteger(count) || (count as number) < 0) return null;
      output[key] = count as number;
    }
  }
  // site_host: required for a challenge, absent for a solo scan, optional on errors and bookings.
  if (['coffee_submitted', 'coffee_result', 'coffee_error', 'coffee_book_click'].includes(event)) {
    const host = input['site_host'];
    const solo = input['verdict'] === 'solo';
    const required = event === 'coffee_submitted' || (event === 'coffee_result' && !solo);
    if (host === undefined ? required : solo || typeof host !== 'string' || !siteHost.test(host))
      return null;
    if (host !== undefined) output['site_host'] = host as string;
  }
  // SCRUM-220: the full tested URL the visitor entered (James's decision). GA applies its own
  // value-length limit. A solo scan has no visitor URL.
  if (event.startsWith('coffee_') && input['site_url'] !== undefined) {
    const url = input['site_url'];
    if (typeof url !== 'string' || !url || input['verdict'] === 'solo') return null;
    output['site_url'] = url;
  }
  if (event === 'coffee_submitted' && output['site_url'] === undefined) return null;
  if ((event === 'coffee_submitted' || event === 'coffee_result') && output['site_host'] === 'google.com') {
    const prediction = input['prediction'];
    if (prediction === 'james' || prediction === 'google') output['prediction'] = prediction;
  }
  if (event === 'coffee_result') {
    const solo = input['verdict'] === 'solo';
    for (const key of coffeeMatchups) {
      const count = input[key];
      if (count === undefined && solo) continue;
      if (solo || !Number.isInteger(count) || (count as number) < 0 || (count as number) > 8)
        return null;
      output[key] = count as number;
    }
    for (const key of coffeeScores) {
      const score = input[key];
      if (score === undefined) continue; // a failed test sends no score, never a zero
      if (!Number.isInteger(score) || (score as number) < 0 || (score as number) > 100) return null;
      output[key] = score as number;
    }
  }
  const destination =
    event === 'carousel_cta_click'
      ? 'destination'
      : event === 'navigation_click'
        ? 'destination_path'
        : null;
  if (destination) {
    const path = input[destination];
    if (typeof path !== 'string' || path === '/other' || publicPath(path) !== path) return null;
    output[destination] = path;
  }
  return output;
}
