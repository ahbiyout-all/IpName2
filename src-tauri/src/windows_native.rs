use serde::Serialize;

#[derive(Serialize, Clone, Debug)]
#[allow(non_snake_case)]
pub struct SystemInfo {
    pub computerName: String,
    pub workgroup: String,
    pub osVersion: String,
    pub processor: String,
    pub ram: String,
    pub isAdmin: bool,
}

#[derive(Serialize, Clone, Debug)]
#[allow(non_snake_case)]
pub struct SecondaryIp {
    pub ipAddress: String,
    pub subnetMask: String,
}

#[derive(Serialize, Clone, Debug)]
#[allow(non_snake_case)]
pub struct NetworkAdapter {
    pub id: String,
    pub name: String,
    pub r#type: String, // "Ethernet" | "Wi-Fi"
    pub status: String, // "Connected" | "Disconnected" | "Disabled"
    pub ipAddress: String,
    pub subnetMask: String,
    pub gateway: String,
    pub primaryDns: String,
    pub secondaryDns: String,
    pub macAddress: String,
    pub isDhcp: bool,
    pub isEnabled: bool,
    pub ipv6Enabled: bool,
    pub isVirtual: bool,
    pub description: String,
    pub additionalIps: Vec<SecondaryIp>,
}

#[derive(Serialize, Clone, Debug)]
pub struct PingResult {
    pub round_trip_time_ms: u32,
    pub time_to_live: u32,
    pub success: bool,
    pub message: String,
}

#[derive(Serialize, Clone, Debug)]
pub struct SubnetDetails {
    pub network_address: String,
    pub broadcast_address: String,
    pub first_usable_ip: String,
    pub last_usable_ip: String,
    pub usable_hosts: u32,
    pub cidr_prefix: u32,
}

#[derive(Serialize, Clone, Debug)]
pub struct IpConflictResult {
    pub is_conflict: bool,
    pub conflicting_mac: String,
    pub message: String,
}

#[derive(Serialize, Clone, Debug)]
pub struct TcpPortResult {
    pub is_open: bool,
    pub latency_ms: u32,
    pub message: String,
}

#[derive(Serialize, Clone, Debug)]
pub struct IpClassificationResult {
    pub category: String,
    pub scope_desc: String,
    pub is_routable: bool,
}

fn contains_token_or_prefix(haystack_lower: &str, token: &str) -> bool {
    let h_bytes = haystack_lower.as_bytes();
    let t_bytes = token.as_bytes();
    if t_bytes.is_empty() || h_bytes.len() < t_bytes.len() {
        return false;
    }
    for i in 0..=(h_bytes.len() - t_bytes.len()) {
        let start_ok = i == 0 || !h_bytes[i - 1].is_ascii_alphanumeric();
        if !start_ok {
            continue;
        }
        if &h_bytes[i..i + t_bytes.len()] == t_bytes {
            let end_idx = i + t_bytes.len();
            let end_ok = end_idx == h_bytes.len() || !h_bytes[end_idx].is_ascii_alphabetic();
            if end_ok {
                return true;
            }
        }
    }
    false
}

#[cfg(windows)]
unsafe fn read_open_key_string(hkey: windows_sys::Win32::System::Registry::HKEY, value_name: &str) -> Option<String> {
    use windows_sys::Win32::System::Registry::*;
    use std::os::windows::ffi::OsStrExt;

    let value_w: Vec<u16> = std::ffi::OsStr::new(value_name).encode_wide().chain(std::iter::once(0)).collect();
    let mut val_type: u32 = 0;
    let mut len: u32 = 0;
    if RegQueryValueExW(hkey, value_w.as_ptr(), std::ptr::null_mut(), &mut val_type, std::ptr::null_mut(), &mut len) != 0 || len == 0 {
        return None;
    }

    let mut buffer = vec![0u8; len as usize];
    if RegQueryValueExW(hkey, value_w.as_ptr(), std::ptr::null_mut(), &mut val_type, buffer.as_mut_ptr(), &mut len) != 0 {
        return None;
    }

    if val_type == REG_SZ || val_type == REG_EXPAND_SZ {
        let byte_len = (len as usize).min(buffer.len());
        let u16_vec: Vec<u16> = buffer[..byte_len]
            .chunks_exact(2)
            .map(|c| u16::from_le_bytes([c[0], c[1]]))
            .collect();
        let mut s = String::from_utf16_lossy(&u16_vec);
        while s.ends_with('\0') {
            s.pop();
        }
        Some(s.trim().to_string())
    } else {
        None
    }
}

#[cfg(windows)]
unsafe fn read_open_key_dword(hkey: windows_sys::Win32::System::Registry::HKEY, value_name: &str) -> Option<u32> {
    use windows_sys::Win32::System::Registry::*;
    use std::os::windows::ffi::OsStrExt;

    let value_w: Vec<u16> = std::ffi::OsStr::new(value_name).encode_wide().chain(std::iter::once(0)).collect();
    let mut val_type: u32 = 0;
    let mut data: u32 = 0;
    let mut len: u32 = std::mem::size_of::<u32>() as u32;
    if RegQueryValueExW(
        hkey,
        value_w.as_ptr(),
        std::ptr::null_mut(),
        &mut val_type,
        &mut data as *mut u32 as *mut u8,
        &mut len,
    ) == 0 && val_type == REG_DWORD
    {
        Some(data)
    } else {
        None
    }
}

#[cfg(windows)]
unsafe fn read_registry_string(hkey: windows_sys::Win32::System::Registry::HKEY, subkey: &str, value_name: &str) -> Option<String> {
    use windows_sys::Win32::System::Registry::*;
    use std::os::windows::ffi::OsStrExt;
    
    let subkey_w: Vec<u16> = std::ffi::OsStr::new(subkey).encode_wide().chain(std::iter::once(0)).collect();
    
    let mut hsub_key: HKEY = 0;
    if RegOpenKeyExW(hkey, subkey_w.as_ptr(), 0, KEY_READ, &mut hsub_key) != 0 {
        return None;
    }
    
    let res = read_open_key_string(hsub_key, value_name);
    RegCloseKey(hsub_key);
    res
}

#[cfg(windows)]
unsafe fn read_registry_dword(hkey: windows_sys::Win32::System::Registry::HKEY, subkey: &str, value_name: &str) -> Option<u32> {
    use windows_sys::Win32::System::Registry::*;
    use std::os::windows::ffi::OsStrExt;

    let subkey_w: Vec<u16> = std::ffi::OsStr::new(subkey).encode_wide().chain(std::iter::once(0)).collect();
    let mut hsub_key: HKEY = 0;
    if RegOpenKeyExW(hkey, subkey_w.as_ptr(), 0, KEY_READ, &mut hsub_key) != 0 {
        return None;
    }

    let res = read_open_key_dword(hsub_key, value_name);
    RegCloseKey(hsub_key);
    res
}

#[cfg(windows)]
unsafe fn read_registry_strings(hkey: windows_sys::Win32::System::Registry::HKEY, subkey: &str, value_name: &str) -> Option<Vec<String>> {
    use windows_sys::Win32::System::Registry::*;
    use std::os::windows::ffi::OsStrExt;
    
    let subkey_w: Vec<u16> = std::ffi::OsStr::new(subkey).encode_wide().chain(std::iter::once(0)).collect();
    let value_w: Vec<u16> = std::ffi::OsStr::new(value_name).encode_wide().chain(std::iter::once(0)).collect();
    
    let mut hsub_key: HKEY = 0;
    if RegOpenKeyExW(hkey, subkey_w.as_ptr(), 0, KEY_READ, &mut hsub_key) != 0 {
        return None;
    }
    
    let mut val_type: u32 = 0;
    let mut len: u32 = 0;
    if RegQueryValueExW(hsub_key, value_w.as_ptr(), std::ptr::null_mut(), &mut val_type, std::ptr::null_mut(), &mut len) != 0 || len == 0 {
        RegCloseKey(hsub_key);
        return None;
    }
    
    let mut buffer = vec![0u8; len as usize];
    if RegQueryValueExW(hsub_key, value_w.as_ptr(), std::ptr::null_mut(), &mut val_type, buffer.as_mut_ptr(), &mut len) != 0 {
        RegCloseKey(hsub_key);
        return None;
    }
    
    RegCloseKey(hsub_key);
    
    let byte_len = (len as usize).min(buffer.len());
    let u16_iter = buffer[..byte_len]
        .chunks_exact(2)
        .map(|c| u16::from_le_bytes([c[0], c[1]]));

    if val_type == REG_MULTI_SZ {
        let mut result = Vec::new();
        let mut curr = Vec::new();
        for ch in u16_iter {
            if ch == 0 {
                if !curr.is_empty() {
                    let s = String::from_utf16_lossy(&curr).trim().to_string();
                    if !s.is_empty() && s != "0.0.0.0" {
                        result.push(s);
                    }
                    curr.clear();
                }
            } else {
                curr.push(ch);
            }
        }
        if !curr.is_empty() {
            let s = String::from_utf16_lossy(&curr).trim().to_string();
            if !s.is_empty() && s != "0.0.0.0" {
                result.push(s);
            }
        }
        Some(result)
    } else if val_type == REG_SZ || val_type == REG_EXPAND_SZ {
        let u16_vec: Vec<u16> = u16_iter.collect();
        let s = String::from_utf16_lossy(&u16_vec).trim_end_matches('\0').trim().to_string();
        if !s.is_empty() && s != "0.0.0.0" {
            Some(vec![s])
        } else {
            None
        }
    } else {
        None
    }
}

