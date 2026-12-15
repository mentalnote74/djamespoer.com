import { ARTICLES, PUBLIC_PAGES } from './public-pages';

const caseStudyPrefix = 'case-studies/';
const caseStudySlugPrefix = 'case-study-';

const caseStudyThreads = PUBLIC_PAGES
  .filter(({ path }) => path === 'work/djamespoer' || path.startsWith(caseStudyPrefix))
  .map(({ path, title }) => ({
    slug: caseStudySlugPrefix + path.split('/')[1],
    path: '/' + path,
    title: title.replace(/ \| D\. James Poer$/, ''),
  }));

const commentThreads = [
  { slug: 'homepage', path: '/', title: 'Homepage' },
  ...ARTICLES.map(({ slug, title }) => ({ slug, title, path: '/blognostisphere/' + slug })),
  ...caseStudyThreads,
];

export function caseStudyThreadForPath(path: string) {
  return caseStudyThreads.find((thread) => thread.path === path);
}

export function commentThreadForSlug(slug: string) {
  return commentThreads.find((thread) => thread.slug === slug);
}
