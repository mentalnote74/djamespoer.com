import { TestBed } from '@angular/core/testing';
import { KeyboardIntent } from './keyboard-intent';

describe('KeyboardIntent', () => {
  it('stays false until the first key press, then stays true', () => {
    const intent = TestBed.inject(KeyboardIntent);
    expect(intent.active()).toBe(false);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
    expect(intent.active()).toBe(true);
  });
});
