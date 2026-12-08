import { TestBed } from '@angular/core/testing';
import { SpeedReaderTrigger } from './speed-reader-trigger';

describe('Speedreader trigger', () => {
  async function render(loading: boolean) {
    const fixture = TestBed.createComponent(SpeedReaderTrigger);
    fixture.componentRef.setInput('minutes', 4);
    fixture.componentRef.setInput('wpm', 250);
    fixture.componentRef.setInput('loading', loading);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('keeps an empty status ready so a loading message is announced', async () => {
    const element = await render(false);
    expect(element.querySelector('[role="status"]')?.textContent).toBe('');
    expect(element.querySelector('.speed-reader-trigger__spinner')).toBeNull();
    expect(element.querySelector('button')?.hasAttribute('aria-disabled')).toBe(false);
  });

  it('shows a spinner and says it is loading while the reader loads', async () => {
    const element = await render(true);
    expect(element.querySelector('[role="status"]')?.textContent).toBe('Loading Speedreader');
    expect(element.querySelector('.speed-reader-trigger__spinner')).not.toBeNull();
    expect(element.querySelector('button')?.getAttribute('aria-disabled')).toBe('true');
    expect(element.querySelector('button')?.textContent?.trim()).toBe('Speedreader');
  });
});
