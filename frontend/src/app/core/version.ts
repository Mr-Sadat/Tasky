import release from '../release.json';

export interface Release {
  version: string;
  date: string;
  dataRisk: boolean;
  notes: string[];
}

/** Single source of truth: src/app/release.json (also published as /version.json by scripts/postbuild.py). */
export const APP_VERSION: string = release.version;
/** Replaced with the short git SHA after the production build (scripts/postbuild.py). */
export const BUILD_SHA = '__BUILD_SHA__';
export const RELEASES: Release[] = release.releases;

/** -1 if a < b, 0 if equal, 1 if a > b ("2.10.0" > "2.9.3"). */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((x) => parseInt(x, 10) || 0);
  const pb = b.split('.').map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d < 0 ? -1 : 1;
  }
  return 0;
}

/** Releases newer than `current`, newest first, and whether any of them may put data at risk. */
export function pendingReleases(current: string, all: Release[]): { releases: Release[]; dataRisk: boolean } {
  const releases = all.filter((r) => compareVersions(r.version, current) > 0).sort((a, b) => compareVersions(b.version, a.version));
  return { releases, dataRisk: releases.some((r) => r.dataRisk) };
}

export function buildLabel(): string {
  return BUILD_SHA.startsWith('__') ? 'dev' : BUILD_SHA;
}
