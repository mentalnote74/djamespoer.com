import type { ApplicationHomepageBucket } from './application-homepage';

const legacyKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];

export async function legacyApplicationKey(url: URL): Promise<string | null> {
  if (url.pathname !== '/' || url.searchParams.get('utm_source') !== 'dottie') return null;

  const values = legacyKeys.map(key => url.searchParams.getAll(key));
  if (values.some((items, index) => items.length > 1 ||
      (!items.length && index < 4) ||
      items.some(value => !/^[a-zA-Z0-9_.-]{1,80}$/.test(value)))) return null;

  const key = JSON.stringify(values.map(items => items[0] ?? ''));
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  return 'legacy/' + hex + '.json';
}

export async function legacyApplicationRedirect(url: URL, bucket?: ApplicationHomepageBucket): Promise<Response | null> {
  if (!bucket) return null;
  try {
    const key = await legacyApplicationKey(url);
    if (!key) return null;
    const object = await bucket.get(key);
    if (!object || object.size > 256) return null;
    const alias = JSON.parse(await object.text());
    if (typeof alias?.code !== 'string' || !/^c-[a-z0-9]{4,16}$/.test(alias.code)) return null;
    return new Response(null, {
      status: 302,
      headers: { Location: '/' + alias.code + url.search, 'Cache-Control': 'no-store' },
    });
  } catch {
    return null;
  }
}
