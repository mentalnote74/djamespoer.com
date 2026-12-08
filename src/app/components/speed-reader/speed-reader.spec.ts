import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PublicAnalytics } from '../../services/public-analytics';
import { SpeedReader } from './speed-reader';
import type { SpeedReaderSource } from './speed-reader-source';

@Component({
  imports: [SpeedReader],
  template: `
    <article #article>
      <p id="first">Alpha beta gamma.</p>
      <p id="second">Delta epsilon.</p>
    </article>
    <app-speed-reader [source]="source() ?? article" label="Fixture article" />
  `,
})
class Host {
  readonly source = signal<SpeedReaderSource | null>(null);
}

describe('Speedreader facade', () => {
  const track = vi.fn(() => true);

  beforeAll(() => {
    // jsdom has no modal dialogs or scrolling; these stand in for the browser's own.
    Element.prototype.scrollIntoView ??= function () {};
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.open = false;
      this.dispatchEvent(new Event('close'));
    };
  });

  beforeEach(() => {
    track.mockClear();
    localStorage.removeItem('speedReader.wpm.v1');
    TestBed.configureTestingModule({
      providers: [{ provide: PublicAnalytics, useValue: { track } }],
    });
  });

  async function render(source: SpeedReaderSource | null = null) {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.source.set(source);
    await fixture.whenStable();
    return fixture;
  }

  async function openReader(fixture: Awaited<ReturnType<typeof render>>) {
    const trigger = fixture.nativeElement.querySelector(
      'app-speed-reader-trigger button',
    ) as HTMLButtonElement;
    trigger.click();
    // The session module and the deferred UI both load on activation. The
    // first open in a run imports them cold, which is slow on CI, so wait on
    // a time budget rather than a fixed number of turns.
    const deadline = Date.now() + 5000;
    while (!fixture.nativeElement.querySelector('dialog') && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 10));
      await fixture.whenStable();
    }
    return fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
  }

  it('renders only the trigger, with an estimate for a text source', async () => {
    const fixture = await render('word '.repeat(500));
    const element = fixture.nativeElement as HTMLElement;
    const trigger = element.querySelector('app-speed-reader-trigger button');

    expect(trigger?.textContent?.trim()).toBe('Speedreader');
    expect(trigger?.getAttribute('aria-haspopup')).toBe('dialog');
    expect(element.textContent).toContain('About 2 minutes at 250 words per minute');
    expect(element.querySelector('dialog')).toBeNull();
  });

  it('opens a labelled modal reader with named controls and no per-word speech', async () => {
    const fixture = await render();
    const dialog = await openReader(fixture);

    expect(dialog.open).toBe(true);
    const title = dialog.querySelector(`#${dialog.getAttribute('aria-labelledby')}`);
    expect(title?.textContent).toContain('Speedreader');
    expect(title?.textContent).toContain('Fixture article');
    expect(dialog.querySelector('.speed-reader-word')?.getAttribute('aria-hidden')).toBe('true');
    expect(dialog.querySelectorAll('[role="status"]')).toHaveLength(1);

    const names = [...dialog.querySelectorAll('button')].map((button) =>
      button.textContent?.trim(),
    );
    expect(names).toEqual(
      expect.arrayContaining(['Restart', 'Back a sentence', 'Play', 'Close Speedreader']),
    );
    for (const slider of dialog.querySelectorAll('input[type="range"]')) {
      expect(dialog.querySelector(`label[for="${slider.id}"]`)).not.toBeNull();
      expect(slider.getAttribute('aria-valuetext')).toBeTruthy();
    }
    expect(track).toHaveBeenCalledWith('speed_reader', {
      location: 'page-content',
      action: 'open',
    });
  });

  it('plays in a presentation modal that pauses when it closes', async () => {
    const fixture = await render();
    const dialog = await openReader(fixture);
    const stage = dialog.querySelector('.speed-reader-stage') as HTMLDialogElement;
    const play = dialog.querySelector('.speed-reader-controls__play') as HTMLButtonElement;

    play.click();
    await fixture.whenStable();
    expect(stage.open).toBe(true);
    expect(stage.getAttribute('aria-label')).toBe('Speedreader playback');

    (stage.querySelector('.speed-reader-stage__pause') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(stage.open).toBe(false);
    expect(play.textContent?.trim()).toBe('Play');
    expect(dialog.open).toBe(true);
  });

  it('returns focus to the paragraph being read', async () => {
    const fixture = await render();
    const dialog = await openReader(fixture);
    const back = [...dialog.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Back to article'),
    );

    back?.click();
    await fixture.whenStable();

    expect(dialog.open).toBe(false);
    expect(document.activeElement?.id).toBe('first');
    expect(track).toHaveBeenCalledWith('speed_reader', {
      location: 'page-content',
      action: 'exit',
      reading_progress: '0-25',
    });
    expect(track).toHaveBeenCalledWith('speed_reader', {
      location: 'page-content',
      action: 'return',
    });
  });

  it('remembers a chosen speed on this device', async () => {
    const fixture = await render();
    const dialog = await openReader(fixture);
    const speed = dialog.querySelector('.speed-reader-speed__slider') as HTMLInputElement;

    speed.value = '400';
    speed.dispatchEvent(new Event('input'));
    speed.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    expect(localStorage.getItem('speedReader.wpm.v1')).toBe('400');
    expect(track).toHaveBeenCalledWith('speed_reader', {
      location: 'page-content',
      action: 'speed',
      reading_speed: '400',
    });
  });

  it('cleans up the session when the page goes away', async () => {
    const fixture = await render();
    await openReader(fixture);
    const removed = vi.spyOn(document, 'removeEventListener');
    fixture.destroy();
    expect(removed).toHaveBeenCalledWith('visibilitychange', expect.any(Function));
    removed.mockRestore();
  });
});
