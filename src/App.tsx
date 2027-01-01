import React, { useState, useEffect, useMemo, useRef, lazy, Suspense, ErrorInfo, ReactNode } from 'react';
import { Network, Wifi, ShieldAlert, Terminal, Activity, Layers, Zap, RefreshCw, SlidersHorizontal, Eraser, Bookmark } from 'lucide-react';
import { useSystemConfig, isVirtualAdapter, isGhostOrInvalidAdapter } from './hooks/useSystemConfig';
import { Header } from './components/Header';
import { SystemSection } from './components/SystemSection';
import { RealIpSection } from './components/RealIpSection';
import { QuickDnsSettings } from './components/QuickDnsSettings';
import { AdapterItem } from './components/AdapterItem';
import { Footer } from './components/Footer';
import { Toast } from './components/Toast';
import { useGitHubUpdate } from './hooks/useGitHubUpdate';
import { useLanguage } from './contexts/LanguageContext';
import { isTauriEnv } from './lib/powershell';
import { safeStorage } from './lib/storage';
import { AdapterBackupEntry, IpProfileEntry, NativePingResult } from './types';

const MIN_UI_ZOOM = 75;
const MAX_UI_ZOOM = 125;
const DEFAULT_UI_ZOOM = 100;
const UI_ZOOM_STORAGE_KEY = 'ipname_ui_zoom';

const clampUiZoom = (value: number): number => {
  if (!Number.isFinite(value)) return DEFAULT_UI_ZOOM;
  const snapped = Math.round(value / 5) * 5;
  return Math.min(MAX_UI_ZOOM, Math.max(MIN_UI_ZOOM, snapped));
};

const ConfirmModal = lazy(() => import('./components/ConfirmModal').then(m => ({ default: m.ConfirmModal })));
const UpdateModal = lazy(() => import('./components/UpdateModal').then(m => ({ default: m.UpdateModal })));
const BackupRestoreModal = lazy(() => import('./components/BackupRestoreModal').then(m => ({ default: m.BackupRestoreModal })));

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  props: ErrorBoundaryProps;
  state: ErrorBoundaryState = { hasError: false, error: null };

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.props = props;
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '20px', color: 'red', backgroundColor: 'white', height: '100vh', width: '100vw' }}>
          <h1>Something went wrong.</h1>
          <pre>{this.state.error?.toString()}</pre>
        </div>
      );
    }

    return this.props.children;
  }
}

