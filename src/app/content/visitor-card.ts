import { applicationCardScriptId, publishedHomepageCampaigns } from './campaign-path';
import { loadHomepageCampaign } from './home-campaign-content';
import { defaultHomeContent, type HomeContent } from './home-content';

const cards = new Map<string, HomeContent>();

/**
 * Loads the card for the code a visitor arrived on, or the default card.
 *
 * An employer's record lives in the registry and is delivered inside that employer's page.
 * Visitors who came straight from it still have the record in this document. After a full
 * page load it is read from the employer's page again, once per code.
 */
export async function loadVisitorCard(code: string | undefined, document: Document): Promise<HomeContent> {
  if (!code) return defaultHomeContent;
  const known = cards.get(code);
  if (known) return known;
  try {
    const source = needsRecord(code, document) ? await fetchEmployerPage(code) : document;
    const card = await loadHomepageCampaign(code, source);
    if (!card) return defaultHomeContent;
    cards.set(code, card);
    return card;
  } catch {
    // Offline or unavailable: the default card is still a true introduction.
    return defaultHomeContent;
  }
}

function needsRecord(code: string, document: Document): boolean {
  return document.getElementById(applicationCardScriptId)?.dataset['code'] !== code &&
    !publicRoleCodes.has(code);
}

// Role codes ship with the site. Reserved application codes may also have a live record.
const publicRoleCodes: ReadonlySet<string> = new Set(publishedHomepageCampaigns);

async function fetchEmployerPage(code: string): Promise<Document> {
  const response = await fetch('/' + code);
  if (!response.ok) throw new Error('Employer page unavailable: ' + response.status);
  return new DOMParser().parseFromString(await response.text(), 'text/html');
}
