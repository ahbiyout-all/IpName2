import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { safeStorage } from '../lib/storage';
import { useLanguage } from '../contexts/LanguageContext';
import { isTauriEnv } from '../lib/powershell';
import type { InstallEnvironmentInfo, SelfUpdateStage, UpdateProgressEvent } from '../types';

export const CURRENT_VERSION = '1.16.7';
export const GITHUB_OWNER = 'ahbiyout-all';
export const GITHUB_REPO = 'IpName2';
export const GITHUB_REPO_URL = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}`;

const AUTO_SELF_UPDATE_KEY = 'ipname_auto_self_update';
const LAST_SELF_UPDATED_VER_KEY = 'ipname_last_self_updated_version';
const LAST_SELF_UPDATED_AT_KEY = 'ipname_last_self_updated_at';

export interface ReleaseAsset {
  name: string;
  browser_download_url: string;
  size: number;
}

export interface GitHubReleaseInfo {
  version: string;
  tagName: string;
  name: string;
  body: string;
  htmlUrl: string;
  downloadUrl?: string;
  setupDownloadUrl?: string;
  setupAssetName?: string;
  setupAssetSize?: number;
  portableExeDownloadUrl?: string;
  portableExeAssetName?: string;
  portableExeAssetSize?: number;
  portableZipDownloadUrl?: string;
  portableZipAssetName?: string;
  portableZipAssetSize?: number;
  publishedAt?: string;
  publishedAtIso?: string;
}

export type UpdateStatusKey = 'no_releases' | 'up_to_date' | 'connect_failed' | null;

// Compare semantic version numbers (e.g. "1.10.0" vs "1.9.0")
export function isNewerVersion(remoteVer: string, currentVer: string): boolean {
  const cleanRemote = remoteVer.replace(/^v/i, '').split('-')[0].trim();
  const cleanCurrent = currentVer.replace(/^v/i, '').split('-')[0].trim();

  const rParts = cleanRemote.split('.').map(n => parseInt(n, 10) || 0);
  const cParts = cleanCurrent.split('.').map(n => parseInt(n, 10) || 0);

  const len = Math.max(rParts.length, cParts.length);
  for (let i = 0; i < len; i++) {
    const r = rParts[i] || 0;
    const c = cParts[i] || 0;
    if (r > c) return true;
    if (r < c) return false;
  }
  return false;
}

function wasRecentlySelfUpdated(remoteVersion: string): boolean {
  const lastVer = safeStorage.getItem(LAST_SELF_UPDATED_VER_KEY);
  const lastAtRaw = safeStorage.getItem(LAST_SELF_UPDATED_AT_KEY);
  if (!lastVer || !lastAtRaw || lastVer !== remoteVersion) return false;
  const elapsedMs = Date.now() - Number(lastAtRaw);
  return Number.isFinite(elapsedMs) && elapsedMs >= 0 && elapsedMs < 10 * 60 * 1000;
}

export function useGitHubUpdate(
  onNotify?: (message: string, type: 'success' | 'error' | 'info') => void
) {
  const { language, t } = useLanguage();
  const [isChecking, setIsChecking] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [rawRelease, setRawRelease] = useState<GitHubReleaseInfo | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [lastCheckedTime, setLastCheckedTime] = useState<string | null>(null);
  const [statusKey, setStatusKey] = useState<UpdateStatusKey>(null);

  const [installEnv, setInstallEnv] = useState<InstallEnvironmentInfo | null>(null);
  const [autoSelfUpdate, setAutoSelfUpdateState] = useState<boolean>(() => {
    const saved = safeStorage.getItem(AUTO_SELF_UPDATE_KEY);
    return saved === null ? true : saved === 'true';
  });
  const [countdownSeconds, setCountdownSeconds] = useState<number | null>(null);
  const [updateStage, setUpdateStage] = useState<SelfUpdateStage>('idle');
  const [downloadProgress, setDownloadProgress] = useState<{
    downloadedBytes: number;
    totalBytes: number;
    percent: number;
  }>({ downloadedBytes: 0, totalBytes: 0, percent: 0 });
  const [updateError, setUpdateError] = useState<string | null>(null);

  const isMountedRef = useRef(true);
  const checkGenRef = useRef(0);
  const updateGenRef = useRef(0);
  const activeUpdatePromiseRef = useRef<Promise<void> | null>(null);
  const activeControllerRef = useRef<AbortController | null>(null);
  const isUpdatingRef = useRef(false);
  const updateStageRef = useRef<SelfUpdateStage>('idle');
  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;
  updateStageRef.current = updateStage;

  const languageRef = useRef(language);
  languageRef.current = language;
  const autoSelfUpdateRef = useRef(autoSelfUpdate);
  autoSelfUpdateRef.current = autoSelfUpdate;
  const installEnvRef = useRef(installEnv);
  installEnvRef.current = installEnv;
  const startupCheckDoneRef = useRef(false);
  const mockTimersRef = useRef<number[]>([]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      activeControllerRef.current?.abort();
      activeControllerRef.current = null;
      mockTimersRef.current.forEach((id) => window.clearTimeout(id));
      mockTimersRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (isTauriEnv()) {
      import('@tauri-apps/api/core')
        .then(({ invoke }) => invoke<InstallEnvironmentInfo>('get_update_environment'))
        .then((env) => {
          if (isMountedRef.current) {
            setInstallEnv(env);
          }
        })
        .catch(() => {});
    } else {
      setInstallEnv({
        mode: 'portable-single',
        exePath: 'IpName2.exe',
        exeDir: '.',
        hasNativeDll: false,
        isDevBuild: false
      });
    }
  }, []);

  const setAutoSelfUpdate = useCallback((enabled: boolean) => {
    setAutoSelfUpdateState(enabled);
    safeStorage.setItem(AUTO_SELF_UPDATE_KEY, enabled ? 'true' : 'false');
    if (!enabled && updateStageRef.current === 'countdown') {
      setCountdownSeconds(null);
      setUpdateStage('idle');
    }
  }, []);

  const resolveBestTargetAsset = useCallback(
    (release: GitHubReleaseInfo | null, env: InstallEnvironmentInfo | null) => {
      if (!release) return null;

      if (env?.mode === 'installed') {
        if (release.setupDownloadUrl) {
          return { url: release.setupDownloadUrl, kind: 'setup' as const };
        }
        if (release.portableExeDownloadUrl) {
          return { url: release.portableExeDownloadUrl, kind: 'portable-single' as const };
        }
      } else if (env?.mode === 'portable-bundle') {
        if (release.portableZipDownloadUrl) {
          return { url: release.portableZipDownloadUrl, kind: 'portable-bundle' as const };
        }
        if (release.portableExeDownloadUrl) {
          return { url: release.portableExeDownloadUrl, kind: 'portable-single' as const };
        }
        if (release.setupDownloadUrl) {
          return { url: release.setupDownloadUrl, kind: 'setup' as const };
        }
      } else {
        if (release.portableExeDownloadUrl) {
          return { url: release.portableExeDownloadUrl, kind: 'portable-single' as const };
        }
        if (release.setupDownloadUrl) {
          return { url: release.setupDownloadUrl, kind: 'setup' as const };
        }
      }

      if (release.downloadUrl && /\.exe(\?.*)?$/i.test(release.downloadUrl)) {
        const isSetup = /setup/i.test(release.downloadUrl);
        return {
          url: release.downloadUrl,
          kind: isSetup ? ('setup' as const) : ('portable-single' as const)
        };
      }
      return null;
    },
    []
  );

  const startSelfUpdate = useCallback(async () => {
    if (isUpdatingRef.current || !rawRelease) return;

    let effectiveEnv = installEnvRef.current;
    if (isTauriEnv() && !effectiveEnv) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        effectiveEnv = await invoke<InstallEnvironmentInfo>('get_update_environment');
        if (isMountedRef.current) setInstallEnv(effectiveEnv);
      } catch {}
    }

    const targetAsset = resolveBestTargetAsset(rawRelease, effectiveEnv);
    if (!targetAsset) {
      setUpdateStage('error');
      setUpdateError(t('updateStageError'));
      return;
    }

    setCountdownSeconds(null);
    setUpdateError(null);

    if (!isTauriEnv()) {
      isUpdatingRef.current = true;
      setUpdateStage('downloading');
      setDownloadProgress({ downloadedBytes: 4200000, totalBytes: 15200000, percent: 35 });
      const t1 = window.setTimeout(() => {
        if (!isMountedRef.current || !isUpdatingRef.current) return;
        setDownloadProgress({ downloadedBytes: 15200000, totalBytes: 15200000, percent: 100 });
        setUpdateStage('verifying');
        const t2 = window.setTimeout(() => {
          if (!isMountedRef.current || !isUpdatingRef.current) return;
          isUpdatingRef.current = false;
          setUpdateStage('idle');
          onNotifyRef.current?.(t('selfUpdateWebPreviewNotice'), 'info');
        }, 700);
        mockTimersRef.current.push(t2);
      }, 650);
      mockTimersRef.current.push(t1);
      return;
    }

    if (effectiveEnv?.isDevBuild) {
      setUpdateStage('error');
      setUpdateError(t('selfUpdateDevBuildBlocked'));
      return;
    }

    const myGen = ++updateGenRef.current;
    isUpdatingRef.current = true;
    setUpdateStage('downloading');
    setDownloadProgress({ downloadedBytes: 0, totalBytes: 0, percent: 0 });

    const runUpdate = (async () => {
      let unlisten: (() => void) | null = null;
      try {
        if (activeUpdatePromiseRef.current) {
          await activeUpdatePromiseRef.current.catch(() => {});
        }
        if (!isMountedRef.current || updateGenRef.current !== myGen) return;

        const [{ invoke }, { listen }] = await Promise.all([
          import('@tauri-apps/api/core'),
          import('@tauri-apps/api/event')
        ]);

        unlisten = await listen<UpdateProgressEvent>('self-update-progress', (event) => {
          if (!isMountedRef.current || updateGenRef.current !== myGen) return;
          const p = event.payload;
          setDownloadProgress({
            downloadedBytes: p.downloadedBytes,
            totalBytes: p.totalBytes,
            percent: p.percent
          });
          if (p.stage === 'downloading') setUpdateStage('downloading');
          else if (p.stage === 'verifying') setUpdateStage('verifying');
          else if (p.stage === 'installing') {
            setUpdateStage('installing');
            safeStorage.setItem(LAST_SELF_UPDATED_VER_KEY, rawRelease.version);
            safeStorage.setItem(LAST_SELF_UPDATED_AT_KEY, String(Date.now()));
          } else if (p.stage === 'relaunching') {
            setUpdateStage('relaunching');
            safeStorage.setItem(LAST_SELF_UPDATED_VER_KEY, rawRelease.version);
            safeStorage.setItem(LAST_SELF_UPDATED_AT_KEY, String(Date.now()));
          } else if (p.stage === 'cancelled') {
            setUpdateStage('idle');
            setUpdateError(null);
          } else if (p.stage === 'error') {
            setUpdateStage('error');
            setUpdateError(p.detail || t('updateStageError'));
          }
        });

        if (!isMountedRef.current || updateGenRef.current !== myGen) return;

        await invoke('perform_self_update', {
          downloadUrl: targetAsset.url,
          targetVersion: rawRelease.version,
          assetKind: targetAsset.kind
        });

        safeStorage.setItem(LAST_SELF_UPDATED_VER_KEY, rawRelease.version);
        safeStorage.setItem(LAST_SELF_UPDATED_AT_KEY, String(Date.now()));
      } catch (err: any) {
        if (!isMountedRef.current || updateGenRef.current !== myGen) return;
        safeStorage.removeItem(LAST_SELF_UPDATED_VER_KEY);
        safeStorage.removeItem(LAST_SELF_UPDATED_AT_KEY);
        const errMsg = typeof err === 'string' ? err : err?.message || String(err);
        if (errMsg === 'UPDATE_CANCELLED') {
          setUpdateStage('idle');
          setUpdateError(null);
        } else {
          setUpdateStage('error');
          setUpdateError(errMsg || t('updateStageError'));
        }
      } finally {
        if (unlisten) {
          unlisten();
        }
        if (updateGenRef.current === myGen) {
          isUpdatingRef.current = false;
        }
      }
    })();

    activeUpdatePromiseRef.current = runUpdate;
    try {
      await runUpdate;
    } finally {
      if (activeUpdatePromiseRef.current === runUpdate) {
        activeUpdatePromiseRef.current = null;
      }
    }
  }, [rawRelease, resolveBestTargetAsset, t]);

  const pauseCountdown = useCallback(() => {
    setCountdownSeconds(null);
    if (updateStageRef.current === 'countdown') {
      setUpdateStage('idle');
    }
  }, []);

  const cancelSelfUpdate = useCallback(async () => {
    updateGenRef.current += 1;
    setCountdownSeconds(null);
    mockTimersRef.current.forEach((id) => window.clearTimeout(id));
    mockTimersRef.current = [];
    const wasUpdating = isUpdatingRef.current;
    isUpdatingRef.current = false;
    setUpdateStage('idle');
    setUpdateError(null);
    safeStorage.removeItem(LAST_SELF_UPDATED_VER_KEY);
    safeStorage.removeItem(LAST_SELF_UPDATED_AT_KEY);
    if (wasUpdating && isTauriEnv()) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('cancel_self_update');
      } catch {}
    }
    onNotifyRef.current?.(t('selfUpdateCancelledToast'), 'info');
  }, [t]);

  useEffect(() => {
    if (updateStage !== 'countdown' || countdownSeconds === null) return;
    if (countdownSeconds <= 0) {
      startSelfUpdate();
      return;
    }
    const timer = setTimeout(() => {
      if (isMountedRef.current && updateStageRef.current === 'countdown') {
        setCountdownSeconds(prev => (prev !== null ? prev - 1 : null));
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [updateStage, countdownSeconds, startSelfUpdate]);

  const checkUpdate = useCallback(async (manual = false) => {
    const gen = ++checkGenRef.current;
    activeControllerRef.current?.abort();
    const controller = new AbortController();
    activeControllerRef.current = controller;

    setIsChecking(true);
    setStatusKey(null);
    if (manual && updateStageRef.current === 'error') {
      setUpdateStage('idle');
      setUpdateError(null);
    }
    const timeoutId = setTimeout(() => controller.abort(), 6000);
    try {
      const response = await fetch(
        `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`,
        {
          signal: controller.signal,
          headers: {
            'Accept': 'application/vnd.github.v3+json'
          }
        }
      );

      if (!isMountedRef.current || checkGenRef.current !== gen) return;

      if (!response.ok) {
        if (response.status === 404) {
          setUpdateAvailable(false);
          setRawRelease(null);
          if (manual) {
            setStatusKey('no_releases');
            setIsModalOpen(true);
          }
          return;
        }
        throw new Error(`GitHub API error: ${response.status}`);
      }

      const data = await response.json();
      if (!isMountedRef.current || checkGenRef.current !== gen) return;

      const tagName: string = data.tag_name || '';
      const remoteVersion = tagName.replace(/^v/i, '');

      const assets: ReleaseAsset[] = Array.isArray(data.assets) ? data.assets : [];
      const setupAsset =
        assets.find((a) => /setup.*\.exe$/i.test(a.name)) ||
        assets.find((a) => (/\.exe$/i.test(a.name) && !/portable/i.test(a.name)) || /\.msi$/i.test(a.name));
      const portableExeAsset = assets.find((a) => /portable.*\.exe$/i.test(a.name));
      const portableZipAsset = assets.find((a) => /portable.*\.zip$/i.test(a.name));
      const fallbackExeAsset = assets.find((a) => /\.exe$/i.test(a.name));

      const downloadUrl =
        setupAsset?.browser_download_url ||
        fallbackExeAsset?.browser_download_url ||
        data.html_url;

      const releaseInfo: GitHubReleaseInfo = {
        version: remoteVersion,
        tagName: tagName,
        name: data.name || `IpName2 ${tagName}`,
        body: data.body || '',
        htmlUrl: data.html_url || GITHUB_REPO_URL,
        downloadUrl,
        setupDownloadUrl: setupAsset?.browser_download_url,
        setupAssetName: setupAsset?.name,
        setupAssetSize: setupAsset?.size,
        portableExeDownloadUrl: portableExeAsset?.browser_download_url || fallbackExeAsset?.browser_download_url,
        portableExeAssetName: portableExeAsset?.name || fallbackExeAsset?.name,
        portableExeAssetSize: portableExeAsset?.size ?? fallbackExeAsset?.size,
        portableZipDownloadUrl: portableZipAsset?.browser_download_url,
        portableZipAssetName: portableZipAsset?.name,
        portableZipAssetSize: portableZipAsset?.size,
        publishedAtIso: data.published_at || undefined
      };

      setRawRelease(releaseInfo);
      const currentLang = languageRef.current;
      const checkedLocale = currentLang === 'ko' ? 'ko-KR' : currentLang === 'ja' ? 'ja-JP' : currentLang === 'zh' ? 'zh-CN' : 'en-US';
      setLastCheckedTime(new Date().toLocaleTimeString(checkedLocale));

      const hasNewVersion = isNewerVersion(remoteVersion, CURRENT_VERSION);

      if (hasNewVersion) {
        setUpdateAvailable(true);
        const skippedVersion = safeStorage.getItem('ipname_skipped_update_version');
        const isSkipped = skippedVersion === remoteVersion;
        if (manual || !isSkipped) {
          setIsModalOpen(true);
        }

        // Auto-recognize and trigger 5s self-replacement countdown on real Windows release runtime
        if (
          autoSelfUpdateRef.current &&
          !isSkipped &&
          !wasRecentlySelfUpdated(remoteVersion) &&
          !isUpdatingRef.current &&
          isTauriEnv()
        ) {
          let currentEnv = installEnvRef.current;
          if (!currentEnv) {
            try {
              const { invoke } = await import('@tauri-apps/api/core');
              currentEnv = await invoke<InstallEnvironmentInfo>('get_update_environment');
              if (isMountedRef.current) setInstallEnv(currentEnv);
            } catch {}
          }
          if (!currentEnv?.isDevBuild && resolveBestTargetAsset(releaseInfo, currentEnv)) {
            setUpdateStage('countdown');
            setCountdownSeconds(5);
          }
        }
      } else {
        setUpdateAvailable(false);
        if (manual) {
          setStatusKey('up_to_date');
          setIsModalOpen(true);
        }
      }
    } catch (err: any) {
      if (!isMountedRef.current || checkGenRef.current !== gen) return;
      console.warn('[GitHub Update Check] Failed to check for updates:', err?.message || err);
      if (manual) {
        setStatusKey('connect_failed');
        setIsModalOpen(true);
      }
    } finally {
      clearTimeout(timeoutId);
      if (activeControllerRef.current === controller) {
        activeControllerRef.current = null;
      }
      if (isMountedRef.current && checkGenRef.current === gen) {
        setIsChecking(false);
      }
    }
  }, [resolveBestTargetAsset]);

  const dismissUpdate = useCallback((skipCurrent = false) => {
    if (
      updateStageRef.current === 'verifying' ||
      updateStageRef.current === 'installing' ||
      updateStageRef.current === 'relaunching'
    ) {
      return;
    }
    if (updateStageRef.current === 'countdown') {
      setCountdownSeconds(null);
      setUpdateStage('idle');
    }
    setIsModalOpen(false);
    if (skipCurrent && rawRelease?.version) {
      safeStorage.setItem('ipname_skipped_update_version', rawRelease.version);
    }
  }, [rawRelease]);

  // Initial background check deferred until after first paint and Win32 startup (runs once per mount)
  useEffect(() => {
    if (startupCheckDoneRef.current) return;
    let idleHandle: number | null = null;
    const timer = setTimeout(() => {
      startupCheckDoneRef.current = true;
      const win = window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      };
      if (typeof win.requestIdleCallback === 'function') {
        idleHandle = win.requestIdleCallback(() => {
          checkUpdate(false);
        }, { timeout: 2000 });
      } else {
        checkUpdate(false);
      }
    }, 2200);
    return () => {
      clearTimeout(timer);
      const win = window as Window & { cancelIdleCallback?: (id: number) => void };
      if (idleHandle !== null && typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleHandle);
      }
    };
  }, [checkUpdate]);

  const localeTag = language === 'ko' ? 'ko-KR' : language === 'ja' ? 'ja-JP' : language === 'zh' ? 'zh-CN' : 'en-US';

  const latestRelease = useMemo<GitHubReleaseInfo | null>(() => {
    if (!rawRelease) return null;
    return {
      ...rawRelease,
      publishedAt: rawRelease.publishedAtIso
        ? new Date(rawRelease.publishedAtIso).toLocaleDateString(localeTag)
        : undefined
    };
  }, [rawRelease, localeTag]);

  const statusMessage = useMemo<string | null>(() => {
    if (statusKey === 'no_releases') return t('updateNoReleases');
    if (statusKey === 'up_to_date') return t('updateUpToDate').replace('{ver}', CURRENT_VERSION);
    if (statusKey === 'connect_failed') return t('updateConnectFailed');
    return null;
  }, [statusKey, t]);

  return {
    currentVersion: CURRENT_VERSION,
    isChecking,
    updateAvailable,
    latestRelease,
    isModalOpen,
    setIsModalOpen,
    checkUpdate,
    dismissUpdate,
    lastCheckedTime,
    statusKey,
    statusMessage,
    repoUrl: GITHUB_REPO_URL,
    installEnv,
    autoSelfUpdate,
    setAutoSelfUpdate,
    countdownSeconds,
    updateStage,
    downloadProgress,
    updateError,
    startSelfUpdate,
    cancelSelfUpdate,
    pauseCountdown
  };
}
