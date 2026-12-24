import { APP_VERSION } from './compliance';

export const GITHUB_REPO_SLUG = 'ntq-tech-95/qr-studio-pro';
const AUTO_CHECK_STORAGE_KEY = 'qr_studio_pro_auto_update_check_v1';

export interface UpdateCheckResult {
  status: 'up-to-date' | 'update-available' | 'offline' | 'error';
  currentVersion: string;
  latestVersion: string;
  releaseName?: string;
  releaseNotes?: string;
  releaseUrl?: string;
  publishedAt?: string;
  setupDownloadUrl?: string;
  portableDownloadUrl?: string;
  setupFilename?: string;
  portableFilename?: string;
  checkedAt: string;
  errorMessage?: string;
}

/**
 * Compare two semantic version strings (e.g. "1.0.0" vs "1.1.0" or "v1.0.2").
 * Returns -1 if a < b, 0 if equal, 1 if a > b.
 */
export function compareSemver(a: string, b: string): number {
  const parse = (v: string) =>
    v
      .trim()
      .replace(/^v/i, '')
      .split('-')[0]
      .split('.')
      .map((n) => parseInt(n, 10) || 0);

  const pa = parse(a);
  const pb = parse(b);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va < vb) return -1;
    if (va > vb) return 1;
  }
  return 0;
}

export function loadAutoCheckEnabled(): boolean {
  try {
    const raw = localStorage.getItem(AUTO_CHECK_STORAGE_KEY);
    if (raw === 'false') return false;
    return true; // Default ON
  } catch {
    return true;
  }
}

export function saveAutoCheckEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(AUTO_CHECK_STORAGE_KEY, String(enabled));
  } catch {
    // ignore
  }
}

interface GitHubReleaseAsset {
  name?: string;
  browser_download_url?: string;
}

interface GitHubLatestRelease {
  tag_name?: string;
  name?: string;
  body?: string;
  html_url?: string;
  published_at?: string;
  assets?: GitHubReleaseAsset[];
}

/**
 * Query GitHub Releases API for the latest published version of QR Studio Pro.
 */
export async function checkForAppUpdates(
  currentVersion = APP_VERSION
): Promise<UpdateCheckResult> {
  const checkedAt = new Date().toISOString();

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      status: 'offline',
      currentVersion,
      latestVersion: currentVersion,
      checkedAt,
      errorMessage:
        'Không có kết nối Internet. Phần mềm vẫn hoạt động bình thường ở chế độ 100% Offline.',
    };
  }

  try {
    const res = await fetch(
      `https://api.github.com/repos/${GITHUB_REPO_SLUG}/releases/latest`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
        },
        cache: 'no-store',
      }
    );

    if (!res.ok) {
      return {
        status: 'error',
        currentVersion,
        latestVersion: currentVersion,
        checkedAt,
        errorMessage: `Không thể kiểm tra máy chủ phát hành (HTTP ${res.status}).`,
      };
    }

    const data = (await res.json()) as GitHubLatestRelease;
    const rawTag = (data.tag_name || currentVersion).replace(/^v/i, '').trim();
    const assets = Array.isArray(data.assets) ? data.assets : [];

    const setupAsset = assets.find((a) => /setup.*\.exe$/i.test(a.name || ''));
    const portableAsset = assets.find((a) => /portable.*\.exe$/i.test(a.name || ''));

    const hasNewer = compareSemver(currentVersion, rawTag) < 0;

    return {
      status: hasNewer ? 'update-available' : 'up-to-date',
      currentVersion,
      latestVersion: rawTag,
      releaseName: data.name || `QR Studio Pro v${rawTag}`,
      releaseNotes: data.body || '',
      releaseUrl:
        data.html_url || `https://github.com/${GITHUB_REPO_SLUG}/releases`,
      publishedAt: data.published_at,
      setupDownloadUrl: setupAsset?.browser_download_url,
      portableDownloadUrl: portableAsset?.browser_download_url,
      setupFilename: setupAsset?.name,
      portableFilename: portableAsset?.name,
      checkedAt,
    };
  } catch {
    return {
      status: 'offline',
      currentVersion,
      latestVersion: currentVersion,
      checkedAt,
      errorMessage:
        'Không kết nối được tới máy chủ GitHub Releases. Vui lòng kiểm tra mạng hoặc thử lại sau.',
    };
  }
}
