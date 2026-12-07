import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { InstrumentCluster } from './instrument-cluster';
import { COMPLETION_METRICS } from './completion-metric';
@Component({
  selector: 'app-buildometer-teaser',
  imports: [RouterLink, InstrumentCluster],
  templateUrl: './buildometer-teaser.html',
  styleUrl: './buildometer-teaser.scss',
})
export class BuildometerTeaser {
  readonly metrics = COMPLETION_METRICS;
}
