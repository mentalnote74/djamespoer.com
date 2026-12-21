import source from '../../../content/resume/versions.json' with { type: 'json' };

/** One downloadable résumé on the /resume page (SCRUM-381). */
export interface ResumeVersion {
  readonly title: string;
  readonly pages: number;
  /** Site path of the exact approved PDF. */
  readonly href: string;
  /** Non-personal analytics id sent with resume_download, e.g. design-engineer-v3. */
  readonly assetId: string;
  /** Optional one-line description; role versions are described by their title. */
  readonly summary?: string;
}

export const RESUME_VERSIONS: readonly ResumeVersion[] = source.versions;

/** The analytics id for a résumé path, or null when the path isn't one of the versions. */
export function resumeAsset(pathname: string): string | null {
  return RESUME_VERSIONS.find(version => version.href === pathname)?.assetId ?? null;
}
