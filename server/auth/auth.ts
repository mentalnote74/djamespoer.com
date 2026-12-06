// SCRUM-252: passwordless sign-in for djamespoer.com. Design: SCRUM-251 (approved 2026-12-05).
//
// Passkeys (WebAuthn, discoverable credentials) are the main way in; an emailed one-time link
// is the first-visit method and the fallback. There are no passwords. Accounts live in the D1
// database `djamespoer-accounts`; sessions, links and challenges are stored only as hashes or
// single-use rows. Every state-changing route is a same-origin JSON POST, and every permission
// check happens here, never in the browser.
//
// Logs and auth_events never hold an email address, a token or an IP address.
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type AuthenticatorTransportFuture,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import {
  DEFAULT_DISPLAY_NAME,
  DISPLAY_NAME_MAX,
  LINK_SENT_MESSAGE,
  LINK_TOKEN_PARAM,
  PASSKEY_NICKNAME_MAX,
  cleanLabel,
  impersonatesOwner,
  normalEmail,
  type AuthErrorType,
  type AuthPasskey,
  type AuthRole,
  type AuthSessionResponse,
  type AuthSignInResponse,
  type AuthUser,
  type SignInMethod,
} from '../../src/app/features/auth/auth-contract';

export const SESSION_COOKIE = '__Host-djp_session';
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
export const LINK_TTL_MS = 15 * MINUTE;
export const SESSION_TTL_MS = 30 * DAY;
/** A session's expiry moves forward at most once a day, so renewal doesn't write on every request. */
const RENEW_AFTER_MS = DAY;
const CHALLENGE_TTL_MS = 5 * MINUTE;
/** Unused links one address may hold at once. More requests get the same reply and no email. */
export const LINKS_PER_EMAIL = 3;
const BODY_LIMIT = 64 * 1024;
const SENDER = { name: 'djamespoer.com', email: 'login@djamespoer.com' };
/** login@ receives nothing, so replies go to the site's support address. */
const REPLY_TO = { name: 'D. James Poer', email: 'djamespoer@djamespoer.com' };

// --- Bindings -----------------------------------------------------------------------------

/** The slice of Cloudflare D1 used here, so tests can run the real schema on node:sqlite. */
export interface AuthStatement {
  bind(...values: unknown[]): AuthStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes: number } }>;
}
export interface AuthDatabase {
  prepare(sql: string): AuthStatement;
  batch(statements: AuthStatement[]): Promise<unknown[]>;
}
export interface AuthEnv {
  ACCOUNTS?: AuthDatabase;
  /** Rate limiting binding, keyed per route and IP. */
  AUTH_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> };
  /** Worker secret: Brevo API key restricted to transactional email. */
  BREVO_API_KEY?: string;
}

export interface SignInEmail {
  to: string;
  subject: string;
  text: string;
  /** Brevo's tag for the message; sign-in links by default. */
  tag?: string;
}
export interface AuthDeps {
  now(): number;
  sendEmail(env: AuthEnv, message: SignInEmail): Promise<void>;
  webauthn: {
    generateRegistrationOptions: typeof generateRegistrationOptions;
    verifyRegistrationResponse: typeof verifyRegistrationResponse;
    generateAuthenticationOptions: typeof generateAuthenticationOptions;
    verifyAuthenticationResponse: typeof verifyAuthenticationResponse;
  };
}

/**
 * Brevo's transactional API. Brevo documents no per-message switch for click tracking, so the
 * email is plain text only (no HTML anchors to rewrite) and the token rides in the URL fragment.
 */
export async function brevoSend(env: AuthEnv, message: SignInEmail): Promise<void> {
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': env.BREVO_API_KEY!,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      sender: SENDER,
      to: [{ email: message.to }],
      replyTo: REPLY_TO,
      subject: message.subject,
      textContent: message.text,
      tags: [message.tag ?? 'sign-in-link'],
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error('brevo_' + response.status);
}

const defaultDeps: AuthDeps = {
  now: () => Date.now(),
  sendEmail: brevoSend,
  webauthn: {
    generateRegistrationOptions,
    verifyRegistrationResponse,
    generateAuthenticationOptions,
    verifyAuthenticationResponse,
  },
};