#[cfg(windows)]
pub fn get_system_info_native() -> Result<SystemInfo, String> {
    use windows_sys::Win32::System::SystemInformation::*;
    use windows_sys::Win32::System::Registry::*;
    use windows_sys::Win32::NetworkManagement::NetManagement::*;
    use windows_sys::Win32::Security::*;
    use windows_sys::Win32::System::Threading::*;
    use windows_sys::Win32::Foundation::*;
    
    unsafe {
        // 1. Computer Name
        let mut len = 0;
        GetComputerNameExW(ComputerNamePhysicalDnsHostname, std::ptr::null_mut(), &mut len);
        let mut buf = vec![0u16; len as usize];
        let computer_name = if GetComputerNameExW(ComputerNamePhysicalDnsHostname, buf.as_mut_ptr(), &mut len) != 0 {
            let mut s = String::from_utf16_lossy(&buf[..len as usize]);
            if s.ends_with('\0') { s.pop(); }
            s
        } else {
            "Unknown".to_string()
        };

        // 2. Workgroup / Domain
        let mut domain_buf: *mut u16 = std::ptr::null_mut();
        let mut join_status = 0;
        let mut workgroup = "WORKGROUP".to_string();
        if NetGetJoinInformation(std::ptr::null(), &mut domain_buf, &mut join_status) == 0 {
            if !domain_buf.is_null() {
                let mut len = 0;
                while *domain_buf.add(len) != 0 {
                    len += 1;
                }
                let slice = std::slice::from_raw_parts(domain_buf, len);
                workgroup = String::from_utf16_lossy(slice);
                NetApiBufferFree(domain_buf as *mut _);
            }
        }

        // 3. CPU Name
        let processor = read_registry_string(HKEY_LOCAL_MACHINE, "HARDWARE\\DESCRIPTION\\System\\CentralProcessor\\0", "ProcessorNameString")
            .unwrap_or_else(|| "Unknown Processor".to_string());

        // 4. OS Version
        let mut os_name = read_registry_string(HKEY_LOCAL_MACHINE, "SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion", "ProductName")
            .unwrap_or_else(|| "Windows 11".to_string());
        let display_version = read_registry_string(HKEY_LOCAL_MACHINE, "SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion", "DisplayVersion")
            .unwrap_or_default();
        let current_build_str = read_registry_string(HKEY_LOCAL_MACHINE, "SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion", "CurrentBuild")
            .or_else(|| read_registry_string(HKEY_LOCAL_MACHINE, "SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion", "CurrentBuildNumber"))
            .unwrap_or_default();
        let build_num: u32 = current_build_str.parse().unwrap_or(0);

        // Windows 11 Detection:
        // Microsoft keeps "Windows 10" in the ProductName registry entry on Windows 11 for legacy compatibility.
        // Any build number >= 22000 or DisplayVersion >= 23H2/24H2/25H2 is definitively Windows 11!
        if build_num >= 22000 || display_version.starts_with("23") || display_version.starts_with("24") || display_version.starts_with("25") || display_version.starts_with("26") {
            if os_name.contains("Windows 10") {
                os_name = os_name.replace("Windows 10", "Windows 11");
            } else if !os_name.contains("Windows 11") && !os_name.contains("Server") {
                os_name = format!("Windows 11 {}", os_name);
            }
        }

        let os_version = if display_version.is_empty() {
            os_name
        } else {
            format!("{} {}", os_name, display_version)
        };

        // 5. RAM
        let mut mem_status: MEMORYSTATUSEX = std::mem::zeroed();
        mem_status.dwLength = std::mem::size_of::<MEMORYSTATUSEX>() as u32;
        let ram = if GlobalMemoryStatusEx(&mut mem_status) != 0 {
            let gb = (mem_status.ullTotalPhys as f64) / (1024.0 * 1024.0 * 1024.0);
            format!("{:.1} GB", gb)
        } else {
            "Unknown".to_string()
        };

        // 6. Is Admin
        let mut is_admin = false;
        let mut token: HANDLE = 0;
        if OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &mut token) != 0 {
            let mut elevation: TOKEN_ELEVATION = std::mem::zeroed();
            let mut return_len = 0;
            if GetTokenInformation(
                token,
                TokenElevation,
                &mut elevation as *mut _ as *mut _,
                std::mem::size_of::<TOKEN_ELEVATION>() as u32,
                &mut return_len,
            ) != 0 {
                is_admin = elevation.TokenIsElevated != 0;
            }
            CloseHandle(token);
        }

        Ok(SystemInfo {
            computerName: computer_name,
            workgroup,
            osVersion: os_version,
            processor,
            ram,
            isAdmin: is_admin,
        })
    }
}

#[cfg(windows)]
mod win32_setupapi {
    use windows_sys::core::GUID;
    use windows_sys::Win32::Foundation::HANDLE;
    use windows_sys::Win32::System::Registry::HKEY;

    pub const DIGCF_PRESENT: u32 = 0x00000002;
    pub const DICS_FLAG_GLOBAL: u32 = 0x00000001;
    pub const DIREG_DRV: u32 = 0x00000002;
    pub const DN_HAS_PROBLEM: u32 = 0x00000400;
    pub const CM_PROB_DISABLED: u32 = 22;
    pub const CR_SUCCESS: u32 = 0;
    pub const INVALID_HANDLE_VALUE: HANDLE = -1isize as HANDLE;

    pub const GUID_DEVCLASS_NET: GUID = GUID {
        data1: 0x4d36e972,
        data2: 0xe325,
        data3: 0x11ce,
        data4: [0xbf, 0xc1, 0x08, 0x00, 0x2b, 0xe1, 0x03, 0x18],
    };

    #[repr(C)]
    #[allow(non_snake_case)]
    pub struct SP_DEVINFO_DATA {
        pub cbSize: u32,
        pub ClassGuid: GUID,
        pub DevInst: u32,
        pub Reserved: usize,
    }

    #[link(name = "setupapi")]
    extern "system" {
        pub fn SetupDiGetClassDevsW(
            ClassGuid: *const GUID,
            Enumerator: *const u16,
            hwndParent: HANDLE,
            Flags: u32,
        ) -> HANDLE;

        pub fn SetupDiEnumDeviceInfo(
            DeviceInfoSet: HANDLE,
            MemberIndex: u32,
            DeviceInfoData: *mut SP_DEVINFO_DATA,
        ) -> i32;

        pub fn SetupDiOpenDevRegKey(
            DeviceInfoSet: HANDLE,
            DeviceInfoData: *const SP_DEVINFO_DATA,
            Scope: u32,
            HwProfile: u32,
            KeyType: u32,
            samDesired: u32,
        ) -> HKEY;

        pub fn SetupDiDestroyDeviceInfoList(DeviceInfoSet: HANDLE) -> i32;
    }

    #[link(name = "cfgmgr32")]
    extern "system" {
        pub fn CM_Get_DevNode_Status(
            pulStatus: *mut u32,
            pulProblemNumber: *mut u32,
            dnDevInst: u32,
            ulFlags: u32,
        ) -> u32;
    }
}

#[cfg(windows)]
fn is_filter_or_pseudo_signature(name_lower: &str, desc_lower: &str) -> bool {
    name_lower.contains("loopback")
        || desc_lower.contains("loopback")
        || name_lower.contains("-wfp")
        || name_lower.contains("-npc")
        || name_lower.contains("-qos")
        || name_lower.contains("-virt")
        || name_lower.contains("커널 디")
        || name_lower.contains("kernel debug")
        || desc_lower.contains("lightweight filter")
        || desc_lower.contains("native mac layer")
        || desc_lower.contains("packet scheduler")
        || desc_lower.contains("npcap")
        || desc_lower.contains("winpcap")
        || desc_lower.contains("kernel debug")
        || desc_lower.contains("kdnic")
        || desc_lower.contains("wan miniport")
        || desc_lower.contains("teredo")
        || desc_lower.contains("isatap")
        || desc_lower.contains("6to4")
        || desc_lower.contains("wi-fi direct")
        || desc_lower.contains("wifi direct")
        || desc_lower.contains("microsoft wi-fi direct")
        || name_lower.contains("wi-fi direct")
        || name_lower.contains("wifi direct")
        || name_lower.starts_with("로컬 영역 연결*")
        || name_lower.starts_with("local area connection*")
        || name_lower.contains("bluetooth")
        || desc_lower.contains("bluetooth")
}

#[cfg(windows)]
fn is_hypervisor_mac_oui(mac_str: &str) -> bool {
    let hex: String = mac_str
        .chars()
        .filter(|c| c.is_ascii_hexdigit())
        .collect::<String>()
        .to_ascii_uppercase();
    hex.starts_with("00155D")
        || hex.starts_with("000569")
        || hex.starts_with("000C29")
        || hex.starts_with("005056")
        || hex.starts_with("080027")
        || hex.starts_with("525400")
        || hex.starts_with("00163E")
        || hex.starts_with("001C42")
}

