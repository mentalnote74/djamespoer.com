// Wakes whoever sits in a chair when #team hands that chair the baton.
//
// Slack sends every #team message here. When a Slackenese line hands a chair
// work ("...>UX.gk|HO|..."), this Worker looks the chair up in ROSTER and calls
// that agent's wake-up endpoint. A seat is a chair ("BD"), or a chair and agent
// tag ("LD.cl") when several agents share the chair and only one should wake.
//
// The direct route is POST /wake/<SEAT> ("/wake/UX.gk"). It rings one agent
// without a Slack message, and the answer says whether the ring was accepted.
//
// Moving a different agent into a chair is one ROSTER edit plus that agent's
// endpoint secrets. #team stays the record and the fallback.
//
//   ROSTER (var)       {"UX.gk":"grok","LD.cl":"claude","BD":"sludge","mention":"grok"}
//   <AGENT>_WAKE_URL   that agent's wake-up endpoint (secret)
//   <AGENT>_WAKE_KEY   its bearer key (secret)
//
// A Claude cloud task trigger URL gets the routine fire format; any other URL
// gets a JSON webhook. An agent whose secrets are not set is skipped.

export interface RelayEnvironment {
  SLACK_SIGNING_SECRET: string;
  ROSTER?: string;
  // Lets Thingamajob and the agents ring a seat at POST /wake/<SEAT>.
  CHAIR_WAKE_KEY?: string;
  [secret: string]: string | undefined;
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

interface WakeUp {
  agent: string;
  chair: string;
  reason: 'mention' | 'handoff' | 'report';
}

type Roster = Record<string, string>;

// Secret names set before the roster existed. Cloudflare can't read a secret
// back to copy it, so these stay valid until each is re-set under the new name.
const legacySecrets: Record<string, [string, string]> = {
  GROK: ['GROK_WEBHOOK_URL', 'GROK_WEBHOOK_KEY'],
  SLUDGE: ['SLUDGE_FIRE_URL', 'SLUDGE_FIRE_TOKEN'],
};

const maxSignatureAgeSeconds = 5 * 60;

// The FROM>TO part of a Slackenese line, e.g. "S1|DJPC|384|BD.cl>TL.gk|HO|c12753".
// TO can list several recipients: "PM.cg>LD.cl,TL.gk".
const handoffLine = /\|[A-Z]{2}\.[a-z]{2}>([A-Za-z., ]+)\|([A-Z]{2})\|/g;
const recipientTag = /^([A-Z]{2})\.[a-z]{2}$/;
// Only lines that need the recipient to act wake it; IN, DC, OK and ST lines
// are for the record and would only spend the agent's usage.
const actionVerbs = new Set(['AS', 'HO', 'RJ', 'AK', 'BL']);

export default {
  async fetch(
    request: Request,
    env: RelayEnvironment,
    context: { waitUntil(promise: Promise<unknown>): void },
  ): Promise<Response> {
    const { pathname } = new URL(request.url);
    const chairWake = /^\/wake\/([A-Z]{2}(?:\.[a-z]{2})?)$/.exec(pathname);
    if (chairWake) return wakeChair(request, env, chairWake[1]);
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
    const wakeUps = envelope.type === 'event_callback' && event ? whoToWake(event, roster(env)) : [];
    if (event && wakeUps.length > 0) {
      // Answer Slack at once; the wake-up calls finish in the background.
      for (const wakeUp of wakeUps) context.waitUntil(wake(env, wakeUp, envelope.event_id ?? '', event));
    } else if (event) {
      console.log(`skip ${event.type}${event.subtype ? '/' + event.subtype : ''}`);
    }
    return new Response('ok');
  },
};

// Everyone a message hands work to. Each agent is listed once, however many
// lines name it, so one message never wakes the same agent twice.
export function whoToWake(event: SlackEvent, seats: Roster): WakeUp[] {
  if (event.type === 'app_mention') {
    return seats.mention ? [{ agent: seats.mention, chair: 'mention', reason: 'mention' }] : [];
  }
  if (event.type !== 'message' || event.subtype) return [];

  const wakeUps = new Map<string, WakeUp>();
  for (const [, recipients, verb] of plainText(event.text ?? '').matchAll(handoffLine)) {
    if (!actionVerbs.has(verb)) continue;
    for (const recipient of recipients.split(',').map((tag) => tag.trim())) {
      const chair = recipientTag.exec(recipient)?.[1];
      if (!chair) continue;
      const agent = agentInSeat(recipient, seats);
      if (agent && !wakeUps.has(agent)) wakeUps.set(agent, { agent, chair, reason: 'handoff' });
    }
  }
  return [...wakeUps.values()];
}

// A tagged seat ("UX.gk") wins; otherwise whoever holds the whole chair ("UX").
function agentInSeat(seat: string, seats: Roster): string | undefined {
  return seats[seat] ?? seats[seat.slice(0, 2)];
}

function roster(env: RelayEnvironment): Roster {
  try {
    const seats: unknown = JSON.parse(env.ROSTER ?? '{}');
    return seats && typeof seats === 'object' ? (seats as Roster) : {};
  } catch {
    return {};
  }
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

// Callers name a seat, never an agent; the roster decides who that is.
async function wakeChair(request: Request, env: RelayEnvironment, chair: string): Promise<Response> {
  if (request.method !== 'POST') return new Response('POST only', { status: 405 });
  const expected = env.CHAIR_WAKE_KEY?.trim();
  const supplied = /^Bearer (\S+)$/.exec(request.headers.get('Authorization') ?? '')?.[1] ?? '';
  if (!expected || !timingSafeEqual(expected, supplied)) return new Response('Unauthorized', { status: 401 });
  const agent = agentInSeat(chair, roster(env));
  if (!agent) return new Response('No one sits in that chair', { status: 404 });
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return new Response('Send a JSON message', { status: 400 });
  const status = await deliver(env, { agent, chair, reason: 'report' }, { ...body, chair });
  return new Response(status ? 'woken ' + status : 'no endpoint', { status: status && status < 300 ? 200 : 502 });
}

async function wake(env: RelayEnvironment, wakeUp: WakeUp, eventId: string, event: SlackEvent): Promise<void> {
  const message = {
    source: 'slack',
    reason: wakeUp.reason,
    chair: wakeUp.chair,
    eventId,
    channel: event.channel,
    user: event.user,
    ts: event.ts,
    threadTs: event.thread_ts,
    text: event.text,
    instruction: 'Read this message in Slack #team and act on it if it is addressed to your chair.',
  };
  await deliver(env, wakeUp, message);
}

// Sends one wake-up to the agent's endpoint. Returns the HTTP status, or 0
// when the agent has no endpoint secrets.
async function deliver(env: RelayEnvironment, wakeUp: WakeUp, message: object): Promise<number> {
  const name = wakeUp.agent.toUpperCase();
  const url = (env[name + '_WAKE_URL'] ?? env[legacySecrets[name]?.[0]])?.trim();
  const key = (env[name + '_WAKE_KEY'] ?? env[legacySecrets[name]?.[1]])?.trim();
  if (!url || !key) {
    console.log(`no wake set up for ${wakeUp.agent}`);
    return 0;
  }

  // A Claude cloud task trigger takes the text that becomes the run's prompt.
  const routine = new URL(url).pathname.includes('/claude_code/routines/');
  const response = await fetch(url, {
    method: 'POST',
    headers: routine
      ? {
          Authorization: 'Bearer ' + key,
          'anthropic-beta': 'experimental-cc-routine-2026-04-01',
          'anthropic-version': '2023-06-01',
          'Content-Type': 'application/json',
        }
      : { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify(routine ? { text: JSON.stringify(message) } : message),
  });
  logWake(wakeUp, response);
  return response.status;
}

// One line per wake-up in Workers Logs: who, why, and the endpoint's answer.
function logWake(wakeUp: WakeUp, response: Response): void {
  console.log(`wake ${wakeUp.agent} for ${wakeUp.chair} (${wakeUp.reason}): HTTP ${response.status}`);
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
