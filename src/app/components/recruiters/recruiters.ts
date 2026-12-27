import { Component, computed, inject, makeStateKey, TransferState } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { PublicTrack } from '../../services/public-track';
import { RECRUITER_LOOKUP } from './recruiter-lookup';

const evidence = {
  exl: [
    'EXL / LifePRO',
    'I upgraded a LifePRO fork from Angular 7 to Angular 10 to prove the modernization path, and fixed Section 508 defects at their source with about 150 lines of Sass instead of reworking roughly 1.5 million lines of generated HTML.',
  ],
  tcc: [
    'TCC Software Solutions',
    'I researched and designed public-sector and early-learning software. Usability findings informed later customization.',
  ],
  ips: [
    'Indianapolis Public Schools',
    'I translated district policy into front-end validation and clearer PowerSchool workflows.',
  ],
  dr: [
    'Dreyer & Reinbold BMW',
    'I automated repetitive intranet work, reducing a month-end process from days to about 15 minutes.',
  ],
};
const capabilities = {
  engineering:
    'Front-end engineering with Angular, TypeScript, HTML and Sass for reusable, maintainable interfaces.',
  ux: 'UX and design engineering, from workflow research to production code.',
  architecture:
    'Front-end architecture, modernization and consistent component patterns for design systems.',
  accessibility: 'WCAG-informed accessibility remediation and verification with NVDA and axe.',
  delivery: 'Enterprise delivery across teams working on complex transactional workflows.',
};
export interface RecruiterPage {
  agency: string;
  headline: string;
  introduction: string;
  capabilities: (keyof typeof capabilities)[];
  examples: (keyof typeof evidence)[];
  sections: { heading: string; text: string }[];
  action: string;
}
const general: RecruiterPage = {
  agency: '',
  headline: 'The right capabilities. The right opportunity.',
  introduction:
    'I’m D. James Poer, an engineer who connects front-end architecture, user experience and accessibility with the realities of enterprise software delivery. I build interfaces that work for the people using them and are maintainable for the teams engineering them. If your clients need someone who can move between design and production code, modernize an existing application, or establish reusable UI foundations, let’s talk.',
  capabilities: ['engineering', 'ux', 'architecture', 'accessibility', 'delivery'],
  examples: ['exl', 'tcc', 'ips', 'dr'],
  sections: [],
  action: 'Let’s discuss your client needs',
};

@Component({
  selector: 'app-recruiters',
  imports: [PublicTrack],
  templateUrl: './recruiters.html',
  styleUrl: './recruiters.scss',
})
export class Recruiters {
  private readonly params = toSignal(inject(ActivatedRoute).paramMap);
  private readonly lookup = inject(RECRUITER_LOOKUP, { optional: true });
  private readonly state = inject(TransferState);

  readonly page = computed(() => {
    const code = this.params()?.get('code');
    if (!code) return general;
    const key = makeStateKey<RecruiterPage>('recruiter:' + code);
    const match = this.lookup?.(code);
    if (match) this.state.set(key, match);
    return this.state.get(key, general);
  });

  readonly capabilities = capabilities;
  readonly evidence = evidence;
}
