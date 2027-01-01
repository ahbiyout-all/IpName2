import { useState, useCallback, useEffect, useRef } from 'react';
import { SystemInfo, NetworkAdapter, AdapterBackupEntry, IpProfileConfig, IpProfileEntry } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import type { Language } from '../i18n/translations';
import { executePowerShell, isTauriEnv } from '../lib/powershell';
import { safeStorage } from '../lib/storage';

const STARTUP_CACHE_KEY = 'ipname2_startup_snapshot_v1';
const ADAPTER_BACKUPS_KEY = 'ipname2_adapter_backups_v1';
const MAX_ADAPTER_BACKUPS = 20;
const IP_PROFILES_KEY = 'ipname2_ip_profiles_v1';
const MAX_IP_PROFILES = 50;

interface ScriptComments {
  sysHeader: string;
  workgroupCmd: string;
  renameCmd: string;
  netHeader: string;
  enableCmd: string;
  disableCmd: string;
  dhcpCmd: string;
  primaryIpCmd: string;
  secondaryIpCmd: string;
  secondaryIpProtectedCmd: string;
  dnsStaticCmd: string;
  dnsDhcpCmd: string;
  toggleHeader: string;
  enableIpv6Cmd: string;
  disableIpv6Cmd: string;
  flushDnsCmd: string;
  dhcpRenewHeader: string;
  dhcpReleaseCmd: string;
  dhcpRenewCmd: string;
}

const SCRIPT_COMMENTS: Record<Language, ScriptComments> = {
  ko: {
    sysHeader: '# IpName2 시스템 설정 변경 스크립트',
    workgroupCmd: '# 작업 그룹 변경',
    renameCmd: '# 컴퓨터 이름 변경',
    netHeader: '# IpName2 네트워크 어댑터 구성 스크립트',
    enableCmd: '# 네트워크 어댑터(랜카드) 활성화',
    disableCmd: '# 네트워크 어댑터(랜카드) 비활성화',
    dhcpCmd: '# IP 및 DNS 자동 할당(DHCP) 구성',
    primaryIpCmd: '# 기본(메인) 고정 IPv4 주소 설정',
    secondaryIpCmd: '# 다중(보조) IPv4 주소 추가',
    secondaryIpProtectedCmd: '# 다중(보조) IPv4 주소 추가 (SkipAsSource=True: 인터넷 발신 IP 고정 보호)',
    dnsStaticCmd: '# 고정 DNS 서버 설정',
    dnsDhcpCmd: '# DNS 서버 자동 할당(DHCP) 설정',
    toggleHeader: '# IpName2 네트워크 어댑터 전원 제어 스크립트',
    enableIpv6Cmd: '# 네트워크 어댑터 IPv6(ms_tcpip6) 프로토콜 활성화',
    disableIpv6Cmd: '# 네트워크 어댑터 IPv6(ms_tcpip6) 프로토콜 비활성화',
    flushDnsCmd: '# DNS 확인자 캐시 초기화 (ipconfig /flushdns)',
    dhcpRenewHeader: '# IpName2 DHCP IP 임대 갱신 스크립트',
    dhcpReleaseCmd: '# DHCP IP 임대 해제',
    dhcpRenewCmd: '# DHCP IP 임대 갱신'
  },
  en: {
    sysHeader: '# IpName2 System Configuration Script',
    workgroupCmd: '# Change Workgroup',
    renameCmd: '# Rename Computer',
    netHeader: '# IpName2 Network Adapter Configuration Script',
    enableCmd: '# Enable Network Adapter',
    disableCmd: '# Disable Network Adapter',
    dhcpCmd: '# Configure DHCP for IP & DNS',
    primaryIpCmd: '# Configure Primary Static IPv4 Address',
    secondaryIpCmd: '# Add Secondary IPv4 Address',
    secondaryIpProtectedCmd: '# Add Secondary IPv4 Address (SkipAsSource=True: Preserve Main IP for Outbound)',
    dnsStaticCmd: '# Configure Static DNS Servers',
    dnsDhcpCmd: '# Configure DHCP DNS Servers',
    toggleHeader: '# IpName2 Network Adapter Power Control Script',
    enableIpv6Cmd: '# Enable IPv6 (ms_tcpip6) binding on Network Adapter',
    disableIpv6Cmd: '# Disable IPv6 (ms_tcpip6) binding on Network Adapter',
    flushDnsCmd: '# Flush DNS resolver cache (ipconfig /flushdns)',
    dhcpRenewHeader: '# IpName2 DHCP Lease Renewal Script',
    dhcpReleaseCmd: '# Release DHCP IP lease',
    dhcpRenewCmd: '# Renew DHCP IP lease'
  },
  ja: {
    sysHeader: '# IpName2 システム設定変更スクリプト',
    workgroupCmd: '# ワークグループ変更',
    renameCmd: '# コンピューター名変更',
    netHeader: '# IpName2 ネットワークアダプター構成スクリプト',
    enableCmd: '# ネットワークアダプター有効化',
    disableCmd: '# ネットワークアダプター無効化',
    dhcpCmd: '# IPおよびDNSの自動取得(DHCP)設定',
    primaryIpCmd: '# メイン固定IPv4アドレス設定',
    secondaryIpCmd: '# 追加(セカンダリ)IPv4アドレス設定',
    secondaryIpProtectedCmd: '# 追加(セカンダリ)IPv4アドレス設定 (SkipAsSource=True: 発信IP固定保護)',
    dnsStaticCmd: '# 固定DNSサーバー設定',
    dnsDhcpCmd: '# DNSサーバー自動取得(DHCP)設定',
    toggleHeader: '# IpName2 ネットワークアダプター電源制御スクリプト',
    enableIpv6Cmd: '# ネットワークアダプター IPv6 (ms_tcpip6) プロトコル有効化',
    disableIpv6Cmd: '# ネットワークアダプター IPv6 (ms_tcpip6) プロトコル無効化',
    flushDnsCmd: '# DNSリゾルバーキャッシュをフラッシュ (ipconfig /flushdns)',
    dhcpRenewHeader: '# IpName2 DHCP IPリース更新スクリプト',
    dhcpReleaseCmd: '# DHCP IPリース解放',
    dhcpRenewCmd: '# DHCP IPリース更新'
  },
  zh: {
    sysHeader: '# IpName2 系统配置修改脚本',
    workgroupCmd: '# 更改工作组',
    renameCmd: '# 重命名计算机',
    netHeader: '# IpName2 网络适配器配置脚本',
    enableCmd: '# 启用网络适配器(网卡)',
    disableCmd: '# 禁用网络适配器(网卡)',
    dhcpCmd: '# 配置自动获取 IP 与 DNS (DHCP)',
    primaryIpCmd: '# 配置主静态 IPv4 地址',
    secondaryIpCmd: '# 添加辅助 IPv4 地址',
    secondaryIpProtectedCmd: '# 添加辅助 IPv4 地址 (SkipAsSource=True: 保护主 IP 避免出站断网)',
    dnsStaticCmd: '# 配置静态 DNS 服务器',
    dnsDhcpCmd: '# 配置自动获取 DNS (DHCP)',
    toggleHeader: '# IpName2 网络适配器开关控制脚本',
    enableIpv6Cmd: '# 启用网络适配器 IPv6 (ms_tcpip6) 协议',
    disableIpv6Cmd: '# 禁用网络适配器 IPv6 (ms_tcpip6) 协议',
    flushDnsCmd: '# 刷新 DNS 解析缓存 (ipconfig /flushdns)',
    dhcpRenewHeader: '# IpName2 DHCP IP 租约续订脚本',
    dhcpReleaseCmd: '# 释放 DHCP IP 租约',
    dhcpRenewCmd: '# 续订 DHCP IP 租约'
  }
};

function getScriptComments(language: Language): ScriptComments {
  return SCRIPT_COMMENTS[language] || SCRIPT_COMMENTS.en;
}

interface StartupSnapshot {
  systemInfo: SystemInfo;
  adapters: NetworkAdapter[];
  timestamp: number;
}

