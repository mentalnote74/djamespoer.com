// Distinct namespaces for website PDFs, shared briefs and unassigned Dottie PDFs.
// Assigned applications always use their original registered code instead.
export const resumeChannels = { website: 'w', 'shared-brief': 'b', dottie: 'd' } as const;

export async function resumeRoute(source: keyof typeof resumeChannels, id: string) {
  const bytes = new TextEncoder().encode('tmj-resume-v1/' + source + '/' + id);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const token = Array.from(digest.slice(0, 7), n => n.toString(16).padStart(2, '0')).join('');
  return 'c-t' + resumeChannels[source] + token;
}