// --- Small helpers ------------------------------------------------------------------------

const encoder = new TextEncoder();

export function base64url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromBase64url(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
/** 256 random bits. */
function randomToken(): string {
  return base64url(crypto.getRandomValues(new Uint8Array(32)));
}
export async function sha256(value: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
  return [...digest].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function json(body: unknown, status = 200, headers: HeadersInit = {}): Response {
  const response = Response.json(body, { status, headers });
  response.headers.set('Cache-Control', 'no-store');
  return response;
}
const failure = (error: AuthErrorType, status: number, headers: HeadersInit = {}) =>
  json({ error }, status, headers);

function log(outcome: string): void {
  console.log(JSON.stringify({ event: 'auth', outcome }));
}

/** Passkeys work on djamespoer.com and its subdomains; local and preview hosts use their own. */
export function rpID(url: URL): string {
  return url.hostname === 'djamespoer.com' || url.hostname.endsWith('.djamespoer.com')
    ? 'djamespoer.com'
    : url.hostname;
}

/**
 * SCRUM-272: emailed sign-in links point only at the canonical site (or a local dev host),
 * never at whatever hostname the request arrived on, such as a workers.dev or preview URL.
 */
export function linkOrigin(url: URL): string | null {
  if (url.hostname === 'djamespoer.com' || url.hostname === 'www.djamespoer.com')
    return 'https://djamespoer.com';
  if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return url.origin;
  return null;
}

function sessionCookie(token: string, maxAgeMs: number): string {
  return `${SESSION_COOKIE}=${token}; Path=/; Max-Age=${Math.floor(maxAgeMs / 1000)}; HttpOnly; Secure; SameSite=Lax`;
}
const CLEAR_COOKIE = `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;

function cookieToken(request: Request): string | null {
  for (const part of (request.headers.get('Cookie') ?? '').split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === SESSION_COOKIE) return rest.join('=') || null;
  }
  return null;
}

/**
 * CSRF defence: a state-changing request must be a JSON POST whose Origin is this site.
 * Browsers always send Origin on a cross-site POST, and a form can't send application/json.
 */
export function sameOriginJson(request: Request): boolean {
  const url = new URL(request.url);
  return (
    request.method === 'POST' &&
    request.headers.get('Origin') === url.origin &&
    (request.headers.get('Content-Type') ?? '').split(';')[0].trim().toLowerCase() ===
      'application/json'
  );
}

async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  const text = await request.text();
  if (text.length > BODY_LIMIT) return null;
  if (!text) return {};
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

async function allowed(env: AuthEnv, bucket: string, request: Request): Promise<boolean> {
  if (!env.AUTH_LIMITER) return true;
  const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  try {
    return (await env.AUTH_LIMITER.limit({ key: `${bucket}:${ip}` })).success;
  } catch {
    return true;
  }
}

// --- Data access --------------------------------------------------------------------------

interface UserRow {
  id: string;
  email: string;
  display_name: string;
  role: AuthRole;
}
interface PasskeyRow {
  credential_id: string;
  user_id: string;
  public_key: string;
  sign_count: number;
  transports: string | null;
  nickname: string;
  created_at: number;
  last_used_at: number | null;
}

const publicUser = (row: UserRow): AuthUser => ({
  displayName: row.display_name,
  email: row.email,
  role: row.role,
});

async function event(db: AuthDatabase, type: string, userId: string | null, now: number) {
  await db
    .prepare('INSERT INTO auth_events (type, user_id, created_at) VALUES (?, ?, ?)')
    .bind(type, userId, now)
    .run();
}

async function createSession(db: AuthDatabase, userId: string, now: number): Promise<string> {
  const token = randomToken();
  await db
    .prepare(
      'INSERT INTO sessions (token_hash, user_id, created_at, expires_at, last_seen_at) VALUES (?, ?, ?, ?, ?)',
    )
    .bind(await sha256(token), userId, now, now + SESSION_TTL_MS, now)
    .run();
  return sessionCookie(token, SESSION_TTL_MS);
}

export interface CurrentSession {
  user: UserRow;
  tokenHash: string;
  /** A refreshed cookie, when this request renewed the session. */
  renewal?: string;
}

/** The signed-in visitor, renewing the session on use. Null when signed out or expired. */
export async function currentSession(
  request: Request,
  env: AuthEnv,
  deps: Pick<AuthDeps, 'now'> = defaultDeps,
): Promise<CurrentSession | null> {
  const token = cookieToken(request);
  const db = env.ACCOUNTS;
  if (!token || !db) return null;
  const now = deps.now();
  const tokenHash = await sha256(token);
  const row = await db
    .prepare(
      `SELECT s.last_seen_at, u.id, u.email, u.display_name, u.role
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .bind(tokenHash, now)
    .first<UserRow & { last_seen_at: number }>();
  if (!row) return null;
  const { last_seen_at, ...user } = row;
  if (now - last_seen_at < RENEW_AFTER_MS) return { user, tokenHash };
  await db
    .prepare('UPDATE sessions SET expires_at = ?, last_seen_at = ? WHERE token_hash = ?')
    .bind(now + SESSION_TTL_MS, now, tokenHash)
    .run();
  return { user, tokenHash, renewal: sessionCookie(token, SESSION_TTL_MS) };
}

/**
 * Server-side authorization for any Worker route (SCRUM-253 comments first). Returns the
 * signed-in user when they hold `role` (an owner also holds `member`), otherwise a 401/403.
 */
export async function authorize(
  request: Request,
  env: AuthEnv,
  role: AuthRole = 'member',
  deps: Pick<AuthDeps, 'now'> = defaultDeps,
): Promise<CurrentSession | Response> {
  const session = await currentSession(request, env, deps);
  if (!session) return failure('signed_out', 401);
  if (role === 'owner' && session.user.role !== 'owner') return failure('forbidden', 403);
  return session;
}

/** Consumes a WebAuthn challenge exactly once; false when unknown, expired or someone else's. */
async function consumeChallenge(
  db: AuthDatabase,
  challenge: string,
  purpose: 'register' | 'login',
  userId: string | null,
  now: number,
): Promise<boolean> {
  const result = await db
    .prepare(
      `DELETE FROM auth_challenges
       WHERE challenge = ? AND purpose = ? AND user_id IS ? AND expires_at > ?`,
    )
    .bind(challenge, purpose, userId, now)
    .run();
  return result.meta.changes === 1;
}

async function storeChallenge(
  db: AuthDatabase,
  challenge: string,
  purpose: 'register' | 'login',
  userId: string | null,
  now: number,
) {
  await db.batch([
    db.prepare('DELETE FROM auth_challenges WHERE expires_at <= ?').bind(now),
    db
      .prepare(
        'INSERT INTO auth_challenges (challenge, purpose, user_id, expires_at) VALUES (?, ?, ?, ?)',
      )
      .bind(challenge, purpose, userId, now + CHALLENGE_TTL_MS),
  ]);
}

// --- Email ---------------------------------------------------------------------------------

export function signInEmail(to: string, link: string): SignInEmail {
  return {
    to,
    subject: 'Your sign-in link for djamespoer.com',
    text: [
      'Use this link to sign in to djamespoer.com:',
      '',
      link,
      '',
      'It works once and expires in 15 minutes. The page it opens has a Sign in button, so',
      'nothing happens until you press it.',
      '',
      "If you didn't ask for this, you can ignore this email. No one can sign in without the link.",
      '',
      'Questions? Reply to this email and it will reach James at djamespoer@djamespoer.com.',
    ].join('\n'),
  };
}

// --- Routes ---------------------------------------------------------------------------------

type Handler = (
  request: Request,
  env: AuthEnv & { ACCOUNTS: AuthDatabase },
  deps: AuthDeps,
  body: Record<string, unknown>,
) => Promise<Response>;

/** POST /api/auth/email/start — identical reply for every address. */
const startEmail: Handler = async (request, env, deps, body) => {
  if (!(await allowed(env, 'email-start', request))) return failure('rate_limited', 429);
  const email = normalEmail(body['email']);
  if (!email) return failure('invalid_email', 400);
  if (!env.BREVO_API_KEY) return failure('unavailable', 503);
  const site = linkOrigin(new URL(request.url));
  if (!site) return failure('unavailable', 503);
  const db = env.ACCOUNTS;
  const now = deps.now();
  await db.batch([
    db.prepare('DELETE FROM login_tokens WHERE expires_at <= ?').bind(now),
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now),
  ]);
  const open = await db
    .prepare('SELECT COUNT(*) AS n FROM login_tokens WHERE email = ? AND expires_at > ?')
    .bind(email, now)
    .first<{ n: number }>();
  // Per-address limit: the same reply, and no email, so the limit can't be used to probe.
  if ((open?.n ?? 0) >= LINKS_PER_EMAIL) {
    log('link_limited');
    return json({ message: LINK_SENT_MESSAGE }, 202);
  }
  const token = randomToken();
  await db
    .prepare('INSERT INTO login_tokens (token_hash, email, expires_at) VALUES (?, ?, ?)')
    .bind(await sha256(token), email, now + LINK_TTL_MS)
    .run();
  const link = `${site}/sign-in/link#${LINK_TOKEN_PARAM}=${token}`;
  try {
    await deps.sendEmail(env, signInEmail(email, link));
  } catch {
    log('link_send_failed');
    return failure('unavailable', 503);
  }
  await event(db, 'link_requested', null, now);
  log('link_sent');
  return json({ message: LINK_SENT_MESSAGE }, 202);
};

