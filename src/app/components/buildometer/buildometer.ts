import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BuildometerDashboard } from './buildometer-dashboard';
import { BuildometerDataStore } from './data/buildometer-data';
import { SlideHero } from '../slide-hero/slide-hero';
import type { BuildometerData } from './data/contract';
import { Icon } from '../icon/icon';
import { arrowLeftIcon } from '../icon/icons/arrow-left';
import { newspaperIcon } from '../icon/icons/newspaper';
/** The newest week of reports reads as a timeline; older ones fold away. */
const RECENT_REPORTS = 7;
@Component({
  selector: 'app-buildometer',
  imports: [Icon, RouterLink, BuildometerDashboard, SlideHero],
  templateUrl: './buildometer.html',
  styleUrl: './buildometer.scss',
})
export class Buildometer {
  protected readonly icons = { arrowLeft: arrowLeftIcon, newspaper: newspaperIcon };
  readonly store = inject(BuildometerDataStore);
  recentReports(data: BuildometerData) {
    return (data.dailyReports ?? []).slice(0, RECENT_REPORTS);
  }
  earlierReports(data: BuildometerData) {
    return (data.dailyReports ?? []).slice(RECENT_REPORTS);
  }
}
