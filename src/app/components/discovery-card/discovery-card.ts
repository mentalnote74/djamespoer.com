import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicTrack } from '../../services/public-track';

export interface DiscoveryCardData {
  readonly id: string;
  readonly category: string;
  readonly title: string;
  readonly summary: string;
  readonly path: string;
  readonly action: string;
  readonly treatment?: 'architecture' | 'inclusive' | 'showroom' | 'town';
  readonly image?: { readonly src: string; readonly width: number; readonly height: number };
}

@Component({
  selector: 'app-discovery-card',
  imports: [RouterLink, PublicTrack],
  templateUrl: './discovery-card.html',
  styleUrl: './discovery-card.scss',
})
export class DiscoveryCard {
  readonly card = input.required<DiscoveryCardData>();
}
