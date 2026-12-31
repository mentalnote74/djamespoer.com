import type { ApplicationFit } from './application-intro';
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
    portrait: {
      src: string;
      width: number;
      height: number;
      alt: string;
      variants?: readonly { width: number; avif: string; webp: string }[];
    } | null;
    actions: { label: string; href: string; icon: string }[];
  };
  viewId?: string;
  afterMe?: HomeNode[];
  hasApplicationIntro?: boolean;
  mynetwork?: boolean;
  allowReferral?: boolean;
  /** Audience cards retain résumé actions and never count as employer applications. */
  hasAudienceIntro?: boolean;
  /** The validated public c-… routing code of a tailored card. It becomes the card wrapper's id. */
  cardRoute?: string;
  applicationFit?: ApplicationFit;
  carouselSlides: string[];
  projectCards: string[];
  body: HomeNode[];
}

export const defaultHomeContent: HomeContent = defaultHome;
