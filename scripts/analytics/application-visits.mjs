import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { applicationKey } from '../../server/homepage/application-key.ts';

// Private inputs only. The archive contains columns A:H of Sent Résumé Archive.
export async function visits(archive, report) {
  if (!report || report.status || (report.rowCount ?? 0) > (report.rows?.length ?? 0))
    throw Error('Missing or incomplete report. Check access or shorten the date range.');
  const applications = new Map();
  for (const [history, employer, role, requisition, , , , link] of archive) {
    const code = /^https:\/\/(?:www\.)?djamespoer\.com\/(c-[a-z0-9]{4,16})\/?(?:[?#]|$)/.exec(link)?.[1];
    if (!code) continue;
    const key = await applicationKey(code);
    const matches = applications.get(key) ?? [];
    const same = matches.find(row => row.employer === employer && row.role === role &&
      row.requisition === requisition && (!row.history || !history || String(row.history) === String(history)));
    if (same) same.history ||= history;
    else matches.push({ history, employer, role, requisition });
    applications.set(key, matches);
  }
  const grouped = new Map();
  for (const row of report.rows ?? []) {
    const [minute, location, event] = row.dimensionValues.map(field => field.value);
    const url = new URL(location);
    const key = url.searchParams.get('app_ref');
    const visit = url.searchParams.get('app_visit');
    if (!/^[a-f0-9]{24}$/.test(key) || !/^[a-f0-9]{24}$/.test(visit)) continue;
    const id = key + ':' + visit;
    const [count, seconds] = row.metricValues.map(field => Number(field.value));
    const matches = applications.get(key) ?? [];
    const record = grouped.get(id) ?? {
      application: matches.length === 1 ? matches[0] : null,
      matchCount: matches.length, activeSeconds: 0, events: [],
    };
    record.activeSeconds += seconds;
    record.events.push({ minute, page: url.pathname, event, count, activeSeconds: seconds });
    grouped.set(id, record);
  }
  return [...grouped.values()].map(record => {
    record.events.sort((a, b) => a.minute.localeCompare(b.minute));
    return record;
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const json = async file => JSON.parse(await readFile(file, 'utf8'));
  const archive = await json(process.argv[2]);
  const receipt = await json(process.argv[3]);
  const rows = Array.isArray(archive) ? archive : archive.values;
  console.log(JSON.stringify(await visits(rows, receipt.results.applicationVisits), null, 2));
}
