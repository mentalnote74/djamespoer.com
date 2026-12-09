import { Component, input } from '@angular/core';
import { PublicTrack } from '../../services/public-track';
import demo from '../../content/speedreader-demo.json';
import { SpeedReader } from './speed-reader';

@Component({
  selector: 'app-speed-reader-feature',
  imports: [PublicTrack, SpeedReader],
  templateUrl: './speed-reader-feature.html',
  styleUrl: './speed-reader-feature.scss',
})
export class SpeedReaderFeature {
  readonly active = input(true);
  readonly autoplay = input(false);
  readonly hero = input(false);
  protected readonly demo = demo;
}