/** POST /api/auth/email/verify — the emailed link's Sign in button. */
const verifyEmail: Handler = async (request, env, deps, body) => {
  if (!(await allowed(env, 'email-verify', request))) return failure('rate_limited', 429);
  const token = body['token'];
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token))
    return failure('link_invalid', 400);
  const db = env.ACCOUNTS;
  const now = deps.now();
  const tokenHash = await sha256(token);
  const row = await db
    .prepare('SELECT email, expires_at, used_at FROM login_tokens WHERE token_hash = ?')
    .bind(tokenHash)
    .first<{ email: string; expires_at: number; used_at: number | null }>();
  if (!row) return failure('link_invalid', 400);
  if (row.used_at !== null) return failure('link_used', 410);
  if (row.expires_at <= now) return failure('link_expired', 410);
  // The conditional update is the single-use guarantee, even for two simultaneous clicks.
  const claimed = await db
    .prepare(
      'UPDATE login_tokens SET used_at = ? WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?',
    )
    .bind(now, tokenHash, now)
    .run();
  if (claimed.meta.changes !== 1) return failure('link_used', 410);
  let user = await db
    .prepare('SELECT id, email, display_name, role FROM users WHERE email = ?')
    .bind(row.email)
    .first<UserRow>();
  const created = !user;
  if (!user) {
    user = { id: crypto.randomUUID(), email: row.email, display_name: DEFAULT_DISPLAY_NAME, role: 'member' };
    await db
      .prepare(
        'INSERT INTO users (id, email, display_name, role, created_at) VALUES (?, ?, ?, ?, ?)',
      )
      .bind(user.id, user.email, user.display_name, user.role, now)
      .run();
  }
  const cookie = await createSession(db, user.id, now);
  await event(db, created ? 'sign_up_email' : 'sign_in_email', user.id, now);
  log(created ? 'sign_up' : 'sign_in');
  const response: AuthSignInResponse = { user: publicUser(user), created, method: 'email' };
  return json(response, 200, { 'Set-Cookie': cookie });
};

