// Aggregate private sweep results and downstream decisions without exposing job data.
export function report(reads, candidates, goUrls) {
  const totals = new Map();
  function row(target) {
    const [type, name] = target.split(':');
    const platform = type === 'feed' ? name : type;
    if (!totals.has(platform))
      totals.set(platform, {
        platform,
        boardsRead: 0,
        jobsFound: 0,
        liveCandidates: 0,
        goLeads: 0,
        errors: 0,
      });
    return totals.get(platform);
  }
  for (const { target, http, count } of reads) {
    const stats = row(target);
    if (http >= 200 && http < 300) {
      stats.boardsRead++;
      stats.jobsFound += count;
    } else stats.errors++;
  }
  for (const { board, url, status } of candidates) {
    const stats = row(board);
    if (status === 'new') stats.liveCandidates++;
    if (status === 'retry' || status === 'unknown') stats.errors++;
    if (goUrls.has(url)) stats.goLeads++;
  }
  return [...totals.values()];
}
