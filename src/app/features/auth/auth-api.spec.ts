import { AuthApi, SIGNED_IN_HINT } from './auth-api';
import { cleanLabel, normalEmail } from './auth-contract';
import { safeNext } from './sign-in/sign-in';

describe('AuthApi (SCRUM-252 boundary)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends same-origin JSON POSTs and passes only known error codes through', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const api = new AuthApi();
    fetchMock.mockResolvedValueOnce(Response.json({ message: 'sent' }, { status: 202 }));
    expect(await api.startEmail('a@example.test')).toEqual({ ok: true, value: { message: 'sent' } });
    const [path, init] = fetchMock.mock.calls[0];
    expect(path).toBe('/api/auth/email/start');
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('same-origin');
    expect(init.headers['Content-Type']).toBe('application/json');
    fetchMock.mockResolvedValueOnce(Response.json({ error: 'link_used' }, { status: 410 }));
    expect(await api.verifyEmail('t')).toEqual({ ok: false, error: 'link_used' });
    fetchMock.mockResolvedValueOnce(Response.json({ error: '<script>' }, { status: 400 }));
    expect(await api.verifyEmail('t')).toEqual({ ok: false, error: 'unavailable' });
    fetchMock.mockRejectedValueOnce(new TypeError('offline'));
    expect(await api.session()).toEqual({ ok: false, error: 'unavailable' });
  });

  it('keeps the signed-in hint in step with every reply that knows (SCRUM-262)', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    localStorage.removeItem(SIGNED_IN_HINT);
    const api = new AuthApi();
    api.restoreHint();
    expect(api.signedIn()).toBe(false);
    const user = { displayName: 'Ada', email: 'a@example.test', role: 'member' };
    fetchMock.mockResolvedValueOnce(Response.json({ user, created: false, method: 'email' }));
    await api.verifyEmail('t');
    expect(api.signedIn()).toBe(true);
    expect(localStorage.getItem(SIGNED_IN_HINT)).toBe('1');
    fetchMock.mockResolvedValueOnce(Response.json({ error: 'signed_out' }, { status: 401 }));
    await api.updateProfile('Ada');
    expect(api.signedIn()).toBe(false);
    expect(localStorage.getItem(SIGNED_IN_HINT)).toBeNull();
    fetchMock.mockResolvedValueOnce(Response.json({ user }));
    await api.session();
    fetchMock.mockResolvedValueOnce(Response.json({ user: null }));
    await api.signOut(false);
    expect(api.signedIn()).toBe(false);
  });

  it('returns only to same-site paths after sign-in', () => {
    expect(safeNext('/blognostisphere/some-post')).toBe('/blognostisphere/some-post');
    for (const next of [undefined, '', '//evil.example', 'https://evil.example', '/\\evil', '/sign-in/link'])
      expect(safeNext(next)).toBe('/account');
  });

  it('normalizes addresses and labels the same way the Worker does', () => {
    expect(normalEmail('  Name@Example.TEST ')).toBe('name@example.test');
    expect(normalEmail('no-at-sign')).toBeNull();
    expect(cleanLabel(' Ada​  Lovelace ', 50)).toBe('Ada Lovelace');
    expect(cleanLabel('   ', 50)).toBeNull();
  });
});
