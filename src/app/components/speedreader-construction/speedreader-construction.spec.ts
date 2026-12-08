import { TestBed } from '@angular/core/testing';
import { elapsedLabel, SpeedreaderConstruction } from './speedreader-construction';

describe('Speedreader experiment clock', () => {
  it('expresses elapsed wall-clock days and truncates partial seconds', () => {
    const inception = Date.parse('2026-12-08T01:00:38.465Z');
    expect(elapsedLabel(inception, inception - 1000)).toBe('00d : 00h : 00m : 00s');
    expect(elapsedLabel(inception, inception + 90061999)).toBe('01d : 01h : 01m : 01s');
  });

  it('updates from the current time and stops updating when destroyed', () => {
    vi.useFakeTimers();
    const clear = vi.spyOn(globalThis, 'clearInterval');
    try {
      vi.setSystemTime(new Date('2026-12-08T01:00:43.465Z'));
      const fixture = TestBed.createComponent(SpeedreaderConstruction);
      fixture.componentRef.setInput('showEvidence', true);
      fixture.detectChanges();
      fixture.detectChanges();
      const root = fixture.nativeElement as HTMLElement;
      const value = () => root.querySelector('[role="timer"]')?.textContent?.trim();
      expect(value()).toBe('00d : 00h : 00m : 05s');
      vi.setSystemTime(new Date('2026-12-08T01:23:38.465Z'));
      vi.advanceTimersByTime(1000);
      fixture.detectChanges();
      expect(value()).toBe('00d : 00h : 23m : 01s');
      expect(root.textContent).toContain('Awaiting verified milestone');
      expect(root.querySelector('[aria-live]')).toBeNull();
      fixture.destroy();
      expect(clear).toHaveBeenCalled();
    } finally {
      clear.mockRestore();
      vi.useRealTimers();
    }
  });

  it('records the live prototype and keeps the clock running toward production', () => {
    const fixture = TestBed.createComponent(SpeedreaderConstruction);
    fixture.componentRef.setInput('showEvidence', true);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('h2')?.textContent).toContain('Speedreader Prototype Is Live');
    expect(root.querySelector('.construction__milestone')?.textContent).toContain(
      '00d : 20h : 38m : 16s',
    );
    expect(root.textContent).toContain('Awaiting verified milestone');
    fixture.destroy();
  });
});
