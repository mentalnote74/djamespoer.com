import { openSession, type SpeedReaderSession } from './speed-reader-session';
import type { SpeedReaderSource } from './speed-reader-source';

describe('Speedreader session', () => {
  const track = vi.fn(() => true);
  const onSpeed = vi.fn();
  const sessions: SpeedReaderSession[] = [];

  async function open(source: SpeedReaderSource) {
    const session = await openSession(source, {
      wpm: 300,
      document,
      analytics: { track },
      onSpeed,
    });
    sessions.push(session);
    return session;
  }

  const actions = () => track.mock.calls.map((call) => (call as unknown[])[1]);

  beforeAll(() => {
    // jsdom does not scroll.
    Element.prototype.scrollIntoView ??= function () {};
  });

  beforeEach(() => {
    track.mockClear();
    onSpeed.mockClear();
  });

  afterEach(() => {
    sessions.splice(0).forEach((session) => session.destroy());
  });

  it('starts at the first word, with the sentence shown and nothing announced per word', async () => {
    const session = await open('First words here. Second sentence.');
    expect(session.status()).toBe('ready');
    expect(session.token()?.text).toBe('First');
    expect(session.announcement()).toBe('Ready. Press Play to start.');
    expect(session.context()).toBe('First words here.');
  });

  it('announces and reports only when playback starts, pauses or ends, once each', async () => {
    const session = await open('One two three. Four five six.');
    session.toggle();
    expect(session.announcement()).toBe('Playing at 300 words per minute.');
    expect(session.context()).toBe('');
    session.toggle();
    expect(session.announcement()).toBe('Paused. 0 percent read.');
    session.toggle();
    session.toggle();

    expect(actions()).toEqual([
      { location: 'page-content', action: 'start', reading_speed: '300' },
      { location: 'page-content', action: 'pause' },
    ]);
  });

  it('reports and saves a settled speed, not every slider step', async () => {
    const session = await open('One two three.');
    session.setWpm(400);
    session.setWpm(425);
    expect(track).not.toHaveBeenCalled();

    session.commitWpm();
    expect(onSpeed).toHaveBeenCalledExactlyOnceWith(425);
    expect(actions()).toEqual([
      { location: 'page-content', action: 'speed', reading_speed: '425' },
    ]);
  });

  it('pauses when the page is hidden and stops listening when destroyed', async () => {
    const session = await open('One two three.');
    const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    session.toggle();
    document.dispatchEvent(new Event('visibilitychange'));
    expect(session.status()).toBe('paused');

    session.destroy();
    session.toggle(); // a destroyed engine stays stopped
    track.mockClear();
    document.dispatchEvent(new Event('visibilitychange'));
    expect(track).not.toHaveBeenCalled();
    hidden.mockRestore();
  });

  it('reports exit with a coarse progress band only', async () => {
    const session = await open('a b c d e f g h i j.');
    session.seekProgress(0.6);
    session.closed('close');
    expect(actions()).toEqual([
      { location: 'page-content', action: 'exit', reading_progress: '50-75' },
    ]);
  });

  it('returns focus to the rendered element for an element source', async () => {
    const article = document.createElement('article');
    article.innerHTML = '<h2>Heading</h2><p>Body text here.</p>';
    document.body.append(article);
    const session = await open(article);
    session.seekProgress(1);
    session.closed('return');

    expect(document.activeElement?.tagName).toBe('P');
    expect(actions()).toContainEqual({ location: 'page-content', action: 'return' });
    article.remove();
  });

  it('reads structured content only when opened, and returns to its anchor', async () => {
    const paragraph = document.createElement('p');
    paragraph.id = 'fixture-anchor';
    document.body.append(paragraph);
    const source = vi.fn(() => ({
      sections: [
        {
          id: 's1',
          blocks: [{ id: 'fixture-anchor', kind: 'paragraph' as const, text: 'Anchored text.' }],
        },
      ],
    }));

    const session = await open(source);
    expect(source).toHaveBeenCalledOnce();
    expect(session.returnTarget()).toBe(paragraph);
    paragraph.remove();
  });

  it('has nowhere to return for plain text', async () => {
    const session = await open('Plain text only.');
    expect(session.hasAnchors).toBe(false);
    expect(session.returnTarget()).toBeNull();
  });
});
