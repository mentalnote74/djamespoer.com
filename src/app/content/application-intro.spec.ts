import { applicationFitHeading, type ApplicationFit } from './application-intro';

const fit = (summary: string | undefined, count: number): ApplicationFit => ({
  jobTitle: 'Role',
  summary,
  strengths: Array.from({ length: count }, () => ({ text: 'Strength', why: null })),
});

describe('applicationFitHeading', () => {
  it.each([
    ['Employer responsibility order, then required and supported preferred qualifications.',
      'How I can help Knowbl build clear, reliable conversational AI experiences', 17, '17 ways I can contribute to Knowbl right away'],
    ['10 ways how I can contribute to Decile Group right away.', 'Applying', 10, '10 ways I can contribute to Decile Group right away'],
    ['How James can help Gather AI make warehouse-floor decisions clear at a glance', 'D. James Poer', 16, '16 ways I can contribute to Gather AI right away'],
    ['What I\u2019d bring to inBrain', 'D. James Poer', 9, '9 ways I can contribute to inBrain right away'],
    ['4 groups covering all 11 ordered role criteria', 'UX Engineer | How I can contribute to jptabb and Company', 4, '4 ways I can contribute to jptabb and Company right away'],
    ['12 ways I can contribute to Goody right away', 'D. James Poer', 11, '11 ways I can contribute to Goody right away'],
    [undefined, 'D. James Poer', 7, '7 ways I can contribute right away'],
  ])('turns %s into one heading', (summary, title, count, heading) => {
    expect(applicationFitHeading(fit(summary, count), title)).toBe(heading);
  });
});