function loadStartupSnapshot(): StartupSnapshot | null {
  try {
    const raw = safeStorage.getItem(STARTUP_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StartupSnapshot;
    if (
      parsed &&
      parsed.systemInfo &&
      typeof parsed.systemInfo.computerName === 'string' &&
      Array.isArray(parsed.adapters) &&
      parsed.adapters.length > 0 &&
      parsed.adapters[0]?.id !== 'loading'
    ) {
      return parsed;
    }
  } catch {}
  return null;
}

function saveStartupSnapshot(systemInfo: SystemInfo, adapters: NetworkAdapter[]): void {
  try {
    if (!systemInfo?.computerName || systemInfo.computerName === 'Error' || systemInfo.computerName === 'Exception') {
      return;
    }
    const validAdapters = adapters.filter(a => a.id !== 'loading' && a.id !== 'error');
    const payload: StartupSnapshot = {
      systemInfo,
      adapters: validAdapters,
      timestamp: Date.now()
    };
    safeStorage.setItem(STARTUP_CACHE_KEY, JSON.stringify(payload));
  } catch {}
}

function cloneAdapter(adapter: NetworkAdapter): NetworkAdapter {
  return {
    ...adapter,
    additionalIps: (adapter.additionalIps || []).map(sec => ({ ...sec }))
  };
}

type AdapterIpLike = Pick<
  NetworkAdapter,
  'isDhcp' | 'ipAddress' | 'subnetMask' | 'gateway' | 'primaryDns' | 'secondaryDns' | 'additionalIps'
> & { isEnabled?: boolean };

function areAdapterConfigsEqual(a: AdapterIpLike, b: AdapterIpLike): boolean {
  const secA = (a.additionalIps || []).map(s => `${(s.ipAddress || '').trim()}/${(s.subnetMask || '').trim()}/${s.skipAsSource !== false}`).join('|');
  const secB = (b.additionalIps || []).map(s => `${(s.ipAddress || '').trim()}/${(s.subnetMask || '').trim()}/${s.skipAsSource !== false}`).join('|');
  const aEnabled = a.isEnabled !== undefined ? a.isEnabled : true;
  const bEnabled = b.isEnabled !== undefined ? b.isEnabled : true;
  return (
    aEnabled === bEnabled &&
    a.isDhcp === b.isDhcp &&
    (a.ipAddress || '').trim() === (b.ipAddress || '').trim() &&
    (a.subnetMask || '').trim() === (b.subnetMask || '').trim() &&
    (a.gateway || '').trim() === (b.gateway || '').trim() &&
    (a.primaryDns || '').trim() === (b.primaryDns || '').trim() &&
    (a.secondaryDns || '').trim() === (b.secondaryDns || '').trim() &&
    secA === secB
  );
}

function toProfileConfig(source: AdapterIpLike): IpProfileConfig {
  const isDhcp = !!source.isDhcp;
  if (isDhcp) {
    return {
      isDhcp: true,
      ipAddress: '',
      subnetMask: '',
      gateway: '',
      primaryDns: '',
      secondaryDns: '',
      additionalIps: []
    };
  }
  const seenIps = new Set<string>();
  const primary = (source.ipAddress || '').trim();
  if (primary) seenIps.add(primary);
  const additionalIps = (source.additionalIps || [])
    .map(sec => ({
      ipAddress: (sec.ipAddress || '').trim(),
      subnetMask: (sec.subnetMask || '').trim() || '255.255.255.0',
      skipAsSource: sec.skipAsSource !== false
    }))
    .filter(sec => {
      if (!sec.ipAddress || seenIps.has(sec.ipAddress)) return false;
      seenIps.add(sec.ipAddress);
      return true;
    });

  return {
    isDhcp: false,
    ipAddress: primary,
    subnetMask: (source.subnetMask || '').trim(),
    gateway: (source.gateway || '').trim(),
    primaryDns: (source.primaryDns || '').trim(),
    secondaryDns: (source.secondaryDns || '').trim(),
    additionalIps
  };
}

function loadAdapterBackups(): AdapterBackupEntry[] {
  try {
    const raw = safeStorage.getItem(ADAPTER_BACKUPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is AdapterBackupEntry =>
        item &&
        typeof item.id === 'string' &&
        typeof item.timestamp === 'number' &&
        typeof item.adapterId === 'string' &&
        typeof item.adapterName === 'string' &&
        (item.reason === 'auto' || item.reason === 'manual') &&
        item.config &&
        typeof item.config === 'object'
      )
      .slice(0, MAX_ADAPTER_BACKUPS);
  } catch {
    return [];
  }
}

function persistAdapterBackups(entries: AdapterBackupEntry[]): void {
  try {
    safeStorage.setItem(ADAPTER_BACKUPS_KEY, JSON.stringify(entries.slice(0, MAX_ADAPTER_BACKUPS)));
  } catch {}
}

function loadIpProfiles(): IpProfileEntry[] {
  try {
    const raw = safeStorage.getItem(IP_PROFILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is IpProfileEntry =>
        item &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        item.name.trim().length > 0 &&
        typeof item.createdAt === 'number' &&
        typeof item.updatedAt === 'number' &&
        item.config &&
        typeof item.config === 'object'
      )
      .map(item => ({
        ...item,
        name: item.name.trim(),
        note: typeof item.note === 'string' ? item.note.trim() : undefined,
        preferredAdapterName: typeof item.preferredAdapterName === 'string' ? item.preferredAdapterName.trim() : undefined,
        config: toProfileConfig(item.config)
      }))
      .slice(0, MAX_IP_PROFILES);
  } catch {
    return [];
  }
}

function persistIpProfiles(entries: IpProfileEntry[]): void {
  try {
    safeStorage.setItem(IP_PROFILES_KEY, JSON.stringify(entries.slice(0, MAX_IP_PROFILES)));
  } catch {}
}

function isValidIPv4(ip: string): boolean {
  if (!ip) return false;
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return false;
  return parts.every(part => {
    if (!/^\d{1,3}$/.test(part)) return false;
    const num = Number(part);
    return num >= 0 && num <= 255 && part === num.toString();
  });
}

export function isValidHostIPv4(ip: string): boolean {
  if (!isValidIPv4(ip)) return false;
  const trimmed = ip.trim();
  return trimmed !== '0.0.0.0' && trimmed !== '255.255.255.255';
}

export function isValidSubnetMask(mask: string): boolean {
  if (!isValidIPv4(mask)) return false;
  const maskInt = mask
    .trim()
    .split('.')
    .reduce((acc, octet) => ((acc << 8) | parseInt(octet, 10)) >>> 0, 0) >>> 0;
  if (maskInt === 0 || maskInt === 0xffffffff) return false;
  const inv = (~maskInt) >>> 0;
  return ((inv & ((inv + 1) >>> 0)) >>> 0) === 0;
}

export type ProfileValidationErrorKey =
  | 'ipRequired'
  | 'invalidIp'
  | 'invalidSubnet'
  | 'invalidGateway'
  | 'invalidDns'
  | 'invalidSecondaryIp'
  | 'duplicateIpWarning';

export function validateIpProfileConfig(cfg: IpProfileConfig): ProfileValidationErrorKey | null {
  if (cfg.isDhcp) return null;
  const primaryIp = (cfg.ipAddress || '').trim();
  const subnetMask = (cfg.subnetMask || '').trim();
  const gateway = (cfg.gateway || '').trim();
  const dns1 = (cfg.primaryDns || '').trim();
  const dns2 = (cfg.secondaryDns || '').trim();

  if (!primaryIp || !subnetMask) return 'ipRequired';
  if (!isValidHostIPv4(primaryIp)) return 'invalidIp';
  if (!isValidSubnetMask(subnetMask)) return 'invalidSubnet';
  if (gateway && !isValidHostIPv4(gateway)) return 'invalidGateway';
  if (dns1 && !isValidHostIPv4(dns1)) return 'invalidDns';
  if (dns2 && !isValidHostIPv4(dns2)) return 'invalidDns';

  if (cfg.additionalIps && cfg.additionalIps.length > 0) {
    const seenIps = new Set<string>([primaryIp]);
    for (const sec of cfg.additionalIps) {
      const secIp = (sec.ipAddress || '').trim();
      const secMask = (sec.subnetMask || '').trim();
      if (!secIp || !isValidHostIPv4(secIp)) return 'invalidSecondaryIp';
      if (!secMask || !isValidSubnetMask(secMask)) return 'invalidSubnet';
      if (seenIps.has(secIp)) return 'duplicateIpWarning';
      seenIps.add(secIp);
    }
  }
  return null;
}

function escapePsDoubleQuoted(value: string): string {
  return value.replace(/`/g, '``').replace(/\$/g, '`$').replace(/"/g, '`"');
}

function buildNetshWrapperScript(headerComment: string, bodyScript: string): string {
  return `
    $ErrorActionPreference = 'Stop';
    function Invoke-NetStep([scriptblock]$Step) {
      $global:LASTEXITCODE = 0
      $stepOut = & $Step 2>&1
      if ($LASTEXITCODE -ne 0) {
        $msg = ($stepOut | Out-String).Trim()
        if (-not $msg) { $msg = "netsh exited with code $LASTEXITCODE" }
        throw $msg
      }
    }
    try {
      ${headerComment}
      ${bodyScript}
      exit 0
    } catch {
      Write-Error $_
      exit 1
    }
  `;
}

function buildAdapterIpNetshScript(
  adapter: Pick<NetworkAdapter, 'isDhcp' | 'ipAddress' | 'subnetMask' | 'gateway' | 'primaryDns' | 'secondaryDns' | 'additionalIps'>,
  safeAdapterName: string,
  comments: ScriptComments
): string {
  let script = '';
  const primaryIp = (adapter.ipAddress || '').trim();
  const subnetMask = (adapter.subnetMask || '').trim();
  const gateway = (adapter.gateway || '').trim();
  const dns1 = (adapter.primaryDns || '').trim();
  const dns2 = (adapter.secondaryDns || '').trim();

  if (adapter.isDhcp) {
    script += `${comments.dhcpCmd}\nInvoke-NetStep { netsh interface ipv4 set address name="${safeAdapterName}" source=dhcp }\n`;
    script += `Invoke-NetStep { netsh interface ipv4 set dns name="${safeAdapterName}" source=dhcp }\n`;
  } else {
    const gw = gateway ? ` gateway=${gateway}` : ' gateway=none';
    script += `${comments.primaryIpCmd}\nInvoke-NetStep { netsh interface ipv4 set address name="${safeAdapterName}" source=static address=${primaryIp} mask=${subnetMask}${gw} }\n`;

    if (adapter.additionalIps && adapter.additionalIps.length > 0) {
      for (const sec of adapter.additionalIps) {
        const secIp = (sec.ipAddress || '').trim();
        const secMask = (sec.subnetMask || '').trim();
        if (secIp && secMask) {
          const isProtected = sec.skipAsSource !== false;
          const skipFlag = isProtected ? 'skipassource=true' : 'skipassource=false';
          const secComment = isProtected ? comments.secondaryIpProtectedCmd : comments.secondaryIpCmd;
          script += `${secComment}\nInvoke-NetStep { netsh interface ipv4 add address name="${safeAdapterName}" address=${secIp} mask=${secMask} ${skipFlag} }\n`;
        }
      }
    }

    if (dns1) {
      script += `${comments.dnsStaticCmd}\nInvoke-NetStep { netsh interface ipv4 set dns name="${safeAdapterName}" source=static address=${dns1} validate=no }\n`;
      if (dns2 && dns2 !== dns1) {
        script += `Invoke-NetStep { netsh interface ipv4 add dns name="${safeAdapterName}" address=${dns2} index=2 validate=no }\n`;
      }
    } else if (dns2) {
      script += `${comments.dnsStaticCmd}\nInvoke-NetStep { netsh interface ipv4 set dns name="${safeAdapterName}" source=static address=${dns2} validate=no }\n`;
    } else {
      script += `${comments.dnsDhcpCmd}\nInvoke-NetStep { netsh interface ipv4 set dns name="${safeAdapterName}" source=dhcp }\n`;
    }
  }
  return script;
}

export function isFilterOrPseudoAdapter(name: string, description?: string): boolean {
  const combined = `${name || ''} ${description || ''}`.toLowerCase();
  const n = (name || '').toLowerCase();
  return (
    combined.includes('-wfp') ||
    combined.includes('-npc') ||
    combined.includes('-qos') ||
    combined.includes('-virt') ||
    combined.includes('커널 디') ||
    combined.includes('kernel debug') ||
    combined.includes('lightweight filter') ||
    combined.includes('native mac layer') ||
    combined.includes('packet scheduler') ||
    combined.includes('npcap') ||
    combined.includes('winpcap') ||
    combined.includes('kdnic') ||
    combined.includes('wan miniport') ||
    combined.includes('teredo') ||
    combined.includes('isatap') ||
    combined.includes('6to4') ||
    combined.includes('wi-fi direct') ||
    combined.includes('wifi direct') ||
    combined.includes('bluetooth') ||
    n.startsWith('로컬 영역 연결*') ||
    n.startsWith('local area connection*') ||
    combined.includes('loopback')
  );
}

export function isWifiAdapter(name?: string, description?: string): boolean {
  const combined = `${name || ''} ${description || ''}`.toLowerCase();
  return (
    combined.includes('wi-fi') ||
    combined.includes('wifi') ||
    combined.includes('wireless') ||
    combined.includes('와이파이') ||
    combined.includes('무선') ||
    combined.includes('802.11') ||
    combined.includes('wlan')
  );
}

export function isGhostOrInvalidAdapter(adapter: {
  macAddress?: string;
  name?: string;
  isEnabled?: boolean;
  status?: string;
  type?: string;
  description?: string;
  isVirtual?: boolean;
}): boolean {
  if (adapter.status === 'Not Present' || adapter.status === 'NotPresent') {
    return true;
  }
  if ((adapter.name || adapter.description) && isFilterOrPseudoAdapter(adapter.name || '', adapter.description)) {
    return true;
  }

  const isVirt = isVirtualAdapter(
    adapter.name || '',
    adapter.type,
    adapter.description,
    adapter.isVirtual,
    adapter.macAddress
  );
  const clean = (adapter.macAddress || '').replace(/[:-]/g, '').toLowerCase().trim();
  const isZeroOrEmptyMac = !clean || clean === '000000000000' || /^0+$/.test(clean);

  const isExplicitlyDisabled = adapter.status === 'Disabled' || adapter.isEnabled === false;

  // For active physical adapters (Ethernet / Wi-Fi), a valid non-zero 6-byte MAC address is strictly mandatory
  // to exclude obsolete ghost NIC registry remnants. However, when a physical NIC is explicitly disabled in
  // Windows, some drivers report an empty or all-zero MAC until re-enabled—so disabled NICs must be preserved.
  if (!isVirt && !isExplicitlyDisabled && isZeroOrEmptyMac) {
    return true;
  }

  return false;
}

export function formatOsVersion(rawOs?: string): string {
  if (!rawOs) return 'Windows 11';
  let os = rawOs.replace('Microsoft ', '').trim();
  // If reported as Windows 10 but has 23H2, 24H2, 25H2, or build >= 22000, correct to Windows 11
  if (os.includes('Windows 10')) {
    if (
      os.includes('23H2') ||
      os.includes('24H2') ||
      os.includes('25H2') ||
      os.includes('26H2') ||
      /build\s*2[2-9]\d{3}/i.test(os) ||
      /build\s*[3-9]\d{4}/i.test(os)
    ) {
      os = os.replace('Windows 10', 'Windows 11');
    }
  }
  return os || 'Windows 11';
}

export function isVirtualAdapter(name: string, type?: string, description?: string, isVirtualProp?: boolean, macAddress?: string): boolean {
  if (isVirtualProp === true) return true;
  if (type === 'Virtual') return true;

  // Hypervisor MAC OUI checks
  if (macAddress) {
    const cleanMac = macAddress.replace(/[:-]/g, '').toLowerCase();
    if (
      cleanMac.startsWith('00155d') || // Microsoft Hyper-V
      cleanMac.startsWith('000569') || // VMware
      cleanMac.startsWith('000c29') || // VMware
      cleanMac.startsWith('005056') || // VMware
      cleanMac.startsWith('080027') || // Oracle VirtualBox
      cleanMac.startsWith('525400') || // QEMU / KVM
      cleanMac.startsWith('00163e') || // Xen
      cleanMac.startsWith('001c42')    // Parallels
    ) {
      return true;
    }
  }

  const combined = `${name || ''} ${description || ''}`.toLowerCase();
  return (
    combined.includes('가상') ||
    combined.includes('virtual') ||
    combined.includes('vethernet') ||
    combined.includes('vswitch') ||
    combined.includes('hyper-v') ||
    combined.includes('vmware') ||
    combined.includes('vmnet') ||
    combined.includes('virtualbox') ||
    combined.includes('vbox') ||
    combined.includes('wsl') ||
    /(^|[^a-z0-9])tap(\d|[^a-z0-9]|$)/i.test(combined) ||
    combined.includes('wintun') ||
    combined.includes('tunnel') ||
    combined.includes('tailscale') ||
    combined.includes('zerotier') ||
    combined.includes('openvpn') ||
    combined.includes('wireguard') ||
    combined.includes('hamachi') ||
    combined.includes('radmin') ||
    combined.includes('anyconnect') ||
    combined.includes('cisco') ||
    combined.includes('fortinet') ||
    combined.includes('globalprotect') ||
    combined.includes('vpn') ||
    combined.includes('virtio') ||
    combined.includes('ndis virtual') ||
    /(^|[^a-z0-9])tun(\d|[^a-z0-9]|$)/i.test(combined)
  );
}

function subnetMatches(ip: string, mask: string, gw: string): boolean {
  if (!isValidIPv4(ip) || !isValidIPv4(gw) || !isValidIPv4(mask)) return false;
  try {
    const parse = (s: string) => s.trim().split('.').reduce((acc, octet) => (acc << 8) + parseInt(octet, 10), 0) >>> 0;
    const ipInt = parse(ip);
    const gwInt = parse(gw);
    const maskInt = parse(mask);
    return (ipInt & maskInt) === (gwInt & maskInt);
  } catch {
    return false;
  }
}

function isLinkLocal(ip: string): boolean {
  return ip.startsWith('169.254.');
}

export function sortAdaptersAndEnforcePrimaryIp(adapters: NetworkAdapter[]): NetworkAdapter[] {
  // 1. Enforce Primary status on DHCP-assigned or gateway-connected IPv4 addresses
  const processed = adapters.map(adapter => {
    const allIps: Array<{ ipAddress: string; subnetMask: string; skipAsSource?: boolean }> = [];
    if (adapter.ipAddress && adapter.ipAddress.trim() !== '') {
      allIps.push({ ipAddress: adapter.ipAddress.trim(), subnetMask: adapter.subnetMask || '255.255.255.0' });
    }
    if (adapter.additionalIps && Array.isArray(adapter.additionalIps)) {
      for (const sec of adapter.additionalIps) {
        if (sec.ipAddress && sec.ipAddress.trim() !== '' && !allIps.some(e => e.ipAddress === sec.ipAddress.trim())) {
          allIps.push({
            ipAddress: sec.ipAddress.trim(),
            subnetMask: sec.subnetMask || '255.255.255.0',
            skipAsSource: sec.skipAsSource
          });
        }
      }
    }

    if (allIps.length > 1) {
      allIps.sort((a, b) => {
        const aGw = subnetMatches(a.ipAddress, a.subnetMask, adapter.gateway);
        const bGw = subnetMatches(b.ipAddress, b.subnetMask, adapter.gateway);
        if (aGw && !bGw) return -1;
        if (!aGw && bGw) return 1;

        const aLink = isLinkLocal(a.ipAddress);
        const bLink = isLinkLocal(b.ipAddress);
        if (!aLink && bLink) return -1;
        if (aLink && !bLink) return 1;

        return 0;
      });

      return {
        ...adapter,
        ipAddress: allIps[0].ipAddress,
        subnetMask: allIps[0].subnetMask,
        additionalIps: allIps.slice(1).map(item => ({
          ipAddress: item.ipAddress,
          subnetMask: item.subnetMask,
          ...(item.skipAsSource !== undefined ? { skipAsSource: item.skipAsSource } : {})
        }))
      };
    }

    return adapter;
  });

  // 2. Sort adapter list so gateway-connected / DHCP-assigned active adapters appear above secondary/disconnected/virtual
  processed.sort((a, b) => {
    const aConn = a.status === 'Connected';
    const bConn = b.status === 'Connected';
    const aHasIp = !!a.ipAddress;
    const bHasIp = !!b.ipAddress;
    const aHasGw = !!a.gateway;
    const bHasGw = !!b.gateway;

    const score = (conn: boolean, ip: boolean, gw: boolean) => {
      if (conn && gw && ip) return 3;
      if (conn && ip) return 2;
      if (conn) return 1;
      return 0;
    };

    const scoreA = score(aConn, aHasIp, aHasGw);
    const scoreB = score(bConn, bHasIp, bHasGw);

    if (scoreA !== scoreB) {
      return scoreB - scoreA;
    }
    return a.name.localeCompare(b.name);
  });

  return processed;
}

export function useSystemConfig() {
  const { language, t } = useLanguage();

  const initialSnapshotRef = useRef<StartupSnapshot | null | undefined>(undefined);
  if (initialSnapshotRef.current === undefined) {
    initialSnapshotRef.current = loadStartupSnapshot();
  }
  const hasInitialCache = Boolean(initialSnapshotRef.current);

  const [systemInfo, setSystemInfo] = useState<SystemInfo>(() =>
    initialSnapshotRef.current?.systemInfo ?? {
      computerName: t('loading'),
      workgroup: t('loading'),
      osVersion: t('loading'),
      processor: t('loading'),
      ram: t('loading'),
      isAdmin: false
    }
  );
  
  const [originalSystemInfo, setOriginalSystemInfo] = useState<SystemInfo | null>(() =>
    initialSnapshotRef.current?.systemInfo ?? null
  );

  const [adaptersState, setAdaptersState] = useState<NetworkAdapter[]>(() =>
    initialSnapshotRef.current?.adapters ?? [
      {
        id: 'loading',
        name: t('loading'),
        type: 'Ethernet',
        status: 'Disconnected',
        ipAddress: '',
        subnetMask: '',
        gateway: '',
        primaryDns: '',
        secondaryDns: '',
        macAddress: '',
        isDhcp: true,
        isEnabled: true
      }
    ]
  );

  // Interactive edits must NOT reorder adapter tabs or swap primary/secondary IPs mid-keystroke.
  // Sorting/enforcing primary IP is applied strictly on load/refresh in fetchInitialData.
  const setAdapters = setAdaptersState;

  const adapters = adaptersState;

  const [originalAdapters, setOriginalAdapters] = useState<NetworkAdapter[]>(() =>
    initialSnapshotRef.current?.adapters ?? []
  );
  const originalAdaptersRef = useRef<NetworkAdapter[]>(originalAdapters);
  originalAdaptersRef.current = originalAdapters;

  const [backups, setBackups] = useState<AdapterBackupEntry[]>(() => loadAdapterBackups());
  const backupsRef = useRef<AdapterBackupEntry[]>(backups);
  backupsRef.current = backups;

  const [profiles, setProfiles] = useState<IpProfileEntry[]>(() => loadIpProfiles());
  const profilesRef = useRef<IpProfileEntry[]>(profiles);
  profilesRef.current = profiles;

  const [isLoaded, setIsLoaded] = useState<boolean>(hasInitialCache);
  const [isBackgroundSyncing, setIsBackgroundSyncing] = useState<boolean>(false);
  const [isRefreshingAdapters, setIsRefreshingAdapters] = useState<boolean>(false);
  const isRefreshingRef = useRef<boolean>(false);
  const [isFlushingDns, setIsFlushingDns] = useState<boolean>(false);
  const [isRenewingDhcp, setIsRenewingDhcp] = useState<boolean>(false);
  const [pendingComputerName, setPendingComputerName] = useState<string | null>(null);

  const isMountedRef = useRef<boolean>(true);
  const fetchGenerationRef = useRef<number>(0);
  const phase2PromiseRef = useRef<Promise<void> | null>(null);
  const adaptersRef = useRef<NetworkAdapter[]>(adaptersState);
  adaptersRef.current = adaptersState;
  const dirtyAdapterIdsRef = useRef<Set<string>>(new Set());
  const dirtySystemRef = useRef<boolean>(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const mergeRespectingDirtyEdits = useCallback(
    (incoming: NetworkAdapter[], current: NetworkAdapter[], forceOverwrite = false): NetworkAdapter[] => {
      if (forceOverwrite || dirtyAdapterIdsRef.current.size === 0) {
        return incoming;
      }
      const dirtyMap = new Map<string, NetworkAdapter>();
      for (const item of current) {
        if (dirtyAdapterIdsRef.current.has(item.id)) {
          dirtyMap.set(item.id, item);
        }
      }
      return incoming.map(item => dirtyMap.get(item.id) ?? item);
    },
    []
  );

  const fetchInitialData = useCallback(async (options?: { forceOverwrite?: boolean; awaitBackgroundSync?: boolean }) => {
    const gen = ++fetchGenerationRef.current;
    const forceOverwrite = options?.forceOverwrite === true;
    const awaitBackgroundSync = options?.awaitBackgroundSync === true;
    if (forceOverwrite) {
      dirtyAdapterIdsRef.current.clear();
      dirtySystemRef.current = false;
    }

    try {
      if (isTauriEnv()) {
        const { invoke } = await import('@tauri-apps/api/core');
        try {
          // Phase 1: Parallel Win32 Native Fast Path (<50ms)
          const [sysInfo, adapterList] = await Promise.all([
            invoke<SystemInfo>('get_system_info'),
            invoke<NetworkAdapter[]>('get_adapters')
          ]);

          if (!isMountedRef.current || fetchGenerationRef.current !== gen) return;

          const fetchedInfo: SystemInfo = {
            computerName: sysInfo.computerName || 'Unknown',
            workgroup: sysInfo.workgroup || 'WORKGROUP',
            osVersion: formatOsVersion(sysInfo.osVersion),
            processor: sysInfo.processor ? sysInfo.processor.trim() : 'Unknown',
            ram: sysInfo.ram || 'Unknown',
            isAdmin: !!sysInfo.isAdmin
          };

          setOriginalSystemInfo(fetchedInfo);
          setSystemInfo(prev => {
            if (!forceOverwrite && dirtySystemRef.current) {
              return {
                ...fetchedInfo,
                computerName: prev.computerName,
                workgroup: prev.workgroup
              };
            }
            return fetchedInfo;
          });

          const activeParsed: NetworkAdapter[] = adapterList
            .filter(adapter => !isFilterOrPseudoAdapter(adapter.name, adapter.description) && !isGhostOrInvalidAdapter(adapter))
            .map((adapter, index) => {
              const isVirt = adapter.isVirtual === true ||
                isVirtualAdapter(adapter.name, adapter.type, adapter.description, adapter.isVirtual, adapter.macAddress);
              return {
                ...adapter,
                isVirtual: isVirt,
                type: isVirt ? ('Virtual' as const) : adapter.type,
                id: adapter.id || adapter.macAddress || adapter.name || `adapter-${index}`
              };
            });

          const activeGuids = new Set(activeParsed.map(a => (a.id || '').replace(/[{}]/g, '').trim().toLowerCase()).filter(Boolean));
          const activeNames = new Set(activeParsed.map(a => a.name.toLowerCase()));

          // Temporarily preserve previously known disabled adapters until Phase 2 confirms
          const carriedDisabled = adaptersRef.current.filter(prev => {
            if (prev.id === 'loading' || prev.id === 'error') return false;
            if (prev.status !== 'Disabled' && prev.isEnabled !== false) return false;
            const prevGuid = (prev.id || '').replace(/[{}]/g, '').trim().toLowerCase();
            const prevName = (prev.name || '').toLowerCase();
            return (!prevGuid || !activeGuids.has(prevGuid)) && !activeNames.has(prevName);
          });

          const phase1Sorted = sortAdaptersAndEnforcePrimaryIp([...activeParsed, ...carriedDisabled]);
          setOriginalAdapters(phase1Sorted);
          setAdaptersState(prev => mergeRespectingDirtyEdits(phase1Sorted, prev, forceOverwrite));
          setIsLoaded(true);
          saveStartupSnapshot(fetchedInfo, phase1Sorted);

          // Phase 2: Deferred Non-Blocking Dual Query (PowerShell Get-NetAdapter + WMI Win32_NetworkAdapter + Tcpip Registry)
          setIsBackgroundSyncing(true);
          const phase2Task = (async () => {
            try {
              // Yield a frame so Phase 1 UI renders immediately before spawning PowerShell
              await new Promise(resolve => setTimeout(resolve, 16));
              if (!isMountedRef.current || fetchGenerationRef.current !== gen) return;

              const normalizeGuid = (val?: string | null) =>
                (val || '').replace(/[{}]/g, '').trim().toLowerCase();
              const normalizeMac = (val?: string | null) => {
                const hex = (val || '').replace(/[^0-9a-fA-F]/g, '').toUpperCase();
                if (hex.length !== 12 || /^0+$/.test(hex)) return '';
                return hex.match(/.{2}/g)?.join(':') || '';
              };
              const parseMultiReg = (raw: unknown): string[] => {
                if (Array.isArray(raw)) {
                  return raw.map(v => String(v || '').trim()).filter(s => s && s !== '0.0.0.0');
                }
                if (typeof raw === 'string') {
                  return raw.split(/[\r\n,;\s]+/).map(s => s.trim()).filter(s => s && s !== '0.0.0.0');
                }
                return [];
              };

              const psDualScript = `
$ErrorActionPreference = 'SilentlyContinue'
$net = @()
try {
  $net = @(Get-NetAdapter -IncludeHidden:$false -ErrorAction SilentlyContinue | ForEach-Object {
    $guid = if ($_.InterfaceGuid) { $_.InterfaceGuid.ToString() } else { '' }
    $mac = if ($_.MacAddress) { [string]$_.MacAddress } elseif ($_.PermanentAddress) { [string]$_.PermanentAddress } else { '' }
    [PSCustomObject]@{
      Name = [string]$_.Name
      Status = if ($null -ne $_.Status) { [string]$_.Status } else { '' }
      AdminStatus = if ($null -ne $_.AdminStatus) { [string]$_.AdminStatus } else { '' }
      MacAddress = $mac
      PermanentAddress = if ($null -ne $_.PermanentAddress) { [string]$_.PermanentAddress } else { '' }
      Virtual = [bool]$_.Virtual
      InterfaceDescription = if ($null -ne $_.InterfaceDescription) { [string]$_.InterfaceDescription } else { '' }
      InterfaceGuid = $guid
    }
  })
} catch {}

$wmi = @()
try {
  $wmiRaw = Get-CimInstance -ClassName Win32_NetworkAdapter -ErrorAction SilentlyContinue
  if (-not $wmiRaw) {
    $wmiRaw = Get-WmiObject -Class Win32_NetworkAdapter -ErrorAction SilentlyContinue
  }
  $wmi = @($wmiRaw | Where-Object { $_.NetConnectionID } | ForEach-Object {
    [PSCustomObject]@{
      NetConnectionID = [string]$_.NetConnectionID
      Name = [string]$_.Name
      Description = [string]$_.Description
      MACAddress = [string]$_.MACAddress
      GUID = [string]$_.GUID
      NetEnabled = $_.NetEnabled
      ConfigManagerErrorCode = if ($null -ne $_.ConfigManagerErrorCode) { [int]$_.ConfigManagerErrorCode } else { -1 }
      PhysicalAdapter = $_.PhysicalAdapter
    }
  })
} catch {}

$regConfigs = @{}
try {
  $seenGuids = @{}
  foreach ($n in $net) {
    $st = ([string]$n.Status).ToLowerInvariant()
    $ad = ([string]$n.AdminStatus).ToLowerInvariant()
    if ($n.InterfaceGuid -and (($st -eq 'disabled') -or ($ad -eq 'down') -or ($ad -eq '2'))) {
      $g = ($n.InterfaceGuid -replace '[{}]', '').ToLowerInvariant()
      if ($g) { $seenGuids[$g] = $true }
    }
  }
  foreach ($w in $wmi) {
    if ($w.GUID -and ($w.ConfigManagerErrorCode -eq 22)) {
      $g = ($w.GUID -replace '[{}]', '').ToLowerInvariant()
      if ($g) { $seenGuids[$g] = $true }
    }
  }
  foreach ($g in $seenGuids.Keys) {
    $regPath = "HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces\\{$g}"
    if (Test-Path $regPath) {
      $props = Get-ItemProperty -Path $regPath -ErrorAction SilentlyContinue
      if ($props) {
        $regConfigs[$g] = [PSCustomObject]@{
          EnableDHCP = if ($null -ne $props.EnableDHCP) { [int]$props.EnableDHCP } else { 1 }
          IPAddress = $props.IPAddress
          SubnetMask = $props.SubnetMask
          DefaultGateway = $props.DefaultGateway
          NameServer = [string]$props.NameServer
        }
      }
    }
  }
} catch {}

$ipv6Map = @{}
try {
  Get-NetAdapterBinding -ComponentID 'ms_tcpip6' -IncludeHidden:$false -ErrorAction SilentlyContinue | ForEach-Object {
    if ($_.Name) {
      $ipv6Map[$_.Name.ToLowerInvariant()] = [bool]$_.Enabled
    }
  }
} catch {}

$skipAsSourceMap = @{}
try {
  Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | ForEach-Object {
    if ($_.IPAddress -and $_.InterfaceAlias) {
      $aKey = ([string]$_.InterfaceAlias).Trim().ToLowerInvariant()
      $ipKey = ([string]$_.IPAddress).Trim()
      $skipAsSourceMap["$aKey|$ipKey"] = [bool]$_.SkipAsSource
    }
  }
} catch {}

[PSCustomObject]@{
  net = $net
  wmi = $wmi
  reg = $regConfigs
  ipv6 = $ipv6Map
  skipAsSource = $skipAsSourceMap
} | ConvertTo-Json -Depth 5 -Compress
`;

              const psPresent = await executePowerShell(psDualScript, false);

              if (!isMountedRef.current || fetchGenerationRef.current !== gen) return;

              type DualRecord = {
                id?: string;
                guidNorm: string;
                name: string;
                macAddress: string;
                isVirtual?: boolean;
                description?: string;
                isDisabled: boolean;
                isConnected?: boolean;
                savedReg?: {
                  isDhcp: boolean;
                  ipAddress: string;
                  subnetMask: string;
                  gateway: string;
                  primaryDns: string;
                  secondaryDns: string;
                  additionalIps: Array<{ ipAddress: string; subnetMask: string; skipAsSource?: boolean }>;
                };
              };

              const virtualNetNames = new Set<string>();
              const dualRecords = new Map<string, DualRecord>();
              const ipv6StatusByName = new Map<string, boolean>();
              const skipAsSourceMap = new Map<string, boolean>();

              const parseSavedReg = (regObj: any): DualRecord['savedReg'] | undefined => {
                if (!regObj || typeof regObj !== 'object') return undefined;
                const isDhcp = Number(regObj.EnableDHCP ?? 1) !== 0;
                const nsTokens = parseMultiReg(regObj.NameServer);
                const primaryDns = nsTokens[0] || '';
                const secondaryDns = (nsTokens[1] && nsTokens[1] !== primaryDns) ? nsTokens[1] : '';
                if (isDhcp) {
                  return {
                    isDhcp: true,
                    ipAddress: '',
                    subnetMask: '',
                    gateway: '',
                    primaryDns,
                    secondaryDns,
                    additionalIps: []
                  };
                }
                const ips = parseMultiReg(regObj.IPAddress);
                const masks = parseMultiReg(regObj.SubnetMask);
                const gws = parseMultiReg(regObj.DefaultGateway);
                const ipAddress = ips[0] || '';
                const subnetMask = ipAddress ? (masks[0] || '255.255.255.0') : '';
                const gateway = gws[0] || '';
                const additionalIps: Array<{ ipAddress: string; subnetMask: string; skipAsSource?: boolean }> = [];
                for (let i = 1; i < ips.length; i++) {
                  if (ips[i] !== ipAddress && !additionalIps.some(s => s.ipAddress === ips[i])) {
                    additionalIps.push({
                      ipAddress: ips[i],
                      subnetMask: masks[i] || subnetMask || '255.255.255.0',
                      skipAsSource: true
                    });
                  }
                }
                return {
                  isDhcp: false,
                  ipAddress,
                  subnetMask,
                  gateway,
                  primaryDns,
                  secondaryDns,
                  additionalIps
                };
              };

              if (psPresent.stdout) {
                const trimmed = psPresent.stdout.trim();
                const jsonStart = trimmed.indexOf('{');
                const jsonPayload = jsonStart >= 0 ? trimmed.slice(jsonStart) : '';
                if (jsonPayload) {
                  const payload = JSON.parse(jsonPayload);
                  const regMap: Record<string, any> = (payload.reg && typeof payload.reg === 'object') ? payload.reg : {};
                  if (payload.ipv6 && typeof payload.ipv6 === 'object') {
                    for (const [k, v] of Object.entries(payload.ipv6)) {
                      if (typeof v === 'boolean') {
                        ipv6StatusByName.set(k.trim().toLowerCase(), v);
                      }
                    }
                  }
                  if (payload.skipAsSource && typeof payload.skipAsSource === 'object') {
                    for (const [k, v] of Object.entries(payload.skipAsSource)) {
                      if (typeof v === 'boolean') {
                        skipAsSourceMap.set(k.trim().toLowerCase(), v);
                      }
                    }
                  }
                  const netList: any[] = Array.isArray(payload.net) ? payload.net : (payload.net?.Name ? [payload.net] : []);
                  const wmiList: any[] = Array.isArray(payload.wmi) ? payload.wmi : (payload.wmi?.NetConnectionID ? [payload.wmi] : []);

                  for (const item of netList) {
                    if (!item?.Name) continue;
                    const nameStr = String(item.Name).trim();
                    const nLower = nameStr.toLowerCase();
                    const macNorm = normalizeMac(item.MacAddress) || normalizeMac(item.PermanentAddress);
                    const isItemVirt = item.Virtual === true || isVirtualAdapter(nameStr, undefined, item.InterfaceDescription, item.Virtual, macNorm);
                    if (isItemVirt) {
                      virtualNetNames.add(nLower);
                    }
                    const statusLower = String(item.Status || '').trim().toLowerCase();
                    const adminLower = String(item.AdminStatus || '').trim().toLowerCase();
                    const isDisabled =
                      statusLower === 'disabled' ||
                      adminLower === 'down' ||
                      adminLower === '2';
                    const isConnected = statusLower === 'up';
                    const guidNorm = normalizeGuid(item.InterfaceGuid);
                    const key = guidNorm || nLower;
                    dualRecords.set(key, {
                      id: item.InterfaceGuid ? String(item.InterfaceGuid).trim() : undefined,
                      guidNorm,
                      name: nameStr,
                      macAddress: macNorm,
                      isVirtual: isItemVirt,
                      description: item.InterfaceDescription ? String(item.InterfaceDescription).trim() : undefined,
                      isDisabled,
                      isConnected,
                      savedReg: guidNorm ? parseSavedReg(regMap[guidNorm]) : undefined
                    });
                  }

                  for (const w of wmiList) {
                    if (!w?.NetConnectionID) continue;
                    const nameStr = String(w.NetConnectionID).trim();
                    const nLower = nameStr.toLowerCase();
                    const guidNorm = normalizeGuid(w.GUID);
                    const macNorm = normalizeMac(w.MACAddress);
                    const descStr = String(w.Description || w.Name || '').trim();
                    const isWmiDisabled = Number(w.ConfigManagerErrorCode) === 22;
                    const isItemVirt = isVirtualAdapter(nameStr, undefined, descStr, undefined, macNorm);
                    if (isItemVirt) {
                      virtualNetNames.add(nLower);
                    }

                    // Find matching record from Get-NetAdapter by GUID or Name
                    let existing: DualRecord | undefined = guidNorm ? dualRecords.get(guidNorm) : undefined;
                    if (!existing) {
                      for (const rec of dualRecords.values()) {
                        if (rec.name.toLowerCase() === nLower) {
                          existing = rec;
                          break;
                        }
                      }
                    }

                    if (existing) {
                      if (!existing.macAddress && macNorm) existing.macAddress = macNorm;
                      if (!existing.description && descStr) existing.description = descStr;
                      if (!existing.id && w.GUID) existing.id = String(w.GUID).trim();
                      if (!existing.guidNorm && guidNorm) existing.guidNorm = guidNorm;
                      if (isWmiDisabled) existing.isDisabled = true;
                      if (!existing.savedReg && guidNorm && regMap[guidNorm]) {
                        existing.savedReg = parseSavedReg(regMap[guidNorm]);
                      }
                    } else if (isWmiDisabled) {
                      const key = guidNorm || nLower;
                      dualRecords.set(key, {
                        id: w.GUID ? String(w.GUID).trim() : undefined,
                        guidNorm,
                        name: nameStr,
                        macAddress: macNorm,
                        isVirtual: isItemVirt,
                        description: descStr,
                        isDisabled: true,
                        savedReg: guidNorm ? parseSavedReg(regMap[guidNorm]) : undefined
                      });
                    }
                  }
                }
              }

              const findMatchingDual = (adapter: NetworkAdapter): DualRecord | undefined => {
                const aGuid = normalizeGuid(adapter.id);
                const aName = (adapter.name || '').trim().toLowerCase();
                const aMac = normalizeMac(adapter.macAddress);
                // 1. Exact GUID match (unambiguous even when virtual/bridged adapters share MACs)
                if (aGuid) {
                  for (const rec of dualRecords.values()) {
                    if (rec.guidNorm && aGuid === rec.guidNorm) return rec;
                  }
                }
                // 2. Exact adapter Name match (only if GUIDs do not conflict)
                if (aName) {
                  for (const rec of dualRecords.values()) {
                    if (rec.name.toLowerCase() === aName && (!aGuid || !rec.guidNorm || aGuid === rec.guidNorm)) {
                      return rec;
                    }
                  }
                }
                // 3. MAC fallback only when neither side has a GUID and names do not conflict
                if (aMac && !aGuid) {
                  for (const rec of dualRecords.values()) {
                    if (!rec.guidNorm && rec.macAddress && aMac === rec.macAddress && (!aName || rec.name.toLowerCase() === aName)) {
                      return rec;
                    }
                  }
                }
                return undefined;
              };

              const enrichedActive: NetworkAdapter[] = activeParsed.map(adapter => {
                const matchedDual = findMatchingDual(adapter);
                const isVirt = adapter.isVirtual === true || virtualNetNames.has(adapter.name.toLowerCase()) || matchedDual?.isVirtual === true;
                // Phase 2 Get-NetAdapter / WMI is authoritative when present so false Phase 1 Disabled flags get corrected
                const resolvedDisabled = matchedDual
                  ? matchedDual.isDisabled
                  : (adapter.status === 'Disabled' || adapter.isEnabled === false);
                const resolvedMac = adapter.macAddress || matchedDual?.macAddress || '';
                const resolvedDescription = (adapter.description || '').trim() || (matchedDual?.description || '').trim();

                const resolvedIpv6 = ipv6StatusByName.has(adapter.name.toLowerCase())
                  ? ipv6StatusByName.get(adapter.name.toLowerCase())!
                  : (adapter.ipv6Enabled ?? true);

                let next: NetworkAdapter = {
                  ...adapter,
                  isVirtual: isVirt,
                  type: isVirt ? ('Virtual' as const) : adapter.type,
                  macAddress: resolvedMac,
                  description: resolvedDescription,
                  ipv6Enabled: resolvedIpv6
                };

                if (resolvedDisabled) {
                  next = {
                    ...next,
                    status: 'Disabled',
                    isEnabled: false
                  };
                  if (matchedDual?.savedReg && !next.ipAddress && !next.primaryDns) {
                    next = {
                      ...next,
                      isDhcp: matchedDual.savedReg.isDhcp,
                      ipAddress: matchedDual.savedReg.ipAddress,
                      subnetMask: matchedDual.savedReg.subnetMask,
                      gateway: matchedDual.savedReg.gateway,
                      primaryDns: matchedDual.savedReg.primaryDns,
                      secondaryDns: matchedDual.savedReg.secondaryDns,
                      additionalIps: matchedDual.savedReg.additionalIps
                    };
                  }
                } else if (next.status === 'Disabled' || next.isEnabled === false) {
                  next = {
                    ...next,
                    isEnabled: true,
                    status: matchedDual?.isConnected ? 'Connected' : (next.ipAddress ? 'Connected' : 'Disconnected')
                  };
                }

                return next;
              });

              const enrichedGuids = new Set(enrichedActive.map(a => normalizeGuid(a.id)).filter(Boolean));
              const enrichedNames = new Set(enrichedActive.map(a => a.name.toLowerCase()));
              const enrichedMacs = new Set(enrichedActive.map(a => normalizeMac(a.macAddress)).filter(Boolean));
              const merged = [...enrichedActive];

              for (const dis of dualRecords.values()) {
                if (!dis.isDisabled) continue;
                const disGuid = dis.guidNorm;
                const disNameLower = dis.name.toLowerCase();
                const disMac = normalizeMac(dis.macAddress);
                const alreadyExists =
                  (disGuid && enrichedGuids.has(disGuid)) ||
                  enrichedNames.has(disNameLower) ||
                  (!disGuid && disMac && enrichedMacs.has(disMac));

                const candidate: NetworkAdapter = {
                  id: dis.id || disMac || dis.name,
                  name: dis.name,
                  type: (dis.isVirtual ?? isVirtualAdapter(dis.name, 'Ethernet', dis.description, undefined, disMac))
                    ? 'Virtual'
                    : (isWifiAdapter(dis.name, dis.description) ? 'Wi-Fi' : 'Ethernet'),
                  status: 'Disabled',
                  ipAddress: dis.savedReg?.ipAddress || '',
                  subnetMask: dis.savedReg?.subnetMask || '',
                  gateway: dis.savedReg?.gateway || '',
                  primaryDns: dis.savedReg?.primaryDns || '',
                  secondaryDns: dis.savedReg?.secondaryDns || '',
                  macAddress: disMac,
                  isDhcp: dis.savedReg ? dis.savedReg.isDhcp : true,
                  isEnabled: false,
                  ipv6Enabled: ipv6StatusByName.has(disNameLower) ? ipv6StatusByName.get(disNameLower)! : true,
                  isVirtual: dis.isVirtual ?? isVirtualAdapter(dis.name, 'Ethernet', dis.description, undefined, disMac),
                  description: dis.description,
                  additionalIps: dis.savedReg?.additionalIps || []
                };

                if (
                  !alreadyExists &&
                  !isFilterOrPseudoAdapter(dis.name, dis.description) &&
                  !isGhostOrInvalidAdapter(candidate)
                ) {
                  merged.push(candidate);
                  if (disGuid) enrichedGuids.add(disGuid);
                  enrichedNames.add(disNameLower);
                  if (disMac) enrichedMacs.add(disMac);
                }
              }

              const sortedMerged = sortAdaptersAndEnforcePrimaryIp(merged).map(adapter => {
                if (!adapter.additionalIps || adapter.additionalIps.length === 0) return adapter;
                const aNameKey = (adapter.name || '').trim().toLowerCase();
                return {
                  ...adapter,
                  additionalIps: adapter.additionalIps.map(sec => {
                    const ipKey = (sec.ipAddress || '').trim();
                    const osSkip = skipAsSourceMap.get(`${aNameKey}|${ipKey}`);
                    return {
                      ...sec,
                      skipAsSource: osSkip !== undefined ? osSkip : (sec.skipAsSource ?? true)
                    };
                  })
                };
              });
              if (!isMountedRef.current || fetchGenerationRef.current !== gen) return;

              setOriginalAdapters(sortedMerged);
              setAdaptersState(prev => mergeRespectingDirtyEdits(sortedMerged, prev, forceOverwrite));
              saveStartupSnapshot(fetchedInfo, sortedMerged);
            } catch (e) {
              console.warn('Could not enrich NetAdapters via deferred PowerShell:', e);
            } finally {
              if (isMountedRef.current && fetchGenerationRef.current === gen) {
                setIsBackgroundSyncing(false);
              }
              if (phase2PromiseRef.current === phase2Task) {
                phase2PromiseRef.current = null;
              }
            }
          })();
          phase2PromiseRef.current = phase2Task;
          if (awaitBackgroundSync) {
            await phase2Task;
          }
        } catch (err: any) {
          console.error('Native API Error:', err);
          if (!isMountedRef.current || fetchGenerationRef.current !== gen) return;
          setSystemInfo(prev => ({ ...prev, computerName: 'Error', osVersion: String(err).substring(0, 50) }));
          setAdapters([{
            id: 'error',
            name: 'Error: ' + String(err).substring(0, 50),
            type: 'Ethernet',
            status: 'Disconnected',
            ipAddress: '',
            subnetMask: '',
            gateway: '',
            primaryDns: '',
            secondaryDns: '',
            macAddress: '',
            isDhcp: true,
            isEnabled: false
          }]);
          setOriginalAdapters([]);
          setIsLoaded(true);
        }
      } else {
        // Web Preview Mock
        const mockInfo: SystemInfo = {
          computerName: 'WEB-PREVIEW-PC',
          workgroup: 'WORKGROUP',
          osVersion: 'Windows 11 Pro (Web Preview)',
          processor: 'Intel(R) Core(TM) i9-14900K',
          ram: '32 GB',
          isAdmin: true
        };
        setSystemInfo(mockInfo);
        setOriginalSystemInfo(mockInfo);

        const mockAdapters: NetworkAdapter[] = [
          {
            id: 'mock-eth-1',
            name: 'Ethernet',
            type: 'Ethernet',
            status: 'Connected',
            isEnabled: true,
            ipv6Enabled: true,
            isVirtual: false,
            description: 'Realtek PCIe GbE Family Controller',
            ipAddress: '192.168.1.100',
            subnetMask: '255.255.255.0',
            gateway: '192.168.1.1',
            primaryDns: '8.8.8.8',
            secondaryDns: '8.8.4.4',
            macAddress: '00:1A:2B:3C:4D:5E',
            isDhcp: false,
            additionalIps: [
              { ipAddress: '192.168.2.100', subnetMask: '255.255.255.0', skipAsSource: true }
            ]
          },
          {
            id: 'mock-wifi-1',
            name: 'Wi-Fi',
            type: 'Wi-Fi',
            status: 'Disconnected',
            isEnabled: true,
            ipv6Enabled: true,
            isVirtual: false,
            description: 'Intel(R) Wi-Fi 6E AX211 160MHz',
            ipAddress: '',
            subnetMask: '',
            gateway: '',
            primaryDns: '',
            secondaryDns: '',
            macAddress: 'A1:B2:C3:D4:E5:F6',
            isDhcp: true,
            additionalIps: []
          },
          {
            id: 'mock-eth-2',
            name: 'Ethernet 2',
            type: 'Ethernet',
            status: 'Disabled',
            isEnabled: false,
            ipv6Enabled: false,
            isVirtual: false,
            description: 'Intel(R) Ethernet Connection (17) I219-V',
            ipAddress: '10.10.10.50',
            subnetMask: '255.255.255.0',
            gateway: '10.10.10.1',
            primaryDns: '168.126.63.1',
            secondaryDns: '168.126.63.2',
            macAddress: '00:1A:2B:99:88:77',
            isDhcp: false,
            additionalIps: [
              { ipAddress: '10.10.20.50', subnetMask: '255.255.255.0', skipAsSource: true }
            ]
          },
          {
            id: 'mock-veth-1',
            name: 'vEthernet (WSL)',
            type: 'Virtual',
            status: 'Connected',
            isEnabled: true,
            ipv6Enabled: true,
            isVirtual: true,
            description: 'Hyper-V Virtual Ethernet Adapter',
            ipAddress: '172.28.16.1',
            subnetMask: '255.255.240.0',
            gateway: '',
            primaryDns: '',
            secondaryDns: '',
            macAddress: '00:15:5D:8A:2B:3C',
            isDhcp: true,
            additionalIps: []
          }
        ];
        const sortedMock = sortAdaptersAndEnforcePrimaryIp(mockAdapters);
        setAdaptersState(sortedMock);
        setOriginalAdapters(sortedMock);
        setIsLoaded(true);
        saveStartupSnapshot(mockInfo, sortedMock);
      }
    } catch (error: any) {
      console.error('Failed to fetch initial data:', error);
      if (isMountedRef.current) {
        setSystemInfo(prev => ({ ...prev, computerName: 'Exception' }));
        setIsLoaded(true);
      }
    }
  }, [mergeRespectingDirtyEdits]);

  useEffect(() => {
    fetchInitialData().finally(() => {
      if (isMountedRef.current) {
        setIsLoaded(true);
      }
    });
  }, [fetchInitialData]);

  const [isSaving, setIsSaving] = useState(false);
  const isSavingRef = useRef(false);
  const [toast, setToast] = useState<{show: boolean, message: string, type: 'success' | 'error' | 'info'}>({
    show: false,
    message: '',
    type: 'success'
  });

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    if (!isMountedRef.current) return;
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast({ show: true, message, type });
    toastTimerRef.current = setTimeout(() => {
      if (isMountedRef.current) {
        setToast(prev => ({ ...prev, show: false }));
      }
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const appendBackup = useCallback((adapter: NetworkAdapter, reason: 'auto' | 'manual'): boolean => {
    if (!adapter || adapter.id === 'loading' || adapter.id === 'error') return false;
    const prev = backupsRef.current;
    const latestSameAdapter = prev.find(
      b => b.adapterId === adapter.id || b.adapterName.toLowerCase() === adapter.name.toLowerCase()
    );
    if (reason === 'auto' && latestSameAdapter && areAdapterConfigsEqual(latestSameAdapter.config, adapter)) {
      return false;
    }
    const entry: AdapterBackupEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: Date.now(),
      adapterId: adapter.id,
      adapterName: adapter.name,
      reason,
      config: cloneAdapter(adapter)
    };
    const next = [entry, ...prev].slice(0, MAX_ADAPTER_BACKUPS);
    backupsRef.current = next;
    setBackups(next);
    persistAdapterBackups(next);
    return true;
  }, []);

  const createManualBackup = useCallback((adapterId: string) => {
    const adapter =
      originalAdaptersRef.current.find(a => a.id === adapterId) ||
      adaptersRef.current.find(a => a.id === adapterId);
    if (!adapter) return;
    if (appendBackup(adapter, 'manual')) {
      showToast(t('backupCreatedToast').replace('{name}', adapter.name), 'success');
    }
  }, [appendBackup, showToast, t]);

  const deleteBackup = useCallback((backupId: string) => {
    const next = backupsRef.current.filter(b => b.id !== backupId);
    backupsRef.current = next;
    setBackups(next);
    persistAdapterBackups(next);
    showToast(t('backupDeletedToast'), 'info');
  }, [showToast, t]);

  const clearBackups = useCallback(() => {
    backupsRef.current = [];
    setBackups([]);
    persistAdapterBackups([]);
    showToast(t('backupClearedToast'), 'info');
  }, [showToast, t]);

  const saveProfile = useCallback((input: {
    id?: string;
    name: string;
    note?: string;
    preferredAdapterName?: string;
    config: IpProfileConfig;
  }): IpProfileEntry | null => {
    const trimmedName = (input.name || '').trim();
    if (!trimmedName) {
      showToast(t('profileNameRequiredToast'), 'error');
      return null;
    }
    const errKey = validateIpProfileConfig(input.config);
    if (errKey) {
      showToast(t(errKey), 'error');
      return null;
    }
    const normalizedConfig = toProfileConfig(input.config);

    const now = Date.now();
    const existing = input.id ? profilesRef.current.find(p => p.id === input.id) : undefined;
    const hasDuplicateName = profilesRef.current.some(
      p => p.name.toLowerCase() === trimmedName.toLowerCase() && p.id !== existing?.id
    );
    if (hasDuplicateName) {
      showToast(t('profileDuplicateNameToast'), 'error');
      return null;
    }

    if (!existing && profilesRef.current.length >= MAX_IP_PROFILES) {
      showToast(t('profileLimitReachedToast').replace('{max}', String(MAX_IP_PROFILES)), 'error');
      return null;
    }

    let savedEntry: IpProfileEntry;
    let next: IpProfileEntry[];

    if (existing) {
      savedEntry = {
        ...existing,
        name: trimmedName,
        note: (input.note || '').trim() || undefined,
        preferredAdapterName: (input.preferredAdapterName || existing.preferredAdapterName || '').trim() || undefined,
        updatedAt: now,
        config: normalizedConfig
      };
      next = profilesRef.current.map(p => (p.id === existing.id ? savedEntry : p));
    } else {
      savedEntry = {
        id: `prof-${now}-${Math.random().toString(36).slice(2, 8)}`,
        name: trimmedName,
        note: (input.note || '').trim() || undefined,
        preferredAdapterName: (input.preferredAdapterName || '').trim() || undefined,
        createdAt: now,
        updatedAt: now,
        config: normalizedConfig
      };
      next = [savedEntry, ...profilesRef.current];
    }

    profilesRef.current = next;
    setProfiles(next);
    persistIpProfiles(next);
    showToast(t('profileSavedToast').replace('{name}', trimmedName), 'success');
    return savedEntry;
  }, [showToast, t]);

  const createProfileFromAdapter = useCallback((adapterId: string, name: string, note?: string): IpProfileEntry | null => {
    const adapter =
      adaptersRef.current.find(a => a.id === adapterId) ||
      originalAdaptersRef.current.find(a => a.id === adapterId);
    if (!adapter || adapter.id === 'loading' || adapter.id === 'error') return null;
    return saveProfile({
      name,
      note,
      preferredAdapterName: adapter.name,
      config: toProfileConfig(adapter)
    });
  }, [saveProfile]);

  const deleteProfile = useCallback((profileId: string) => {
    const next = profilesRef.current.filter(p => p.id !== profileId);
    profilesRef.current = next;
    setProfiles(next);
    persistIpProfiles(next);
    showToast(t('profileDeletedToast'), 'info');
  }, [showToast, t]);

  const exportProfilesJson = useCallback((): string => {
    return JSON.stringify(
      {
        format: 'ipname2-ip-profiles',
        schemaVersion: 1,
        exportedAt: new Date().toISOString(),
        profiles: profilesRef.current
      },
      null,
      2
    );
  }, []);

  const importProfilesJson = useCallback((jsonText: string): { added: number; updated: number; skipped: number } | null => {
    try {
      const parsed = JSON.parse(jsonText);
      const rawList = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object' && Array.isArray(parsed.profiles)
        ? parsed.profiles
        : null;
      if (!rawList) {
        showToast(t('profileImportInvalidToast'), 'error');
        return null;
      }

      let added = 0;
      let updated = 0;
      let skipped = 0;
      const working = [...profilesRef.current];
      const now = Date.now();

      for (let i = 0; i < rawList.length; i++) {
        const rawItem = rawList[i];
        if (!rawItem || typeof rawItem !== 'object' || typeof rawItem.name !== 'string' || !rawItem.config || typeof rawItem.config !== 'object') {
          skipped++;
          continue;
        }
        const trimmedName = rawItem.name.trim();
        if (!trimmedName) {
          skipped++;
          continue;
        }
        if (validateIpProfileConfig(rawItem.config)) {
          skipped++;
          continue;
        }
        const normalizedCfg = toProfileConfig(rawItem.config);

        const existingIndex = working.findIndex(p => p.name.toLowerCase() === trimmedName.toLowerCase());
        const note = typeof rawItem.note === 'string' && rawItem.note.trim() ? rawItem.note.trim() : undefined;
        const preferredAdapterName =
          typeof rawItem.preferredAdapterName === 'string' && rawItem.preferredAdapterName.trim()
            ? rawItem.preferredAdapterName.trim()
            : undefined;

        if (existingIndex >= 0) {
          const prevProfile = working[existingIndex];
          const hasNote = Object.prototype.hasOwnProperty.call(rawItem, 'note');
          const hasPreferred = Object.prototype.hasOwnProperty.call(rawItem, 'preferredAdapterName');
          working[existingIndex] = {
            ...prevProfile,
            name: trimmedName,
            note: hasNote ? note : prevProfile.note,
            preferredAdapterName: hasPreferred ? preferredAdapterName : prevProfile.preferredAdapterName,
            updatedAt: now,
            config: normalizedCfg
          };
          updated++;
        } else if (working.length < MAX_IP_PROFILES) {
          working.unshift({
            id: `prof-${now}-${i}-${Math.random().toString(36).slice(2, 7)}`,
            name: trimmedName,
            note,
            preferredAdapterName,
            createdAt: typeof rawItem.createdAt === 'number' ? rawItem.createdAt : now,
            updatedAt: now,
            config: normalizedCfg
          });
          added++;
        } else {
          skipped++;
        }
      }

      if (added === 0 && updated === 0) {
        showToast(
          skipped > 0 && working.length >= MAX_IP_PROFILES
            ? t('profileLimitReachedToast').replace('{max}', String(MAX_IP_PROFILES))
            : t('profileImportEmptyToast'),
          'info'
        );
        return { added, updated, skipped };
      }

      profilesRef.current = working;
      setProfiles(working);
      persistIpProfiles(working);
      showToast(
        skipped > 0
          ? t('profileImportSuccessSkippedToast')
              .replace('{added}', String(added))
              .replace('{updated}', String(updated))
              .replace('{skipped}', String(skipped))
          : t('profileImportSuccessToast')
              .replace('{added}', String(added))
              .replace('{updated}', String(updated)),
        'success'
      );
      return { added, updated, skipped };
    } catch {
      showToast(t('profileImportInvalidToast'), 'error');
      return null;
    }
  }, [showToast, t]);

  const refreshAdapters = useCallback(async (showFeedback = true) => {
    if (isRefreshingRef.current || isSavingRef.current) return;
    isRefreshingRef.current = true;
    setIsRefreshingAdapters(true);
    try {
      if (isTauriEnv()) {
        await fetchInitialData({ forceOverwrite: false, awaitBackgroundSync: true });
      } else {
        await new Promise(resolve => setTimeout(resolve, 250));
        if (!isMountedRef.current) return;
        const resorted = sortAdaptersAndEnforcePrimaryIp(
          originalAdaptersRef.current.length > 0 ? originalAdaptersRef.current : adaptersRef.current
        );
        setOriginalAdapters(resorted);
        setAdaptersState(prev => mergeRespectingDirtyEdits(resorted, prev, false));
      }
      if (isMountedRef.current && showFeedback) {
        showToast(t('adaptersRefreshedToast'), 'success');
      }
    } catch (error) {
      console.error('Failed to refresh adapters:', error);
      if (isMountedRef.current && showFeedback) {
        showToast(t('adaptersRefreshErrorToast'), 'error');
      }
    } finally {
      isRefreshingRef.current = false;
      if (isMountedRef.current) {
        setIsRefreshingAdapters(false);
      }
    }
  }, [fetchInitialData, mergeRespectingDirtyEdits, showToast, t]);

  const saveSystemInfo = useCallback(async () => {
    if (isSavingRef.current) return;
    isSavingRef.current = true;
    setIsSaving(true);
    try {
      let script = '';
      let requiresRestart = false;

      const comments = getScriptComments(language);

      let nameChanged = false;
      if (originalSystemInfo) {
        const trimmedName = (systemInfo.computerName || '').trim();
        const origName = (originalSystemInfo.computerName || '').trim();
        const trimmedWorkgroup = (systemInfo.workgroup || '').trim();
        const origWorkgroup = (originalSystemInfo.workgroup || '').trim();
        const isNameModified = trimmedName !== origName;

        if (trimmedName.length === 0 || (isNameModified && trimmedName.length > 15)) {
          showToast(t('invalidComputerNameLength'), 'error');
          return;
        }
        if (isNameModified) {
          if (/[\\/:\*\?"<>\|+=;,\s]/.test(trimmedName)) {
            showToast(t('invalidComputerName'), 'error');
            return;
          }
          if (/^[-.]|[-.]$/.test(trimmedName)) {
            showToast(t('invalidComputerNameEdge'), 'error');
            return;
          }
        }

        if (trimmedWorkgroup !== origWorkgroup) {
          if (
            trimmedWorkgroup.length === 0 ||
            trimmedWorkgroup.length > 15 ||
            /[\\/:\*\?"<>\|+=;,\s]/.test(trimmedWorkgroup) ||
            /^[-.]|[-.]$/.test(trimmedWorkgroup)
          ) {
            showToast(t('invalidWorkgroup'), 'error');
            return;
          }
          script += `${comments.workgroupCmd}\nAdd-Computer -WorkgroupName "${escapePsDoubleQuoted(trimmedWorkgroup)}" -Force\n`;
          requiresRestart = true;
        }

        if (isNameModified) {
          script += `${comments.renameCmd}\nRename-Computer -NewName "${escapePsDoubleQuoted(trimmedName)}" -Force\n`;
          requiresRestart = true;
          nameChanged = true;
        }
      }

      if (!script) {
        showToast(t('saveSuccess'), 'success');
        return;
      }

      const wrappedScript = `
        $ErrorActionPreference = 'Stop';
        try {
          & {
            ${comments.sysHeader}
            ${script}
          } 2>&1 | Out-Null
          exit 0
        } catch {
          Write-Error $_
          exit 1
        }
      `;

      if (isTauriEnv()) {
        const response = await executePowerShell(wrappedScript, !systemInfo.isAdmin);
        if (!isMountedRef.current) return;

        if (response.code !== 0) {
          console.error("PowerShell Error:", response.code, response.stderr || response.stdout);
          showToast(t('applyError'), 'error');
        } else {
          dirtySystemRef.current = false;
          if (requiresRestart) {
            if (nameChanged) {
              setPendingComputerName(systemInfo.computerName.trim());
            }
            showToast(`${t('saveSuccess')} ${t('restartRequired')}`, 'success');
          } else {
            showToast(t('saveSuccess'), 'success');
          }
          await fetchInitialData();
        }
      } else {
        // Web Preview Mock
        console.log("Mock saveSystemInfo executed with script:", wrappedScript);
        dirtySystemRef.current = false;
        const nextInfo = {
          ...systemInfo,
          computerName: (systemInfo.computerName || '').trim(),
          workgroup: (systemInfo.workgroup || '').trim()
        };
        setSystemInfo(nextInfo);
        setOriginalSystemInfo(nextInfo);
        saveStartupSnapshot(nextInfo, adaptersRef.current);
        if (requiresRestart) {
          if (nameChanged) {
            setPendingComputerName(systemInfo.computerName.trim());
          }
          showToast(`${t('saveSuccess')} ${t('restartRequired')}`, 'success');
        } else {
          showToast(t('saveSuccess'), 'success');
        }
      }
    } catch (error) {
      console.error("Failed to save system info:", error);
      if (isMountedRef.current) {
        showToast(t('applyError'), 'error');
      }
    } finally {
      isSavingRef.current = false;
      if (isMountedRef.current) {
        setIsSaving(false);
      }
    }
  }, [systemInfo, originalSystemInfo, fetchInitialData, language, t, showToast]);

  const saveNetworkConfig = useCallback(async (selectedAdapterId: string) => {
    if (isSavingRef.current) return;
    isSavingRef.current = true;
    setIsSaving(true);
    try {
      let script = '';

      const comments = getScriptComments(language);

      const adapter = adaptersRef.current.find(a => a.id === selectedAdapterId);
      const originalAdapter = originalAdaptersRef.current.find(a => a.id === selectedAdapterId);
      
      if (adapter) {
        const safeAdapterName = escapePsDoubleQuoted(adapter.name);

        // Handle Enable/Disable
        if (originalAdapter && adapter.isEnabled !== originalAdapter.isEnabled) {
          if (adapter.isEnabled) {
            script += `${comments.enableCmd}\nEnable-NetAdapter -Name "${safeAdapterName}" -Confirm:$false\n`;
            script += `Start-Sleep -Seconds 2\n`;
          } else {
            script += `${comments.disableCmd}\nDisable-NetAdapter -Name "${safeAdapterName}" -Confirm:$false\n`;
          }
        }

        // Only process IP settings if the adapter is enabled
        if (adapter.isEnabled) {
          const primaryIp = (adapter.ipAddress || '').trim();
          const subnetMask = (adapter.subnetMask || '').trim();
          const gateway = (adapter.gateway || '').trim();
          const dns1 = (adapter.primaryDns || '').trim();
          const dns2 = (adapter.secondaryDns || '').trim();

          if (!adapter.isDhcp) {
            if (!primaryIp || !subnetMask) {
              showToast(t('ipRequired'), 'error');
              setIsSaving(false);
              return;
            }
            if (!isValidHostIPv4(primaryIp)) {
              showToast(t('invalidIp'), 'error');
              setIsSaving(false);
              return;
            }
            if (!isValidSubnetMask(subnetMask)) {
              showToast(t('invalidSubnet'), 'error');
              setIsSaving(false);
              return;
            }
            if (gateway && !isValidHostIPv4(gateway)) {
              showToast(t('invalidGateway'), 'error');
              setIsSaving(false);
              return;
            }
            if (dns1 && !isValidHostIPv4(dns1)) {
              showToast(t('invalidDns'), 'error');
              setIsSaving(false);
              return;
            }
            if (dns2 && !isValidHostIPv4(dns2)) {
              showToast(t('invalidDns'), 'error');
              setIsSaving(false);
              return;
            }

            if (adapter.additionalIps && adapter.additionalIps.length > 0) {
              const seenIps = new Set<string>([primaryIp]);
              for (const sec of adapter.additionalIps) {
                const secIp = (sec.ipAddress || '').trim();
                const secMask = (sec.subnetMask || '').trim();
                if (!secIp || !isValidHostIPv4(secIp)) {
                  showToast(t('invalidSecondaryIp'), 'error');
                  setIsSaving(false);
                  return;
                }
                if (!secMask || !isValidSubnetMask(secMask)) {
                  showToast(t('invalidSecondaryIp'), 'error');
                  setIsSaving(false);
                  return;
                }
                if (seenIps.has(secIp)) {
                  showToast(t('duplicateIpWarning'), 'error');
                  setIsSaving(false);
                  return;
                }
                seenIps.add(secIp);
              }
            }
          }

          script += buildAdapterIpNetshScript(adapter, safeAdapterName, comments);
        }
      }

      if (!script) {
        showToast(t('saveSuccess'), 'success');
        return;
      }

      // Automatically snapshot the pre-change adapter configuration before modifying the OS
      if (originalAdapter && adapter && !areAdapterConfigsEqual(originalAdapter, adapter)) {
        appendBackup(originalAdapter, 'auto');
      }

      const wrappedScript = buildNetshWrapperScript(comments.netHeader, script);

      if (isTauriEnv()) {
        const response = await executePowerShell(wrappedScript, !systemInfo.isAdmin);
        if (!isMountedRef.current) return;

        if (response.code !== 0) {
          console.error("PowerShell Error:", response.code, response.stderr || response.stdout);
          showToast(t('applyError'), 'error');
          return;
        }

        showToast(t('saveSuccess'), 'success');
        dirtyAdapterIdsRef.current.delete(selectedAdapterId);

        // Adaptive polling: verify all applied fields settled in Win32 before refreshing (max ~2.1s)
        if (adapter) {
          const expectedEnabled = adapter.isEnabled;
          const expectedDhcp = adapter.isDhcp;
          const expectedIp = !expectedDhcp ? (adapter.ipAddress || '').trim() : '';
          const expectedMask = !expectedDhcp ? (adapter.subnetMask || '').trim() : '';
          const expectedGw = !expectedDhcp ? (adapter.gateway || '').trim() : '';
          const rawDns1 = !expectedDhcp ? (adapter.primaryDns || '').trim() : '';
          const rawDns2 = !expectedDhcp ? (adapter.secondaryDns || '').trim() : '';
          const expectedDns1 = rawDns1 || rawDns2;
          const expectedDns2 = (rawDns1 && rawDns2 && rawDns2 !== rawDns1) ? rawDns2 : '';
          const expectedSecIps = !expectedDhcp
            ? (adapter.additionalIps || []).map(s => (s.ipAddress || '').trim()).filter(Boolean)
            : [];
          const targetNameLower = (adapter.name || '').toLowerCase();

          await new Promise(resolve => setTimeout(resolve, 350));
          for (let attempt = 0; attempt < 6; attempt++) {
            if (!isMountedRef.current) return;
            try {
              const { invoke } = await import('@tauri-apps/api/core');
              const polled = await invoke<NetworkAdapter[]>('get_adapters');
              const matched = polled.find(a => a.id === selectedAdapterId || a.name.toLowerCase() === targetNameLower);
              if (!expectedEnabled) {
                if (!matched || matched.isEnabled === false) break;
              } else if (matched && matched.isEnabled) {
                if (expectedDhcp) {
                  if (matched.isDhcp) break;
                } else {
                  const secMatch =
                    (matched.additionalIps || []).length === expectedSecIps.length &&
                    expectedSecIps.every(ip => (matched.additionalIps || []).some(s => s.ipAddress === ip));
                  if (
                    !matched.isDhcp &&
                    matched.ipAddress === expectedIp &&
                    matched.subnetMask === expectedMask &&
                    (matched.gateway || '') === expectedGw &&
                    (matched.primaryDns || '') === expectedDns1 &&
                    (matched.secondaryDns || '') === expectedDns2 &&
                    secMatch
                  ) {
                    break;
                  }
                }
              }
            } catch {}
            await new Promise(resolve => setTimeout(resolve, 350));
          }
        }

        if (isMountedRef.current) {
          await fetchInitialData();
        }
      } else {
        // Web Preview Mock
        console.log("Mock saveNetworkConfig executed with script:", wrappedScript);
        dirtyAdapterIdsRef.current.delete(selectedAdapterId);
        const nextAdapters = adaptersRef.current.map(a => {
          if (a.id !== selectedAdapterId) return cloneAdapter(a);
          const nextStatus: NetworkAdapter['status'] = !a.isEnabled
            ? 'Disabled'
            : (a.isDhcp || Boolean((a.ipAddress || '').trim()))
            ? 'Connected'
            : 'Disconnected';
          return {
            ...cloneAdapter(a),
            status: nextStatus
          };
        });
        setAdaptersState(nextAdapters);
        setOriginalAdapters(nextAdapters);
        saveStartupSnapshot(systemInfo, nextAdapters);
        showToast(t('saveSuccess'), 'success');
      }
    } catch (error) {
      console.error("Failed to save network config:", error);
      if (isMountedRef.current) {
        showToast(t('applyError'), 'error');
      }
    } finally {
      isSavingRef.current = false;
      if (isMountedRef.current) {
        setIsSaving(false);
      }
    }
  }, [systemInfo, fetchInitialData, appendBackup, language, t, showToast]);

  const restoreAdapterBackup = useCallback(async (backupId: string) => {
    if (isSavingRef.current) return;
    isSavingRef.current = true;
    setIsSaving(true);
    try {
      const entry = backupsRef.current.find(b => b.id === backupId);
      if (!entry) return;

      const comments = getScriptComments(language);
      const liveAdapter =
        adaptersRef.current.find(a => a.id === entry.adapterId) ||
        adaptersRef.current.find(a => a.name.toLowerCase() === entry.adapterName.toLowerCase());
      const liveOriginal =
        originalAdaptersRef.current.find(a => a.id === entry.adapterId) ||
        originalAdaptersRef.current.find(a => a.name.toLowerCase() === entry.adapterName.toLowerCase());

      if (!liveAdapter && !liveOriginal) {
        showToast(t('backupRestoreErrorToast'), 'error');
        return;
      }

      const targetName = liveAdapter?.name || entry.adapterName;
      const safeAdapterName = escapePsDoubleQuoted(targetName);
      const cfg = entry.config;

      let script = '';
      if (liveOriginal && liveOriginal.isEnabled !== cfg.isEnabled) {
        script += cfg.isEnabled
          ? `${comments.enableCmd}\nEnable-NetAdapter -Name "${safeAdapterName}" -Confirm:$false\nStart-Sleep -Seconds 2\n`
          : `${comments.disableCmd}\nDisable-NetAdapter -Name "${safeAdapterName}" -Confirm:$false\n`;
      }
      if (cfg.isEnabled) {
        const normalizedCfg = toProfileConfig(cfg);
        const validationErrorKey = validateIpProfileConfig(normalizedCfg);
        if (validationErrorKey) {
          showToast(t(validationErrorKey), 'error');
          return;
        }
        script += buildAdapterIpNetshScript(normalizedCfg, safeAdapterName, comments);
      }

      if (!script) {
        if (liveAdapter) {
          dirtyAdapterIdsRef.current.delete(liveAdapter.id);
        }
        showToast(t('backupAlreadyMatchesToast').replace('{name}', targetName), 'info');
        return;
      }

      // Auto-backup current state before restoring so the restore itself is reversible
      if (liveOriginal && !areAdapterConfigsEqual(liveOriginal, cfg)) {
        appendBackup(liveOriginal, 'auto');
      }

      const wrappedScript = buildNetshWrapperScript(comments.netHeader, script);

      if (isTauriEnv()) {
        const response = await executePowerShell(wrappedScript, !systemInfo.isAdmin);
        if (!isMountedRef.current) return;

        if (response.code !== 0) {
          console.error('Restore PowerShell Error:', response.code, response.stderr || response.stdout);
          showToast(t('backupRestoreErrorToast'), 'error');
          return;
        }

        if (liveAdapter) {
          dirtyAdapterIdsRef.current.delete(liveAdapter.id);
        }
        showToast(t('backupRestoreSuccessToast').replace('{name}', targetName), 'success');
        await new Promise(resolve => setTimeout(resolve, 450));
        if (isMountedRef.current) {
          await fetchInitialData();
        }
      } else {
        // Web Preview Mock
        console.log('Mock restoreAdapterBackup executed with script:', wrappedScript);
        const restoredId = liveAdapter?.id || entry.adapterId;
        const applyRestored = (list: NetworkAdapter[]) =>
          list.map(a =>
            a.id === restoredId || a.name.toLowerCase() === targetName.toLowerCase()
              ? {
                  ...a,
                  isEnabled: cfg.isEnabled,
                  status: (cfg.isEnabled ? (cfg.ipAddress || cfg.isDhcp ? 'Connected' : 'Disconnected') : 'Disabled') as NetworkAdapter['status'],
                  isDhcp: cfg.isDhcp,
                  ipAddress: cfg.ipAddress,
                  subnetMask: cfg.subnetMask,
                  gateway: cfg.gateway,
                  primaryDns: cfg.primaryDns,
                  secondaryDns: cfg.secondaryDns,
                  additionalIps: (cfg.additionalIps || []).map(sec => ({ ...sec }))
                }
              : a
          );
        const nextAdapters = applyRestored(adaptersRef.current);
        const nextOrig = applyRestored(originalAdaptersRef.current);
        dirtyAdapterIdsRef.current.delete(restoredId);
        setAdaptersState(nextAdapters);
        setOriginalAdapters(nextOrig);
        saveStartupSnapshot(systemInfo, nextOrig);
        showToast(t('backupRestoreMockToast').replace('{name}', targetName), 'success');
      }
    } catch (error) {
      console.error('Failed to restore adapter backup:', error);
      if (isMountedRef.current) {
        showToast(t('backupRestoreErrorToast'), 'error');
      }
    } finally {
      isSavingRef.current = false;
      if (isMountedRef.current) {
        setIsSaving(false);
      }
    }
  }, [systemInfo, fetchInitialData, appendBackup, language, t, showToast]);

  const applyProfileToAdapter = useCallback(async (profileId: string, adapterId: string) => {
    if (isSavingRef.current) return;
    isSavingRef.current = true;
    setIsSaving(true);
    try {
      const profile = profilesRef.current.find(p => p.id === profileId);
      const liveAdapter = adaptersRef.current.find(a => a.id === adapterId);
      const liveOriginal = originalAdaptersRef.current.find(a => a.id === adapterId);
      if (!profile || !liveAdapter || liveAdapter.id === 'loading' || liveAdapter.id === 'error') {
        showToast(t('profileApplyErrorToast'), 'error');
        return;
      }

      const normalizedCfg = toProfileConfig(profile.config);
      const errKey = validateIpProfileConfig(normalizedCfg);
      if (errKey) {
        showToast(t(errKey), 'error');
        return;
      }

      const comments = getScriptComments(language);
      const safeAdapterName = escapePsDoubleQuoted(liveAdapter.name);
      let script = '';
      if (!liveAdapter.isEnabled) {
        script += `${comments.enableCmd}\nEnable-NetAdapter -Name "${safeAdapterName}" -Confirm:$false\nStart-Sleep -Seconds 2\n`;
      }
      script += buildAdapterIpNetshScript(normalizedCfg, safeAdapterName, comments);

      if (liveOriginal && !areAdapterConfigsEqual(liveOriginal, normalizedCfg)) {
        appendBackup(liveOriginal, 'auto');
      }

      const wrappedScript = buildNetshWrapperScript(comments.netHeader, script);

      if (isTauriEnv()) {
        const response = await executePowerShell(wrappedScript, !systemInfo.isAdmin);
        if (!isMountedRef.current) return;

        if (response.code !== 0) {
          console.error('Profile Apply PowerShell Error:', response.code, response.stderr || response.stdout);
          showToast(t('profileApplyErrorToast'), 'error');
          return;
        }

        dirtyAdapterIdsRef.current.delete(liveAdapter.id);
        showToast(
          t('profileAppliedToast')
            .replace('{profile}', profile.name)
            .replace('{name}', liveAdapter.name),
          'success'
        );
        await new Promise(resolve => setTimeout(resolve, 450));
        if (isMountedRef.current) {
          await fetchInitialData();
        }
      } else {
        console.log('Mock applyProfileToAdapter executed with script:', wrappedScript);
        const applyTarget = (list: NetworkAdapter[]) =>
          list.map(a =>
            a.id === liveAdapter.id
              ? {
                  ...a,
                  isEnabled: true,
                  status: (normalizedCfg.isDhcp || Boolean((normalizedCfg.ipAddress || '').trim()) ? 'Connected' : 'Disconnected') as NetworkAdapter['status'],
                  isDhcp: normalizedCfg.isDhcp,
                  ipAddress: normalizedCfg.ipAddress,
                  subnetMask: normalizedCfg.subnetMask,
                  gateway: normalizedCfg.gateway,
                  primaryDns: normalizedCfg.primaryDns,
                  secondaryDns: normalizedCfg.secondaryDns,
                  additionalIps: (normalizedCfg.additionalIps || []).map(sec => ({ ...sec }))
                }
              : a
          );
        const nextAdapters = applyTarget(adaptersRef.current);
        const nextOrig = applyTarget(originalAdaptersRef.current);
        dirtyAdapterIdsRef.current.delete(liveAdapter.id);
        setAdaptersState(nextAdapters);
        setOriginalAdapters(nextOrig);
        saveStartupSnapshot(systemInfo, nextOrig);
        showToast(
          t('profileAppliedMockToast')
            .replace('{profile}', profile.name)
            .replace('{name}', liveAdapter.name),
          'success'
        );
      }
    } catch (error) {
      console.error('Failed to apply IP profile:', error);
      if (isMountedRef.current) {
        showToast(t('profileApplyErrorToast'), 'error');
      }
    } finally {
      isSavingRef.current = false;
      if (isMountedRef.current) {
        setIsSaving(false);
      }
    }
  }, [systemInfo, fetchInitialData, appendBackup, language, t, showToast]);

  const flushDnsCache = useCallback(async () => {
    if (isFlushingDns) return;
    setIsFlushingDns(true);
    try {
      const comments = getScriptComments(language);
      if (isTauriEnv()) {
        const script = buildNetshWrapperScript(
          comments.flushDnsCmd,
          'Invoke-NetStep { ipconfig /flushdns }'
        );
        const response = await executePowerShell(script, false);
        if (!isMountedRef.current) return;
        if (response.code !== 0) {
          console.error('Flush DNS Error:', response.code, response.stderr || response.stdout);
          showToast(t('dnsFlushErrorToast'), 'error');
        } else {
          showToast(t('dnsFlushSuccessToast'), 'success');
        }
      } else {
        await new Promise(resolve => setTimeout(resolve, 250));
        if (isMountedRef.current) {
          showToast(t('dnsFlushSuccessMockToast'), 'success');
        }
      }
    } catch (error) {
      console.error('Failed to flush DNS cache:', error);
      if (isMountedRef.current) {
        showToast(t('dnsFlushErrorToast'), 'error');
      }
    } finally {
      if (isMountedRef.current) {
        setIsFlushingDns(false);
      }
    }
  }, [isFlushingDns, language, t, showToast]);

  const renewDhcpLease = useCallback(async (adapterId?: string) => {
    if (isSavingRef.current || isRenewingDhcp) return;
    const allAdapters = adaptersRef.current.filter(a => a.id !== 'loading' && a.id !== 'error');
    const selected = adapterId ? allAdapters.find(a => a.id === adapterId) : undefined;
    const targetSingle = Boolean(selected && selected.isEnabled && selected.isDhcp && selected.status === 'Connected');
    const hasAnyEnabledDhcp = allAdapters.some(a => a.isEnabled && a.isDhcp && a.status === 'Connected');

    if (!targetSingle && !hasAnyEnabledDhcp) {
      showToast(t('dhcpRenewNoAdapterToast'), 'info');
      return;
    }

    isSavingRef.current = true;
    setIsSaving(true);
    setIsRenewingDhcp(true);
    try {
      const comments = getScriptComments(language);
      if (isTauriEnv()) {
        const body = targetSingle && selected
          ? [
              comments.dhcpReleaseCmd,
              `try { $prevEap = $ErrorActionPreference; $ErrorActionPreference = 'Continue'; $global:LASTEXITCODE = 0; ipconfig /release "${escapePsDoubleQuoted(selected.name)}" 2>&1 | Out-Null } catch {} finally { $ErrorActionPreference = $prevEap }`,
              comments.dhcpRenewCmd,
              `Invoke-NetStep { ipconfig /renew "${escapePsDoubleQuoted(selected.name)}" }`
            ].join('\n')
          : [
              comments.dhcpReleaseCmd,
              `$dhcpTargets = @(Get-NetIPInterface -AddressFamily IPv4 -Dhcp Enabled -ErrorAction SilentlyContinue | Where-Object { $_.ConnectionState -eq 'Connected' } | Select-Object -ExpandProperty InterfaceAlias -Unique)`,
              `if ($dhcpTargets.Count -eq 0) { throw "NO_DHCP_ADAPTER" }`,
              `foreach ($n in $dhcpTargets) { try { $prevEap = $ErrorActionPreference; $ErrorActionPreference = 'Continue'; $global:LASTEXITCODE = 0; ipconfig /release "$n" 2>&1 | Out-Null } catch {} finally { $ErrorActionPreference = $prevEap } }`,
              comments.dhcpRenewCmd,
              `foreach ($n in $dhcpTargets) { Invoke-NetStep { ipconfig /renew "$n" } }`
            ].join('\n');

        const wrappedScript = buildNetshWrapperScript(comments.dhcpRenewHeader, body);
        const response = await executePowerShell(wrappedScript, !systemInfo.isAdmin);
        if (!isMountedRef.current) return;

        if (response.code !== 0) {
          const outText = `${response.stderr || ''} ${response.stdout || ''}`;
          if (outText.includes('NO_DHCP_ADAPTER')) {
            showToast(t('dhcpRenewNoAdapterToast'), 'info');
          } else {
            console.error('DHCP Renew Error:', response.code, response.stderr || response.stdout);
            showToast(t('dhcpRenewErrorToast'), 'error');
          }
        } else {
          showToast(
            t('dhcpRenewSuccessToast').replace('{name}', targetSingle && selected ? selected.name : 'DHCP'),
            'success'
          );
          await fetchInitialData();
        }
      } else {
        await new Promise(resolve => setTimeout(resolve, 450));
        if (isMountedRef.current) {
          showToast(
            t('dhcpRenewSuccessMockToast').replace('{name}', targetSingle && selected ? selected.name : 'DHCP'),
            'success'
          );
        }
      }
    } catch (error) {
      console.error('Failed to renew DHCP lease:', error);
      if (isMountedRef.current) {
        showToast(t('dhcpRenewErrorToast'), 'error');
      }
    } finally {
      isSavingRef.current = false;
      if (isMountedRef.current) {
        setIsSaving(false);
        setIsRenewingDhcp(false);
      }
    }
  }, [isRenewingDhcp, systemInfo.isAdmin, fetchInitialData, language, t, showToast]);

  const updateAdapter = useCallback((id: string, fieldOrUpdates: keyof NetworkAdapter | Partial<NetworkAdapter>, value?: any) => {
    dirtyAdapterIdsRef.current.add(id);
    setAdapters(prev => prev.map(adapter => {
      if (adapter.id !== id) return adapter;
      if (typeof fieldOrUpdates === 'object' && fieldOrUpdates !== null) {
        return { ...adapter, ...fieldOrUpdates };
      }
      return { ...adapter, [fieldOrUpdates as keyof NetworkAdapter]: value };
    }));
  }, []);

  const updateSystemInfo = useCallback((field: keyof SystemInfo, value: string) => {
    dirtySystemRef.current = true;
    setSystemInfo(prev => ({ ...prev, [field]: value }));
  }, []);

  const applyDns = useCallback((adapterId: string, primary: string, secondary: string) => {
    const target = adaptersRef.current.find(a => a.id === adapterId);
    const needsIpNotice = Boolean(
      target && target.isDhcp && (!(target.ipAddress || '').trim() || !(target.subnetMask || '').trim())
    );
    dirtyAdapterIdsRef.current.add(adapterId);
    setAdapters(prev => prev.map(adapter => 
      adapter.id === adapterId ? {
        ...adapter,
        primaryDns: primary,
        secondaryDns: secondary,
        isDhcp: false
      } : adapter
    ));
    if (needsIpNotice) {
      showToast(t('quickDnsNeedsIpToast'), 'info');
    }
  }, [showToast, t]);

  const toggleAdapterEnabled = useCallback(async (adapterId: string, targetState?: boolean) => {
    if (isSavingRef.current) return;
    isSavingRef.current = true;
    setIsSaving(true);
    let targetAdapter: NetworkAdapter | undefined;
    let prevEnabled = true;
    let prevStatus: NetworkAdapter['status'] = 'Disconnected';
    let hadPreExistingDirtyEdits = false;
    try {
      const adapter = adaptersRef.current.find(a => a.id === adapterId);
      if (!adapter) {
        return;
      }

      targetAdapter = adapter;
      prevEnabled = adapter.isEnabled;
      prevStatus = adapter.status;
      hadPreExistingDirtyEdits = dirtyAdapterIdsRef.current.has(adapterId);

      const newEnabled = targetState !== undefined ? targetState : !adapter.isEnabled;

      // Optimistically update the UI state immediately for instant feedback
      setAdapters(prev => prev.map(a => a.id === adapterId ? {
        ...a,
        isEnabled: newEnabled,
        status: newEnabled ? (a.ipAddress ? 'Connected' : 'Disconnected') : 'Disabled'
      } : a));

      if (isTauriEnv()) {
        const comments = getScriptComments(language);
        const safeAdapterName = escapePsDoubleQuoted(adapter.name);
        const cmd = newEnabled 
          ? `${comments.enableCmd}\nEnable-NetAdapter -Name "${safeAdapterName}" -Confirm:$false\nStart-Sleep -Seconds 2`
          : `${comments.disableCmd}\nDisable-NetAdapter -Name "${safeAdapterName}" -Confirm:$false`;

        const wrappedScript = `
          $ErrorActionPreference = 'Stop';
          try {
            & {
              ${comments.toggleHeader}
              ${cmd}
            } 2>&1 | Out-Null
            exit 0
          } catch {
            Write-Error $_
            exit 1
          }
        `;

        const response = await executePowerShell(wrappedScript, !systemInfo.isAdmin);
        if (!isMountedRef.current) return;

        if (response.code !== 0) {
          console.error("PowerShell Error:", response.code, response.stderr || response.stdout);
          setAdapters(prev => prev.map(a => a.id === adapterId ? {
            ...a,
            isEnabled: prevEnabled,
            status: prevStatus
          } : a));
          if (!hadPreExistingDirtyEdits) {
            dirtyAdapterIdsRef.current.delete(adapterId);
          }
          showToast(t('applyError'), 'error');
          await fetchInitialData();
          return;
        }

        dirtyAdapterIdsRef.current.delete(adapterId);
        showToast(newEnabled ? t('adapterEnabledSuccess') : t('adapterDisabledSuccess'), 'success');

        // Adaptive polling: finish as soon as adapter enable/disable state settles in Win32 (max ~2.1s)
        const targetNameLower = adapter.name.toLowerCase();
        await new Promise(resolve => setTimeout(resolve, 350));
        for (let attempt = 0; attempt < 5; attempt++) {
          if (!isMountedRef.current) return;
          try {
            const { invoke } = await import('@tauri-apps/api/core');
            const polled = await invoke<NetworkAdapter[]>('get_adapters');
            const matched = polled.find(a => a.id === adapterId || a.name.toLowerCase() === targetNameLower);
            if (newEnabled ? matched?.isEnabled === true : (!matched || matched.isEnabled === false)) {
              break;
            }
          } catch {}
          await new Promise(resolve => setTimeout(resolve, 350));
        }

        if (isMountedRef.current) {
          await fetchInitialData();
        }
      } else {
        // Web Preview Mock
        const nextAdapters = adaptersRef.current.map(a => a.id === adapter.id ? {
          ...a,
          isEnabled: newEnabled,
          status: (newEnabled ? (a.ipAddress ? 'Connected' : 'Disconnected') : 'Disabled') as NetworkAdapter['status']
        } : a);
        setAdaptersState(nextAdapters);
        setOriginalAdapters(prev => {
          const nextOrig = prev.map(a => a.id === adapter.id ? {
            ...a,
            isEnabled: newEnabled,
            status: (newEnabled ? (a.ipAddress ? 'Connected' : 'Disconnected') : 'Disabled') as NetworkAdapter['status']
          } : a);
          saveStartupSnapshot(systemInfo, nextOrig);
          return nextOrig;
        });
        showToast(newEnabled ? t('adapterEnabledSuccess') : t('adapterDisabledSuccess'), 'success');
      }
    } catch (err) {
      console.error("Failed to toggle adapter:", err);
      if (isMountedRef.current) {
        if (targetAdapter) {
          setAdapters(prev => prev.map(a => a.id === adapterId ? {
            ...a,
            isEnabled: prevEnabled,
            status: prevStatus
          } : a));
          if (!hadPreExistingDirtyEdits) {
            dirtyAdapterIdsRef.current.delete(adapterId);
          }
        }
        showToast(t('applyError'), 'error');
        if (isTauriEnv()) {
          await fetchInitialData();
        }
      }
    } finally {
      isSavingRef.current = false;
      if (isMountedRef.current) {
        setIsSaving(false);
      }
    }
  }, [systemInfo, fetchInitialData, language, t, showToast]);

  const toggleAdapterIpv6 = useCallback(async (adapterId: string) => {
    if (isSavingRef.current) return;
    isSavingRef.current = true;
    setIsSaving(true);
    let targetAdapter: NetworkAdapter | undefined;
    let prevIpv6 = true;
    let hadPreExistingDirtyEdits = false;
    try {
      const adapter = adaptersRef.current.find(a => a.id === adapterId);
      if (!adapter) {
        return;
      }

      targetAdapter = adapter;
      prevIpv6 = adapter.ipv6Enabled !== false;
      const nextIpv6 = !prevIpv6;
      hadPreExistingDirtyEdits = dirtyAdapterIdsRef.current.has(adapterId);

      // Optimistic immediate UI feedback
      setAdapters(prev => prev.map(a => a.id === adapterId ? {
        ...a,
        ipv6Enabled: nextIpv6
      } : a));

      if (isTauriEnv()) {
        const comments = getScriptComments(language);
        const safeAdapterName = escapePsDoubleQuoted(adapter.name);
        const cmd = nextIpv6
          ? `${comments.enableIpv6Cmd}\nEnable-NetAdapterBinding -Name "${safeAdapterName}" -ComponentID ms_tcpip6 -Confirm:$false -ErrorAction Stop`
          : `${comments.disableIpv6Cmd}\nDisable-NetAdapterBinding -Name "${safeAdapterName}" -ComponentID ms_tcpip6 -Confirm:$false -ErrorAction Stop`;

        const wrappedScript = `
          $ErrorActionPreference = 'Stop';
          try {
            & {
              ${comments.netHeader}
              ${cmd}
            } 2>&1 | Out-Null
            exit 0
          } catch {
            Write-Error $_
            exit 1
          }
        `;

        const response = await executePowerShell(wrappedScript, !systemInfo.isAdmin);
        if (!isMountedRef.current) return;

        if (response.code !== 0) {
          console.error("IPv6 PowerShell Error:", response.code, response.stderr || response.stdout);
          setAdapters(prev => prev.map(a => a.id === adapterId ? {
            ...a,
            ipv6Enabled: prevIpv6
          } : a));
          if (!hadPreExistingDirtyEdits) {
            dirtyAdapterIdsRef.current.delete(adapterId);
          }
          showToast(t('applyError'), 'error');
          await fetchInitialData();
          return;
        }

        if (!hadPreExistingDirtyEdits) {
          dirtyAdapterIdsRef.current.delete(adapterId);
        }
        showToast(
          (nextIpv6 ? t('ipv6EnabledToast') : t('ipv6DisabledToast')).replace('{name}', adapter.name),
          'success'
        );

        // Adaptive polling: wait briefly for Tcpip6\Linkage\Bind registry state to settle before refreshing
        const targetNameLower = adapter.name.toLowerCase();
        await new Promise(resolve => setTimeout(resolve, 300));
        for (let attempt = 0; attempt < 5; attempt++) {
          if (!isMountedRef.current) return;
          try {
            const { invoke } = await import('@tauri-apps/api/core');
            const polled = await invoke<NetworkAdapter[]>('get_adapters');
            const matched = polled.find(a => a.id === adapterId || a.name.toLowerCase() === targetNameLower);
            if (matched && matched.ipv6Enabled === nextIpv6) {
              break;
            }
          } catch {}
          await new Promise(resolve => setTimeout(resolve, 300));
        }

        if (isMountedRef.current) {
          await fetchInitialData();
        }
      } else {
        // Web Preview Mock
        const nextAdapters = adaptersRef.current.map(a => a.id === adapter.id ? {
          ...a,
          ipv6Enabled: nextIpv6
        } : a);
        setAdaptersState(nextAdapters);
        setOriginalAdapters(prev => {
          const nextOrig = prev.map(a => a.id === adapter.id ? {
            ...a,
            ipv6Enabled: nextIpv6
          } : a);
          saveStartupSnapshot(systemInfo, nextOrig);
          return nextOrig;
        });
        showToast(
          (nextIpv6 ? t('ipv6EnabledToast') : t('ipv6DisabledToast')).replace('{name}', adapter.name),
          'success'
        );
      }
    } catch (err) {
      console.error("Failed to toggle adapter IPv6:", err);
      if (isMountedRef.current) {
        if (targetAdapter) {
          setAdapters(prev => prev.map(a => a.id === adapterId ? {
            ...a,
            ipv6Enabled: prevIpv6
          } : a));
          if (!hadPreExistingDirtyEdits) {
            dirtyAdapterIdsRef.current.delete(adapterId);
          }
        }
        showToast(t('applyError'), 'error');
        if (isTauriEnv()) {
          await fetchInitialData();
        }
      }
    } finally {
      isSavingRef.current = false;
      if (isMountedRef.current) {
        setIsSaving(false);
      }
    }
  }, [systemInfo, fetchInitialData, language, t, showToast]);

  const rebootSystem = useCallback(async () => {
    try {
      if (isTauriEnv()) {
        const response = await executePowerShell('Restart-Computer -Force', !systemInfo.isAdmin);
        if (response.code !== 0 && isMountedRef.current) {
          console.error("Reboot PowerShell Error:", response.code, response.stderr || response.stdout);
          showToast(t('applyError'), 'error');
        }
      } else {
        console.log("Mock reboot executed");
        showToast(t('rebootSystem'), 'success');
      }
    } catch (error) {
      console.error("Failed to reboot system:", error);
      if (isMountedRef.current) {
        showToast(t('applyError'), 'error');
      }
    }
  }, [systemInfo.isAdmin, t, showToast]);

  return {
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
    createProfileFromAdapter,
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
  };
}
