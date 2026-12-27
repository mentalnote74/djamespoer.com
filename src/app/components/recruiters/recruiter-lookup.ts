import { InjectionToken } from '@angular/core';
import type { RecruiterPage } from './recruiters';

// Only the server can resolve a code. Browsers hydrate from that document's state.
export const RECRUITER_LOOKUP = new InjectionToken<(code: string) => RecruiterPage | undefined>(
  'Recruiter lookup',
);
