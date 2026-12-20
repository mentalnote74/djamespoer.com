import { DOCUMENT } from '@angular/common';
import { Component, inject, input, resource } from '@angular/core';
import { loadVisitorCard } from '../../content/visitor-card';
import { MeCard } from './me-card';

/** The Me card at the end of every page except the homepage, which has its own at the top. */
@Component({
  imports: [MeCard],
  selector: 'app-page-me-card',
  template: `
    @if (card.hasValue()) {
      <section
        appMeCard
        class="home-profile"
        aria-labelledby="home-profile-name"
        placement="page"
        [content]="card.value()"
        [showDisclosure]="page() !== '/thingamajob'"
      ></section>
    }
  `,
  styleUrl: './page-me-card.scss',
})
export class PageMeCard {
  private readonly document = inject(DOCUMENT);
  /** The homepage code this visitor arrived on. */
  readonly code = input<string>();
  /** The current path. The card has no collapse on /thingamajob, where the tool is already open. */
  readonly page = input.required<string>();
  protected readonly card = resource({
    params: () => ({ code: this.code() }),
    loader: ({ params }) => loadVisitorCard(params.code, this.document),
  });
}
