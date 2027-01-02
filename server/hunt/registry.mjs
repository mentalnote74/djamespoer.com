import * as greenhouse from './greenhouse.mjs';
import * as lever from './lever.mjs';
import * as ashby from './ashby.mjs';
import * as workday from './workday.mjs';
import * as smartrecruiters from './smartrecruiters.mjs';
import * as workable from './workable.mjs';
import * as breezy from './breezy.mjs';
import * as recruitee from './recruitee.mjs';
import * as rippling from './rippling.mjs';
import * as bamboohr from './bamboohr.mjs';
import * as pinpoint from './pinpoint.mjs';
import * as remotive from './remotive.mjs';
import * as remoteok from './remoteok.mjs';
import * as jobicy from './jobicy.mjs';
import * as workingnomads from './workingnomads.mjs';
import * as himalayas from './himalayas.mjs';
import * as wwr from './wwr.mjs';
import * as linkedin from './linkedin.mjs';
import * as paylocity from './paylocity.mjs';
import * as jobvite from './jobvite.mjs';
import * as successfactors from './successfactors.mjs';

import { checkPage } from './common.mjs';
export const boards = {
  greenhouse,
  lever,
  ashby,
  workday,
  smartrecruiters,
  workable,
  breezy,
  recruitee,
  rippling,
  bamboohr,
  pinpoint,
  paylocity,
  jobvite,
  successfactors,
};
export const feeds = { remotive, remoteok, jobicy, workingnomads, himalayas, wwr, linkedin };
const readers = [...Object.values(boards), feeds.linkedin];
function reader(url) {
  return readers.find((r) => r.id(url));
}
export function idKey(url) {
  return reader(url)?.id(url) ?? null;
}
export async function checkJob(url) {
  try {
    return await (reader(url)?.check ?? checkPage)(url);
  } catch {
    return { open: null, http: 0 };
  }
}
export async function listBoard(target) {
  const [kind, ...rest] = target.split(':');
  const source = kind === 'feed' ? feeds : boards;
  const name = kind === 'feed' ? rest.shift() : kind;
  if (!Object.hasOwn(source, name)) return { http: 400, jobs: [] };
  const token = rest.join(':');
  if (
    kind !== 'feed' &&
    !(kind === 'workday' ? /^[\w.-]+\.myworkdayjobs\.com\|[\w-]+\|[\w-]+$/i : /^[\w.-]+$/).test(
      token,
    )
  )
    return { http: 400, jobs: [] };
  try {
    return await source[name].list(token);
  } catch {
    return { http: 0, jobs: [] };
  }
}
