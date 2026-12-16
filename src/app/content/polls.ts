import definitions from '../../../content/polls/definitions.json' with { type: 'json' };
import placements from '../../../content/polls/pages.json' with { type: 'json' };

export interface PollQuestion {
  id: string;
  text: string;
  answers: readonly (readonly [id: string, label: string])[];
}
export interface PollDefinition {
  title: string;
  questions: readonly PollQuestion[];
}
export const pollEventsPath = '/api/polls/events';
export const pollReviewPath = '/api/polls/review';

export const pollDefinitions = definitions as unknown as Readonly<Record<string, Readonly<Record<string, PollDefinition>>>>;
export const pagePolls: Readonly<Record<string, { poll: string; revision: string }>> = placements;

export function pollQuestion(poll: string, revision: string, question: string): PollQuestion | undefined {
  if (!Object.hasOwn(pollDefinitions, poll)) return undefined;
  const revisions = pollDefinitions[poll];
  return Object.hasOwn(revisions, revision) ? revisions[revision].questions.find(item => item.id === question) : undefined;
}

export interface PollEvent {
  poll: string;
  revision: string;
  page: string;
  placement: string;
  question: string;
  /** A blank option represents an exposure. */
  option: string;
}
export interface PollCount extends PollEvent {
  count: number;
}
export interface PollReport {
  start: string;
  end: string;
  rows: PollCount[];
}
