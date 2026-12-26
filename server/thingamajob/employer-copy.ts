// Scan candidate fields only. Employer requirements and private reports are separate.
const gap = /\b(?:working knowledge|adjacent|adjacency|transferable|not (?:direct|documented|asserting)|without claiming|rather than direct)\b/i;

export function volunteersGap(text: string): boolean {
  return gap.test(text.normalize('NFKC').replace(/[\u00ad\u200b-\u200d\ufeff]/g, '').replace(/[\s\u2010-\u2015-]+/g, ' '));
}
