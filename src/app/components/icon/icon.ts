import { Component, input } from '@angular/core';

/** One shape inside an icon. Only the SVG shapes our icons use are listed. */
export type IconShape =
  | { readonly tag: 'path'; readonly d: string }
  | {
      readonly tag: 'circle';
      readonly cx: string;
      readonly cy: string;
      readonly r: string;
      readonly fill?: string;
    }
  | {
      readonly tag: 'line';
      readonly x1: string;
      readonly y1: string;
      readonly x2: string;
      readonly y2: string;
    }
  | {
      readonly tag: 'rect';
      readonly x: string;
      readonly y: string;
      readonly width: string;
      readonly height: string;
      readonly rx?: string;
    };

export interface IconData {
  readonly name: string;
  readonly shapes: readonly IconShape[];
}

/**
 * Draws a 24×24 stroke icon on its host <svg>:
 * `<svg [appIcon]="icons.menu" class="action-icon" aria-hidden="true" focusable="false"></svg>`
 *
 * SCRUM-284: the icon library ships as a single file, so every icon used anywhere on the site
 * landed in the main bundle the first paint waits for. Each icon here is its own small data file
 * under ./icons, so the build puts it only in the chunk that uses it. The drawings are Lucide's
 * (ISC licence, see ./icons/LICENSE) with Lucide's default attributes, so they look the same.
 */
@Component({
  selector: 'svg[appIcon]',
  host: {
    width: '24',
    height: '24',
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  },
  template: `
    @for (shape of appIcon().shapes; track $index) {
      @switch (shape.tag) {
        @case ('path') {
          <svg:path [attr.d]="shape.d" />
        }
        @case ('circle') {
          <svg:circle
            [attr.cx]="shape.cx"
            [attr.cy]="shape.cy"
            [attr.r]="shape.r"
            [attr.fill]="shape.fill"
          />
        }
        @case ('line') {
          <svg:line
            [attr.x1]="shape.x1"
            [attr.y1]="shape.y1"
            [attr.x2]="shape.x2"
            [attr.y2]="shape.y2"
          />
        }
        @case ('rect') {
          <svg:rect
            [attr.x]="shape.x"
            [attr.y]="shape.y"
            [attr.width]="shape.width"
            [attr.height]="shape.height"
            [attr.rx]="shape.rx"
          />
        }
      }
    }
  `,
})
export class Icon {
  readonly appIcon = input.required<IconData>();
}