/** POST /api/auth/passkey/login/options — for conditional mediation or a button. */
const loginOptions: Handler = async (request, env, deps) => {
  if (!(await allowed(env, 'passkey', request))) return failure('rate_limited', 429);
  const options = await deps.webauthn.generateAuthenticationOptions({
    rpID: rpID(new URL(request.url)),
    userVerification: 'preferred',
  });
  await storeChallenge(env.ACCOUNTS, options.challenge, 'login', null, deps.now());
  return json(options);
};

/** POST /api/auth/passkey/login/verify */
const loginVerify: Handler = async (request, env, deps, body) => {
  if (!(await allowed(env, 'passkey', request))) return failure('rate_limited', 429);
  const response = body['response'] as AuthenticationResponseJSON | undefined;
  if (!response || typeof response !== 'object' || typeof response.id !== 'string')
    return failure('invalid_request', 400);
  const db = env.ACCOUNTS;
  const now = deps.now();
  const passkey = await db
    .prepare('SELECT * FROM passkeys WHERE credential_id = ?')
    .bind(response.id)
    .first<PasskeyRow>();
  if (!passkey) return failure('passkey_failed', 400);
  const url = new URL(request.url);
  let verified;
  try {
    verified = await deps.webauthn.verifyAuthenticationResponse({
      response,
      expectedChallenge: (challenge) => consumeChallenge(db, challenge, 'login', null, now),
      expectedOrigin: url.origin,
      expectedRPID: rpID(url),
      requireUserVerification: false,
      credential: {
        id: passkey.credential_id,
        publicKey: fromBase64url(passkey.public_key),
        counter: passkey.sign_count,
        transports: passkey.transports
          ? (JSON.parse(passkey.transports) as AuthenticatorTransportFuture[])
          : undefined,
      },
    });
  } catch {
    verified = null;
  }
  if (!verified?.verified) {
    log('passkey_failed');
    return failure('passkey_failed', 400);
  }
  await db
    .prepare('UPDATE passkeys SET sign_count = ?, last_used_at = ? WHERE credential_id = ?')
    .bind(verified.authenticationInfo.newCounter, now, passkey.credential_id)
    .run();
  const user = await db
    .prepare('SELECT id, email, display_name, role FROM users WHERE id = ?')
    .bind(passkey.user_id)
    .first<UserRow>();
  if (!user) return failure('passkey_failed', 400);
  const cookie = await createSession(db, user.id, now);
  await event(db, 'sign_in_passkey', user.id, now);
  log('sign_in');
  const result: AuthSignInResponse = { user: publicUser(user), created: false, method: 'passkey' };
  return json(result, 200, { 'Set-Cookie': cookie });
};

