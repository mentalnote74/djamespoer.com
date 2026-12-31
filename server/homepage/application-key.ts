/** Reproducible by the private reporting script without a public lookup table. */
export async function applicationKey(code: string): Promise<string> {
  const bytes = new TextEncoder().encode('portfolio:v1:' + code);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest, 0, 12), byte => byte.toString(16).padStart(2, '0')).join('');
}
