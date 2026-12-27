// Only candidate prose enters this check. Employer quotes and private reviews stay separate.
const gap = /\b(?:adjacent|adjacency|transferable|not (?:direct|documented|asserting|expert|proficient)|without claiming|rather than direct|lack(?:s|ing)?|no direct|only (?:have|has|working)|(?:do|does) not have|doesn['’]t have)\b/i;
const internal = /\b(?:tested \/?thingamajob route|point listed operating state|relevant evidence in posting order|private owner report|pinned (?:fact|digest)|evidence id)\b/i;
const pairedFigma = /\b(?:working knowledge (?:of|in|with) figma|figma[,: ]+ *\(?working knowledge\)?)\b/gi;
const justinmind = /\b(?:(?:mastery (?:of|in)|mastered|advanced|expert in) (?:high fidelity (?:interactive )?prototyping (?:in|with) )?justinmind|justinmind (?:mastery|expertise))\b/i;

export function volunteersGap(text: string): boolean {
  return text.split(/[\r\n•]/).some(part => {
    const line = part.normalize('NFKC').replace(/[\u00ad\u200b-\u200d\ufeff]/g, '')
      .replace(/[\s\u2010-\u2015-]+/g, ' ');
    if (gap.test(line) || internal.test(line)) return true;
    const rest = justinmind.test(line) ? line.replace(pairedFigma, '') : line;
    return /\bworking knowledge\b/i.test(rest);
  });
}
