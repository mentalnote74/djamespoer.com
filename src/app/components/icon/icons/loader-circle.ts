import type { IconData } from '../icon';

/** Busy state. Pair with `.action-icon--spin` so it turns while work is in progress. */
export const loaderCircleIcon: IconData = {
  name: 'loader-circle',
  shapes: [{ tag: 'path', d: 'M21 12a9 9 0 1 1-6.219-8.56' }],
};