#[cfg(windows)]
fn is_virtual_signature(name_lower: &str, desc_lower: &str, mac_upper: &str, is_tunnel: bool) -> bool {
    let is_hypervisor_mac = is_hypervisor_mac_oui(mac_upper);

    is_tunnel
        || is_hypervisor_mac
        || name_lower.contains("가상")
        || desc_lower.contains("가상")
        || name_lower.contains("virtual")
        || desc_lower.contains("virtual")
        || name_lower.contains("vethernet")
        || desc_lower.contains("vethernet")
        || name_lower.contains("vswitch")
        || desc_lower.contains("vswitch")
        || name_lower.contains("hyper-v")
        || desc_lower.contains("hyper-v")
        || name_lower.contains("vmware")
        || desc_lower.contains("vmware")
        || name_lower.contains("vmnet")
        || desc_lower.contains("vmnet")
        || name_lower.contains("virtualbox")
        || desc_lower.contains("virtualbox")
        || name_lower.contains("vbox")
        || desc_lower.contains("vbox")
        || name_lower.contains("wsl")
        || desc_lower.contains("wsl")
        || contains_token_or_prefix(name_lower, "tap")
        || contains_token_or_prefix(desc_lower, "tap")
        || contains_token_or_prefix(name_lower, "tun")
        || contains_token_or_prefix(desc_lower, "tun")
        || name_lower.contains("tunnel")
        || desc_lower.contains("tunnel")
        || name_lower.contains("wintun")
        || desc_lower.contains("wintun")
        || name_lower.contains("tailscale")
        || desc_lower.contains("tailscale")
        || name_lower.contains("zerotier")
        || desc_lower.contains("zerotier")
        || name_lower.contains("openvpn")
        || desc_lower.contains("openvpn")
        || name_lower.contains("wireguard")
        || desc_lower.contains("wireguard")
        || name_lower.contains("hamachi")
        || desc_lower.contains("hamachi")
        || name_lower.contains("radmin")
        || desc_lower.contains("radmin")
        || name_lower.contains("anyconnect")
        || desc_lower.contains("anyconnect")
        || name_lower.contains("cisco")
        || desc_lower.contains("cisco")
        || name_lower.contains("fortinet")
        || desc_lower.contains("fortinet")
        || name_lower.contains("globalprotect")
        || desc_lower.contains("globalprotect")
        || name_lower.contains("vpn")
        || desc_lower.contains("vpn")
        || name_lower.contains("virtio")
        || desc_lower.contains("virtio")
        || name_lower.contains("ndis virtual")
        || desc_lower.contains("ndis virtual")
}

#[cfg(windows)]
fn is_wifi_signature(name_lower: &str, desc_lower: &str, if_type: u32) -> bool {
    if_type == 71
        || name_lower.contains("wi-fi")
        || desc_lower.contains("wi-fi")
        || name_lower.contains("wifi")
        || desc_lower.contains("wifi")
        || name_lower.contains("wireless")
        || desc_lower.contains("wireless")
        || name_lower.contains("wlan")
        || desc_lower.contains("wlan")
        || desc_lower.contains("802.11")
        || name_lower.contains("와이파이")
        || desc_lower.contains("와이파이")
        || name_lower.contains("무선")
        || desc_lower.contains("무선")
}

#[cfg(windows)]
struct SavedTcpipConfig {
    is_dhcp: bool,
    ip_address: String,
    subnet_mask: String,
    gateway: String,
    primary_dns: String,
    secondary_dns: String,
    additional_ips: Vec<SecondaryIp>,
}

#[cfg(windows)]
unsafe fn read_saved_tcpip_config(guid: &str) -> SavedTcpipConfig {
    use windows_sys::Win32::System::Registry::HKEY_LOCAL_MACHINE;

    let mut cfg = SavedTcpipConfig {
        is_dhcp: true,
        ip_address: String::new(),
        subnet_mask: String::new(),
        gateway: String::new(),
        primary_dns: String::new(),
        secondary_dns: String::new(),
        additional_ips: Vec::new(),
    };

    let raw_guid = guid.trim();
    if raw_guid.is_empty() {
        return cfg;
    }

    let braced_guid = if raw_guid.starts_with('{') && raw_guid.ends_with('}') {
        raw_guid.to_string()
    } else {
        format!("{{{}}}", raw_guid.trim_matches(['{', '}']))
    };

    let subkey = format!("SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces\\{}", braced_guid);
    let enable_dhcp = read_registry_dword(HKEY_LOCAL_MACHINE, &subkey, "EnableDHCP").unwrap_or(1);
    cfg.is_dhcp = enable_dhcp != 0;

    if let Some(ns_raw) = read_registry_string(HKEY_LOCAL_MACHINE, &subkey, "NameServer") {
        let dns_tokens: Vec<String> = ns_raw
            .split(|c: char| c == ',' || c.is_whitespace())
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty() && s != "0.0.0.0")
            .collect();
        if let Some(d1) = dns_tokens.first() {
            cfg.primary_dns = d1.clone();
        }
        if let Some(d2) = dns_tokens.get(1) {
            if d2 != &cfg.primary_dns {
                cfg.secondary_dns = d2.clone();
            }
        }
    }

    if !cfg.is_dhcp {
        let ips = read_registry_strings(HKEY_LOCAL_MACHINE, &subkey, "IPAddress").unwrap_or_default();
        let masks = read_registry_strings(HKEY_LOCAL_MACHINE, &subkey, "SubnetMask").unwrap_or_default();
        let gws = read_registry_strings(HKEY_LOCAL_MACHINE, &subkey, "DefaultGateway").unwrap_or_default();

        if let Some(first_ip) = ips.first() {
            cfg.ip_address = first_ip.clone();
            cfg.subnet_mask = masks.first().cloned().unwrap_or_else(|| "255.255.255.0".to_string());
        }
        if let Some(first_gw) = gws.first() {
            cfg.gateway = first_gw.clone();
        }
        if ips.len() > 1 {
            for (idx, sec_ip) in ips.iter().enumerate().skip(1) {
                if sec_ip != &cfg.ip_address && !cfg.additional_ips.iter().any(|s| &s.ipAddress == sec_ip) {
                    let sec_mask = masks.get(idx).cloned().unwrap_or_else(|| {
                        if cfg.subnet_mask.is_empty() {
                            "255.255.255.0".to_string()
                        } else {
                            cfg.subnet_mask.clone()
                        }
                    });
                    cfg.additional_ips.push(SecondaryIp {
                        ipAddress: sec_ip.clone(),
                        subnetMask: sec_mask,
                    });
                }
            }
        }
    }

    cfg
}

#[cfg(windows)]
fn format_mac_hex(raw: &str) -> String {
    let hex: String = raw.chars().filter(|c| c.is_ascii_hexdigit()).collect();
    if hex.len() != 12 {
        return String::new();
    }
    let upper = hex.to_uppercase();
    (0..6)
        .map(|i| upper[i * 2..i * 2 + 2].to_string())
        .collect::<Vec<_>>()
        .join(":")
}

#[cfg(windows)]
unsafe fn read_ipv6_bound_guids() -> Option<std::collections::HashSet<String>> {
    use windows_sys::Win32::System::Registry::HKEY_LOCAL_MACHINE;
    let raw = read_registry_strings(
        HKEY_LOCAL_MACHINE,
        "SYSTEM\\CurrentControlSet\\Services\\Tcpip6\\Linkage",
        "Bind",
    )?;
    let mut guids = std::collections::HashSet::new();
    for entry in raw {
        let lower = entry.trim().to_lowercase();
        let norm = if let (Some(s), Some(e)) = (lower.find('{'), lower.find('}')) {
            if e > s {
                lower[s + 1..e].trim().to_string()
            } else {
                String::new()
            }
        } else {
            lower
                .trim_start_matches("\\device\\")
                .trim_matches('{')
                .trim_matches('}')
                .to_string()
        };
        if !norm.is_empty() {
            guids.insert(norm);
        }
    }
    Some(guids)
}

