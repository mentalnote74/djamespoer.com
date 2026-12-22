// Wakes Grok when #team needs it.
//
// Slack sends events for the Grok app here. When Grok is @mentioned, or a
// Slackenese line hands Grok the baton (">TL.gk|" or ">UX.gk|"), this Worker
// forwards a short summary to Grok Bot's routine webhook, which starts a run.
// Nothing else is stored or forwarded.

export interface RelayEnvironment {
  SLACK_SIGNING_SECRET: string;
  GROK_WEBHOOK_URL: string;
  GROK_WEBHOOK_KEY: string;
}

interface SlackEvent {
  type: string;
  subtype?: string;
  bot_id?: string;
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

const maxSignatureAgeSeconds = 5 * 60;

// A Slackenese line addressed to Grok, e.g. "S1|DJPC|384|BD.cl>TL.gk|HO|c12753".
const handoffToGrok = /\|[A-Z]{2}\.[a-z]{2}>(TL|UX)\.gk\|/;

export default {
  async fetch(request: Request, env: RelayEnvironment, context: { waitUntil(promise: Promise<unknown>): void }): Promise<Response> {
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
    // already woke Grok, so a retry is acknowledged and dropped.
    if (request.headers.has('X-Slack-Retry-Num')) return new Response('ok');

    const event = envelope.event;
    if (envelope.type === 'event_callback' && event && shouldWakeGrok(event)) {
      // Answer Slack at once; the webhook call finishes in the background.
      context.waitUntil(wakeGrok(env, envelope.event_id ?? '', event));
    }
    return new Response('ok');
  },
};

export function shouldWakeGrok(event: SlackEvent): boolean {
  if (event.type === 'app_mention') return true;
  if (event.type !== 'message' || event.subtype) return false;
  return handoffToGrok.test(event.text ?? '');
}

async function wakeGrok(env: RelayEnvironment, eventId: string, event: SlackEvent): Promise<void> {
  const reason = event.type === 'app_mention' ? 'mention' : 'handoff';
  await fetch(env.GROK_WEBHOOK_URL.trim(), {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + env.GROK_WEBHOOK_KEY.trim(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      source: 'slack',
      reason,
      eventId,
      channel: event.channel,
      user: event.user,
      ts: event.ts,
      threadTs: event.thread_ts,
      text: event.text,
      instruction: 'Read this message in Slack #team and act on it if it is addressed to you.',
    }),
  });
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
