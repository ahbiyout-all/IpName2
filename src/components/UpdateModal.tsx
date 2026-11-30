import React from 'react';
import {
  Sparkles,
  Download,
  ExternalLink as ExternalLinkIcon,
  CheckCircle,
  Github,
  RefreshCw,
  AlertTriangle,
  Pause,
  XCircle,
  PackageCheck
} from 'lucide-react';
import { Modal } from './Modal';
import { GitHubReleaseInfo, UpdateStatusKey } from '../hooks/useGitHubUpdate';
import { ExternalLink } from './ExternalLink';
import { useLanguage } from '../contexts/LanguageContext';
import type { InstallEnvironmentInfo, SelfUpdateStage } from '../types';

interface UpdateModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentVersion: string;
  latestRelease: GitHubReleaseInfo | null;
  updateAvailable: boolean;
  isChecking: boolean;
  statusKey?: UpdateStatusKey;
  statusMessage?: string | null;
  repoUrl: string;
  onSkipVersion?: () => void;
  installEnv: InstallEnvironmentInfo | null;
  autoSelfUpdate: boolean;
  onToggleAutoSelfUpdate: (enabled: boolean) => void;
  countdownSeconds: number | null;
  updateStage: SelfUpdateStage;
  downloadProgress: {
    downloadedBytes: number;
    totalBytes: number;
    percent: number;
  };
  updateError: string | null;
  onStartSelfUpdate: () => void;
  onCancelSelfUpdate: () => void;
  onPauseCountdown: () => void;
}