#[cfg(windows)]
unsafe fn discover_disabled_adapters_win32(
    existing_guids: &std::collections::HashSet<String>,
    existing_names: &std::collections::HashSet<String>,
) -> Vec<NetworkAdapter> {
    use win32_setupapi::*;
    use windows_sys::Win32::System::Registry::{HKEY_LOCAL_MACHINE, KEY_READ, RegCloseKey};
    use std::ptr;

    let mut disabled = Vec::new();
    let h_dev_info = SetupDiGetClassDevsW(&GUID_DEVCLASS_NET, ptr::null(), 0, DIGCF_PRESENT);
    if h_dev_info == 0 || h_dev_info == INVALID_HANDLE_VALUE {
        return disabled;
    }

    let mut seen_guids = existing_guids.clone();
    let mut seen_names = existing_names.clone();
    let ipv6_bound_opt = read_ipv6_bound_guids();

    let mut idx: u32 = 0;
    loop {
        let mut dev_info: SP_DEVINFO_DATA = std::mem::zeroed();
        dev_info.cbSize = std::mem::size_of::<SP_DEVINFO_DATA>() as u32;
        if SetupDiEnumDeviceInfo(h_dev_info, idx, &mut dev_info) == 0 {
            break;
        }
        idx += 1;

        let mut status: u32 = 0;
        let mut problem: u32 = 0;
        if CM_Get_DevNode_Status(&mut status, &mut problem, dev_info.DevInst, 0) != CR_SUCCESS {
            continue;
        }
        if (status & DN_HAS_PROBLEM) == 0 || problem != CM_PROB_DISABLED {
            continue;
        }

        let hkey_drv = SetupDiOpenDevRegKey(h_dev_info, &dev_info, DICS_FLAG_GLOBAL, 0, DIREG_DRV, KEY_READ);
        if hkey_drv == 0 || hkey_drv == -1 {
            continue;
        }

        let net_cfg_id = read_open_key_string(hkey_drv, "NetCfgInstanceId").unwrap_or_default();
        let driver_desc = read_open_key_string(hkey_drv, "DriverDesc").unwrap_or_default();
        let component_id = read_open_key_string(hkey_drv, "ComponentId").unwrap_or_default().to_lowercase();
        let if_type = read_open_key_dword(hkey_drv, "*IfType").unwrap_or(6);
        let characteristics = read_open_key_dword(hkey_drv, "Characteristics").unwrap_or(0);
        let reg_mac_raw = read_open_key_string(hkey_drv, "NetworkAddress").unwrap_or_default();
        RegCloseKey(hkey_drv);

        if net_cfg_id.is_empty() {
            continue;
        }

        // Skip NCF_HIDDEN (0x08) internal/miniport wrappers
        if (characteristics & 0x08) != 0 {
            continue;
        }

        let conn_subkey = format!(
            "SYSTEM\\CurrentControlSet\\Control\\Network\\{{4D36E972-E325-11CE-BFC1-08002BE10318}}\\{}\\Connection",
            net_cfg_id
        );
        let friendly_name = match read_registry_string(HKEY_LOCAL_MACHINE, &conn_subkey, "Name") {
            Some(n) if !n.trim().is_empty() => n.trim().to_string(),
            _ => continue,
        };

        let guid_lower = net_cfg_id.to_lowercase();
        let guid_norm_clean = guid_lower.trim_matches('{').trim_matches('}').to_string();
        let name_lower = friendly_name.to_lowercase();
        let desc_lower = driver_desc.to_lowercase();

        if is_filter_or_pseudo_signature(&name_lower, &desc_lower) {
            continue;
        }
        if component_id.starts_with("ms_") && !is_virtual_signature(&name_lower, &desc_lower, "", false) {
            continue;
        }
        if (!guid_norm_clean.is_empty() && seen_guids.contains(&guid_norm_clean)) || seen_names.contains(&name_lower) {
            continue;
        }

        let mac_address = format_mac_hex(&reg_mac_raw);
        let mac_upper = mac_address.to_uppercase();

        let ncf_virtual = (characteristics & 0x01) != 0 && (characteristics & 0x04) == 0;
        let is_virtual = ncf_virtual || is_virtual_signature(&name_lower, &desc_lower, &mac_upper, false);
        let adapter_type = if is_virtual {
            "Virtual".to_string()
        } else if is_wifi_signature(&name_lower, &desc_lower, if_type) {
            "Wi-Fi".to_string()
        } else {
            "Ethernet".to_string()
        };

        let saved_cfg = read_saved_tcpip_config(&net_cfg_id);

        let ipv6_enabled = ipv6_bound_opt
            .as_ref()
            .map(|set| !guid_norm_clean.is_empty() && set.contains(&guid_norm_clean))
            .unwrap_or(true);

        if !guid_norm_clean.is_empty() {
            seen_guids.insert(guid_norm_clean);
        }
        seen_names.insert(name_lower);

        disabled.push(NetworkAdapter {
            id: net_cfg_id,
            name: friendly_name,
            r#type: adapter_type,
            status: "Disabled".to_string(),
            ipAddress: saved_cfg.ip_address,
            subnetMask: saved_cfg.subnet_mask,
            gateway: saved_cfg.gateway,
            primaryDns: saved_cfg.primary_dns,
            secondaryDns: saved_cfg.secondary_dns,
            macAddress: mac_address,
            isDhcp: saved_cfg.is_dhcp,
            isEnabled: false,
            ipv6Enabled: ipv6_enabled,
            isVirtual: is_virtual,
            description: driver_desc,
            additionalIps: saved_cfg.additional_ips,
        });
    }

    SetupDiDestroyDeviceInfoList(h_dev_info);
    disabled
}

