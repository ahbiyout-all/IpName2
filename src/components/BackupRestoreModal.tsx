import React, { useMemo, useRef, useState } from 'react';
import {
  History,
  RotateCcw,
  Trash2,
  Save,
  ShieldCheck,
  Bookmark,
  BookmarkPlus,
  Download,
  Upload,
  Plus,
  Pencil,
  Play,
  X,
  Check
} from 'lucide-react';
import { AdapterBackupEntry, IpProfileConfig, IpProfileEntry, NetworkAdapter } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import { Modal } from './Modal';

interface BackupRestoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  backups: AdapterBackupEntry[];
  profiles: IpProfileEntry[];
  selectedAdapter?: NetworkAdapter;
  isSaving: boolean;
  onCreateBackup: (adapterId: string) => void;
  onRequestRestore: (backup: AdapterBackupEntry) => void;
  onDeleteBackup: (backupId: string) => void;
  onClearBackups: () => void;
  onSaveProfile: (input: {
    id?: string;
    name: string;
    note?: string;
    preferredAdapterName?: string;
    config: IpProfileConfig;
  }) => IpProfileEntry | null;
  onDeleteProfile: (profileId: string) => void;
  onRequestApplyProfile: (profile: IpProfileEntry) => void;
  onExportProfilesJson: () => string;
  onImportProfilesJson: (jsonText: string) => { added: number; updated: number; skipped: number } | null;
  onNotify?: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const EMPTY_PROFILE_CONFIG: IpProfileConfig = {
  isDhcp: false,
  ipAddress: '',
  subnetMask: '255.255.255.0',
  gateway: '',
  primaryDns: '',
  secondaryDns: '',
  additionalIps: []
};

function adapterToDraftConfig(adapter?: NetworkAdapter): IpProfileConfig {
  if (!adapter || adapter.id === 'loading' || adapter.id === 'error') {
    return { ...EMPTY_PROFILE_CONFIG, additionalIps: [] };
  }
  return {
    isDhcp: adapter.isDhcp,
    ipAddress: adapter.ipAddress || '',
    subnetMask: adapter.subnetMask || '255.255.255.0',
    gateway: adapter.gateway || '',
    primaryDns: adapter.primaryDns || '',
    secondaryDns: adapter.secondaryDns || '',
    additionalIps: (adapter.additionalIps || []).map(sec => ({
      ipAddress: sec.ipAddress,
      subnetMask: sec.subnetMask || '255.255.255.0',
      skipAsSource: sec.skipAsSource !== false
    }))
  };
}

