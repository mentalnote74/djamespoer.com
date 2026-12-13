import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HomeInline } from '../../content/home-content';
import { PublicTrack } from '../../services/public-track';

@Component({
  selector: '[appHomeInline]',
  imports: [RouterLink, PublicTrack],
  templateUrl: './home-inline.html',
})
export class HomeInlineContent {
  readonly nodes = input.required<readonly HomeInline[]>({ alias: 'appHomeInline' });
}