#[cfg(windows)]
pub fn get_adapters_native() -> Result<Vec<NetworkAdapter>, String> {
    use windows_sys::Win32::NetworkManagement::IpHelper::*;
    use windows_sys::Win32::Networking::WinSock::*;
    use std::ptr;
    
    unsafe {
        // Authoritative PnP disabled-device list (CM_PROB_DISABLED = 22) via SetupAPI/CfgMgr32.
        // Using GetAdaptersAddresses Flags bit 0x20 is incorrect (0x20 is IPv6 stateful config,
        // NOT IPv4 enabled 0x80) and wrongly flags disconnected physical/virtual NICs as Disabled.
        let empty_set = std::collections::HashSet::new();
        let all_cm_disabled = discover_disabled_adapters_win32(&empty_set, &empty_set);
        let cm_disabled_guids: std::collections::HashSet<String> = all_cm_disabled
            .iter()
            .map(|a| a.id.trim().trim_matches('{').trim_matches('}').to_lowercase())
            .filter(|g| !g.is_empty())
            .collect();
        let cm_disabled_names: std::collections::HashSet<String> = all_cm_disabled
            .iter()
            .map(|a| a.name.trim().to_lowercase())
            .filter(|n| !n.is_empty())
            .collect();
        let ipv6_bound_opt = read_ipv6_bound_guids();

        let mut size: u32 = 32768;
        let mut buf = vec![0u8; size as usize];
        // GAA_FLAG_INCLUDE_GATEWAYS (0x0080) | GAA_FLAG_INCLUDE_ALL_INTERFACES (0x0100)
        let flags = GAA_FLAG_INCLUDE_GATEWAYS | GAA_FLAG_INCLUDE_ALL_INTERFACES;
        
        // Multi-round allocation safety loop to handle high-density network/VPN setups
        let mut ret = 111;
        for _ in 0..3 {
            ret = GetAdaptersAddresses(
                AF_UNSPEC as u32,
                flags,
                ptr::null_mut(),
                buf.as_mut_ptr() as *mut _,
                &mut size,
            );
            if ret != 111 { // Not ERROR_BUFFER_OVERFLOW
                break;
            }
            // Add safety margin to size to prevent race conditions
            size += 8192;
            buf = vec![0u8; size as usize];
        }
        
        if ret != 0 {
            return Err(format!("GetAdaptersAddresses failed with error code {}", ret));
        }
        
        let mut adapters = Vec::new();
        let mut curr = buf.as_ptr() as *const IP_ADAPTER_ADDRESSES_LH;
        
        while !curr.is_null() {
            let addr = &*curr;
            
            // 1. Get ID (AdapterName)
            let id = if !addr.AdapterName.is_null() {
                let mut len = 0;
                while *addr.AdapterName.add(len) != 0 {
                    len += 1;
                }
                let name_slice = std::slice::from_raw_parts(addr.AdapterName, len);
                String::from_utf8_lossy(name_slice).into_owned()
            } else {
                String::new()
            };
            
            // 2. Get Name (FriendlyName)
            let name = if !addr.FriendlyName.is_null() {
                let mut len = 0;
                while *addr.FriendlyName.add(len) != 0 {
                    len += 1;
                }
                let name_slice = std::slice::from_raw_parts(addr.FriendlyName, len);
                String::from_utf16_lossy(name_slice)
            } else {
                id.clone()
            };

            // Get Description (Description)
            let mut desc = String::new();
            if !addr.Description.is_null() {
                let mut dlen = 0;
                while *addr.Description.add(dlen) != 0 {
                    dlen += 1;
                }
                if dlen > 0 {
                    let desc_slice = std::slice::from_raw_parts(addr.Description, dlen);
                    desc = String::from_utf16_lossy(desc_slice);
                }
            }

            let name_lower = name.to_lowercase();
            let desc_lower = desc.to_lowercase();

            // Skip Loopback, Tunnel, and Filter Drivers (WFP, QoS, Npcap, Kernel Debug, WAN Miniport, Bluetooth, Wi-Fi Direct, etc.)
            let is_filter_or_pseudo = 
                addr.IfType == 24 // IF_TYPE_SOFTWARE_LOOPBACK
                || addr.IfType == 131 // IF_TYPE_TUNNEL
                || addr.IfType == 23 // IF_TYPE_PPP
                || addr.IfType == 28 // IF_TYPE_SLIP
                || addr.IfType == 142 // IF_TYPE_IPHTTPS
                || is_filter_or_pseudo_signature(&name_lower, &desc_lower);

            if is_filter_or_pseudo {
                curr = addr.Next;
                continue;
            }

            // Extract MAC Address early for Hypervisor OUI and hardware validity checks
            let mut mac_parts = Vec::new();
            let mut is_all_zero_mac = true;
            let phys_len = (addr.PhysicalAddressLength as usize).min(addr.PhysicalAddress.len());
            for i in 0..phys_len {
                if addr.PhysicalAddress[i] != 0 {
                    is_all_zero_mac = false;
                }
                mac_parts.push(format!("{:02X}", addr.PhysicalAddress[i]));
            }
            let mac_address = mac_parts.join(":");
            let mac_upper = mac_address.to_uppercase();

            // 3. Interface type (Ethernet / Wi-Fi / Virtual)
            let is_tunnel = addr.TunnelType != 0 || addr.IfType == 131 || addr.IfType == 142;
            let is_virtual = is_virtual_signature(&name_lower, &desc_lower, &mac_upper, is_tunnel);

            let r#type = if is_virtual {
                "Virtual".to_string()
            } else if is_wifi_signature(&name_lower, &desc_lower, addr.IfType) {
                "Wi-Fi".to_string()
            } else {
                "Ethernet".to_string()
            };
            
            // 4. Status and Enabled
            // Exclude ghost / detached hardware that only exists as records in the Windows registry:
            // OperStatus 6 = IfOperStatusNotPresent (RFC 2863 / Windows NDIS indicates hardware component is missing or removed)
            if addr.OperStatus == 6 {
                curr = addr.Next;
                continue;
            }

            let id_norm = id.trim().trim_matches('{').trim_matches('}').to_lowercase();
            let is_cm_disabled = if !id_norm.is_empty() {
                cm_disabled_guids.contains(&id_norm)
            } else {
                !name_lower.is_empty() && cm_disabled_names.contains(&name_lower)
            };

            let (is_enabled, status) = if is_cm_disabled {
                (false, "Disabled".to_string())
            } else if addr.OperStatus == 1 {
                // IfOperStatusUp (1)
                (true, "Connected".to_string())
            } else {
                // IfOperStatusDown (2), Dormant (5), LowerLayerDown (7), etc. — enabled in Windows, media/link disconnected
                (true, "Disconnected".to_string())
            };
            
            // 5. IP Address and Subnet Mask (Supporting multiple IPs per adapter)
            let mut ip_address = String::new();
            let mut subnet_mask = String::new();
            let mut additional_ips: Vec<SecondaryIp> = Vec::new();
            let mut is_first_ipv4 = true;
            
            let mut unicast = addr.FirstUnicastAddress;
            while !unicast.is_null() {
                let uaddr = &*unicast;
                if uaddr.Address.lpSockaddr.is_null() {
                    unicast = uaddr.Next;
                    continue;
                }
                let sa = &*uaddr.Address.lpSockaddr;
                if sa.sa_family == AF_INET {
                    let ipv4: *const SOCKADDR_IN = uaddr.Address.lpSockaddr as *const _;
                    let ip_bytes = (*ipv4).sin_addr.S_un.S_un_b;
                    let curr_ip = format!("{}.{}.{}.{}", ip_bytes.s_b1, ip_bytes.s_b2, ip_bytes.s_b3, ip_bytes.s_b4);
                    
                    if curr_ip == "0.0.0.0" {
                        unicast = uaddr.Next;
                        continue;
                    }

                    // Convert OnLinkPrefixLength to Subnet Mask safely
                    let prefix_len = uaddr.OnLinkPrefixLength;
                    let mask_val: u32 = if prefix_len == 0 {
                        0
                    } else if prefix_len >= 32 {
                        0xFFFFFFFFu32
                    } else {
                        0xFFFFFFFFu32 << (32 - prefix_len)
                    };
                    let curr_mask = format!(
                        "{}.{}.{}.{}",
                        (mask_val >> 24) & 0xFF,
                        (mask_val >> 16) & 0xFF,
                        (mask_val >> 8) & 0xFF,
                        mask_val & 0xFF
                    );

                    if is_first_ipv4 {
                        ip_address = curr_ip;
                        subnet_mask = curr_mask;
                        is_first_ipv4 = false;
                    } else if curr_ip != ip_address && !additional_ips.iter().any(|s| s.ipAddress == curr_ip) {
                        additional_ips.push(SecondaryIp {
                            ipAddress: curr_ip,
                            subnetMask: curr_mask,
                        });
                    }
                }
                unicast = uaddr.Next;
            }
            
            // 6. Gateway
            let mut gateway = String::new();
            let mut gw = addr.FirstGatewayAddress;
            while !gw.is_null() {
                let gw_addr = &*gw;
                if gw_addr.Address.lpSockaddr.is_null() {
                    gw = gw_addr.Next;
                    continue;
                }
                let sa = &*gw_addr.Address.lpSockaddr;
                if sa.sa_family == AF_INET {
                    let ipv4: *const SOCKADDR_IN = gw_addr.Address.lpSockaddr as *const _;
                    let ip_bytes = (*ipv4).sin_addr.S_un.S_un_b;
                    let gw_str = format!("{}.{}.{}.{}", ip_bytes.s_b1, ip_bytes.s_b2, ip_bytes.s_b3, ip_bytes.s_b4);
                    if gw_str != "0.0.0.0" {
                        gateway = gw_str;
                        break;
                    }
                }
                gw = gw_addr.Next;
            }
            
            // 7. DNS Servers
            let mut primary_dns = String::new();
            let mut secondary_dns = String::new();
            let mut dns = addr.FirstDnsServerAddress;
            while !dns.is_null() {
                let dns_addr = &*dns;
                if dns_addr.Address.lpSockaddr.is_null() {
                    dns = dns_addr.Next;
                    continue;
                }
                let sa = &*dns_addr.Address.lpSockaddr;
                if sa.sa_family == AF_INET {
                    let ipv4: *const SOCKADDR_IN = dns_addr.Address.lpSockaddr as *const _;
                    let ip_bytes = (*ipv4).sin_addr.S_un.S_un_b;
                    let dns_str = format!("{}.{}.{}.{}", ip_bytes.s_b1, ip_bytes.s_b2, ip_bytes.s_b3, ip_bytes.s_b4);
                    if dns_str != "0.0.0.0" {
                        if primary_dns.is_empty() {
                            primary_dns = dns_str;
                        } else if secondary_dns.is_empty() && dns_str != primary_dns {
                            secondary_dns = dns_str;
                        }
                    }
                }
                dns = dns_addr.Next;
            }
            
            // 8. Ghost / Phantom physical hardware check (MAC already calculated above)

            // Exclude Ghost / Phantom / Detached physical adapters that only remain in the Windows registry:
            // A genuine physical network card (Ethernet or Wi-Fi) always possesses a valid manufacturer-assigned 6-byte MAC address.
            // If an adapter is physical (!is_virtual) and has 0-length MAC, all-zero MAC (00:00:00:00:00:00), or empty MAC,
            // it is definitively an obsolete registry remnant (phantom NIC) whose hardware does not exist in the system.
            // CRITICAL: An active connected adapter (OperStatus == 1) or adapter with assigned IP is active hardware and must NEVER be excluded!
            if !is_virtual && is_enabled && addr.OperStatus != 1 && ip_address.is_empty() && (addr.PhysicalAddressLength < 6 || is_all_zero_mac || mac_address == "00:00:00:00:00:00" || mac_address.is_empty()) {
                curr = addr.Next;
                continue;
            }

            // 9. DHCP status (Dhcpv4Enabled is bit 2) & IPv6 status (Linkage\Bind or Ipv6Enabled bit 8 / 0x0100)
            let mut is_dhcp = (addr.Anonymous2.Flags & 0x04) != 0;
            let ipv6_enabled = ipv6_bound_opt
                .as_ref()
                .map(|set| !id_norm.is_empty() && set.contains(&id_norm))
                .unwrap_or((addr.Anonymous2.Flags & 0x0100) != 0);

            // If disabled (or static with missing IP/gateway/DNS while link is down), populate saved Tcpip registry settings
            if (!is_enabled || !is_dhcp)
                && (ip_address.is_empty() || gateway.is_empty() || primary_dns.is_empty())
                && !id.is_empty()
            {
                let saved_cfg = read_saved_tcpip_config(&id);
                if !is_enabled {
                    is_dhcp = saved_cfg.is_dhcp;
                }
                if ip_address.is_empty() && !saved_cfg.ip_address.is_empty() {
                    ip_address = saved_cfg.ip_address;
                    subnet_mask = saved_cfg.subnet_mask;
                    if additional_ips.is_empty() {
                        additional_ips = saved_cfg.additional_ips;
                    }
                }
                if gateway.is_empty() && !saved_cfg.gateway.is_empty() {
                    gateway = saved_cfg.gateway;
                }
                if primary_dns.is_empty() && !saved_cfg.primary_dns.is_empty() {
                    primary_dns = saved_cfg.primary_dns;
                }
                if secondary_dns.is_empty() && !saved_cfg.secondary_dns.is_empty() && saved_cfg.secondary_dns != primary_dns {
                    secondary_dns = saved_cfg.secondary_dns;
                }
            }
            
            // 10. Multi-IP Sequence Alignment: Ensure Main IP and Secondary IPs are in correct order
            let mut all_ips: Vec<(String, String)> = Vec::new();
            if !ip_address.is_empty() {
                all_ips.push((ip_address.clone(), subnet_mask.clone()));
            }
            for sec in &additional_ips {
                if !sec.ipAddress.is_empty() {
                    all_ips.push((sec.ipAddress.clone(), sec.subnetMask.clone()));
                }
            }

            if all_ips.len() > 1 {
                let mut reordered = false;

                // Priority A: Check Windows Tcpip Registry for active DHCP lease or static IPAddress order
                if !id.is_empty() {
                    use windows_sys::Win32::System::Registry::HKEY_LOCAL_MACHINE;
                    let braced_id = if id.starts_with('{') && id.ends_with('}') {
                        id.clone()
                    } else {
                        format!("{{{}}}", id.trim_matches(['{', '}']))
                    };
                    let subkey = format!("SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces\\{}", braced_id);
                    let reg_value_name = if is_dhcp { "DhcpIPAddress" } else { "IPAddress" };
                    if let Some(reg_list) = read_registry_strings(HKEY_LOCAL_MACHINE, &subkey, reg_value_name) {
                        if let Some(first_reg_ip) = reg_list.first() {
                            if let Some(pos) = all_ips.iter().position(|(ip, _)| ip == first_reg_ip) {
                                if pos != 0 {
                                    let item = all_ips.remove(pos);
                                    all_ips.insert(0, item);
                                }
                                reordered = true;
                            }
                        }
                    }
                }

                // Priority B: If Gateway is defined, the IP matching Gateway's subnet MUST be the Main IP
                if !reordered && !gateway.is_empty() {
                    let matches_gw = |ip_str: &str, mask_str: &str| -> bool {
                        use std::net::Ipv4Addr;
                        use std::str::FromStr;
                        if let (Ok(ip_a), Ok(gw_a), Ok(mask_a)) = (
                            Ipv4Addr::from_str(ip_str),
                            Ipv4Addr::from_str(&gateway),
                            Ipv4Addr::from_str(mask_str),
                        ) {
                            let m = u32::from(mask_a);
                            (u32::from(ip_a) & m) == (u32::from(gw_a) & m)
                        } else {
                            false
                        }
                    };

                    if !matches_gw(&all_ips[0].0, &all_ips[0].1) {
                        if let Some(pos) = all_ips.iter().position(|(ip, mask)| matches_gw(ip, mask)) {
                            let item = all_ips.remove(pos);
                            all_ips.insert(0, item);
                            reordered = true;
                        }
                    } else {
                        reordered = true;
                    }
                }

                // Priority C: Prefer non-APIPA address if leading address is 169.254.x.x
                if !reordered && all_ips[0].0.starts_with("169.254.") {
                    if let Some(pos) = all_ips.iter().position(|(ip, _)| !ip.starts_with("169.254.")) {
                        let item = all_ips.remove(pos);
                        all_ips.insert(0, item);
                    }
                }

                // Re-apply sorted Main IP and Secondary IPs
                if let Some((main_ip, main_mask)) = all_ips.first() {
                    ip_address = main_ip.clone();
                    subnet_mask = main_mask.clone();
                    additional_ips = all_ips[1..]
                        .iter()
                        .map(|(ip, mask)| SecondaryIp {
                            ipAddress: ip.clone(),
                            subnetMask: mask.clone(),
                        })
                        .collect();
                }
            }
            
            adapters.push(NetworkAdapter {
                id,
                name,
                r#type,
                status,
                ipAddress: ip_address,
                subnetMask: subnet_mask,
                gateway,
                primaryDns: primary_dns,
                secondaryDns: secondary_dns,
                macAddress: mac_address,
                isDhcp: is_dhcp,
                isEnabled: is_enabled,
                ipv6Enabled: ipv6_enabled,
                isVirtual: is_virtual,
                description: desc,
                additionalIps: additional_ips,
            });
            
            curr = addr.Next;
        }

        // Merge any present disabled adapters (CM_PROB_DISABLED = 22) not already yielded by GetAdaptersAddresses
        let existing_guids: std::collections::HashSet<String> = adapters
            .iter()
            .map(|a| a.id.trim().trim_matches('{').trim_matches('}').to_lowercase())
            .filter(|g| !g.is_empty())
            .collect();
        let existing_names: std::collections::HashSet<String> = adapters
            .iter()
            .map(|a| a.name.trim().to_lowercase())
            .filter(|n| !n.is_empty())
            .collect();
        for dis in all_cm_disabled {
            let dis_guid = dis.id.trim().trim_matches('{').trim_matches('}').to_lowercase();
            let dis_name = dis.name.trim().to_lowercase();
            let already_present = if !dis_guid.is_empty() {
                existing_guids.contains(&dis_guid)
            } else {
                !dis_name.is_empty() && existing_names.contains(&dis_name)
            };
            if !already_present {
                adapters.push(dis);
            }
        }
        
        Ok(adapters)
    }
}

