import { Component, input } from '@angular/core';
import { NearViewport } from '../../layout/near-viewport/near-viewport';
@Component({
  selector: 'app-cookie-sprite',
  // The sheet loads only as the sprite nears the viewport; most sit far below the fold.
  hostDirectives: [NearViewport],
  template: `<span
    aria-hidden="true"
    [style.background-position]="-(index() % 4) * 40 + 'px ' + -Math.floor(index() / 4) * 40 + 'px'"
  ></span>`,
  styles: `
    :host {
      display: inline-block;
      inline-size: 40px;
      block-size: 40px;
      flex-shrink: 0;
    }
    span {
      display: block;
      inline-size: 40px;
      block-size: 40px;
      background-size: 160px 160px;
      image-rendering: pixelated;
    }
    :host([data-near-viewport]) span {
      background-image: url('/assets/rigby/cookies-789adb9600.webp');
    }
    @media (scripting: none) {
      span {
        background-image: url('/assets/rigby/cookies-789adb9600.webp');
      }
    }
    @media (forced-colors: active) {
      span {
        background: none;
      }
      span::after {
        content: '🍪';
      }
    }
  `,
})
export class CookieSprite {
  readonly index = input(0);
  readonly Math = Math;
}
