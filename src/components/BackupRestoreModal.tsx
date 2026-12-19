import React, { useMemo, useState } from 'react';
import { History, RotateCcw, Trash2, Save, Layers, ShieldCheck } from 'lucide-react';
import { AdapterBackupEntry, NetworkAdapter } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import { Modal } from './Modal';

interface BackupRestoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  backups: AdapterBackupEntry[];
  selectedAdapter?: NetworkAdapter;
  isSaving: boolean;
  onCreateBackup: (adapterId: string) => void;
  onRequestRestore: (backup: AdapterBackupEntry) => void;
  onDeleteBackup: (backupId: string) => void;
  onClearBackups: () => void;
}

export const BackupRestoreModal: React.FC<BackupRestoreModalProps> = ({
  isOpen,
  onClose,
  backups,
  selectedAdapter,
  isSaving,
  onCreateBackup,
  onRequestRestore,
  onDeleteBackup,
  onClearBackups
}) => {
  const { language, t } = useLanguage();
  const [filterScope, setFilterScope] = useState<'all' | 'current'>('all');

  const localeTag = useMemo(() => {
    switch (language) {
      case 'ko': return 'ko-KR';
      case 'ja': return 'ja-JP';
      case 'zh': return 'zh-CN';
      default: return 'en-US';
    }
  }, [language]);

  const formatTimestamp = (ts: number) => {
    try {
      return new Intl.DateTimeFormat(localeTag, {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      }).format(new Date(ts));
    } catch {
      return new Date(ts).toLocaleString();
    }
  };

  const currentAdapterMatches = useMemo(() => {
    if (!selectedAdapter) return [];
    const targetName = selectedAdapter.name.toLowerCase();
    return backups.filter(
      b => b.adapterId === selectedAdapter.id || b.adapterName.toLowerCase() === targetName
    );
  }, [backups, selectedAdapter]);

  const displayedBackups = filterScope === 'current' && selectedAdapter
    ? currentAdapterMatches
    : backups;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-lg"
      title={
        <span className="flex items-center gap-2">
          <History size={16} className="text-primary" />
          <span>{t('backupModalTitle')}</span>
          <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
            {backups.length}
          </span>
        </span>
      }
      footer={
        <div className="w-full flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={backups.length === 0 || isSaving}
            onClick={onClearBackups}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            {t('backupClearAll')}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-bold rounded-lg bg-[var(--card)] border border-[var(--border)] hover:bg-[var(--card-hover)] transition-colors cursor-pointer"
          >
            {t('close')}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        {/* Toolbar: scope filter + manual snapshot button */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1 bg-[var(--background)] p-0.5 rounded-lg border border-[var(--border)] text-[11px]">
            <button
              type="button"
              onClick={() => setFilterScope('all')}
              className={`px-2 py-1 rounded font-bold transition-colors cursor-pointer ${
                filterScope === 'all'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-foreground'
              }`}
            >
              {t('backupFilterAll')} ({backups.length})
            </button>
            {selectedAdapter && (
              <button
                type="button"
                onClick={() => setFilterScope('current')}
                className={`px-2 py-1 rounded font-bold transition-colors cursor-pointer ${
                  filterScope === 'current'
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-[var(--text-muted)] hover:text-foreground'
                }`}
              >
                {t('backupFilterCurrent')} ({currentAdapterMatches.length})
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={!selectedAdapter || selectedAdapter.id === 'loading' || selectedAdapter.id === 'error' || isSaving}
            onClick={() => {
              if (selectedAdapter) {
                onCreateBackup(selectedAdapter.id);
              }
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-primary text-primary-foreground text-[11px] font-bold hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer active:scale-[0.98]"
          >
            <Save size={13} />
            <span>{t('backupCreateNow')}</span>
          </button>
        </div>

        {/* Backup List */}
        <div className="flex flex-col gap-2 max-h-[340px] overflow-y-auto pr-1 custom-scrollbar">
          {displayedBackups.length === 0 ? (
            <div className="py-10 px-4 text-center rounded-xl border border-dashed border-[var(--border)] bg-[var(--background)]/50">
              <ShieldCheck size={28} className="mx-auto mb-2 text-[var(--text-muted)] opacity-60" />
              <p className="text-xs font-bold text-foreground mb-1">{t('backupEmptyTitle')}</p>
              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">{t('backupEmptyDesc')}</p>
            </div>
          ) : (
            displayedBackups.map((entry) => {
              const cfg = entry.config;
              const secCount = cfg.additionalIps?.length || 0;
              return (
                <div
                  key={entry.id}
                  className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)]/60 hover:border-primary/40 transition-colors flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex flex-col gap-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold truncate max-w-[180px]" title={entry.adapterName}>
                          {entry.adapterName}
                        </span>
                        <span
                          className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded border ${
                            entry.reason === 'auto'
                              ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/25'
                              : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
                          }`}
                        >
                          {entry.reason === 'auto' ? t('backupReasonAuto') : t('backupReasonManual')}
                        </span>
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[var(--card)] border border-[var(--border)] text-[var(--text-muted)]">
                          {cfg.isDhcp ? t('auto') : t('manual')}
                        </span>
                        {secCount > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/25">
                            <Layers size={9} />
                            {t('secondaryIpsCount').replace('{count}', String(secCount))}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] font-mono text-[var(--text-muted)]">
                        {formatTimestamp(entry.timestamp)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => onRequestRestore(entry)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary/10 text-primary border border-primary/25 text-[11px] font-bold hover:bg-primary hover:text-primary-foreground disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        title={t('backupRestoreBtn')}
                      >
                        <RotateCcw size={12} />
                        <span>{t('backupRestoreBtn')}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => onDeleteBackup(entry.id)}
                        className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:text-red-500 hover:border-red-500/30 hover:bg-red-500/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        title={t('backupDeleteBtn')}
                        aria-label={t('backupDeleteBtn')}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>

                  {!cfg.isDhcp ? (
                    <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[10px] font-mono text-[var(--text-muted)] bg-[var(--card)]/70 rounded-lg px-2 py-1.5 border border-[var(--border)]/60">
                      <div className="truncate">
                        <span className="opacity-70">IP: </span>
                        <span className="text-foreground font-semibold">{cfg.ipAddress || '-'}</span>
                      </div>
                      <div className="truncate">
                        <span className="opacity-70">Mask: </span>
                        <span className="text-foreground">{cfg.subnetMask || '-'}</span>
                      </div>
                      <div className="truncate">
                        <span className="opacity-70">GW: </span>
                        <span className="text-foreground">{cfg.gateway || '-'}</span>
                      </div>
                      <div className="truncate">
                        <span className="opacity-70">DNS: </span>
                        <span className="text-foreground">
                          {cfg.primaryDns || '-'}
                          {cfg.secondaryDns ? `, ${cfg.secondaryDns}` : ''}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="text-[10px] font-mono text-[var(--text-muted)] bg-[var(--card)]/70 rounded-lg px-2 py-1.5 border border-[var(--border)]/60">
                      DHCP (IP / DNS)
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </Modal>
  );
};
