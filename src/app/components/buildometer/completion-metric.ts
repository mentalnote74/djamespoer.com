import { completionLabel, progressPresentation } from './data/progress';
import type { DashboardMetric } from './buildometer.model';
import { BUILDOMETER_SUMMARY } from '../../generated/buildometer-summary';

const progress = progressPresentation(BUILDOMETER_SUMMARY);

/** The single "estimated project complete" metric shown wherever the Buildometer is previewed. */
export const COMPLETION_METRICS: readonly DashboardMetric[] = [
  {
    id: 'completion',
    label: 'Estimated project complete',
    value:
      progress.percent === null
        ? 'Not measured'
        : completionLabel(progress.shipped, progress.total),
    note:
      BUILDOMETER_SUMMARY.shipped + ' / ' + BUILDOMETER_SUMMARY.total + ' known story points shipped',
    state: progress.percent === null ? 'unavailable' : 'ready',
    progress,
    level: progress.percent,
  },
];