// ----------------------------------------------------
// Fallback Mocks for Non-Windows Target (Linux Builder/Previews)
// ----------------------------------------------------

#[cfg(not(windows))]
pub fn get_system_info_native() -> Result<SystemInfo, String> {
    Ok(SystemInfo {
        computerName: "LINUX-DEV-HOST".to_string(),
        workgroup: "WORKGROUP".to_string(),
        osVersion: "Ubuntu 22.04 LTS (Mock Native)".to_string(),
        processor: "AMD Ryzen 9 7950X @ 4.5GHz".to_string(),
        ram: "64.0 GB".to_string(),
        isAdmin: true,
    })
}

#[cfg(not(windows))]
pub fn get_adapters_native() -> Result<Vec<NetworkAdapter>, String> {
    Ok(vec![
        NetworkAdapter {
            id: "eth0-mock-uuid".to_string(),
            name: "이더넷 2".to_string(),
            r#type: "Ethernet".to_string(),
            status: "Connected".to_string(),
            ipAddress: "192.168.1.150".to_string(),
            subnetMask: "255.255.255.0".to_string(),
            gateway: "192.168.1.1".to_string(),
            primaryDns: "8.8.8.8".to_string(),
            secondaryDns: "8.8.4.4".to_string(),
            macAddress: "74:D4:35:12:34:56".to_string(),
            isDhcp: false,
            isEnabled: true,
            ipv6Enabled: true,
            isVirtual: false,
            description: "Realtek Gaming GbE Family Controller".to_string(),
            additionalIps: vec![SecondaryIp {
                ipAddress: "192.168.2.150".to_string(),
                subnetMask: "255.255.255.0".to_string(),
            }],
        },
        NetworkAdapter {
            id: "eth3-mock-uuid".to_string(),
            name: "이더넷 3".to_string(),
            r#type: "Virtual".to_string(),
            status: "Connected".to_string(),
            ipAddress: "192.168.56.1".to_string(),
            subnetMask: "255.255.255.0".to_string(),
            gateway: "".to_string(),
            primaryDns: "".to_string(),
            secondaryDns: "".to_string(),
            macAddress: "0A:00:27:00:00:0F".to_string(),
            isDhcp: false,
            isEnabled: true,
            ipv6Enabled: false,
            isVirtual: true,
            description: "VirtualBox Host-Only Ethernet Adapter".to_string(),
            additionalIps: vec![],
        },
        NetworkAdapter {
            id: "veth-mock-uuid".to_string(),
            name: "vEthernet (Default Switch)".to_string(),
            r#type: "Virtual".to_string(),
            status: "Connected".to_string(),
            ipAddress: "172.28.16.1".to_string(),
            subnetMask: "255.255.240.0".to_string(),
            gateway: "".to_string(),
            primaryDns: "".to_string(),
            secondaryDns: "".to_string(),
            macAddress: "00:15:5D:8A:2B:3C".to_string(),
            isDhcp: true,
            isEnabled: true,
            ipv6Enabled: true,
            isVirtual: true,
            description: "Hyper-V Virtual Ethernet Adapter".to_string(),
            additionalIps: vec![],
        }
    ])
}

pub fn calculate_subnet_native(ip_str: &str, mask_str: &str) -> Result<SubnetDetails, String> {
    use std::net::Ipv4Addr;
    use std::str::FromStr;

    let fmt_ip = |v: u32| -> String {
        format!("{}.{}.{}.{}", (v >> 24) & 0xFF, (v >> 16) & 0xFF, (v >> 8) & 0xFF, v & 0xFF)
    };

    let ip = Ipv4Addr::from_str(ip_str.trim()).map(u32::from).map_err(|_| "Invalid IP address")?;
    let mask = Ipv4Addr::from_str(mask_str.trim()).map(u32::from).map_err(|_| "Invalid Subnet mask")?;
    let inv_mask = !mask;
    if mask != 0 && (inv_mask & inv_mask.wrapping_add(1)) != 0 {
        return Err("Invalid non-contiguous subnet mask".to_string());
    }

    let wildcard = inv_mask;
    let net = ip & mask;
    let bcast = ip | wildcard;
    let cidr = mask.count_ones();

    let (first, last, hosts) = if wildcard <= 1 {
        (net, bcast, if wildcard == 0 { 1 } else { 2 })
    } else {
        (net + 1, bcast - 1, wildcard - 1)
    };

    Ok(SubnetDetails {
        network_address: fmt_ip(net),
        broadcast_address: fmt_ip(bcast),
        first_usable_ip: fmt_ip(first),
        last_usable_ip: fmt_ip(last),
        usable_hosts: hosts,
        cidr_prefix: cidr,
    })
}