const AppContent: React.FC = () => {
  const { language, t } = useLanguage();
  const {
    isLoaded,
    isBackgroundSyncing,
    isRefreshingAdapters,
    systemInfo,
    originalSystemInfo,
    adapters,
    backups,
    profiles,
    isSaving,
    isFlushingDns,
    isRenewingDhcp,
    toast,
    pendingComputerName,
    saveSystemInfo,
    saveNetworkConfig,
    restoreAdapterBackup,
    createManualBackup,
    deleteBackup,
    clearBackups,
    saveProfile,
    deleteProfile,
    exportProfilesJson,
    importProfilesJson,
    applyProfileToAdapter,
    refreshAdapters,
    flushDnsCache,
    renewDhcpLease,
    toggleAdapterEnabled,
    toggleAdapterIpv6,
    updateAdapter,
    updateSystemInfo,
    applyDns,
    rebootSystem,
    showToast
  } = useSystemConfig();

  type ConfirmActionType = 
    | { type: 'system'; id?: string }
    | { type: 'network'; id: string }
    | { type: 'reboot'; id?: string }
    | { type: 'toggle-adapter'; id: string; targetState: boolean; adapterName: string }
    | { type: 'dhcp-renew'; adapterId?: string; targetName?: string; isAllDhcp: boolean }
    | { type: 'restore-backup'; backup: AdapterBackupEntry }
    | { type: 'apply-profile'; profile: IpProfileEntry; adapterId: string; adapterName: string };

  type PingDisplayState =
    | { kind: 'idle' }
    | { kind: 'checking' }
    | { kind: 'success'; latency: string }
    | { kind: 'timeout' }
    | { kind: 'unreachable' }
    | { kind: 'format_error' }
    | { kind: 'cmd_launched' }
    | { kind: 'error' };

  const [selectedAdapterId, setSelectedAdapterId] = useState<string>('');
  const [confirmAction, setConfirmAction] = useState<ConfirmActionType | null>(null);
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [adapterFilter, setAdapterFilter] = useState<'all' | 'physical' | 'virtual'>('physical');
  const [pingState, setPingState] = useState<PingDisplayState>({ kind: 'idle' });
  const [isPinging, setIsPinging] = useState(false);
  const [uiZoom, setUiZoom] = useState<number>(() => {
    const saved = Number(safeStorage.getItem(UI_ZOOM_STORAGE_KEY));
    return saved ? clampUiZoom(saved) : DEFAULT_UI_ZOOM;
  });
  const pingRequestIdRef = useRef(0);
  const mockPingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);
  const autoVirtualFilterAppliedRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (mockPingTimerRef.current) {
        clearTimeout(mockPingTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    document.documentElement.style.setProperty('--ui-zoom', String(uiZoom / 100));
    safeStorage.setItem(UI_ZOOM_STORAGE_KEY, String(uiZoom));
  }, [uiZoom]);

  const handleChangeZoom = (nextZoom: number) => {
    setUiZoom(clampUiZoom(nextZoom));
  };

  // GitHub Releases Real-Time Auto-Update System
  const {
    currentVersion,
    isChecking: isCheckingUpdate,
    updateAvailable,
    latestRelease,
    isModalOpen: isUpdateModalOpen,
    checkUpdate,
    dismissUpdate,
    statusKey: updateStatusKey,
    statusMessage: updateStatusMessage,
    repoUrl,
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
  } = useGitHubUpdate(showToast);

  // Valid non-placeholder, non-ghost adapters
  const validAdapters = useMemo(() => {
    return adapters.filter(a => a.id !== 'loading' && a.id !== 'error' && !isGhostOrInvalidAdapter(a));
  }, [adapters]);

  // Categorize adapters
  const physicalAdapters = useMemo(() => {
    return validAdapters.filter(a => a.type !== 'Virtual' && !a.isVirtual && !isVirtualAdapter(a.name, a.type, a.description, a.isVirtual, a.macAddress));
  }, [validAdapters]);

  const virtualAdapters = useMemo(() => {
    return validAdapters.filter(a => a.type === 'Virtual' || a.isVirtual === true || isVirtualAdapter(a.name, a.type, a.description, a.isVirtual, a.macAddress));
  }, [validAdapters]);

  // If a PC has zero physical adapters and at least one virtual adapter on initial load, switch to 'virtual' once
  useEffect(() => {
    if (!isLoaded || autoVirtualFilterAppliedRef.current || validAdapters.length === 0) return;
    autoVirtualFilterAppliedRef.current = true;
    if (adapterFilter === 'physical' && physicalAdapters.length === 0 && virtualAdapters.length > 0) {
      setAdapterFilter('virtual');
    }
  }, [isLoaded, validAdapters.length, physicalAdapters.length, virtualAdapters.length, adapterFilter]);

  // Determine displayed adapters based strictly on the user-selected filter (NO fallback to mixed adapters)
  const displayAdapters = useMemo(() => {
    if (adapterFilter === 'physical') {
      return physicalAdapters;
    }
    if (adapterFilter === 'virtual') {
      return virtualAdapters;
    }
    return validAdapters;
  }, [validAdapters, adapterFilter, physicalAdapters, virtualAdapters]);

  // Derive selectedAdapter strictly from displayAdapters so selecting 'physical' NEVER shows a virtual card!
  const selectedAdapter = useMemo(() => {
    if (displayAdapters.length > 0) {
      const current = displayAdapters.find(a => a.id === selectedAdapterId || a.name === selectedAdapterId);
      if (current) return current;
      const connected = displayAdapters.find(a => a.status === 'Connected');
      return connected || displayAdapters[0];
    }
    return undefined;
  }, [displayAdapters, selectedAdapterId]);

  useEffect(() => {
    if (selectedAdapter && selectedAdapter.id !== selectedAdapterId) {
      setSelectedAdapterId(selectedAdapter.id);
    } else if (!selectedAdapter && selectedAdapterId !== '') {
      setSelectedAdapterId('');
    }
  }, [selectedAdapter, selectedAdapterId]);

  useEffect(() => {
    pingRequestIdRef.current += 1;
    if (mockPingTimerRef.current) {
      clearTimeout(mockPingTimerRef.current);
      mockPingTimerRef.current = null;
    }
    setIsPinging(false);
    setPingState({ kind: 'idle' });
  }, [selectedAdapter?.id, selectedAdapter?.primaryDns]);

  const handleOpenCmd = async () => {
    if (isTauriEnv()) {
      try {
        const { Command } = await import('@tauri-apps/plugin-shell');
        await Command.create('cmd', ['/c', 'start', 'IpName2 CMD', 'cmd.exe']).execute();
      } catch (e) {
        console.error("Failed to open CMD:", e);
        showToast(t('applyError'), 'error');
      }
    } else {
      console.log("Mock CMD open");
    }
  };

  const handleOpenNetworkConnections = async () => {
    if (isTauriEnv()) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('open_network_connections');
        showToast(t('openNetworkConnectionsToast'), 'success');
      } catch (e) {
        console.error("Failed to open Network Connections:", e);
        try {
          const { Command } = await import('@tauri-apps/plugin-shell');
          await Command.create('cmd', ['/c', 'start', '', 'ncpa.cpl']).execute();
          showToast(t('openNetworkConnectionsToast'), 'success');
        } catch {
          showToast(t('openNetworkConnectionsError'), 'error');
        }
      }
    } else {
      showToast(t('openNetworkConnectionsMockToast'), 'info');
    }
  };

  const handlePingDns = async () => {
    const dnsTarget = selectedAdapter?.primaryDns?.trim();
    if (!dnsTarget) return;
    const reqId = ++pingRequestIdRef.current;
    if (mockPingTimerRef.current) {
      clearTimeout(mockPingTimerRef.current);
      mockPingTimerRef.current = null;
    }

    setIsPinging(true);
    setPingState({ kind: 'checking' });

    if (isTauriEnv()) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        const res = await invoke<NativePingResult>('ping_ipv4', {
          targetIp: dnsTarget,
          timeoutMs: 1500
        });
        if (!isMountedRef.current || pingRequestIdRef.current !== reqId) return;
        if (res.success) {
          const latencyStr = `${res.round_trip_time_ms}ms (TTL ${res.time_to_live})`;
          setPingState({ kind: 'success', latency: latencyStr });
          showToast(t('pingSuccessToast').replace('{ip}', dnsTarget).replace('{latency}', latencyStr), 'success');
        } else {
          const msgLower = (res.message || '').toLowerCase();
          const isTimeout = msgLower.includes('timeout') || msgLower.includes('11010') || (res.message || '').includes('타임아웃') || (res.message || '').includes('초과');
          setPingState({ kind: isTimeout ? 'timeout' : 'unreachable' });
          const localizedDetail = isTimeout ? t('pingTimeoutDetail') : t('pingUnreachableDetail');
          showToast(t('pingFailedToast').replace('{msg}', localizedDetail), 'error');
        }
      } catch (e) {
        console.error("Native Ping failed, falling back to CMD:", e);
        if (!isMountedRef.current || pingRequestIdRef.current !== reqId) return;
        if (!/^[a-zA-Z0-9.:-]+$/.test(dnsTarget)) {
          setPingState({ kind: 'format_error' });
          showToast(t('invalidDns'), 'error');
        } else {
          try {
            const { Command } = await import('@tauri-apps/plugin-shell');
            await Command.create('cmd', ['/c', 'start', 'IpName2 Ping', 'cmd.exe', '/k', 'ping', '-t', dnsTarget]).execute();
            if (!isMountedRef.current || pingRequestIdRef.current !== reqId) return;
            setPingState({ kind: 'cmd_launched' });
          } catch {
            if (!isMountedRef.current || pingRequestIdRef.current !== reqId) return;
            setPingState({ kind: 'error' });
            showToast(t('applyError'), 'error');
          }
        }
      } finally {
        if (isMountedRef.current && pingRequestIdRef.current === reqId) {
          setIsPinging(false);
        }
      }
    } else {
      // Web Preview Mock
      mockPingTimerRef.current = setTimeout(() => {
        mockPingTimerRef.current = null;
        if (!isMountedRef.current || pingRequestIdRef.current !== reqId) return;
        const mockLatency = '8ms (TTL 64)';
        setPingState({ kind: 'success', latency: mockLatency });
        showToast(t('pingSuccessMockToast').replace('{ip}', dnsTarget).replace('{latency}', mockLatency), 'success');
        setIsPinging(false);
      }, 400);
    }
  };

  const pingStatusText = useMemo(() => {
    switch (pingState.kind) {
      case 'checking':
        return t('checking');
      case 'success':
        return pingState.latency;
      case 'timeout':
        return t('pingTimeout');
      case 'unreachable':
        return t('pingUnreachable');
      case 'format_error':
        return t('pingFormatError');
      case 'cmd_launched':
        return t('pingCmdLaunched');
      case 'error':
        return t('pingErrorStatus');
      default:
        return null;
    }
  }, [pingState, t]);

  if (!isLoaded) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-background text-foreground">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="h-screen w-full px-3 py-1.5 max-w-[624px] mx-auto flex flex-col overflow-hidden selection:bg-primary/20">
      <div className="flex-1 min-h-0 overflow-hidden">
        <div className="app-zoom-shell flex flex-col overflow-hidden">
          <Header 
            isAdmin={systemInfo.isAdmin} 
            onReboot={() => setConfirmAction({ type: 'reboot' })} 
            onCheckUpdate={() => checkUpdate(true)}
            updateAvailable={updateAvailable}
          />

          {pendingComputerName && (
            <div className="bg-red-100 dark:bg-red-950/50 border border-red-300 dark:border-red-900/60 text-red-800 dark:text-red-200 px-3 py-1.5 rounded-lg text-xs flex items-center gap-2 mb-1.5 shrink-0 shadow-sm animate-in slide-in-from-top-2">
              <ShieldAlert size={14} className="shrink-0 text-red-600 dark:text-red-400" />
              <span>
                {t('pendingComputerNameNotice')} <strong className="text-red-600 dark:text-red-400 text-[13px] ml-1">{pendingComputerName}</strong>
              </span>
            </div>
          )}

          <main className="flex flex-col gap-1.5 flex-1 min-h-0 overflow-y-auto overflow-x-hidden pb-0.5 pr-1 custom-scrollbar">
        <SystemSection 
          info={systemInfo} 
          originalInfo={originalSystemInfo}
          onUpdate={updateSystemInfo} 
          onSave={() => setConfirmAction({ type: 'system' })}
          isSaving={isSaving}
        />

        <RealIpSection />

        <section className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-1">
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm font-bold flex items-center gap-1.5 whitespace-nowrap">
                <Network size={14} className="text-primary" />
                {t('networkAdapters')}
              </h2>
              {validAdapters.length > 0 && (
                <span className="text-[10px] font-mono font-bold tabular-nums px-1.5 py-0.5 rounded bg-[var(--card)] border border-[var(--border)] text-[var(--text-muted)]">
                  {displayAdapters.length}/{validAdapters.length}
                </span>
              )}
              <button
                type="button"
                onClick={() => refreshAdapters(true)}
                disabled={isRefreshingAdapters || isSaving}
                className="p-1 rounded-md bg-[var(--card)] border border-[var(--border)] text-[var(--text-muted)] hover:text-primary hover:border-primary/40 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                title={t('refreshAdaptersTooltip')}
                aria-label={t('refreshAdaptersTooltip')}
              >
                <RefreshCw size={11} className={isRefreshingAdapters || isBackgroundSyncing ? 'animate-spin text-primary' : ''} />
              </button>
              {isBackgroundSyncing && (
                <span
                  className="inline-flex items-center gap-1 text-[10px] font-medium text-primary"
                  title={t('syncingAdapters')}
                >
                  <span className="hidden sm:inline">{t('syncingAdapters')}</span>
                </span>
              )}
            </div>

            {/* Filter Segmented Controls */}
            {validAdapters.length > 0 && (virtualAdapters.length > 0 || physicalAdapters.length > 0) && (
              <div className="flex items-center gap-1 bg-[var(--card)] p-0.5 rounded-lg border border-[var(--border)] text-[10px] ml-auto shrink-0">
                <button
                  type="button"
                  onClick={() => setAdapterFilter('physical')}
                  className={`px-2 py-0.5 rounded font-bold transition-all whitespace-nowrap ${
                    adapterFilter === 'physical'
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-foreground'
                  }`}
                  title={t('filterPhysical')}
                >
                  {t('filterPhysical')} ({physicalAdapters.length})
                </button>
                {virtualAdapters.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setAdapterFilter('virtual')}
                    className={`px-2 py-0.5 rounded font-bold transition-all whitespace-nowrap ${
                      adapterFilter === 'virtual'
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'text-[var(--text-muted)] hover:text-foreground'
                    }`}
                    title={t('filterVirtual')}
                  >
                    {t('filterVirtual')} ({virtualAdapters.length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setAdapterFilter('all')}
                  className={`px-2 py-0.5 rounded font-bold transition-all whitespace-nowrap ${
                    adapterFilter === 'all'
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-foreground'
                  }`}
                  title={t('filterAll')}
                >
                  {t('filterAll')} ({validAdapters.length})
                </button>
              </div>
            )}
          </div>

          {/* Clean Horizontal Scrolling Tab Bar */}
          {displayAdapters.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 pt-0 px-0.5 no-scrollbar scroll-smooth">
              {displayAdapters.map(adapter => {
                const isSelected = adapter.id === selectedAdapterId;
                const isVirtual = adapter.type === 'Virtual' || adapter.isVirtual === true || isVirtualAdapter(adapter.name, adapter.type, adapter.description, adapter.isVirtual, adapter.macAddress);
                const deviceDesc = (adapter.description || '').trim();
                const adapterTooltip = deviceDesc && deviceDesc !== adapter.name
                  ? `${adapter.name}\n${t('adapterDeviceNameLabel')}: ${deviceDesc}`
                  : adapter.name;
                return (
                  <button
                    type="button"
                    key={adapter.id}
                    onClick={() => setSelectedAdapterId(adapter.id)}
                    title={adapterTooltip}
                    className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-all duration-200 active:scale-95 cursor-pointer select-none shrink-0 ${
                      isSelected
                        ? 'bg-primary text-primary-foreground border-primary shadow-sm ring-1 ring-primary/40'
                        : 'bg-[var(--card)] text-foreground border-[var(--border)] hover:bg-[var(--card-hover)]'
                    }`}
                  >
                    {isVirtual ? (
                      <Layers size={12} className={isSelected ? 'text-primary-foreground' : 'text-amber-500'} />
                    ) : adapter.type === 'Wi-Fi' ? (
                      <Wifi size={12} className={isSelected ? 'text-primary-foreground' : 'text-primary'} />
                    ) : (
                      <Network size={12} className={isSelected ? 'text-primary-foreground' : 'text-emerald-500'} />
                    )}
                    <span className="truncate max-w-[100px]">{adapter.name}</span>
                    <span className={`text-[8px] px-1 py-0.5 rounded font-extrabold shrink-0 ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : isVirtual
                        ? 'bg-amber-500/15 text-amber-500 border border-amber-500/20'
                        : adapter.type === 'Wi-Fi'
                        ? 'bg-blue-500/15 text-blue-500 border border-blue-500/20'
                        : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                    }`}>
                      {isVirtual ? t('virtual') : adapter.type === 'Wi-Fi' ? 'Wi-Fi' : t('physical')}
                    </span>
                    {adapter.status === 'Connected' ? (
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isSelected ? 'bg-white' : 'bg-emerald-500'}`} title={t('connected')} />
                    ) : adapter.status === 'Disabled' || !adapter.isEnabled ? (
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isSelected ? 'bg-white' : 'bg-red-500'}`} title={t('statusDisabled')} />
                    ) : (
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isSelected ? 'bg-white/60' : 'bg-zinc-400'}`} title={t('disconnected')} />
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {displayAdapters.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground bg-card border border-border rounded-lg">
              {t('noAdapters')}
            </div>
          ) : selectedAdapter && (
            <AdapterItem 
              key={selectedAdapter.id}
              adapter={selectedAdapter} 
              onUpdate={updateAdapter} 
              onSave={() => setConfirmAction({ type: 'network', id: selectedAdapter.id })}
              onRequestToggleEnabled={(id, targetState, adapterName) => setConfirmAction({
                type: 'toggle-adapter',
                id,
                targetState,
                adapterName
              })}
              onToggleIpv6={toggleAdapterIpv6}
              isSaving={isSaving}
            />
          )}
        </section>

        {validAdapters.length > 0 && (
          <QuickDnsSettings 
            selectedAdapterId={selectedAdapter?.id || ''} 
            disabled={!selectedAdapter || !selectedAdapter.isEnabled || isSaving}
            onApply={applyDns} 
          />
        )}

        <div className="grid grid-cols-3 gap-1.5">
          <button 
            type="button"
            onClick={handleOpenCmd}
            className="card py-1.5 px-2 flex items-center justify-center gap-1.5 hover:bg-[var(--card-hover)] transition-colors border border-[var(--border)] cursor-pointer active:scale-[0.98] whitespace-nowrap"
          >
            <Terminal size={14} className="text-primary shrink-0" />
            <span className="text-[11px] font-bold truncate">{t('openCmd')}</span>
          </button>
          <button 
            type="button"
            onClick={handleOpenNetworkConnections}
            className="card py-1.5 px-2 flex items-center justify-center gap-1.5 hover:bg-[var(--card-hover)] transition-colors border border-[var(--border)] cursor-pointer active:scale-[0.98] whitespace-nowrap"
            title={t('openNetworkConnectionsTooltip')}
          >
            <SlidersHorizontal size={14} className="text-primary shrink-0" />
            <span className="text-[11px] font-bold truncate">{t('openNetworkConnections')}</span>
          </button>
          <button 
            type="button"
            onClick={handlePingDns}
            disabled={!selectedAdapter?.primaryDns?.trim() || isPinging}
            className="card py-1.5 px-2 flex items-center justify-center gap-1.5 hover:bg-[var(--card-hover)] transition-colors border border-[var(--border)] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer active:scale-[0.98] select-none whitespace-nowrap"
            title={!selectedAdapter?.primaryDns?.trim() ? t('noPrimaryDns') : t('pingToolTip')}
          >
            {isPinging ? (
              <Activity size={14} className="text-primary animate-spin shrink-0" />
            ) : pingStatusText ? (
              <Zap size={14} className="text-amber-500 animate-pulse shrink-0" />
            ) : (
              <Activity size={14} className="text-primary shrink-0" />
            )}
            <span className="text-[11px] font-bold truncate">
              {pingStatusText ? `Ping: ${pingStatusText}` : t('pingPrimaryDns')}
            </span>
          </button>
          <button 
            type="button"
            onClick={flushDnsCache}
            disabled={isFlushingDns}
            className="card py-1.5 px-2 flex items-center justify-center gap-1.5 hover:bg-[var(--card-hover)] transition-colors border border-[var(--border)] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer active:scale-[0.98] whitespace-nowrap"
            title={t('flushDnsTooltip')}
          >
            <Eraser size={14} className={`text-primary shrink-0 ${isFlushingDns ? 'animate-pulse' : ''}`} />
            <span className="text-[11px] font-bold truncate">
              {isFlushingDns ? t('flushingDns') : t('flushDns')}
            </span>
          </button>
          <button 
            type="button"
            onClick={() => {
              const targetSingle = Boolean(
                selectedAdapter &&
                selectedAdapter.isEnabled &&
                selectedAdapter.isDhcp &&
                selectedAdapter.status === 'Connected'
              );
              const hasAnyEnabledDhcp = validAdapters.some(
                a => a.isEnabled && a.isDhcp && a.status === 'Connected'
              );
              if (!targetSingle && !hasAnyEnabledDhcp) {
                showToast(t('dhcpRenewNoAdapterToast'), 'info');
                return;
              }
              setConfirmAction({
                type: 'dhcp-renew',
                adapterId: targetSingle ? selectedAdapter?.id : undefined,
                targetName: targetSingle ? selectedAdapter?.name : undefined,
                isAllDhcp: !targetSingle
              });
            }}
            disabled={isSaving || isRenewingDhcp}
            className="card py-1.5 px-2 flex items-center justify-center gap-1.5 hover:bg-[var(--card-hover)] transition-colors border border-[var(--border)] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer active:scale-[0.98] whitespace-nowrap"
            title={t('dhcpRenewTooltip')}
          >
            <RefreshCw size={14} className={`text-primary shrink-0 ${isRenewingDhcp ? 'animate-spin' : ''}`} />
            <span className="text-[11px] font-bold truncate">
              {isRenewingDhcp ? t('renewingDhcp') : t('dhcpRenew')}
            </span>
          </button>
          <button 
            type="button"
            onClick={() => setIsBackupModalOpen(true)}
            className="card py-1.5 px-2 flex items-center justify-center gap-1.5 hover:bg-[var(--card-hover)] transition-colors border border-[var(--border)] cursor-pointer active:scale-[0.98] whitespace-nowrap"
            title={t('profilesAndBackupsModalTitle')}
          >
            <Bookmark size={14} className="text-primary shrink-0" />
            <span className="text-[11px] font-bold truncate">{t('profilesAndBackupsBtn')}</span>
            {(profiles.length > 0 || backups.length > 0) && (
              <span className="text-[9px] font-mono font-bold tabular-nums px-1 py-0.5 rounded bg-primary/15 text-primary leading-none shrink-0">
                {profiles.length + backups.length}
              </span>
            )}
          </button>
        </div>
          </main>
        </div>
      </div>

      <Toast show={toast.show} message={toast.message} type={toast.type} />
      <Footer onCheckUpdate={() => checkUpdate(true)} uiZoom={uiZoom} onChangeZoom={handleChangeZoom} />
      
      {confirmAction !== null && (
        <Suspense fallback={null}>
          <ConfirmModal 
            isOpen={true}
            onClose={() => setConfirmAction(null)}
            onConfirm={() => {
              if (confirmAction?.type === 'system') {
                saveSystemInfo();
              } else if (confirmAction?.type === 'network' && confirmAction.id) {
                saveNetworkConfig(confirmAction.id);
              } else if (confirmAction?.type === 'reboot') {
                rebootSystem();
              } else if (confirmAction?.type === 'toggle-adapter' && confirmAction.id) {
                toggleAdapterEnabled(confirmAction.id, confirmAction.targetState);
              } else if (confirmAction?.type === 'dhcp-renew') {
                renewDhcpLease(confirmAction.adapterId);
              } else if (confirmAction?.type === 'restore-backup') {
                restoreAdapterBackup(confirmAction.backup.id);
              } else if (confirmAction?.type === 'apply-profile') {
                applyProfileToAdapter(confirmAction.profile.id, confirmAction.adapterId);
              }
            }}
            title={
              confirmAction?.type === 'reboot' ? t('rebootSystem') : 
              confirmAction?.type === 'system' ? t('confirmSystemApplyTitle') : 
              confirmAction?.type === 'toggle-adapter' ? (
                confirmAction.targetState ? t('confirmEnableLanCardTitle') : t('confirmDisableLanCardTitle')
              ) :
              confirmAction?.type === 'dhcp-renew' ? t('confirmDhcpRenewTitle') :
              confirmAction?.type === 'restore-backup' ? t('confirmRestoreBackupTitle') :
              confirmAction?.type === 'apply-profile' ? t('confirmApplyProfileTitle') :
              t('confirmNetworkApplyTitle')
            }
            description={
              confirmAction?.type === 'reboot' ? t('rebootConfirm') : 
              confirmAction?.type === 'system' ? t('confirmSystemApplyDesc') : 
              confirmAction?.type === 'toggle-adapter' ? (
                `[${confirmAction.adapterName}] ` + (confirmAction.targetState ? t('confirmEnableLanCardDesc') : t('confirmDisableLanCardDesc'))
              ) :
              confirmAction?.type === 'dhcp-renew' ? (
                confirmAction.isAllDhcp
                  ? t('confirmDhcpRenewAllDesc')
                  : t('confirmDhcpRenewDesc').replace('{name}', confirmAction.targetName || '')
              ) :
              confirmAction?.type === 'restore-backup' ? (
                t('confirmRestoreBackupDesc')
                  .replace('{name}', confirmAction.backup.adapterName)
                  .replace(
                    '{time}',
                    new Date(confirmAction.backup.timestamp).toLocaleString(
                      language === 'ko' ? 'ko-KR' : language === 'ja' ? 'ja-JP' : language === 'zh' ? 'zh-CN' : 'en-US'
                    )
                  )
              ) :
              confirmAction?.type === 'apply-profile' ? (
                t('confirmApplyProfileDesc')
                  .replace('{profile}', confirmAction.profile.name)
                  .replace('{adapter}', confirmAction.adapterName)
              ) :
              t('confirmNetworkApplyDesc')
            }
            confirmText={
              confirmAction?.type === 'toggle-adapter' ? (
                confirmAction.targetState ? t('enableLanCard') : t('disableLanCard')
              ) : confirmAction?.type === 'restore-backup' ? (
                t('backupRestoreBtn')
              ) : confirmAction?.type === 'apply-profile' ? (
                t('profileApplyBtn')
              ) : undefined
            }
            isDestructive={
              confirmAction?.type === 'reboot' ||
              (confirmAction?.type === 'toggle-adapter' && !confirmAction.targetState)
            }
          />
        </Suspense>
      )}

      {isBackupModalOpen && (
        <Suspense fallback={null}>
          <BackupRestoreModal
            isOpen={true}
            onClose={() => setIsBackupModalOpen(false)}
            backups={backups}
            profiles={profiles}
            selectedAdapter={selectedAdapter}
            isSaving={isSaving}
            onCreateBackup={createManualBackup}
            onRequestRestore={(backup) => {
              setIsBackupModalOpen(false);
              setConfirmAction({ type: 'restore-backup', backup });
            }}
            onDeleteBackup={deleteBackup}
            onClearBackups={clearBackups}
            onSaveProfile={saveProfile}
            onDeleteProfile={deleteProfile}
            onRequestApplyProfile={(profile) => {
              if (!selectedAdapter) return;
              setIsBackupModalOpen(false);
              setConfirmAction({
                type: 'apply-profile',
                profile,
                adapterId: selectedAdapter.id,
                adapterName: selectedAdapter.name
              });
            }}
            onExportProfilesJson={exportProfilesJson}
            onImportProfilesJson={importProfilesJson}
            onNotify={showToast}
          />
        </Suspense>
      )}

      {isUpdateModalOpen && (
        <Suspense fallback={null}>
          <UpdateModal
            isOpen={true}
            onClose={() => dismissUpdate(false)}
            currentVersion={currentVersion}
            latestRelease={latestRelease}
            updateAvailable={updateAvailable}
            isChecking={isCheckingUpdate}
            statusKey={updateStatusKey}
            statusMessage={updateStatusMessage}
            repoUrl={repoUrl}
            onSkipVersion={() => dismissUpdate(true)}
            installEnv={installEnv}
            autoSelfUpdate={autoSelfUpdate}
            onToggleAutoSelfUpdate={setAutoSelfUpdate}
            countdownSeconds={countdownSeconds}
            updateStage={updateStage}
            downloadProgress={downloadProgress}
            updateError={updateError}
            onStartSelfUpdate={startSelfUpdate}
            onCancelSelfUpdate={cancelSelfUpdate}
            onPauseCountdown={pauseCountdown}
          />
        </Suspense>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