function formatMb(bytes: number): string {
  if (!bytes || bytes <= 0) return '0.0 MB';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  isOpen,
  onClose,
  currentVersion,
  latestRelease,
  updateAvailable,
  isChecking,
  statusKey,
  statusMessage,
  repoUrl,
  onSkipVersion,
  installEnv,
  autoSelfUpdate,
  onToggleAutoSelfUpdate,
  countdownSeconds,
  updateStage,
  downloadProgress,
  updateError,
  onStartSelfUpdate,
  onCancelSelfUpdate,
  onPauseCountdown
}) => {
  const { t } = useLanguage();

  if (!isOpen) return null;

  const downloadTargetUrl = latestRelease?.downloadUrl || latestRelease?.htmlUrl || repoUrl;
  const repoTargetUrl = latestRelease?.htmlUrl || `${repoUrl}/releases`;

  const isLockedStage =
    updateStage === 'verifying' ||
    updateStage === 'installing' ||
    updateStage === 'relaunching';
  const isBusyStage = isLockedStage || updateStage === 'downloading';
  const isConnectFailed = !updateAvailable && !isChecking && statusKey === 'connect_failed';

  const modeLabel =
    installEnv?.mode === 'installed'
      ? t('updateModeInstalled')
      : installEnv?.mode === 'portable-bundle'
      ? t('updateModePortableBundle')
      : installEnv?.mode === 'dev'
      ? t('updateModeDev')
      : t('updateModePortableSingle');

  const stageLabel =
    updateStage === 'downloading'
      ? t('updateStageDownloading')
      : updateStage === 'verifying'
      ? t('updateStageVerifying')
      : updateStage === 'installing'
      ? t('updateStageInstalling')
      : updateStage === 'relaunching'
      ? t('updateStageRelaunching')
      : t('updateStageError');

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      preventClose={isLockedStage}
      title={
        <div className="flex items-center gap-2 text-foreground">
          {isChecking || isBusyStage ? (
            <div className="p-1 rounded bg-primary/10 text-primary">
              <RefreshCw size={16} className="animate-spin" />
            </div>
          ) : updateAvailable ? (
            <div className="p-1 rounded bg-primary/10 text-primary">
              <Sparkles size={16} className="animate-pulse" />
            </div>
          ) : isConnectFailed ? (
            <div className="p-1 rounded bg-amber-500/10 text-amber-500">
              <AlertTriangle size={16} />
            </div>
          ) : (
            <div className="p-1 rounded bg-emerald-500/10 text-emerald-500">
              <CheckCircle size={16} />
            </div>
          )}
          <span className="font-bold text-sm">
            {updateAvailable ? t('updateModalTitleNew') : t('updateModalTitleCheck')}
          </span>
        </div>
      }
      footer={
        <div className="flex items-center justify-between w-full gap-2">
          {updateAvailable && onSkipVersion && !isBusyStage ? (
            <button
              type="button"
              onClick={onSkipVersion}
              className="text-[10px] text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              {t('skipThisVersion')}
            </button>
          ) : (
            <div />
          )}
          <div className="flex items-center gap-2">
            {!isLockedStage && (
              <button
                type="button"
                onClick={isBusyStage ? onCancelSelfUpdate : onClose}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-border bg-card hover:bg-muted text-foreground transition-all cursor-pointer"
              >
                {isBusyStage ? t('cancelUpdate') : t('close')}
              </button>
            )}
            {updateAvailable && !isBusyStage && (
              <>
                <ExternalLink
                  href={downloadTargetUrl}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-border bg-card hover:bg-muted text-foreground flex items-center gap-1 transition-all cursor-pointer"
                >
                  <Download size={12} />
                  <span>{t('manualDownloadFallback')}</span>
                </ExternalLink>
                <button
                  type="button"
                  onClick={onStartSelfUpdate}
                  className="btn-primary py-1.5 px-3.5 text-xs font-bold flex items-center gap-1.5 shadow-sm active:scale-95 transition-all cursor-pointer"
                >
                  <RefreshCw size={13} />
                  <span>
                    {updateStage === 'error' ? t('retryUpdate') : t('updateNowAndRelaunch')}
                  </span>
                </button>
              </>
            )}
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-3 max-h-[62vh] overflow-y-auto pr-1 custom-scrollbar">
        {/* Status Banner */}
        {updateAvailable && latestRelease ? (
          <div className="p-3 rounded-xl bg-primary/5 border border-primary/20 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[11px] font-bold text-primary px-2 py-0.5 rounded-full bg-primary/10 border border-primary/20 shrink-0">
                  {t('newUpdateBadge')}
                </span>
                <span className="text-xs font-bold text-foreground truncate">
                  {latestRelease.name || `v${latestRelease.version}`}
                </span>
              </div>
              {latestRelease.publishedAt && (
                <span className="text-[10px] text-muted-foreground shrink-0">
                  {t('releaseDateLabel')}: {latestRelease.publishedAt}
                </span>
              )}
            </div>

            {/* Version Diff Comparison */}
            <div className="grid grid-cols-2 gap-2 text-center py-2 bg-card/60 rounded-lg border border-border/50">
              <div className="border-r border-border/40 pr-2">
                <span className="text-[9px] uppercase font-bold text-muted-foreground block">
                  {t('currentVersionLabel')}
                </span>
                <span className="font-mono text-xs font-bold text-foreground">v{currentVersion}</span>
              </div>
              <div className="pl-2">
                <span className="text-[9px] uppercase font-bold text-primary block">
                  {t('latestVersionLabel')}
                </span>
                <span className="font-mono text-xs font-extrabold text-primary animate-pulse">
                  v{latestRelease.version}
                </span>
              </div>
            </div>

            {/* Detected Self-Update Execution Mode */}
            <div className="flex items-center justify-between text-[10px] px-2 py-1 rounded bg-card/70 border border-border/40 text-muted-foreground">
              <span className="flex items-center gap-1.5 font-medium text-foreground/85 truncate">
                <PackageCheck size={12} className="text-emerald-500 shrink-0" />
                <span className="truncate">{modeLabel}</span>
              </span>
            </div>
          </div>
        ) : isChecking ? (
          <div className="p-4 rounded-xl bg-card border border-border flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shrink-0">
              <RefreshCw size={18} className="animate-spin" />
            </div>
            <div>
              <h4 className="font-bold text-xs text-foreground">{t('checkingForUpdates')}</h4>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                {t('currentVersionLabel')}: <strong>v{currentVersion}</strong>
              </p>
            </div>
          </div>
        ) : isConnectFailed ? (
          <div className="p-4 rounded-xl bg-amber-500/5 border border-amber-500/30 flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-amber-500/15 border border-amber-500/25 text-amber-500 flex items-center justify-center shrink-0">
              <AlertTriangle size={18} />
            </div>
            <div>
              <h4 className="font-bold text-xs text-amber-700 dark:text-amber-300">
                {statusMessage || t('updateConnectFailed')}
              </h4>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                {t('currentVersionLabel')}: <strong>v{currentVersion}</strong>
              </p>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-card border border-border flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 flex items-center justify-center shrink-0">
              <CheckCircle size={18} />
            </div>
            <div>
              <h4 className="font-bold text-xs text-foreground">
                {statusMessage || t('upToDateTitle')}
              </h4>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                {t('currentVersionLabel')}: <strong>v{currentVersion}</strong> ({t('upToDateStableDesc')})
              </p>
            </div>
          </div>
        )}

        {/* Auto-Countdown Banner */}
        {updateAvailable && updateStage === 'countdown' && countdownSeconds !== null && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                <RefreshCw size={13} className="animate-spin" />
                {t('autoUpdateCountdownNotice').replace('{sec}', String(countdownSeconds))}
              </span>
              <button
                type="button"
                onClick={onPauseCountdown}
                className="px-2 py-0.5 rounded bg-card border border-border text-[10px] font-bold text-foreground hover:bg-muted flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Pause size={10} />
                <span>{t('pauseCountdown')}</span>
              </button>
            </div>
            <div className="w-full h-1.5 rounded-full bg-amber-500/20 overflow-hidden">
              <div
                className="h-full bg-amber-500 transition-all duration-700"
                style={{ width: `${Math.max(10, ((5 - countdownSeconds) / 5) * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* Active Download / Self-Replace Progress */}
        {isBusyStage && (
          <div className="p-3 rounded-xl bg-primary/10 border border-primary/30 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-primary">
              <span className="flex items-center gap-1.5 truncate">
                <RefreshCw size={13} className="animate-spin shrink-0" />
                <span className="truncate">{stageLabel}</span>
              </span>
              <span className="font-mono text-[11px] shrink-0">
                {updateStage === 'downloading'
                  ? `${downloadProgress.percent}%`
                  : '100%'}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-primary/15 overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-200"
                style={{
                  width: `${
                    updateStage === 'downloading'
                      ? Math.max(4, downloadProgress.percent)
                      : 100
                  }%`
                }}
              />
            </div>
            {updateStage === 'downloading' && downloadProgress.totalBytes > 0 && (
              <div className="flex justify-between text-[10px] font-mono text-muted-foreground">
                <span>
                  {formatMb(downloadProgress.downloadedBytes)} / {formatMb(downloadProgress.totalBytes)}
                </span>
                <span>{downloadProgress.percent}%</span>
              </div>
            )}
          </div>
        )}

        {/* Error Banner */}
        {updateStage === 'error' && updateError && (
          <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 text-[11px] flex items-start gap-2">
            <XCircle size={14} className="shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
            <div className="flex-1 min-w-0">
              <p className="font-bold">{t('updateStageError')}</p>
              <p className="text-[10px] opacity-90 break-words mt-0.5">{updateError}</p>
            </div>
          </div>
        )}

        {/* Auto Self-Update Preference Toggle */}
        <label className="p-2.5 rounded-lg bg-card/70 border border-border flex items-center justify-between gap-3 cursor-pointer select-none">
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-foreground flex items-center gap-1.5">
              <span>{t('autoUpdateToggleLabel')}</span>
            </div>
            <p className="text-[10px] text-muted-foreground leading-snug mt-0.5">
              {t('autoUpdateToggleDesc')}
            </p>
          </div>
          <input
            type="checkbox"
            checked={autoSelfUpdate}
            onChange={(e) => onToggleAutoSelfUpdate(e.target.checked)}
            disabled={isBusyStage}
            className="w-4 h-4 accent-primary rounded cursor-pointer shrink-0"
          />
        </label>

        {installEnv?.isDevBuild && updateAvailable && (
          <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-300 text-[10px] flex items-center gap-1.5">
            <AlertTriangle size={12} className="shrink-0" />
            <span>{t('selfUpdateDevBuildBlocked')}</span>
          </div>
        )}

        {/* GitHub Path & Repository Link Info */}
        <div className="p-2.5 rounded-lg bg-card/50 border border-border text-[11px] flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 font-bold text-foreground/90">
              <Github size={13} className="text-primary" />
              <span>{t('officialGithubRepoPath')}</span>
            </div>
            <ExternalLink
              href={repoTargetUrl}
              className="text-[10px] font-semibold text-primary hover:underline flex items-center gap-0.5 cursor-pointer"
            >
              <span>{t('visitRepository')}</span>
              <ExternalLinkIcon size={10} />
            </ExternalLink>
          </div>
          <p className="text-[10px] font-mono text-muted-foreground break-all bg-input-bg p-1.5 rounded border border-border/40 select-all">
            {latestRelease?.htmlUrl || repoUrl}
          </p>
        </div>

        {/* Changelog / Release Notes */}
        {latestRelease?.body && (
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-muted-foreground uppercase">
              {t('releaseNotesLabel')}
            </label>
            <div className="p-2.5 rounded-lg bg-card border border-border text-[11px] leading-relaxed text-foreground/80 max-h-32 overflow-y-auto whitespace-pre-line font-sans custom-scrollbar">
              {latestRelease.body}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