export const BackupRestoreModal: React.FC<BackupRestoreModalProps> = ({
  isOpen,
  onClose,
  backups,
  profiles,
  selectedAdapter,
  isSaving,
  onCreateBackup,
  onRequestRestore,
  onDeleteBackup,
  onClearBackups,
  onSaveProfile,
  onDeleteProfile,
  onRequestApplyProfile,
  onExportProfilesJson,
  onImportProfilesJson,
  onNotify
}) => {
  const { language, t } = useLanguage();
  const [activeTab, setActiveTab] = useState<'profiles' | 'backups'>('profiles');
  const [filterScope, setFilterScope] = useState<'all' | 'current'>('all');
  const [profileSearch, setProfileSearch] = useState('');

  // Inline profile editor state
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingProfileId, setEditingProfileId] = useState<string | undefined>(undefined);
  const [draftName, setDraftName] = useState('');
  const [draftNote, setDraftNote] = useState('');
  const [draftPreferredAdapter, setDraftPreferredAdapter] = useState('');
  const [draftConfig, setDraftConfig] = useState<IpProfileConfig>({ ...EMPTY_PROFILE_CONFIG, additionalIps: [] });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const nextSecRowKeyRef = useRef(1);
  const [draftSecRowKeys, setDraftSecRowKeys] = useState<string[]>([]);

  const allocSecRowKeys = (count: number) =>
    Array.from({ length: count }, () => `sec-row-${nextSecRowKeyRef.current++}`);

  const hasValidSelectedAdapter = Boolean(
    selectedAdapter && selectedAdapter.id !== 'loading' && selectedAdapter.id !== 'error'
  );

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
        minute: '2-digit'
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

  const filteredProfiles = useMemo(() => {
    const q = profileSearch.trim().toLowerCase();
    if (!q) return profiles;
    return profiles.filter(p =>
      p.name.toLowerCase().includes(q) ||
      (p.note && p.note.toLowerCase().includes(q)) ||
      (p.config.ipAddress && p.config.ipAddress.toLowerCase().includes(q)) ||
      (p.preferredAdapterName && p.preferredAdapterName.toLowerCase().includes(q))
    );
  }, [profiles, profileSearch]);

  const openNewProfileEditor = () => {
    const nextConfig = adapterToDraftConfig(selectedAdapter);
    setEditingProfileId(undefined);
    setDraftName('');
    setDraftNote('');
    setDraftPreferredAdapter(hasValidSelectedAdapter && selectedAdapter ? selectedAdapter.name : '');
    setDraftConfig(nextConfig);
    setDraftSecRowKeys(allocSecRowKeys(nextConfig.additionalIps?.length || 0));
    setIsEditorOpen(true);
  };

  const openEditProfileEditor = (profile: IpProfileEntry) => {
    const nextAdditional = (profile.config.additionalIps || []).map(sec => ({ ...sec }));
    setEditingProfileId(profile.id);
    setDraftName(profile.name);
    setDraftNote(profile.note || '');
    setDraftPreferredAdapter(profile.preferredAdapterName || '');
    setDraftConfig({
      isDhcp: profile.config.isDhcp,
      ipAddress: profile.config.ipAddress || '',
      subnetMask: profile.config.subnetMask || '255.255.255.0',
      gateway: profile.config.gateway || '',
      primaryDns: profile.config.primaryDns || '',
      secondaryDns: profile.config.secondaryDns || '',
      additionalIps: nextAdditional
    });
    setDraftSecRowKeys(allocSecRowKeys(nextAdditional.length));
    setIsEditorOpen(true);
  };

  const promoteBackupToProfile = (backup: AdapterBackupEntry) => {
    const nextConfig = adapterToDraftConfig(backup.config);
    const existingNames = new Set(profiles.map(p => p.name.trim().toLowerCase()));
    const baseName = backup.adapterName.trim().slice(0, 40) || 'Profile';
    let candidateName = baseName;
    if (existingNames.has(candidateName.toLowerCase())) {
      let counter = 2;
      while (counter < 100) {
        const suffix = ` (${counter})`;
        const nextCandidate = `${baseName.slice(0, Math.max(1, 40 - suffix.length))}${suffix}`;
        if (!existingNames.has(nextCandidate.toLowerCase())) {
          candidateName = nextCandidate;
          break;
        }
        counter++;
      }
    }
    setEditingProfileId(undefined);
    setDraftName(candidateName);
    setDraftNote('');
    setDraftPreferredAdapter(backup.adapterName);
    setDraftConfig(nextConfig);
    setDraftSecRowKeys(allocSecRowKeys(nextConfig.additionalIps?.length || 0));
    setActiveTab('profiles');
    setIsEditorOpen(true);
  };

  const handleSaveEditor = (e: React.FormEvent) => {
    e.preventDefault();
    const saved = onSaveProfile({
      id: editingProfileId,
      name: draftName,
      note: draftNote,
      preferredAdapterName: draftPreferredAdapter,
      config: draftConfig
    });
    if (saved) {
      setIsEditorOpen(false);
      setEditingProfileId(undefined);
    }
  };

  const handleExportJson = () => {
    if (profiles.length === 0) return;
    try {
      const jsonText = onExportProfilesJson();
      const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      a.href = url;
      a.download = `ipname2-profiles-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onNotify?.(t('profileExportSuccessToast').replace('{count}', String(profiles.length)), 'success');
    } catch {
      onNotify?.(t('profileExportErrorToast'), 'error');
    }
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      onImportProfilesJson(text);
    } catch {
      onNotify?.(t('profileImportInvalidToast'), 'error');
    }
  };

  const addDraftSecondaryIp = () => {
    setDraftConfig(prev => ({
      ...prev,
      additionalIps: [
        ...(prev.additionalIps || []),
        { ipAddress: '', subnetMask: prev.subnetMask || '255.255.255.0', skipAsSource: true }
      ]
    }));
    setDraftSecRowKeys(prev => [...prev, `sec-row-${nextSecRowKeyRef.current++}`]);
  };

  const updateDraftSecondaryIp = (idx: number, field: 'ipAddress' | 'subnetMask' | 'skipAsSource', value: string | boolean) => {
    setDraftConfig(prev => ({
      ...prev,
      additionalIps: (prev.additionalIps || []).map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    }));
  };

  const removeDraftSecondaryIp = (idx: number) => {
    setDraftConfig(prev => ({
      ...prev,
      additionalIps: (prev.additionalIps || []).filter((_, i) => i !== idx)
    }));
    setDraftSecRowKeys(prev => prev.filter((_, i) => i !== idx));
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-lg"
      title={
        <span className="flex items-center gap-2">
          <Bookmark size={16} className="text-primary" />
          <span>{t('profilesAndBackupsModalTitle')}</span>
        </span>
      }
      footer={
        <div className="w-full flex items-center justify-between gap-2">
          <div>
            {activeTab === 'backups' && (
              <button
                type="button"
                disabled={backups.length === 0 || isSaving}
                onClick={onClearBackups}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {t('backupClearAll')}
              </button>
            )}
          </div>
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
      <div className="flex flex-col gap-3 max-h-[70vh] overflow-y-auto pr-1 custom-scrollbar">
        {/* Top Segmented Tabs: IP Profiles vs Auto Backups */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--background)] border border-[var(--border)]">
          <button
            type="button"
            onClick={() => setActiveTab('profiles')}
            className={`flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'profiles'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-[var(--text-muted)] hover:text-foreground'
            }`}
          >
            <Bookmark size={13} />
            <span>{t('profileTabLabel')}</span>
            <span className="font-mono text-[10px] opacity-80 tabular-nums">({profiles.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('backups')}
            className={`flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'backups'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-[var(--text-muted)] hover:text-foreground'
            }`}
          >
            <History size={13} />
            <span>{t('backupTabLabel')}</span>
            <span className="font-mono text-[10px] opacity-80 tabular-nums">({backups.length})</span>
          </button>
        </div>

        {/* Hidden file input for JSON import */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleImportFileChange}
          className="hidden"
        />

        {activeTab === 'profiles' ? (
          <div className="flex flex-col gap-2.5">
            {/* Profiles Toolbar */}
            <div className="flex items-center justify-between gap-1.5 flex-wrap">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={openNewProfileEditor}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary text-primary-foreground text-[11px] font-bold hover:opacity-90 disabled:opacity-40 transition-all cursor-pointer active:scale-[0.98]"
                >
                  <Plus size={13} />
                  <span>{t('profileNewBtn')}</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={profiles.length === 0 || isSaving}
                  onClick={handleExportJson}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[11px] font-semibold text-foreground hover:border-primary/40 hover:text-primary disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  title={t('profileExportTooltip')}
                >
                  <Download size={12} />
                  <span>{t('profileExportJson')}</span>
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[11px] font-semibold text-foreground hover:border-primary/40 hover:text-primary disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  title={t('profileImportTooltip')}
                >
                  <Upload size={12} />
                  <span>{t('profileImportJson')}</span>
                </button>
              </div>
            </div>

            {/* Inline Create / Edit Profile Form */}
            {isEditorOpen && (
              <form
                onSubmit={handleSaveEditor}
                className="p-3 rounded-xl border border-primary/30 bg-[var(--background)]/80 flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-foreground">
                    {editingProfileId ? t('profileEditTitle') : t('profileCreateTitle')}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {hasValidSelectedAdapter && selectedAdapter && (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => {
                          const nextConfig = adapterToDraftConfig(selectedAdapter);
                          setDraftConfig(nextConfig);
                          setDraftSecRowKeys(allocSecRowKeys(nextConfig.additionalIps?.length || 0));
                          if (!draftPreferredAdapter) {
                            setDraftPreferredAdapter(selectedAdapter.name);
                          }
                        }}
                        className="px-2 py-0.5 rounded text-[10px] font-semibold bg-primary/10 text-primary hover:bg-primary/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        {t('profileLoadFromCurrent').replace('{name}', selectedAdapter.name)}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => setIsEditorOpen(false)}
                      className="p-1 rounded text-[var(--text-muted)] hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      aria-label={t('cancel')}
                    >
                      <X size={13} />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-semibold text-[var(--text-muted)] mb-0.5">
                      {t('profileNameLabel')} *
                    </label>
                    <input
                      type="text"
                      value={draftName}
                      disabled={isSaving}
                      onChange={(e) => setDraftName(e.target.value)}
                      placeholder={t('profileNamePlaceholder')}
                      maxLength={40}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] focus:outline-none focus:border-primary disabled:opacity-60"
                      autoFocus
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-[var(--text-muted)] mb-0.5">
                      {t('profileNoteLabel')}
                    </label>
                    <input
                      type="text"
                      value={draftNote}
                      disabled={isSaving}
                      onChange={(e) => setDraftNote(e.target.value)}
                      placeholder={t('profileNotePlaceholder')}
                      maxLength={60}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] focus:outline-none focus:border-primary disabled:opacity-60"
                    />
                  </div>
                </div>

                {/* IP Mode Toggle */}
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[var(--card)] border border-[var(--border)] text-[11px]">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => setDraftConfig(prev => ({ ...prev, isDhcp: true }))}
                      className={`px-2.5 py-1 rounded-md font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
                        draftConfig.isDhcp
                          ? 'bg-primary text-primary-foreground'
                          : 'text-[var(--text-muted)] hover:text-foreground'
                      }`}
                    >
                      {t('auto')} (DHCP)
                    </button>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => setDraftConfig(prev => ({ ...prev, isDhcp: false }))}
                      className={`px-2.5 py-1 rounded-md font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
                        !draftConfig.isDhcp
                          ? 'bg-primary text-primary-foreground'
                          : 'text-[var(--text-muted)] hover:text-foreground'
                      }`}
                    >
                      {t('manual')}
                    </button>
                  </div>

                  {!draftConfig.isDhcp && (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={addDraftSecondaryIp}
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-primary hover:underline disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Plus size={11} />
                      <span>{t('addSecondaryIp')}</span>
                    </button>
                  )}
                </div>

                {!draftConfig.isDhcp && (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-semibold text-[var(--text-muted)] mb-0.5">
                          {t('ipAddress')} *
                        </label>
                        <input
                          type="text"
                          value={draftConfig.ipAddress}
                          disabled={isSaving}
                          onChange={(e) => setDraftConfig(prev => ({ ...prev, ipAddress: e.target.value }))}
                          placeholder="192.168.1.50"
                          className="w-full px-2.5 py-1 text-xs font-mono rounded-lg bg-[var(--card)] border border-[var(--border)] focus:outline-none focus:border-primary disabled:opacity-60"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-[var(--text-muted)] mb-0.5">
                          {t('subnetMask')} *
                        </label>
                        <input
                          type="text"
                          value={draftConfig.subnetMask}
                          disabled={isSaving}
                          onChange={(e) => setDraftConfig(prev => ({ ...prev, subnetMask: e.target.value }))}
                          placeholder="255.255.255.0"
                          className="w-full px-2.5 py-1 text-xs font-mono rounded-lg bg-[var(--card)] border border-[var(--border)] focus:outline-none focus:border-primary disabled:opacity-60"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-[var(--text-muted)] mb-0.5">
                          {t('gateway')}
                        </label>
                        <input
                          type="text"
                          value={draftConfig.gateway}
                          disabled={isSaving}
                          onChange={(e) => setDraftConfig(prev => ({ ...prev, gateway: e.target.value }))}
                          placeholder="192.168.1.1"
                          className="w-full px-2.5 py-1 text-xs font-mono rounded-lg bg-[var(--card)] border border-[var(--border)] focus:outline-none focus:border-primary disabled:opacity-60"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <div>
                          <label className="block text-[10px] font-semibold text-[var(--text-muted)] mb-0.5 truncate">
                            {t('primaryDns')}
                          </label>
                          <input
                            type="text"
                            value={draftConfig.primaryDns}
                            disabled={isSaving}
                            onChange={(e) => setDraftConfig(prev => ({ ...prev, primaryDns: e.target.value }))}
                            placeholder="8.8.8.8"
                            className="w-full px-2 py-1 text-xs font-mono rounded-lg bg-[var(--card)] border border-[var(--border)] focus:outline-none focus:border-primary disabled:opacity-60"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold text-[var(--text-muted)] mb-0.5 truncate">
                            {t('secondaryDns')}
                          </label>
                          <input
                            type="text"
                            value={draftConfig.secondaryDns}
                            disabled={isSaving}
                            onChange={(e) => setDraftConfig(prev => ({ ...prev, secondaryDns: e.target.value }))}
                            placeholder="8.8.4.4"
                            className="w-full px-2 py-1 text-xs font-mono rounded-lg bg-[var(--card)] border border-[var(--border)] focus:outline-none focus:border-primary disabled:opacity-60"
                          />
                        </div>
                      </div>
                    </div>

                    {draftConfig.additionalIps && draftConfig.additionalIps.length > 0 && (
                      <div className="flex flex-col gap-1.5 pt-1 border-t border-[var(--border)]/60">
                        <span className="text-[10px] font-semibold text-[var(--text-muted)]">
                          {t('secondaryIps')} ({draftConfig.additionalIps.length})
                        </span>
                        {draftConfig.additionalIps.map((sec, idx) => {
                          const isSkip = sec.skipAsSource !== false;
                          return (
                            <div key={draftSecRowKeys[idx] || `sec-fallback-${idx}`} className="flex items-center gap-1">
                              <input
                                type="text"
                                value={sec.ipAddress}
                                disabled={isSaving}
                                onChange={(e) => updateDraftSecondaryIp(idx, 'ipAddress', e.target.value)}
                                placeholder="10.0.0.50"
                                className="flex-1 min-w-0 px-2 py-1 text-[11px] font-mono rounded bg-[var(--card)] border border-[var(--border)] focus:outline-none focus:border-primary disabled:opacity-60"
                              />
                              <input
                                type="text"
                                value={sec.subnetMask}
                                disabled={isSaving}
                                onChange={(e) => updateDraftSecondaryIp(idx, 'subnetMask', e.target.value)}
                                placeholder="255.255.255.0"
                                className="w-[106px] px-2 py-1 text-[11px] font-mono rounded bg-[var(--card)] border border-[var(--border)] focus:outline-none focus:border-primary disabled:opacity-60"
                              />
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => updateDraftSecondaryIp(idx, 'skipAsSource', !isSkip)}
                                title={isSkip ? t('skipAsSourceOnTooltip') : t('skipAsSourceOffTooltip')}
                                className={`px-1.5 py-1 rounded text-[9px] font-bold border whitespace-nowrap shrink-0 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
                                  isSkip
                                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300'
                                }`}
                              >
                                {isSkip ? t('skipAsSourceOn') : t('skipAsSourceOff')}
                              </button>
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => removeDraftSecondaryIp(idx)}
                                className="p-1 text-[var(--text-muted)] hover:text-red-500 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
                                aria-label={t('remove')}
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}

                <div className="flex items-center justify-end gap-1.5 pt-1">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => setIsEditorOpen(false)}
                    className="px-3 py-1 rounded-lg text-[11px] font-semibold border border-[var(--border)] hover:bg-[var(--card-hover)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {t('cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-primary text-primary-foreground text-[11px] font-bold hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Check size={12} />
                    <span>{t('profileSaveBtn')}</span>
                  </button>
                </div>
              </form>
            )}

            {/* Quick Search if multiple profiles exist */}
            {profiles.length >= 3 && (
              <input
                type="text"
                value={profileSearch}
                onChange={(e) => setProfileSearch(e.target.value)}
                placeholder={t('profileSearchPlaceholder')}
                className="w-full px-3 py-1.5 text-xs rounded-lg bg-[var(--background)] border border-[var(--border)] focus:outline-none focus:border-primary"
              />
            )}

            {/* Profiles List */}
            <div className="flex flex-col gap-2 max-h-[300px] overflow-y-auto pr-1 custom-scrollbar">
              {filteredProfiles.length === 0 ? (
                <div className="py-8 px-4 text-center rounded-xl border border-dashed border-[var(--border)] bg-[var(--background)]/50">
                  <Bookmark size={26} className="mx-auto mb-2 text-[var(--text-muted)] opacity-60" />
                  <p className="text-xs font-bold text-foreground mb-1">{t('profileEmptyTitle')}</p>
                  <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">{t('profileEmptyDesc')}</p>
                </div>
              ) : (
                filteredProfiles.map((profile) => {
                  const cfg = profile.config;
                  const secCount = cfg.additionalIps?.length || 0;
                  return (
                    <div
                      key={profile.id}
                      className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)]/60 hover:border-primary/40 transition-colors flex flex-col gap-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex flex-col gap-0.5">
                          <div className="text-xs font-bold text-foreground truncate" title={profile.name}>
                            {profile.name}
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap text-[10px] text-[var(--text-muted)]">
                            <span className="font-semibold text-primary">
                              {cfg.isDhcp ? `${t('auto')} (DHCP)` : t('manual')}
                            </span>
                            {secCount > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">{t('secondaryIpsCount').replace('{count}', String(secCount))}</span>
                              </>
                            )}
                            {profile.preferredAdapterName && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="truncate max-w-[110px]" title={profile.preferredAdapterName}>
                                  {profile.preferredAdapterName}
                                </span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{formatTimestamp(profile.updatedAt)}</span>
                          </div>
                          {profile.note && (
                            <div className="text-[10px] text-[var(--text-muted)] truncate" title={profile.note}>
                              {profile.note}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={!hasValidSelectedAdapter || isSaving}
                            onClick={() => onRequestApplyProfile(profile)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary text-primary-foreground text-[11px] font-bold hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                            title={
                              hasValidSelectedAdapter && selectedAdapter
                                ? t('profileApplyToAdapterTooltip').replace('{adapter}', selectedAdapter.name)
                                : t('profileApplyBtn')
                            }
                          >
                            <Play size={11} />
                            <span>{t('profileApplyBtn')}</span>
                          </button>
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => openEditProfileEditor(profile)}
                            className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:text-primary hover:border-primary/40 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                            title={t('profileEditBtn')}
                            aria-label={t('profileEditBtn')}
                          >
                            <Pencil size={12} />
                          </button>
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => onDeleteProfile(profile.id)}
                            className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:text-red-500 hover:border-red-500/30 hover:bg-red-500/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                            title={t('profileDeleteBtn')}
                            aria-label={t('profileDeleteBtn')}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>

                      {!cfg.isDhcp ? (
                        <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[10px] font-mono tabular-nums text-[var(--text-muted)] pt-1 border-t border-[var(--border)]/50">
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
                        <div className="text-[10px] font-mono text-[var(--text-muted)] pt-1 border-t border-[var(--border)]/50">
                          DHCP (IP / DNS)
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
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
                disabled={!hasValidSelectedAdapter || isSaving}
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
            <div className="flex flex-col gap-2 max-h-[320px] overflow-y-auto pr-1 custom-scrollbar">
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
                      className="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)]/60 hover:border-primary/40 transition-colors flex flex-col gap-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex flex-col gap-0.5">
                          <div className="text-xs font-bold truncate max-w-[220px]" title={entry.adapterName}>
                            {entry.adapterName}
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap text-[10px] text-[var(--text-muted)]">
                            <span className={entry.reason === 'auto' ? 'font-semibold text-sky-600 dark:text-sky-400' : 'font-semibold text-emerald-600 dark:text-emerald-400'}>
                              {entry.reason === 'auto' ? t('backupReasonAuto') : t('backupReasonManual')}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{cfg.isDhcp ? t('auto') : t('manual')}</span>
                            {secCount > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">{t('secondaryIpsCount').replace('{count}', String(secCount))}</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{formatTimestamp(entry.timestamp)}</span>
                          </div>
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
                            onClick={() => promoteBackupToProfile(entry)}
                            className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:text-primary hover:border-primary/40 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                            title={t('backupSaveAsProfileTooltip')}
                            aria-label={t('backupSaveAsProfileTooltip')}
                          >
                            <BookmarkPlus size={12} />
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
                        <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[10px] font-mono tabular-nums text-[var(--text-muted)] pt-1 border-t border-[var(--border)]/50">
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
                        <div className="text-[10px] font-mono text-[var(--text-muted)] pt-1 border-t border-[var(--border)]/50">
                          DHCP (IP / DNS)
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
