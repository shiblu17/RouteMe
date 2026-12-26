import { fetchLatestAppVersionApi, type RemoteAppVersion } from './api';
import {
  applyNativeOtaUpdate,
  getNativeAppVersion,
  isNativeAlarmSupported,
} from './nativeAlarm';
import { APK_DOWNLOAD_URL, APP_VERSION_CODE, APP_VERSION_NAME } from './version';

const LAST_CHECKED_KEY = 'routeme.update.lastCheckedAt';
const DISMISSED_VERSION_KEY = 'routeme.update.dismissedVersion';
const DISMISSED_AT_KEY = 'routeme.update.dismissedAt';
const CACHED_UPDATE_KEY = 'routeme.update.cached';

export const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export interface UpdateCheckResult {
  installedVersionCode: number;
  installedVersionName: string;
  installedWebHash: string;
  latest: RemoteAppVersion;
  updateAvailable: boolean; // Native APK update (requires reinstall)
  otaAvailable: boolean; // Silent live web update (no reinstall)
  otaApplied: boolean; // True when bundle was just downloaded & applied
  dismissed: boolean;
  checkedAt: number;
}

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota errors
  }
}

export function getLastUpdateCheckAt(): number | null {
  const raw = safeGet(LAST_CHECKED_KEY);
  const parsed = raw ? Number(raw) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function shouldAutoCheckToday(now = Date.now()): boolean {
  const last = getLastUpdateCheckAt();
  if (!last) return true;
  return now - last >= ONE_DAY_MS;
}

export function isVersionDismissedToday(versionCode: number, now = Date.now()): boolean {
  const dismissedCode = Number(safeGet(DISMISSED_VERSION_KEY) || '0');
  const dismissedAt = Number(safeGet(DISMISSED_AT_KEY) || '0');
  if (dismissedCode !== versionCode) return false;
  return now - dismissedAt < ONE_DAY_MS;
}

export function dismissUpdateForToday(versionCode: number): void {
  safeSet(DISMISSED_VERSION_KEY, String(versionCode));
  safeSet(DISMISSED_AT_KEY, String(Date.now()));
}

export async function getInstalledVersion(): Promise<{
  versionCode: number;
  versionName: string;
  webHash: string;
}> {
  const native = await getNativeAppVersion();
  if (native && Number.isFinite(native.versionCode) && native.versionCode > 0) {
    return {
      versionCode: native.versionCode,
      versionName: native.versionName,
      webHash: native.webHash || '',
    };
  }
  return { versionCode: APP_VERSION_CODE, versionName: APP_VERSION_NAME, webHash: '' };
}

export function loadCachedUpdate(): RemoteAppVersion | null {
  const raw = safeGet(CACHED_UPDATE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as RemoteAppVersion;
    if (parsed && typeof parsed.versionCode === 'number' && typeof parsed.versionName === 'string') {
      return parsed;
    }
  } catch {
    // Ignore corrupted cache
  }
  return null;
}

export async function checkForAppUpdate(force = false): Promise<UpdateCheckResult | null> {
  const now = Date.now();
  const installed = await getInstalledVersion();

  if (!force && !shouldAutoCheckToday(now)) {
    const cached = loadCachedUpdate();
    if (cached && cached.versionCode > installed.versionCode) {
      return {
        installedVersionCode: installed.versionCode,
        installedVersionName: installed.versionName,
        installedWebHash: installed.webHash,
        latest: cached,
        updateAvailable: true,
        otaAvailable: false,
        otaApplied: false,
        dismissed: isVersionDismissedToday(cached.versionCode, now),
        checkedAt: getLastUpdateCheckAt() ?? now,
      };
    }
    return null;
  }

  try {
    const remote = await fetchLatestAppVersionApi();
    const normalized: RemoteAppVersion = {
      versionCode: Number(remote.versionCode) || APP_VERSION_CODE,
      versionName: remote.versionName || APP_VERSION_NAME,
      downloadUrl: remote.downloadUrl || APK_DOWNLOAD_URL,
      webHash: remote.webHash || null,
      webBundleSize: remote.webBundleSize || null,
      webBundleUrl: remote.webBundleUrl || null,
      notes: remote.notes,
      updatedAt: remote.updatedAt,
    };
    safeSet(LAST_CHECKED_KEY, String(now));
    safeSet(CACHED_UPDATE_KEY, JSON.stringify(normalized));

    const updateAvailable = normalized.versionCode > installed.versionCode;
    const canSyncOta =
      isNativeAlarmSupported() &&
      Boolean(normalized.webHash) &&
      Boolean(normalized.webBundleUrl) &&
      normalized.versionCode <= installed.versionCode &&
      normalized.webHash !== installed.webHash;

    let otaApplied = false;
    if (canSyncOta && normalized.webBundleUrl && normalized.webHash) {
      const res = await applyNativeOtaUpdate(normalized.webBundleUrl, normalized.webHash);
      otaApplied = Boolean(res?.applied);
    }

    return {
      installedVersionCode: installed.versionCode,
      installedVersionName: installed.versionName,
      installedWebHash: otaApplied ? normalized.webHash || '' : installed.webHash,
      latest: normalized,
      updateAvailable,
      otaAvailable: canSyncOta,
      otaApplied,
      dismissed: force ? false : isVersionDismissedToday(normalized.versionCode, now),
      checkedAt: now,
    };
  } catch {
    // Network offline — fail silently on automatic checks
    return null;
  }
}
