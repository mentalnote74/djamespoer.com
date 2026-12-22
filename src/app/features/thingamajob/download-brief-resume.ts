import type { HttpResponse } from '@angular/common/http';

/** Save the Worker PDF while leaving the brief and its keyboard focus in place. */
export async function saveBriefResume(document: Document, response: HttpResponse<Blob>): Promise<string> {
  if (!response.body || (await response.body.slice(0, 5).text()) !== '%PDF-') {
    throw new Error('Missing or invalid résumé PDF');
  }
  const name =
    /filename="([^"]+)"/.exec(response.headers.get('Content-Disposition') ?? '')?.[1] ??
    'D-James-Poer-Resume.pdf';
  const url = URL.createObjectURL(response.body);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return name;
}
