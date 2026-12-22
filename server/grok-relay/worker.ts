// Wakes the right agent when #team needs it.
//
// Slack sends every #team message here (the Grok app is in the channel). When
// a Slackenese line hands an agent the baton, or Grok is @mentioned, this
// Worker calls that agent's wake-up endpoint so it starts within seconds.
// #team stays the record and the fallback. Nothing is stored.
//
//   ">TL.gk|" or ">UX.gk|", or an @Grok mention  -> Grok Bot routine webhook
//   ">BD.cl|"                                     -> Sludge's cloud task API trigger
//
// An agent whose secrets are not set is skipped.

export interface RelayEnvironment {
  SLACK_SIGNING_SECRET: string;
  GROK_WEBHOOK_URL?: string;
  GROK_WEBHOOK_KEY?: string;
  SLUDGE_FIRE_URL?: string;
  SLUDGE_FIRE_TOKEN?: string;
}

interface SlackEvent {
  type: string;
  subtype?: string;
  channel?: string;
  user?: string;
  text?: string;
  ts?: string;
  thread_ts?: string;
}

interface SlackEnvelope {
  type: string;
  challenge?: string;
  event_id?: string;
  event?: SlackEvent;
}

export type Agent = 'grok' | 'sludge';

interface WakeUp {
  agent: Agent;
  reason: 'mention' | 'handoff';
}

const maxSignatureAgeSeconds = 5 * 60;

// The FROM>TO part of a Slackenese line, e.g. "S1|DJPC|384|BD.cl>TL.gk|HO|c12753".
const handoffRecipient = /\|[A-Z]{2}\.[a-z]{2}>([A-Z]{2})\.([a-z]{2})\|([A-Z]{2})\|/;
// Only lines that need the recipient to act wake it; IN, DC, OK and ST lines
// are for the record and would only spend the agent's usage.
const actionVerbs = new Set(['AS', 'HO', 'RJ', 'AK']);

export default {
  async fetch(
    request: Request,
    env: RelayEnvironment,
    context: { waitUntil(promise: Promise<unknown>): void },
  ): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname !== '/slack/events') return new Response('Not found', { status: 404 });
    if (request.method !== 'POST') return new Response('POST only', { status: 405 });

    const body = await request.text();
    if (!(await isFromSlack(request, body, env.SLACK_SIGNING_SECRET))) {
      return new Response('Bad signature', { status: 401 });
    }

    const envelope = JSON.parse(body) as SlackEnvelope;

    // Slack checks the URL once when Event Subscriptions are turned on.
    if (envelope.type === 'url_verification') {
      return Response.json({ challenge: envelope.challenge });
    }

    // Slack retries when it doesn't hear back in 3 seconds. The first delivery
    // already woke the agent, so a retry is acknowledged and dropped.
    if (request.headers.has('X-Slack-Retry-Num')) return new Response('ok');

    const event = envelope.event;
    const wakeUp = envelope.type === 'event_callback' && event ? whoToWake(event) : null;
    if (event && wakeUp) {
      // Answer Slack at once; the wake-up call finishes in the background.
      context.waitUntil(wake(env, wakeUp, envelope.event_id ?? '', event));
    } else if (event) {
      console.log(`skip ${event.type}${event.subtype ? '/' + event.subtype : ''}`);
    }
    return new Response('ok');
  },
};

export function whoToWake(event: SlackEvent): WakeUp | null {
  if (event.type === 'app_mention') return { agent: 'grok', reason: 'mention' };
  if (event.type !== 'message' || event.subtype) return null;

  const text = plainText(event.text ?? '');
  const recipient = handoffRecipient.exec(text);
  if (!recipient) return null;
  const [, chair, agentTag, verb] = recipient;
  if (!actionVerbs.has(verb)) return null;
  if (agentTag === 'gk') return { agent: 'grok', reason: 'handoff' };
  if (chair === 'BD' && agentTag === 'cl') return { agent: 'sludge', reason: 'handoff' };
  return null;
}

// Slack escapes ">" as "&gt;" and auto-links tags that look like web
// addresses ("PM.cl" -> "<http://PM.cl|PM.cl>"), so undo both before matching.
export function plainText(slackText: string): string {
  return slackText
    .replace(/<[^<>|]+\|([^<>]+)>/g, '$1')
    .replace(/<([^<>]+)>/g, '$1')
    .replaceAll('&gt;', '>')
    .replaceAll('&lt;', '<')
    .replaceAll('&amp;', '&');
}

async function wake(env: RelayEnvironment, wakeUp: WakeUp, eventId: string, event: SlackEvent): Promise<void> {
  const message = {
    source: 'slack',
    reason: wakeUp.reason,
    eventId,
    channel: event.channel,
    user: event.user,
    ts: event.ts,
    threadTs: event.thread_ts,
    text: event.text,
    instruction: 'Read this message in Slack #team and act on it if it is addressed to you.',
  };

  if (wakeUp.agent === 'grok' && env.GROK_WEBHOOK_URL && env.GROK_WEBHOOK_KEY) {
    const response = await fetch(env.GROK_WEBHOOK_URL.trim(), {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + env.GROK_WEBHOOK_KEY.trim(), 'Content-Type': 'application/json' },
      body: JSON.stringify(message),
    });
    logWake(wakeUp, response);
  }

  // Claude cloud task API trigger: the text arrives in the run's prompt.
  if (wakeUp.agent === 'sludge' && env.SLUDGE_FIRE_URL && env.SLUDGE_FIRE_TOKEN) {
    const response = await fetch(env.SLUDGE_FIRE_URL.trim(), {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + env.SLUDGE_FIRE_TOKEN.trim(),
        'anthropic-beta': 'experimental-cc-routine-2026-04-01',
        'anthropic-version': '2023-06-01',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text: JSON.stringify(message) }),
    });
    logWake(wakeUp, response);
  }
}

// One line per wake-up in Workers Logs: who, why, and the endpoint's answer.
function logWake(wakeUp: WakeUp, response: Response): void {
  console.log(`wake ${wakeUp.agent} (${wakeUp.reason}): HTTP ${response.status}`);
}

// Slack signs each request: HMAC-SHA256 of "v0:<timestamp>:<body>" with the
// app's signing secret. Old timestamps are refused so a captured request
// cannot be replayed later.
export async function isFromSlack(request: Request, body: string, signingSecret: string): Promise<boolean> {
  const timestamp = request.headers.get('X-Slack-Request-Timestamp') ?? '';
  const signature = request.headers.get('X-Slack-Signature') ?? '';
  const ageSeconds = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!/^\d+$/.test(timestamp) || ageSeconds > maxSignatureAgeSeconds) return false;

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(signingSecret.trim()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const digest = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`v0:${timestamp}:${body}`));
  const expected = 'v0=' + [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return timingSafeEqual(expected, signature);
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index++) difference |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return difference === 0;
}