/** Routes that need a signed-in visitor receive the session as well. */
type SignedInHandler = (
  request: Request,
  env: AuthEnv & { ACCOUNTS: AuthDatabase },
  deps: AuthDeps,
  body: Record<string, unknown>,
  session: CurrentSession,
) => Promise<Response>;

async function passkeysOf(db: AuthDatabase, userId: string): Promise<AuthPasskey[]> {
  const { results } = await db
    .prepare(
      'SELECT credential_id, nickname, created_at, last_used_at FROM passkeys WHERE user_id = ? ORDER BY created_at',
    )
    .bind(userId)
    .all<PasskeyRow>();
  return results.map((p) => ({
    id: p.credential_id,
    nickname: p.nickname,
    createdAt: p.created_at,
    lastUsedAt: p.last_used_at,
  }));
}

const registerOptions: SignedInHandler = async (request, env, deps, _body, { user }) => {
  const db = env.ACCOUNTS;
  const { results } = await db
    .prepare('SELECT credential_id, transports FROM passkeys WHERE user_id = ?')
    .bind(user.id)
    .all<PasskeyRow>();
  const options = await deps.webauthn.generateRegistrationOptions({
    rpName: 'djamespoer.com',
    rpID: rpID(new URL(request.url)),
    userID: encoder.encode(user.id),
    userName: user.email,
    userDisplayName: user.display_name,
    attestationType: 'none',
    excludeCredentials: results.map((p) => ({
      id: p.credential_id,
      transports: p.transports ? JSON.parse(p.transports) : undefined,
    })),
    authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' },
  });
  await storeChallenge(db, options.challenge, 'register', user.id, deps.now());
  return json(options);
};

