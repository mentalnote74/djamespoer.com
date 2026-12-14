import type { IconData } from '../icon';

export const calendarIcon: IconData = {
  name: 'calendar',
  shapes: [
    { tag: 'path', d: 'M8 2v3' },
    { tag: 'path', d: 'M16 2v3' },
    { tag: 'rect', x: '3', y: '3', width: '18', height: '18', rx: '2' },
    { tag: 'path', d: 'M3 9h18' },
  ],
};
