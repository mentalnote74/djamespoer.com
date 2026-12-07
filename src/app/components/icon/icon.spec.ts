import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Icon } from './icon';
import { paletteIcon } from './icons/palette';

@Component({
  imports: [Icon],
  template: `<svg [appIcon]="icon" class="action-icon" aria-hidden="true"></svg>`,
})
class Host {
  readonly icon = paletteIcon;
}

describe('Icon', () => {
  it('draws every shape with the stroke defaults and keeps the host attributes', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const svg = (fixture.nativeElement as HTMLElement).querySelector('svg')!;

    expect(svg.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(svg.getAttribute('stroke')).toBe('currentColor');
    expect(svg.getAttribute('fill')).toBe('none');
    expect(svg.getAttribute('class')).toBe('action-icon');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.querySelectorAll('path, circle')).toHaveLength(paletteIcon.shapes.length);
    expect(svg.querySelector('circle')?.getAttribute('fill')).toBe('currentColor');
    expect(svg.querySelector('circle')?.namespaceURI).toBe('http://www.w3.org/2000/svg');
  });
});
