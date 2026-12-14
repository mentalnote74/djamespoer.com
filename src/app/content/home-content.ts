import defaultHome from '../../../content/pages/home.json';

export interface HomeElement {
  tag: string;
  attrs?: Record<string, string | undefined>;
  children: HomeNode[];
}

export type HomeNode = string | HomeElement;

export interface HomeContent {
  schemaVersion: number;
  pageId: string;
  locale: string;
  dir: string;
  role: string;
  intro: {
    title: string;
    subtitle: string;
    children: HomeNode[];
    portrait: { src: string; width: number; height: number; alt: string } | null;
    actions: { label: string; href: string; icon: string }[];
  };
  body: HomeNode[];
}

export const defaultHomeContent: HomeContent = defaultHome;