#[cfg(windows)]
pub fn ping_ipv4_native(target_ip: &str, timeout_ms: u32) -> Result<PingResult, String> {
    use windows_sys::Win32::NetworkManagement::IpHelper::*;
    use std::net::Ipv4Addr;
    use std::str::FromStr;

    let target_ip = target_ip.trim();
    let target_addr = Ipv4Addr::from_str(target_ip).map_err(|e| format!("잘못된 IPv4 주소 형식: {}", e))?;
    let ip_addr = u32::from_ne_bytes(target_addr.octets());

    unsafe {
        let h_icmp = IcmpCreateFile();
        if h_icmp == 0 || h_icmp == windows_sys::Win32::Foundation::INVALID_HANDLE_VALUE {
            return Err("Failed to create ICMP handle".to_string());
        }

        let send_data = b"IpNameCore Probe";
        let reply_size = (std::mem::size_of::<ICMP_ECHO_REPLY>() + send_data.len() + 64).max(1024);
        let mut reply_buf = vec![0u8; reply_size];

        let ret = IcmpSendEcho(
            h_icmp,
            ip_addr,
            send_data.as_ptr() as *const _,
            send_data.len() as u16,
            std::ptr::null::<IP_OPTION_INFORMATION>(),
            reply_buf.as_mut_ptr() as *mut _,
            reply_size as u32,
            if timeout_ms == 0 { 1000 } else { timeout_ms },
        );

        let last_err = if ret == 0 {
            windows_sys::Win32::Foundation::GetLastError()
        } else {
            0
        };

        IcmpCloseHandle(h_icmp);

        if ret != 0 {
            let reply = &*(reply_buf.as_ptr() as *const ICMP_ECHO_REPLY);
            let success = reply.Status == 0;
            let msg = if success {
                format!("Reply from {}: {}ms (TTL: {})", target_ip, reply.RoundTripTime, reply.Options.Ttl)
            } else if reply.Status == 11010 {
                "Request timed out (11010).".to_string()
            } else {
                format!("Destination host unreachable (code: {}).", reply.Status)
            };

            Ok(PingResult {
                round_trip_time_ms: reply.RoundTripTime,
                time_to_live: reply.Options.Ttl as u32,
                success,
                message: msg,
            })
        } else {
            let msg = if last_err == 11010 || last_err == 0 {
                "Request timed out (11010).".to_string()
            } else {
                format!("Destination host unreachable (code: {}).", last_err)
            };
            Ok(PingResult {
                round_trip_time_ms: 0,
                time_to_live: 0,
                success: false,
                message: msg,
            })
        }
    }
}

#[cfg(not(windows))]
pub fn ping_ipv4_native(target_ip: &str, _timeout_ms: u32) -> Result<PingResult, String> {
    Ok(PingResult {
        round_trip_time_ms: 8,
        time_to_live: 64,
        success: true,
        message: format!("응답 성공 (IpNameCore 모의 테스트): 8ms (TTL: 64) -> {}", target_ip),
    })
}

pub fn classify_ip_native(ip_str: &str) -> Result<IpClassificationResult, String> {
    use std::net::Ipv4Addr;
    use std::str::FromStr;

    let val = Ipv4Addr::from_str(ip_str.trim()).map(u32::from).map_err(|_| "Invalid IPv4 address format")?;
    let o1 = (val >> 24) & 0xFF;
    let o2 = (val >> 16) & 0xFF;

    let (category, scope_desc, is_routable) = if o1 == 10 {
        ("Private (사설 IP)", "RFC 1918 Class A (10.0.0.0/8)", false)
    } else if o1 == 172 && (16..=31).contains(&o2) {
        ("Private (사설 IP)", "RFC 1918 Class B (172.16.0.0/12)", false)
    } else if o1 == 192 && o2 == 168 {
        ("Private (사설 IP)", "RFC 1918 Class C (192.168.0.0/16)", false)
    } else if o1 == 127 {
        ("Loopback (루프백)", "RFC 1122 Localhost (127.0.0.0/8)", false)
    } else if o1 == 169 && o2 == 254 {
        ("APIPA (자동 사설 IP)", "RFC 3927 Link-Local (169.254.0.0/16)", false)
    } else if o1 == 100 && (64..=127).contains(&o2) {
        ("CGNAT (통신사 공유 IP)", "RFC 6598 Carrier-Grade NAT (100.64.0.0/10)", false)
    } else if (224..=239).contains(&o1) {
        ("Multicast (멀티캐스트)", "RFC 5771 Class D (224.0.0.0/4)", false)
    } else if o1 >= 240 {
        ("Reserved (예약 대역)", "RFC 1700 Class E Reserved", false)
    } else if o1 == 0 {
        ("Current Network", "RFC 1122 'This' Network", false)
    } else {
        ("Public (공인 WAN IP)", "Global Internet Routable", true)
    };

    Ok(IpClassificationResult {
        category: category.to_string(),
        scope_desc: scope_desc.to_string(),
        is_routable,
    })
}

#[cfg(windows)]
pub fn check_ip_conflict_native(target_ip: &str, source_ip: Option<&str>, own_mac: Option<&str>) -> Result<IpConflictResult, String> {
    use windows_sys::Win32::NetworkManagement::IpHelper::*;
    use std::net::Ipv4Addr;
    use std::str::FromStr;

    let target_ip = target_ip.trim();
    let target_addr = Ipv4Addr::from_str(target_ip).map_err(|e| format!("잘못된 대상 IP 형식: {}", e))?;
    let dest_ip = u32::from_ne_bytes(target_addr.octets());

    let src_ip = if let Some(src) = source_ip.map(|s| s.trim()) {
        if !src.is_empty() {
            let src_addr = Ipv4Addr::from_str(src).map_err(|e| format!("잘못된 출발지 IP 형식: {}", e))?;
            u32::from_ne_bytes(src_addr.octets())
        } else {
            0
        }
    } else {
        0
    };

    unsafe {
        let mut mac_buf: [u8; 8] = [0; 8];
        let mut mac_len: u32 = 6;

        let ret = SendARP(dest_ip, src_ip, mac_buf.as_mut_ptr() as *mut _, &mut mac_len);

        if ret == 0 && mac_len == 6 && mac_buf[..6].iter().any(|&b| b != 0) {
            let mac_str = format!(
                "{:02X}:{:02X}:{:02X}:{:02X}:{:02X}:{:02X}",
                mac_buf[0], mac_buf[1], mac_buf[2], mac_buf[3], mac_buf[4], mac_buf[5]
            );

            let clean_detected: String = mac_str
                .chars()
                .filter(|c| c.is_ascii_hexdigit())
                .collect::<String>()
                .to_uppercase();

            // 1. Check against own_mac if provided by caller
            if let Some(own) = own_mac {
                let clean_own: String = own
                    .chars()
                    .filter(|c| c.is_ascii_hexdigit())
                    .collect::<String>()
                    .to_uppercase();

                if clean_own.len() == 12 && clean_detected == clean_own {
                    return Ok(IpConflictResult {
                        is_conflict: false,
                        conflicting_mac: mac_str.clone(),
                        message: format!("✓ [현재 어댑터] 해당 IP({})는 현재 본인 랜카드(MAC: {})에 할당된 정상 주소이며, 외부 충돌이 없습니다.", target_ip, mac_str),
                    });
                }
            }

            // 2. Check against all adapters currently configured on this machine
            if let Ok(adapters) = get_adapters_native() {
                for adapter in adapters {
                    let clean_ad_mac: String = adapter.macAddress
                        .chars()
                        .filter(|c| c.is_ascii_hexdigit())
                        .collect::<String>()
                        .to_uppercase();

                    if clean_ad_mac.len() == 12 && clean_detected == clean_ad_mac {
                        return Ok(IpConflictResult {
                            is_conflict: false,
                            conflicting_mac: mac_str,
                            message: format!("✓ [본인 기기] 해당 IP({})는 본 컴퓨터의 어댑터('{}', MAC: {})에 할당된 주소이며, 외부 기기와의 충돌이 없습니다.", target_ip, adapter.name, adapter.macAddress),
                        });
                    }
                }
            }

            Ok(IpConflictResult {
                is_conflict: true,
                conflicting_mac: mac_str.clone(),
                message: format!("⚠️ [IP 충돌 감지] 동일한 IP를 사용하는 외부 기기(MAC: {})가 로컬 네트워크에 존재합니다.", mac_str),
            })
        } else {
            Ok(IpConflictResult {
                is_conflict: false,
                conflicting_mac: String::new(),
                message: format!("✓ [사용 가능] 해당 IP({})는 로컬 네트워크에서 사용 가능한 안전한 주소입니다.", target_ip),
            })
        }
    }
}

