import React, { memo, useState, useEffect, useRef } from 'react';
import { Network, Wifi, Save, RefreshCw, Sparkles, Power, PowerOff, Layers, ShieldCheck, AlertTriangle, CheckCircle2, Plus, PlusCircle, Trash2, Globe } from 'lucide-react';
import { NetworkAdapter, NativeIpConflictResult } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import { CopyButton } from './CopyButton';
import { SubnetMaskSelector } from './SubnetMaskSelector';
import { isVirtualAdapter, isValidHostIPv4 } from '../hooks/useSystemConfig';
import { isTauriEnv } from '../lib/powershell';
import { safeStorage } from '../lib/storage';

interface AdapterItemProps {
  adapter: NetworkAdapter;
  isSaving: boolean;
  onUpdate: (id: string, field: keyof NetworkAdapter | Partial<NetworkAdapter>, value?: any) => void;
  onSave: () => void;
  onRequestToggleEnabled?: (id: string, targetState: boolean, adapterName: string) => void;
  onToggleIpv6?: (id: string) => void;
}

export const AdapterItem = memo(({ adapter, isSaving, onUpdate, onSave, onRequestToggleEnabled, onToggleIpv6 }: AdapterItemProps) => {
  const { t } = useLanguage();

  // Smart IP helper enabled by default on app start, persisted in safeStorage
  const [smartHelperEnabled, setSmartHelperEnabled] = useState<boolean>(() => {
    const saved = safeStorage.getItem('ipname_smart_helper_enabled');
    return saved === null ? true : saved === 'true';
  });

  // Helper: check if two MAC addresses represent the same hardware address
  const isSameMac = (mac1?: string | null, mac2?: string | null): boolean => {
    if (!mac1 || !mac2) return false;
    const clean1 = mac1.replace(/[^0-9a-fA-F]/g, '').toUpperCase();
    const clean2 = mac2.replace(/[^0-9a-fA-F]/g, '').toUpperCase();
    return clean1.length === 12 && clean1 === clean2;
  };

  type ConflictDisplayState =
    | { kind: 'format_error' }
    | { kind: 'own_adapter'; isSecondary?: boolean; ip: string; mac: string }
    | { kind: 'local_machine'; ip: string; mac: string }
    | { kind: 'available'; ip: string }
    | { kind: 'conflict'; mac: string }
    | { kind: 'internal_dup_primary'; ip: string }
    | { kind: 'internal_dup_secondary'; dupIdx: number }
    | { kind: 'error'; rawMsg?: string };

  const resolveConflictDisplay = (state: ConflictDisplayState | null | undefined): { isConflict: boolean; message: string } | null => {
    if (!state) return null;
    switch (state.kind) {
      case 'format_error':
        return { isConflict: true, message: t('arpFormatError').replace('{msg}', t('invalidIp')) };
      case 'own_adapter':
        return {
          isConflict: false,
          message: t(state.isSecondary ? 'arpOwnAdapterSecMsg' : 'arpOwnAdapterMsg')
            .replace('{ip}', state.ip)
            .replace('{mac}', state.mac)
        };
      case 'local_machine':
        return {
          isConflict: false,
          message: t('arpLocalMachineMsg')
            .replace('{ip}', state.ip)
            .replace('{mac}', state.mac)
        };
      case 'available':
        return {
          isConflict: false,
          message: t('arpAvailableMsg').replace('{ip}', state.ip)
        };
      case 'conflict':
        return {
          isConflict: true,
          message: t('arpConflictDetectedWithMac').replace('{mac}', state.mac)
        };
      case 'internal_dup_primary':
        return {
          isConflict: true,
          message: t('arpInternalDupPrimary').replace('{ip}', state.ip)
        };
      case 'internal_dup_secondary':
        return {
          isConflict: true,
          message: t('arpInternalDupSecondary').replace('{idx}', String(state.dupIdx))
        };
      case 'error':
        return {
          isConflict: true,
          message: `⚠️ ${state.rawMsg || t('arpCheckError')}`
        };
    }
  };

  // Pure Native DLL (ipname_core) ARP IP Conflict state
  const [isCheckingConflict, setIsCheckingConflict] = useState(false);
  const [conflictState, setConflictState] = useState<ConflictDisplayState | null>(null);
  const isMountedRef = useRef(true);
  const mockTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const primaryConflictReqRef = useRef(0);
  const secGlobalGenRef = useRef(0);
  const secConflictGenRef = useRef<Record<number, number>>({});
  const secRowKeysRef = useRef<number[]>([]);
  const nextSecKeyRef = useRef(1);
  const prevAdapterIdRef = useRef<string>(adapter.id);

  // Synchronize monotonic row keys when adapter changes or external sync alters additionalIps length
  if (prevAdapterIdRef.current !== adapter.id) {
    prevAdapterIdRef.current = adapter.id;
    secRowKeysRef.current = [];
  }
  const secList = adapter.additionalIps || [];
  while (secRowKeysRef.current.length < secList.length) {
    secRowKeysRef.current.push(nextSecKeyRef.current++);
  }
  if (secRowKeysRef.current.length > secList.length) {
    secRowKeysRef.current.length = secList.length;
  }

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      mockTimersRef.current.forEach(clearTimeout);
      mockTimersRef.current.clear();
    };
  }, []);

  const handleCheckConflict = async () => {
    const targetIp = (adapter.ipAddress || '').trim();
    if (!targetIp || isCheckingConflict) return;
    if (!isValidHostIPv4(targetIp)) {
      setConflictState({ kind: 'format_error' });
      return;
    }

    const reqId = ++primaryConflictReqRef.current;
    setIsCheckingConflict(true);
    setConflictState(null);

    const ownMac = adapter.macAddress || '';

    if (isTauriEnv()) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        const res = await invoke<NativeIpConflictResult>('check_ip_conflict', {
          targetIp,
          sourceIp: null,
          ownMac: ownMac || null
        });
        if (!isMountedRef.current || primaryConflictReqRef.current !== reqId) return;

        if (res.is_conflict) {
          if (ownMac && isSameMac(res.conflicting_mac, ownMac)) {
            setConflictState({ kind: 'own_adapter', ip: targetIp, mac: ownMac });
          } else {
            setConflictState({ kind: 'conflict', mac: res.conflicting_mac });
          }
        } else if (res.conflicting_mac) {
          if (ownMac && isSameMac(res.conflicting_mac, ownMac)) {
            setConflictState({ kind: 'own_adapter', ip: targetIp, mac: ownMac });
          } else {
            setConflictState({ kind: 'local_machine', ip: targetIp, mac: res.conflicting_mac });
          }
        } else {
          setConflictState({ kind: 'available', ip: targetIp });
        }
      } catch (err: any) {
        if (!isMountedRef.current || primaryConflictReqRef.current !== reqId) return;
        const errMsg = typeof err === 'string' ? err : err?.message;
        setConflictState({ kind: 'error', rawMsg: errMsg });
      } finally {
        if (isMountedRef.current && primaryConflictReqRef.current === reqId) {
          setIsCheckingConflict(false);
        }
      }
    } else {
      // Mock for web preview
      const timer = setTimeout(() => {
        mockTimersRef.current.delete(timer);
        if (!isMountedRef.current || primaryConflictReqRef.current !== reqId) return;
        const isConflict = targetIp.endsWith('.99');
        if (isConflict) {
          setConflictState({ kind: 'conflict', mac: 'AA:BB:CC:11:22:33' });
        } else if (ownMac && (isSameMac(ownMac, 'AA:BB:CC:11:22:33') || isSameMac(ownMac, '18:C0:4D:7F:68:08'))) {
          setConflictState({ kind: 'own_adapter', ip: targetIp, mac: ownMac });
        } else {
          setConflictState({ kind: 'available', ip: targetIp });
        }
        setIsCheckingConflict(false);
      }, 350);
      mockTimersRef.current.add(timer);
    }
  };

  // Secondary IPs ARP Conflict state map keyed by stable monotonic rowKey
  const [secConflictStates, setSecConflictStates] = useState<Record<number, { checking: boolean; state: ConflictDisplayState | null }>>({});

  // Reset per-adapter diagnostic states whenever selected adapter changes
  useEffect(() => {
    primaryConflictReqRef.current += 1;
    secGlobalGenRef.current += 1;
    secConflictGenRef.current = {};
    setConflictState(null);
    setIsCheckingConflict(false);
    setSecConflictStates({});
  }, [adapter.id]);

  const handleCheckSecondaryConflict = async (index: number, rowKey: number, ip: string) => {
    const trimmedIp = ip.trim();
    if (!trimmedIp || secConflictStates[rowKey]?.checking) return;
    if (!isValidHostIPv4(trimmedIp)) {
      setSecConflictStates(prev => ({
        ...prev,
        [rowKey]: { checking: false, state: { kind: 'format_error' } }
      }));
      return;
    }
    const globalGen = secGlobalGenRef.current;
    const reqGen = (secConflictGenRef.current[rowKey] || 0) + 1;
    secConflictGenRef.current[rowKey] = reqGen;
    setSecConflictStates(prev => ({ ...prev, [rowKey]: { checking: true, state: null } }));

    const ownMac = adapter.macAddress || '';

    // 1. Form-level duplicate check: Primary IP collision
    if (adapter.ipAddress && adapter.ipAddress.trim() === trimmedIp) {
      setSecConflictStates(prev => ({
        ...prev,
        [rowKey]: {
          checking: false,
          state: { kind: 'internal_dup_primary', ip: adapter.ipAddress }
        }
      }));
      return;
    }

    // 2. Form-level duplicate check: Other secondary IPs collision
    const duplicateSecIdx = (adapter.additionalIps || []).findIndex(
      (sec, i) => i !== index && sec.ipAddress && sec.ipAddress.trim() === trimmedIp
    );
    if (duplicateSecIdx !== -1) {
      setSecConflictStates(prev => ({
        ...prev,
        [rowKey]: {
          checking: false,
          state: { kind: 'internal_dup_secondary', dupIdx: duplicateSecIdx + 1 }
        }
      }));
      return;
    }

    if (isTauriEnv()) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        const res = await invoke<NativeIpConflictResult>('check_ip_conflict', {
          targetIp: trimmedIp,
          sourceIp: null,
          ownMac: ownMac || null
        });
        if (!isMountedRef.current || secGlobalGenRef.current !== globalGen || secConflictGenRef.current[rowKey] !== reqGen) return;

        if (res.is_conflict) {
          if (ownMac && isSameMac(res.conflicting_mac, ownMac)) {
            setSecConflictStates(prev => ({
              ...prev,
              [rowKey]: {
                checking: false,
                state: { kind: 'own_adapter', isSecondary: true, ip: trimmedIp, mac: ownMac }
              }
            }));
          } else {
            setSecConflictStates(prev => ({
              ...prev,
              [rowKey]: { checking: false, state: { kind: 'conflict', mac: res.conflicting_mac } }
            }));
          }
        } else if (res.conflicting_mac) {
          if (ownMac && isSameMac(res.conflicting_mac, ownMac)) {
            setSecConflictStates(prev => ({
              ...prev,
              [rowKey]: {
                checking: false,
                state: { kind: 'own_adapter', isSecondary: true, ip: trimmedIp, mac: ownMac }
              }
            }));
          } else {
            setSecConflictStates(prev => ({
              ...prev,
              [rowKey]: {
                checking: false,
                state: { kind: 'local_machine', ip: trimmedIp, mac: res.conflicting_mac }
              }
            }));
          }
        } else {
          setSecConflictStates(prev => ({
            ...prev,
            [rowKey]: { checking: false, state: { kind: 'available', ip: trimmedIp } }
          }));
        }
      } catch (err: any) {
        if (!isMountedRef.current || secGlobalGenRef.current !== globalGen || secConflictGenRef.current[rowKey] !== reqGen) return;
        const errMsg = typeof err === 'string' ? err : err?.message;
        setSecConflictStates(prev => ({
          ...prev,
          [rowKey]: { checking: false, state: { kind: 'error', rawMsg: errMsg } }
        }));
      }
    } else {
      // Mock for web preview
      const timer = setTimeout(() => {
        mockTimersRef.current.delete(timer);
        if (!isMountedRef.current || secGlobalGenRef.current !== globalGen || secConflictGenRef.current[rowKey] !== reqGen) return;
        const isConflict = trimmedIp.endsWith('.99');
        if (isConflict) {
          setSecConflictStates(prev => ({
            ...prev,
            [rowKey]: { checking: false, state: { kind: 'conflict', mac: 'AA:BB:CC:11:22:33' } }
          }));
        } else if (ownMac && (isSameMac(ownMac, 'AA:BB:CC:11:22:33') || isSameMac(ownMac, '18:C0:4D:7F:68:08'))) {
          setSecConflictStates(prev => ({
            ...prev,
            [rowKey]: {
              checking: false,
              state: { kind: 'own_adapter', isSecondary: true, ip: trimmedIp, mac: ownMac }
            }
          }));
        } else {
          setSecConflictStates(prev => ({
            ...prev,
            [rowKey]: { checking: false, state: { kind: 'available', ip: trimmedIp } }
          }));
        }
      }, 350);
      mockTimersRef.current.add(timer);
    }
  };

  const handleAddSecondaryIp = () => {
    const current = adapter.additionalIps || [];
    const defaultMask = adapter.subnetMask || '255.255.255.0';
    secRowKeysRef.current.push(nextSecKeyRef.current++);
    const updated = [...current, { ipAddress: '', subnetMask: defaultMask, skipAsSource: true }];
    onUpdate(adapter.id, 'additionalIps', updated);
  };

  const handleToggleSecondarySkipAsSource = (index: number) => {
    const current = [...(adapter.additionalIps || [])];
    if (current[index]) {
      const nextSkip = current[index].skipAsSource === false;
      current[index] = { ...current[index], skipAsSource: nextSkip };
      onUpdate(adapter.id, 'additionalIps', current);
    }
  };

  const handleUpdateSecondaryIp = (index: number, rowKey: number, field: 'ipAddress' | 'subnetMask', value: string) => {
    const current = [...(adapter.additionalIps || [])];
    if (current[index]) {
      current[index] = { ...current[index], [field]: value };
      onUpdate(adapter.id, 'additionalIps', current);
      if (field === 'ipAddress') {
        secConflictGenRef.current[rowKey] = (secConflictGenRef.current[rowKey] || 0) + 1;
        setSecConflictStates(prev => {
          let changed = Boolean(prev[rowKey]);
          const next = { ...prev };
          delete next[rowKey];
          for (const keyStr of Object.keys(next)) {
            const k = Number(keyStr);
            if (next[k]?.state?.kind === 'internal_dup_secondary') {
              delete next[k];
              changed = true;
            }
          }
          return changed ? next : prev;
        });
      }
    }
  };

  const handleRemoveSecondaryIp = (index: number, rowKey: number) => {
    secConflictGenRef.current[rowKey] = (secConflictGenRef.current[rowKey] || 0) + 1;
    delete secConflictGenRef.current[rowKey];
    secRowKeysRef.current.splice(index, 1);
    const current = (adapter.additionalIps || []).filter((_, i) => i !== index);
    onUpdate(adapter.id, 'additionalIps', current);
    setSecConflictStates(prev => {
      const next: Record<number, { checking: boolean; state: ConflictDisplayState | null }> = {};
      for (const keyStr of Object.keys(prev)) {
        const keyNum = Number(keyStr);
        if (keyNum === rowKey) continue;
        const entry = prev[keyNum];
        if (!entry || entry.state?.kind === 'internal_dup_secondary') continue;
        next[keyNum] = entry;
      }
      return next;
    });
  };

  const toggleSmartHelper = () => {
    const next = !smartHelperEnabled;
    setSmartHelperEnabled(next);
    safeStorage.setItem('ipname_smart_helper_enabled', String(next));
  };

  // C-Class automatic gateway synchronization logic
  const handleIpChange = (newIp: string) => {
    primaryConflictReqRef.current += 1;
    if (isCheckingConflict) setIsCheckingConflict(false);
    if (conflictState) setConflictState(null);
    setSecConflictStates(prev => {
      let changed = false;
      const next = { ...prev };
      for (const keyStr of Object.keys(next)) {
        const k = Number(keyStr);
        if (next[k]?.state?.kind === 'internal_dup_primary') {
          delete next[k];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
    if (!smartHelperEnabled) {
      onUpdate(adapter.id, 'ipAddress', newIp);
      return;
    }

    const updates: Partial<NetworkAdapter> = { ipAddress: newIp };

    const trimmed = newIp.trim();
    const parts = trimmed.split('.');

    // If user entered 3 or 4 octets (C-Class prefix)
    if (parts.length === 3 || parts.length === 4) {
      const [o1, o2, o3] = parts;
      const isNum = (s: string) => /^\d{1,3}$/.test(s) && Number(s) >= 0 && Number(s) <= 255;
      
      if (isNum(o1) && isNum(o2) && isNum(o3)) {
        const cPrefix = `${Number(o1)}.${Number(o2)}.${Number(o3)}`;
        
        // Auto fill / sync gateway
        let hostOctet = '1';
        if (adapter.gateway) {
          const gwParts = adapter.gateway.trim().split('.');
          if (gwParts.length === 4 && isNum(gwParts[3])) {
            hostOctet = gwParts[3];
          }
        }
        updates.gateway = `${cPrefix}.${hostOctet}`;

        // Auto suggest subnet mask if empty
        if (!adapter.subnetMask || adapter.subnetMask.trim() === '') {
          updates.subnetMask = '255.255.255.0';
        }
      }
    }

    if (Object.keys(updates).length > 1) {
      onUpdate(adapter.id, updates);
    } else {
      onUpdate(adapter.id, 'ipAddress', newIp);
    }
  };

  const primaryConflict = resolveConflictDisplay(conflictState);
  const isVirtual = adapter.type === 'Virtual' || adapter.isVirtual === true || isVirtualAdapter(adapter.name, adapter.type, adapter.description, adapter.isVirtual, adapter.macAddress);
  const ipv6Enabled = adapter.ipv6Enabled !== false;
  const deviceDesc = (adapter.description || '').trim();
  const adapterTooltip = deviceDesc && deviceDesc !== adapter.name
    ? `${adapter.name}\n${t('adapterDeviceNameLabel')}: ${deviceDesc}`
    : adapter.name;

  return (
    <div className="card p-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-2 min-w-[140px] flex-1" title={adapterTooltip}>
          <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
            adapter.status === 'Connected'
              ? isVirtual
                ? 'bg-amber-100 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400'
                : adapter.type === 'Wi-Fi'
                ? 'bg-blue-100 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400'
                : 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400'
              : 'bg-[var(--border)] text-[var(--text-muted)]'
          }`}>
            {isVirtual ? (
              <Layers size={16} className="text-amber-500" />
            ) : adapter.type === 'Wi-Fi' ? (
              <Wifi size={16} />
            ) : (
              <Network size={16} className="text-emerald-600 dark:text-emerald-400" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h3 className="font-bold text-sm leading-none truncate max-w-[130px]">{adapter.name}</h3>
              {isVirtual ? (
                <span className="text-[9px] px-1.5 py-0.5 rounded font-extrabold bg-amber-500/15 text-amber-500 border border-amber-500/30 shrink-0">
                  {t('virtualEthernet')}
                </span>
              ) : adapter.type === 'Wi-Fi' ? (
                <span className="text-[9px] px-1.5 py-0.5 rounded font-extrabold bg-blue-500/15 text-blue-500 border border-blue-500/30 shrink-0">
                  {t('wifi')}
                </span>
              ) : (
                <span className="text-[9px] px-1.5 py-0.5 rounded font-extrabold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 shrink-0">
                  {t('physicalEthernet')}
                </span>
              )}
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${adapter.status === 'Connected' ? 'bg-emerald-500' : adapter.status === 'Disabled' || !adapter.isEnabled ? 'bg-red-500' : 'bg-[var(--text-muted)]'}`} />
            </div>
            <div className="flex items-center gap-1 text-[9px] text-text-muted mt-0.5">
              <span className="whitespace-nowrap">{adapter.status === 'Connected' ? t('connected') : adapter.status === 'Disabled' || !adapter.isEnabled ? t('statusDisabled') : t('disconnected')}</span>
              <span>•</span>
              <span className="font-semibold text-foreground/80 truncate max-w-[160px]">{isVirtual ? t('virtualNicDesc') : adapter.type === 'Wi-Fi' ? t('wirelessLan') : t('physicalNicDesc')}</span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0 ml-auto">
          {/* 랜카드 사용 / 사용 안 함 버튼 (LAN Card Enable / Disable Button) */}
          {adapter.isEnabled ? (
            <button
              type="button"
              onClick={() => onRequestToggleEnabled ? onRequestToggleEnabled(adapter.id, false, adapter.name) : onUpdate(adapter.id, 'isEnabled', false)}
              disabled={isSaving}
              className="flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold rounded-md transition-all border border-red-200 dark:border-red-900/60 bg-red-50 hover:bg-red-100 text-red-700 dark:bg-red-950/40 dark:hover:bg-red-900/70 dark:text-red-300 active:scale-95 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              title={t('disableLanCard')}
            >
              <PowerOff size={12} className="text-red-600 dark:text-red-400 shrink-0" />
              <span>{t('disableLanCard')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onRequestToggleEnabled ? onRequestToggleEnabled(adapter.id, true, adapter.name) : onUpdate(adapter.id, 'isEnabled', true)}
              disabled={isSaving}
              className="flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold rounded-md transition-all border border-emerald-300 dark:border-emerald-800 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/70 dark:text-emerald-300 active:scale-95 cursor-pointer disabled:opacity-50 animate-pulse whitespace-nowrap"
              title={t('enableLanCard')}
            >
              <Power size={12} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{t('enableLanCard')}</span>
            </button>
          )}

          {/* DHCP Auto / Manual Toggle */}
          <div className="flex p-0.5 bg-[var(--input-bg)] border border-[var(--border)] rounded-md shrink-0">
            <button 
              type="button"
              onClick={() => {
                primaryConflictReqRef.current += 1;
                secGlobalGenRef.current += 1;
                secConflictGenRef.current = {};
                setIsCheckingConflict(false);
                setConflictState(null);
                setSecConflictStates({});
                onUpdate(adapter.id, 'isDhcp', true);
              }}
              disabled={!adapter.isEnabled || isSaving}
              className={`px-2 py-1 text-[9px] font-bold rounded transition-all whitespace-nowrap ${adapter.isDhcp ? 'bg-[var(--card)] shadow-sm text-primary' : 'text-text-muted hover:text-foreground'} ${!adapter.isEnabled ? 'opacity-40 cursor-not-allowed' : ''}`}
            >
              {t('auto')}
            </button>
            <button 
              type="button"
              onClick={() => onUpdate(adapter.id, 'isDhcp', false)}
              disabled={!adapter.isEnabled || isSaving}
              className={`px-2 py-1 text-[9px] font-bold rounded transition-all whitespace-nowrap ${!adapter.isDhcp ? 'bg-[var(--card)] shadow-sm text-primary' : 'text-text-muted hover:text-foreground'} ${!adapter.isEnabled ? 'opacity-40 cursor-not-allowed' : ''}`}
            >
              {t('manual')}
            </button>
          </div>

          {/* Apply Changes Button */}
          <button 
            type="button"
            onClick={onSave}
            disabled={isSaving || !adapter.isEnabled}
            className="btn-primary py-1 px-2 text-[10px] flex items-center gap-1 disabled:opacity-50 whitespace-nowrap"
          >
            {isSaving ? <RefreshCw size={12} className="animate-spin shrink-0" /> : <Save size={12} className="shrink-0" />}
            <span>{t('applyChanges')}</span>
          </button>
        </div>
      </div>

      {/* One-Click Adapter IPv6 (ms_tcpip6) Toggle Strip */}
      <div className="flex items-center justify-between gap-2 py-1 mb-1.5 border-y border-[var(--border)]">
        <div className="flex items-center gap-1.5 min-w-0">
          <Globe size={12} className={ipv6Enabled ? 'text-primary shrink-0' : 'text-text-muted shrink-0'} />
          <span className="text-[10px] font-bold text-foreground whitespace-nowrap truncate">
            {t('ipv6Protocol')}
          </span>
          <span aria-hidden="true" className="text-[10px] text-text-muted">·</span>
          <span className={`text-[10px] font-semibold tabular-nums whitespace-nowrap ${
            ipv6Enabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
          }`}>
            {ipv6Enabled ? t('ipv6StateOn') : t('ipv6StateOff')}
          </span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={ipv6Enabled}
          aria-label={t('ipv6Protocol')}
          onClick={() => onToggleIpv6 ? onToggleIpv6(adapter.id) : onUpdate(adapter.id, 'ipv6Enabled', !ipv6Enabled)}
          disabled={isSaving}
          title={t('ipv6ToggleTooltip')}
          className={`inline-flex items-center gap-2 px-2 py-0.5 rounded-md text-[10px] font-bold border transition-all cursor-pointer active:scale-95 shrink-0 whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${
            ipv6Enabled
              ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 dark:text-emerald-300 dark:border-emerald-800'
              : 'bg-[var(--input-bg)] hover:bg-[var(--card-hover)] text-text-muted border-[var(--border)]'
          }`}
        >
          <span>{ipv6Enabled ? t('ipv6EnabledLabel') : t('ipv6DisabledLabel')}</span>
          <span
            aria-hidden="true"
            className={`relative inline-flex h-3.5 w-6 shrink-0 items-center rounded-full transition-colors ${
              ipv6Enabled ? 'bg-emerald-500' : 'bg-zinc-400 dark:bg-zinc-600'
            }`}
          >
            <span
              className={`inline-block h-2.5 w-2.5 transform rounded-full bg-white shadow-xs transition-transform ${
                ipv6Enabled ? 'translate-x-3' : 'translate-x-0.5'
              }`}
            />
          </span>
        </button>
      </div>

      {!adapter.isEnabled && (
        <div className="bg-red-50/90 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-lg p-2 my-1.5 flex items-center justify-between animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-red-100 dark:bg-red-900/50 flex items-center justify-center shrink-0 text-red-600 dark:text-red-400">
              <PowerOff size={13} />
            </div>
            <div>
              <p className="text-[11px] font-bold text-red-900 dark:text-red-200">{t('adapterDisabledNotice')}</p>
              <p className="text-[9px] text-red-700/80 dark:text-red-400">{t('adapterDisabledSubNotice')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onRequestToggleEnabled ? onRequestToggleEnabled(adapter.id, true, adapter.name) : onUpdate(adapter.id, 'isEnabled', true)}
            disabled={isSaving}
            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-[10px] rounded shadow-sm transition-all flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Power size={11} />
            <span>{t('enableLanCard')}</span>
          </button>
        </div>
      )}

      {!adapter.isDhcp && adapter.isEnabled && (
        <div className="flex items-center justify-between mb-1.5 pt-0.5">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-bold text-foreground flex items-center gap-1">
              {t('manualIpSettings')}
            </span>
            {smartHelperEnabled && (
              <span className="inline-flex items-center gap-1 text-[8px] font-bold bg-primary/10 text-primary px-1.5 py-0.5 rounded-full border border-primary/20 animate-in fade-in duration-200">
                <span className="w-1 h-1 rounded-full bg-primary animate-pulse" />
                {t('cClassAutoSync')}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={toggleSmartHelper}
            disabled={isSaving}
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[9px] font-semibold border transition-all cursor-pointer select-none disabled:opacity-50 disabled:cursor-not-allowed ${
              smartHelperEnabled
                ? 'bg-primary/10 text-primary border-primary/30 shadow-xs'
                : 'bg-[var(--input-bg)] text-text-muted border-[var(--border)] hover:bg-[var(--card-hover)]'
            }`}
            title={t('smartIpHelperDesc')}
          >
            <Sparkles size={10} className={smartHelperEnabled ? 'text-primary' : 'text-text-muted'} />
            <span>{t('smartIpHelper')}</span>
            <span className={`w-1.5 h-1.5 rounded-full transition-colors ${smartHelperEnabled ? 'bg-primary' : 'bg-gray-400'}`} />
          </button>
        </div>
      )}

      <div className="grid grid-cols-3 gap-1.5">
        <div className={`transition-all duration-300 ${adapter.isDhcp || !adapter.isEnabled ? 'opacity-40 grayscale pointer-events-none' : 'opacity-100'}`}>
          <div className="flex items-center justify-between gap-1 mb-0.5">
            <label className="text-[9px] font-bold text-text-muted uppercase block min-w-0 truncate" title={`${t('ipAddress')} (${t('primaryIp')})`}>{t('ipAddress')} ({t('primaryIp')})</label>
            <button
              type="button"
              onClick={handleCheckConflict}
              disabled={!adapter.ipAddress || isCheckingConflict || adapter.isDhcp || !adapter.isEnabled || isSaving}
              className={`inline-flex items-center gap-1 text-[8px] font-semibold px-1 py-0.5 rounded transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                primaryConflict?.isConflict 
                  ? 'bg-red-500/10 text-red-500 border border-red-500/30'
                  : primaryConflict && !primaryConflict.isConflict
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                  : 'text-text-muted hover:text-primary hover:bg-primary/5'
              } disabled:opacity-40 disabled:cursor-not-allowed`}
              title={t('arpTooltipPrimary')}
            >
              {isCheckingConflict ? (
                <RefreshCw size={8} className="animate-spin text-amber-500" />
              ) : primaryConflict?.isConflict ? (
                <AlertTriangle size={8} className="text-red-500" />
              ) : primaryConflict && !primaryConflict.isConflict ? (
                <CheckCircle2 size={8} className="text-emerald-500" />
              ) : (
                <ShieldCheck size={8} />
              )}
              <span>{isCheckingConflict ? t('checkingConflict') : t('checkIpConflict')}</span>
            </button>
          </div>
          <input 
            type="text" 
            value={adapter.ipAddress}
            onChange={(e) => handleIpChange(e.target.value)}
            disabled={isSaving || adapter.isDhcp || !adapter.isEnabled}
            className={`input-field font-mono py-1 px-2 text-[10px] ${
              primaryConflict?.isConflict ? 'border-red-500 focus:border-red-500 bg-red-500/5' : ''
            }`}
            placeholder="192.168.1.100"
            spellCheck={false}
          />
          {primaryConflict && (
            <p className={`text-[8px] mt-0.5 leading-tight truncate ${
              primaryConflict.isConflict ? 'text-red-500 font-bold' : 'text-emerald-600 dark:text-emerald-400'
            }`} title={primaryConflict.message}>
              {primaryConflict.message}
            </p>
          )}
        </div>
        <div className={`transition-all duration-300 ${adapter.isDhcp || !adapter.isEnabled ? 'opacity-40 grayscale pointer-events-none' : 'opacity-100'}`}>
          <label className="text-[9px] font-bold text-text-muted uppercase mb-0.5 block">{t('subnetMask')}</label>
          <SubnetMaskSelector 
            value={adapter.subnetMask}
            onChange={(val) => onUpdate(adapter.id, 'subnetMask', val)}
            disabled={adapter.isDhcp || !adapter.isEnabled || isSaving}
            placeholder="255.255.255.0"
          />
        </div>
        <div className={`transition-all duration-300 ${adapter.isDhcp || !adapter.isEnabled ? 'opacity-40 grayscale pointer-events-none' : 'opacity-100'}`}>
          <label className="text-[9px] font-bold text-text-muted uppercase mb-0.5 block">{t('gateway')}</label>
          <input 
            type="text" 
            value={adapter.gateway}
            onChange={(e) => onUpdate(adapter.id, 'gateway', e.target.value)}
            disabled={isSaving || adapter.isDhcp || !adapter.isEnabled}
            className="input-field font-mono py-1 px-2 text-[10px]"
            placeholder="192.168.1.1"
            spellCheck={false}
          />
        </div>
        <div className={`transition-all duration-300 ${adapter.isDhcp || !adapter.isEnabled ? 'opacity-40 grayscale pointer-events-none' : 'opacity-100'}`}>
          <label className="text-[9px] font-bold text-text-muted uppercase mb-0.5 block">{t('primaryDns')}</label>
          <input 
            type="text" 
            value={adapter.primaryDns}
            onChange={(e) => onUpdate(adapter.id, 'primaryDns', e.target.value)}
            disabled={isSaving || adapter.isDhcp || !adapter.isEnabled}
            className="input-field font-mono py-1 px-2 text-[10px]"
            placeholder="8.8.8.8"
            spellCheck={false}
          />
        </div>
        <div className={`transition-all duration-300 ${adapter.isDhcp || !adapter.isEnabled ? 'opacity-40 grayscale pointer-events-none' : 'opacity-100'}`}>
          <label className="text-[9px] font-bold text-text-muted uppercase mb-0.5 block">{t('secondaryDns')}</label>
          <input 
            type="text" 
            value={adapter.secondaryDns}
            onChange={(e) => onUpdate(adapter.id, 'secondaryDns', e.target.value)}
            disabled={isSaving || adapter.isDhcp || !adapter.isEnabled}
            className="input-field font-mono py-1 px-2 text-[10px]"
            placeholder="8.8.4.4"
            spellCheck={false}
          />
        </div>
        <div>
          <label className="text-[9px] font-bold text-text-muted uppercase mb-0.5 block">{t('macAddress')}</label>
          <div className="relative flex items-center">
            <input 
              type="text" 
              value={adapter.macAddress}
              readOnly
              className="input-field font-mono py-1 pl-2 pr-7 text-[10px] w-full"
              placeholder="00:00:00:00:00:00"
              spellCheck={false}
            />
            <div className="absolute right-1">
              <CopyButton textToCopy={adapter.macAddress} disabled={!adapter.macAddress} />
            </div>
          </div>
        </div>
      </div>

      {/* Secondary / Multiple IP Addresses Section */}
      {!adapter.isDhcp && (adapter.isEnabled || (adapter.additionalIps && adapter.additionalIps.length > 0)) && (
        <div className={`mt-1.5 pt-1.5 border-t border-[var(--border)] ${!adapter.isEnabled ? 'opacity-75 pointer-events-none' : ''}`}>
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-foreground flex items-center gap-1">
                <PlusCircle size={11} className="text-primary" />
                {t('additionalIps')}
              </span>
              {adapter.additionalIps && adapter.additionalIps.length > 0 && (
                <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold bg-primary/10 text-primary border border-primary/20">
                  {adapter.additionalIps.length}
                </span>
              )}
            </div>
            {adapter.isEnabled && (
              <button
                type="button"
                onClick={handleAddSecondaryIp}
                disabled={isSaving}
                className="inline-flex items-center gap-1 px-2 py-0.5 text-[9px] font-bold rounded-md bg-primary/10 hover:bg-primary/20 text-primary border border-primary/30 transition-all cursor-pointer active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                title={t('addSecondaryIpTooltip')}
              >
                <Plus size={10} />
                <span>{t('addSecondaryIp')}</span>
              </button>
            )}
          </div>

          {adapter.additionalIps && adapter.additionalIps.length > 0 && (
            <div className="space-y-1 mt-0.5">
              {adapter.additionalIps.map((sec, idx) => {
                const rowKey = secRowKeysRef.current[idx] ?? idx;
                const secConflict = secConflictStates[rowKey];
                const secDisplay = resolveConflictDisplay(secConflict?.state);
                return (
                  <div 
                    key={rowKey}
                    className="p-1.5 rounded-md bg-[var(--input-bg)] border border-[var(--border)] flex flex-col gap-1 transition-all"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5 shrink-0 min-w-0">
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-primary/15 text-primary border border-primary/20 whitespace-nowrap shrink-0">
                          {t('secondaryIp')} #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleToggleSecondarySkipAsSource(idx)}
                          disabled={!adapter.isEnabled || isSaving}
                          aria-pressed={sec.skipAsSource !== false}
                          title={sec.skipAsSource !== false ? t('skipAsSourceOnTooltip') : t('skipAsSourceOffTooltip')}
                          className={`inline-flex items-center gap-1 text-[8px] font-bold px-1.5 py-0.5 rounded border transition-all cursor-pointer active:scale-95 whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed ${
                            sec.skipAsSource !== false
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20'
                              : 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/40 hover:bg-amber-500/25'
                          }`}
                        >
                          {sec.skipAsSource !== false ? (
                            <ShieldCheck size={9} className="shrink-0" />
                          ) : (
                            <AlertTriangle size={9} className="shrink-0" />
                          )}
                          <span>{sec.skipAsSource !== false ? t('skipAsSourceOn') : t('skipAsSourceOff')}</span>
                        </button>
                      </div>

                      {adapter.isEnabled && (
                        <div className="flex items-center gap-1 shrink-0">
                          {/* Conflict check button for secondary IP */}
                          <button
                            type="button"
                            onClick={() => handleCheckSecondaryConflict(idx, rowKey, sec.ipAddress)}
                            disabled={!sec.ipAddress || secConflict?.checking || isSaving}
                            className={`inline-flex items-center gap-1 text-[8px] font-semibold px-1 py-0.5 rounded transition-all cursor-pointer ${
                              secDisplay?.isConflict 
                                ? 'bg-red-500/10 text-red-500 border border-red-500/30'
                                : secDisplay && !secDisplay.isConflict
                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                                : 'text-text-muted hover:text-primary hover:bg-primary/5 border border-transparent'
                            } disabled:opacity-40 disabled:cursor-not-allowed`}
                            title={t('arpTooltipSecondary')}
                          >
                            {secConflict?.checking ? (
                              <RefreshCw size={8} className="animate-spin text-amber-500" />
                            ) : secDisplay?.isConflict ? (
                              <AlertTriangle size={8} className="text-red-500" />
                            ) : secDisplay && !secDisplay.isConflict ? (
                              <CheckCircle2 size={8} className="text-emerald-500" />
                            ) : (
                              <ShieldCheck size={8} />
                            )}
                            <span>{secConflict?.checking ? t('checkingConflict') : t('checkIpConflict')}</span>
                          </button>

                          {/* Remove secondary IP button */}
                          <button
                            type="button"
                            onClick={() => handleRemoveSecondaryIp(idx, rowKey)}
                            disabled={isSaving}
                            className="p-1 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded transition-all cursor-pointer active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                            title={t('removeSecondaryIp')}
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[8px] font-bold text-text-muted uppercase mb-0.5 block">{t('ipAddress')}</label>
                        <input
                          type="text"
                          value={sec.ipAddress}
                          onChange={(e) => handleUpdateSecondaryIp(idx, rowKey, 'ipAddress', e.target.value)}
                          disabled={isSaving || !adapter.isEnabled}
                          placeholder="192.168.2.100"
                          className={`input-field font-mono py-1 px-2 text-[10px] w-full ${
                            secDisplay?.isConflict ? 'border-red-500 bg-red-500/5' : ''
                          }`}
                          spellCheck={false}
                        />
                      </div>
                      <div>
                        <label className="text-[8px] font-bold text-text-muted uppercase mb-0.5 block">{t('subnetMask')}</label>
                        <SubnetMaskSelector
                          value={sec.subnetMask}
                          onChange={(val) => handleUpdateSecondaryIp(idx, rowKey, 'subnetMask', val)}
                          disabled={isSaving || !adapter.isEnabled}
                          placeholder="255.255.255.0"
                        />
                      </div>
                    </div>

                    {secDisplay && (
                      <p className={`text-[8px] leading-tight truncate px-0.5 ${
                        secDisplay.isConflict ? 'text-red-500 font-bold' : 'text-emerald-600 dark:text-emerald-400'
                      }`} title={secDisplay.message}>
                        {secDisplay.message}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
});

AdapterItem.displayName = 'AdapterItem';