const registerVerify: SignedInHandler = async (request, env, deps, body, { user }) => {
  const response = body['response'] as RegistrationResponseJSON | undefined;
  if (!response || typeof response !== 'object') return failure('invalid_request', 400);
  const nickname = cleanLabel(body['nickname'], PASSKEY_NICKNAME_MAX) ?? 'Passkey';
  const db = env.ACCOUNTS;
  const now = deps.now();
  const url = new URL(request.url);
  let verified;
  try {
    verified = await deps.webauthn.verifyRegistrationResponse({
      response,
      expectedChallenge: (challenge) => consumeChallenge(db, challenge, 'register', user.id, now),
      expectedOrigin: url.origin,
      expectedRPID: rpID(url),
      requireUserVerification: false,
    });
  } catch {
    verified = null;
  }
  if (!verified?.verified) {
    log('passkey_add_failed');
    return failure('passkey_failed', 400);
  }
  const { credential } = verified.registrationInfo;
  await db
    .prepare(
      `INSERT INTO passkeys (credential_id, user_id, public_key, sign_count, transports, nickname, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      credential.id,
      user.id,
      base64url(credential.publicKey),
      credential.counter,
      credential.transports ? JSON.stringify(credential.transports) : null,
      nickname,
      now,
    )
    .run();
  await event(db, 'passkey_added', user.id, now);
  return json({ passkeys: await passkeysOf(db, user.id) });
};

const renamePasskey: SignedInHandler = async (_request, env, _deps, body, { user }) => {
  const nickname = cleanLabel(body['nickname'], PASSKEY_NICKNAME_MAX);
  if (typeof body['id'] !== 'string' || !nickname) return failure('invalid_request', 400);
  const result = await env.ACCOUNTS.prepare(
    'UPDATE passkeys SET nickname = ? WHERE credential_id = ? AND user_id = ?',
  )
    .bind(nickname, body['id'], user.id)
    .run();
  if (result.meta.changes !== 1) return failure('invalid_request', 404);
  return json({ passkeys: await passkeysOf(env.ACCOUNTS, user.id) });
};

const removePasskey: SignedInHandler = async (_request, env, deps, body, { user }) => {
  if (typeof body['id'] !== 'string') return failure('invalid_request', 400);
  const result = await env.ACCOUNTS.prepare(
    'DELETE FROM passkeys WHERE credential_id = ? AND user_id = ?',
  )
    .bind(body['id'], user.id)
    .run();
  if (result.meta.changes !== 1) return failure('invalid_request', 404);
  await event(env.ACCOUNTS, 'passkey_removed', user.id, deps.now());
  return json({ passkeys: await passkeysOf(env.ACCOUNTS, user.id) });
};

const updateProfile: SignedInHandler = async (_request, env, _deps, body, { user }) => {
  const displayName = cleanLabel(body['displayName'], DISPLAY_NAME_MAX);
  if (!displayName) return failure('invalid_request', 400);
  const db = env.ACCOUNTS;
  if (user.role !== 'owner') {
    // SCRUM-273: members can't take a name that reads as the owner's.
    const { results: owners } = await db
      .prepare("SELECT display_name FROM users WHERE role = 'owner'")
      .all<{ display_name: string }>();
    if (owners.some((owner) => impersonatesOwner(displayName, owner.display_name)))
      return failure('name_reserved', 400);
  }
  const statements = [
    db.prepare('UPDATE users SET display_name = ? WHERE id = ?').bind(displayName, user.id),
  ];
  // SCRUM-273: bylines are read live, so a member's new name goes back through moderation
  // rather than appearing on comments the owner approved under the old one.
  if (user.role !== 'owner' && displayName !== user.display_name)
    statements.push(
      db
        .prepare(
          "UPDATE comments SET status = 'pending', approved_at = NULL WHERE user_id = ? AND status = 'approved'",
        )
        .bind(user.id),
    );
  await db.batch(statements);
  return json({ user: publicUser({ ...user, display_name: displayName }) });
};

const signOut: SignedInHandler = async (_request, env, deps, _body, { user, tokenHash }) => {
  await env.ACCOUNTS.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
  await event(env.ACCOUNTS, 'sign_out', user.id, deps.now());
  return json({ user: null }, 200, { 'Set-Cookie': CLEAR_COOKIE });
};

const signOutEverywhere: SignedInHandler = async (_request, env, deps, _body, { user }) => {
  await env.ACCOUNTS.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id).run();
  await event(env.ACCOUNTS, 'sign_out_everywhere', user.id, deps.now());
  return json({ user: null }, 200, { 'Set-Cookie': CLEAR_COOKIE });
};

/** Requires `{ "confirm": "delete" }`, which the account page sends only after its confirm step. */
const deleteAccount: SignedInHandler = async (_request, env, deps, body, { user }) => {
  if (body['confirm'] !== 'delete') return failure('invalid_request', 400);
  const db = env.ACCOUNTS;
  await db.batch([
    db.prepare('DELETE FROM comments WHERE user_id = ?').bind(user.id),
    db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id),
    db.prepare('DELETE FROM passkeys WHERE user_id = ?').bind(user.id),
    db.prepare('DELETE FROM auth_challenges WHERE user_id = ?').bind(user.id),
    db.prepare('DELETE FROM login_tokens WHERE email = ?').bind(user.email),
    db.prepare('UPDATE auth_events SET user_id = NULL WHERE user_id = ?').bind(user.id),
    db.prepare('DELETE FROM users WHERE id = ?').bind(user.id),
  ]);
  await event(db, 'account_deleted', null, deps.now());
  log('account_deleted');
  return json({ user: null }, 200, { 'Set-Cookie': CLEAR_COOKIE });
};

const publicRoutes: Record<string, Handler> = {
  '/api/auth/email/start': startEmail,
  '/api/auth/email/verify': verifyEmail,
  '/api/auth/passkey/login/options': loginOptions,
  '/api/auth/passkey/login/verify': loginVerify,
};
const signedInRoutes: Record<string, SignedInHandler> = {
  '/api/auth/passkey/register/options': registerOptions,
  '/api/auth/passkey/register/verify': registerVerify,
  '/api/auth/passkey/rename': renamePasskey,
  '/api/auth/passkey/remove': removePasskey,
  '/api/auth/profile': updateProfile,
  '/api/auth/sign-out': signOut,
  '/api/auth/sign-out-everywhere': signOutEverywhere,
  '/api/auth/delete-account': deleteAccount,
};

/** Every /api/auth/* request. */
export async function handleAuth(
  request: Request,
  env: AuthEnv,
  deps: AuthDeps = defaultDeps,
): Promise<Response> {
  const { pathname, search } = new URL(request.url);
  if (!env.ACCOUNTS) return failure('unavailable', 503);
  const db = env.ACCOUNTS;
  const bound = { ...env, ACCOUNTS: db };
  try {
    if (pathname === '/api/auth/session') {
      if (request.method !== 'GET') return failure('invalid_request', 405, { Allow: 'GET' });
      if (search) return failure('invalid_request', 400);
      const session = await currentSession(request, env, deps);
      const body: AuthSessionResponse = session
        ? { user: publicUser(session.user), passkeys: await passkeysOf(db, session.user.id) }
        : { user: null };
      return json(body, 200, session?.renewal ? { 'Set-Cookie': session.renewal } : {});
    }
    const open = publicRoutes[pathname];
    const signedIn = signedInRoutes[pathname];
    if (!open && !signedIn) return failure('invalid_request', 404);
    if (request.method !== 'POST') return failure('invalid_request', 405, { Allow: 'POST' });
    if (search || !sameOriginJson(request)) {
      log('origin_rejected');
      return failure('forbidden', 403);
    }
    const body = await readBody(request);
    if (!body) return failure('invalid_request', 400);
    if (open) return await open(request, bound, deps, body);
    const session = await currentSession(request, env, deps);
    if (!session) return failure('signed_out', 401);
    const response = await signedIn(request, bound, deps, body, session);
    if (session.renewal && !response.headers.has('Set-Cookie'))
      response.headers.set('Set-Cookie', session.renewal);
    return response;
  } catch {
    log('error');
    return failure('unavailable', 503);
  }
}