#[cfg(not(windows))]
pub fn check_ip_conflict_native(target_ip: &str, _source_ip: Option<&str>, own_mac: Option<&str>) -> Result<IpConflictResult, String> {
    if let Some(own) = own_mac {
        let clean_own: String = own.chars().filter(|c| c.is_ascii_hexdigit()).collect::<String>().to_uppercase();
        if clean_own == "AABBCC112233" || clean_own == "18C04D7F6808" {
            return Ok(IpConflictResult {
                is_conflict: false,
                conflicting_mac: own.to_string(),
                message: format!("✓ [현재 어댑터] 해당 IP({})는 현재 본인 랜카드(MAC: {})에 할당된 정상 주소이며, 외부 충돌이 없습니다.", target_ip, own),
            });
        }
    }

    if target_ip.ends_with(".99") {
        Ok(IpConflictResult {
            is_conflict: true,
            conflicting_mac: "AA:BB:CC:11:22:33".to_string(),
            message: "⚠️ [IP 충돌 감지] 동일한 IP를 사용하는 외부 기기(MAC: AA:BB:CC:11:22:33)가 로컬 네트워크에 존재합니다.".to_string(),
        })
    } else {
        Ok(IpConflictResult {
            is_conflict: false,
            conflicting_mac: String::new(),
            message: format!("✓ [사용 가능] 해당 IP({})는 로컬 네트워크에서 사용 가능한 안전한 주소입니다.", target_ip),
        })
    }
}

pub fn check_tcp_port_native(target_ip: &str, port: u16, timeout_ms: u32) -> Result<TcpPortResult, String> {
    use std::net::{SocketAddr, TcpStream};
    use std::time::{Duration, Instant};

    let target_ip = target_ip.trim();
    let addr_str = format!("{}:{}", target_ip, port);
    let sock_addr: SocketAddr = addr_str.parse().map_err(|e| format!("잘못된 대상 IP/포트 주소: {}", e))?;
    let timeout = Duration::from_millis(if timeout_ms == 0 { 1000 } else { timeout_ms as u64 });

    let start_time = Instant::now();
    match TcpStream::connect_timeout(&sock_addr, timeout) {
        Ok(_) => {
            let elapsed = start_time.elapsed().as_millis() as u32;
            Ok(TcpPortResult {
                is_open: true,
                latency_ms: elapsed,
                message: format!("포트 {} 연결 성공 ({}ms)", port, elapsed),
            })
        }
        Err(e) => {
            Ok(TcpPortResult {
                is_open: false,
                latency_ms: 0,
                message: format!("포트 {} 연결 불가 또는 타임아웃 ({})", port, e),
            })
        }
    }
}

#[derive(serde::Serialize, serde::Deserialize, Clone, Debug)]
#[allow(non_snake_case)]
pub struct AdapterDistinctionResult {
    pub isVirtual: bool,
    pub isWifi: bool,
    pub isGhostOrFilter: bool,
    pub category: String,
    pub detectionReason: String,
}

pub fn distinguish_adapter_native(name: &str, desc: &str, mac: &str, if_type: u32, tunnel_type: u32) -> AdapterDistinctionResult {
    let name_lower = name.to_lowercase();
    let desc_lower = desc.to_lowercase();
    let mac_upper = mac.to_uppercase();

    let is_filter_or_pseudo = if_type == 24
        || name_lower.contains("loopback")
        || desc_lower.contains("loopback")
        || name_lower.contains("-wfp")
        || name_lower.contains("-npc")
        || name_lower.contains("-qos")
        || name_lower.contains("-virt")
        || name_lower.contains("커널 디")
        || name_lower.contains("kernel debug")
        || desc_lower.contains("kernel debug")
        || desc_lower.contains("lightweight filter")
        || desc_lower.contains("native mac layer")
        || desc_lower.contains("packet scheduler")
        || desc_lower.contains("kdnic")
        || desc_lower.contains("npcap")
        || desc_lower.contains("winpcap")
        || desc_lower.contains("wan miniport")
        || desc_lower.contains("teredo")
        || desc_lower.contains("isatap")
        || desc_lower.contains("6to4")
        || name_lower.contains("wi-fi direct")
        || desc_lower.contains("wi-fi direct")
        || name_lower.contains("wifi direct")
        || desc_lower.contains("wifi direct")
        || name_lower.starts_with("로컬 영역 연결*")
        || name_lower.starts_with("local area connection*")
        || name_lower.contains("bluetooth")
        || desc_lower.contains("bluetooth");

    if is_filter_or_pseudo {
        return AdapterDistinctionResult {
            isVirtual: true,
            isWifi: false,
            isGhostOrFilter: true,
            category: "Pseudo Filter / Ghost".to_string(),
            detectionReason: "Kernel filter driver, pseudo device or loopback".to_string(),
        };
    }

    if tunnel_type != 0 || if_type == 131 || if_type == 142 {
        return AdapterDistinctionResult {
            isVirtual: true,
            isWifi: false,
            isGhostOrFilter: false,
            category: "Virtual Tunnel".to_string(),
            detectionReason: "NDIS Tunnel Interface (VPN/Tunnel Type)".to_string(),
        };
    }

    let mac_hex: String = mac_upper
        .chars()
        .filter(|c| c.is_ascii_hexdigit())
        .collect();
    let is_hypervisor_mac = mac_hex.starts_with("00155D")
        || mac_hex.starts_with("000569")
        || mac_hex.starts_with("000C29")
        || mac_hex.starts_with("005056")
        || mac_hex.starts_with("080027")
        || mac_hex.starts_with("525400")
        || mac_hex.starts_with("00163E")
        || mac_hex.starts_with("001C42");

    if is_hypervisor_mac {
        return AdapterDistinctionResult {
            isVirtual: true,
            isWifi: false,
            isGhostOrFilter: false,
            category: "Virtual Ethernet".to_string(),
            detectionReason: "Hypervisor Virtual MAC OUI Prefix".to_string(),
        };
    }

    let is_virtual = name_lower.contains("가상")
        || desc_lower.contains("가상")
        || name_lower.contains("virtual")
        || desc_lower.contains("virtual")
        || name_lower.contains("vethernet")
        || desc_lower.contains("vethernet")
        || name_lower.contains("vswitch")
        || desc_lower.contains("vswitch")
        || name_lower.contains("hyper-v")
        || desc_lower.contains("hyper-v")
        || name_lower.contains("vmware")
        || desc_lower.contains("vmware")
        || name_lower.contains("vmnet")
        || desc_lower.contains("vmnet")
        || name_lower.contains("virtualbox")
        || desc_lower.contains("virtualbox")
        || name_lower.contains("vbox")
        || desc_lower.contains("vbox")
        || name_lower.contains("wsl")
        || desc_lower.contains("wsl")
        || contains_token_or_prefix(&name_lower, "tap")
        || contains_token_or_prefix(&desc_lower, "tap")
        || contains_token_or_prefix(&name_lower, "tun")
        || contains_token_or_prefix(&desc_lower, "tun")
        || name_lower.contains("tunnel")
        || desc_lower.contains("tunnel")
        || name_lower.contains("wintun")
        || desc_lower.contains("wintun")
        || name_lower.contains("tailscale")
        || desc_lower.contains("tailscale")
        || name_lower.contains("zerotier")
        || desc_lower.contains("zerotier")
        || name_lower.contains("openvpn")
        || desc_lower.contains("openvpn")
        || name_lower.contains("wireguard")
        || desc_lower.contains("wireguard")
        || name_lower.contains("hamachi")
        || desc_lower.contains("hamachi")
        || name_lower.contains("radmin")
        || desc_lower.contains("radmin")
        || name_lower.contains("anyconnect")
        || desc_lower.contains("anyconnect")
        || name_lower.contains("cisco")
        || desc_lower.contains("cisco")
        || name_lower.contains("fortinet")
        || desc_lower.contains("fortinet")
        || name_lower.contains("globalprotect")
        || desc_lower.contains("globalprotect")
        || name_lower.contains("vpn")
        || desc_lower.contains("vpn")
        || name_lower.contains("virtio")
        || desc_lower.contains("virtio")
        || name_lower.contains("ndis virtual")
        || desc_lower.contains("ndis virtual");

    if is_virtual {
        return AdapterDistinctionResult {
            isVirtual: true,
            isWifi: false,
            isGhostOrFilter: false,
            category: "Virtual Ethernet".to_string(),
            detectionReason: "Virtual / Software Adapter Signature Matched".to_string(),
        };
    }

    let is_wifi = if_type == 71
        || name_lower.contains("wi-fi")
        || desc_lower.contains("wi-fi")
        || name_lower.contains("wifi")
        || desc_lower.contains("wifi")
        || name_lower.contains("wireless")
        || desc_lower.contains("wireless")
        || name_lower.contains("wlan")
        || desc_lower.contains("wlan")
        || desc_lower.contains("802.11")
        || name_lower.contains("와이파이")
        || desc_lower.contains("와이파이")
        || name_lower.contains("무선")
        || desc_lower.contains("무선");

    if is_wifi {
        AdapterDistinctionResult {
            isVirtual: false,
            isWifi: true,
            isGhostOrFilter: false,
            category: "Physical Wi-Fi".to_string(),
            detectionReason: "Physical IEEE 802.11 Wireless LAN Hardware".to_string(),
        }
    } else {
        AdapterDistinctionResult {
            isVirtual: false,
            isWifi: false,
            isGhostOrFilter: false,
            category: "Physical Ethernet".to_string(),
            detectionReason: "Physical Dedicated Wired Ethernet Hardware NIC".to_string(),
        }
    }
}
