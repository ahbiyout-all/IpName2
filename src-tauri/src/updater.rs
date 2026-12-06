use serde::Serialize;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{AppHandle, Emitter};

static UPDATE_IN_PROGRESS: AtomicBool = AtomicBool::new(false);
static UPDATE_CANCELLED: AtomicBool = AtomicBool::new(false);

struct UpdateProgressGuard;

impl Drop for UpdateProgressGuard {
    fn drop(&mut self) {
        UPDATE_IN_PROGRESS.store(false, Ordering::SeqCst);
    }
}

#[derive(Serialize, Clone, Debug)]
#[allow(non_snake_case)]
pub struct InstallEnvironmentInfo {
    pub mode: String, // "installed" | "portable-bundle" | "portable-single" | "dev"
    pub exePath: String,
    pub exeDir: String,
    pub hasNativeDll: bool,
    pub isDevBuild: bool,
}

#[derive(Serialize, Clone, Debug)]
#[allow(non_snake_case)]
pub struct UpdateProgressEvent {
    pub stage: String, // "downloading" | "verifying" | "installing" | "relaunching" | "cancelled" | "error"
    pub downloadedBytes: u64,
    pub totalBytes: u64,
    pub percent: u8,
    pub detail: String,
}

fn emit_progress(
    app: &AppHandle,
    stage: &str,
    downloaded_bytes: u64,
    total_bytes: u64,
    percent: u8,
    detail: &str,
) {
    let _ = app.emit(
        "self-update-progress",
        UpdateProgressEvent {
            stage: stage.to_string(),
            downloadedBytes: downloaded_bytes,
            totalBytes: total_bytes,
            percent,
            detail: detail.to_string(),
        },
    );
}

fn validate_github_release_url(url: &str) -> Result<(), String> {
    let trimmed = url.trim();
    if trimmed
        .chars()
        .any(|c| c.is_whitespace() || c.is_control() || c == '\\')
    {
        return Err("Invalid characters in release URL.".to_string());
    }
    if !trimmed.starts_with("https://") {
        return Err("Only HTTPS release URLs are permitted.".to_string());
    }
    let after_scheme = &trimmed["https://".len()..];
    let (host, path) = match after_scheme.find('/') {
        Some(idx) => (&after_scheme[..idx], &after_scheme[idx..]),
        None => return Err("Invalid release URL path.".to_string()),
    };
    let host_lower = host.to_ascii_lowercase();
    if host_lower.is_empty() || host_lower.contains('@') || host_lower.contains(':') {
        return Err(format!("Untrusted update host rejected: {}", host));
    }
    let allowed_host = match host_lower.as_str() {
        "github.com" => {
            path.to_ascii_lowercase().starts_with("/ahbiyout-all/ipname2/")
        }
        "objects.githubusercontent.com"
        | "release-assets.githubusercontent.com"
        | "github-releases.githubusercontent.com" => true,
        _ => false,
    };
    if !allowed_host {
        return Err(format!("Untrusted update host rejected: {}", host));
    }
    Ok(())
}

fn sanitize_version(ver: &str) -> Result<String, String> {
    let cleaned = ver.trim().trim_start_matches(['v', 'V']);
    if cleaned.is_empty()
        || !cleaned
            .chars()
            .all(|c| c.is_ascii_digit() || c == '.')
    {
        return Err("Invalid target version format.".to_string());
    }
    Ok(cleaned.to_string())
}

#[cfg(windows)]
unsafe fn read_registry_sz(
    hkey: windows_sys::Win32::System::Registry::HKEY,
    subkey: &str,
    value_name: &str,
) -> Option<String> {
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::System::Registry::*;

    let subkey_w: Vec<u16> = std::ffi::OsStr::new(subkey)
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();
    let value_w: Vec<u16> = std::ffi::OsStr::new(value_name)
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();

    let mut hsub_key: HKEY = 0;
    if RegOpenKeyExW(hkey, subkey_w.as_ptr(), 0, KEY_READ, &mut hsub_key) != 0 {
        return None;
    }

    let mut val_type: u32 = 0;
    let mut len: u32 = 0;
    if RegQueryValueExW(
        hsub_key,
        value_w.as_ptr(),
        std::ptr::null_mut(),
        &mut val_type,
        std::ptr::null_mut(),
        &mut len,
    ) != 0
    {
        RegCloseKey(hsub_key);
        return None;
    }

    let mut buffer = vec![0u8; len as usize];
    if RegQueryValueExW(
        hsub_key,
        value_w.as_ptr(),
        std::ptr::null_mut(),
        &mut val_type,
        buffer.as_mut_ptr(),
        &mut len,
    ) != 0
    {
        RegCloseKey(hsub_key);
        return None;
    }
    RegCloseKey(hsub_key);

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
        let trimmed = s.trim().to_string();
        if trimmed.is_empty() {
            None
        } else {
            Some(trimmed)
        }
    } else {
        None
    }
}

#[cfg(windows)]
fn normalize_win_path(p: &str) -> String {
    p.trim()
        .trim_matches('"')
        .trim_end_matches(['\\', '/'])
        .to_ascii_lowercase()
}

#[cfg(windows)]
fn is_inno_installed_dir(exe_dir: &std::path::Path) -> bool {
    if exe_dir.join("unins000.exe").exists() {
        return true;
    }
    let dir_norm = normalize_win_path(&exe_dir.to_string_lossy());
    if dir_norm.is_empty() {
        return false;
    }

    use windows_sys::Win32::System::Registry::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE};
    let subkeys = [
        r"Software\Microsoft\Windows\CurrentVersion\Uninstall\{42CD47A3-E248-4866-B615-90BC4296A253}_is1",
        r"Software\Microsoft\Windows\CurrentVersion\Uninstall\IpName2_is1",
        r"Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\{42CD47A3-E248-4866-B615-90BC4296A253}_is1",
        r"Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\IpName2_is1",
    ];
    unsafe {
        for root in [HKEY_LOCAL_MACHINE, HKEY_CURRENT_USER] {
            for subkey in subkeys {
                for val_name in ["InstallLocation", "Inno Setup: App Path"] {
                    if let Some(loc) = read_registry_sz(root, subkey, val_name) {
                        if normalize_win_path(&loc) == dir_norm {
                            return true;
                        }
                    }
                }
            }
        }
    }
    false
}

pub fn detect_install_environment() -> Result<InstallEnvironmentInfo, String> {
    let exe_path = std::env::current_exe()
        .map_err(|e| format!("Failed to resolve executable path: {}", e))?;
    let exe_dir = exe_path
        .parent()
        .ok_or_else(|| "Failed to resolve executable directory.".to_string())?;
    let exe_str = exe_path.to_string_lossy().to_string();
    let dir_str = exe_dir.to_string_lossy().to_string();
    let has_native_dll = exe_dir.join("ipname_core.dll").exists();
    let exe_lower = exe_str.to_ascii_lowercase();
    let is_dev_build = cfg!(debug_assertions) || exe_lower.contains("\\target\\debug\\") || exe_lower.contains("/target/debug/");

    let mode = if is_dev_build {
        "dev".to_string()
    } else {
        #[cfg(windows)]
        {
            if is_inno_installed_dir(exe_dir) {
                "installed".to_string()
            } else if has_native_dll {
                "portable-bundle".to_string()
            } else {
                "portable-single".to_string()
            }
        }
        #[cfg(not(windows))]
        {
            if has_native_dll {
                "portable-bundle".to_string()
            } else {
                "portable-single".to_string()
            }
        }
    };

    Ok(InstallEnvironmentInfo {
        mode,
        exePath: exe_str,
        exeDir: dir_str,
        hasNativeDll: has_native_dll,
        isDevBuild: is_dev_build,
    })
}

#[tauri::command]
pub fn get_update_environment() -> Result<InstallEnvironmentInfo, String> {
    detect_install_environment()
}

#[tauri::command]
pub fn cancel_self_update() -> Result<(), String> {
    UPDATE_CANCELLED.store(true, Ordering::SeqCst);
    Ok(())
}

#[tauri::command]
pub async fn perform_self_update(
    app: AppHandle,
    download_url: String,
    target_version: String,
    asset_kind: String, // "setup" | "portable-bundle" | "portable-single"
) -> Result<(), String> {
    if UPDATE_IN_PROGRESS
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return Err("An update is already in progress.".to_string());
    }
    UPDATE_CANCELLED.store(false, Ordering::SeqCst);

    let result = tauri::async_runtime::spawn_blocking(move || {
        let _guard = UpdateProgressGuard;
        perform_self_update_blocking(&app, &download_url, &target_version, &asset_kind)
    })
    .await
    .map_err(|e| format!("Self-update task join error: {}", e))?;

    result
}

#[cfg(windows)]
fn encode_powershell_utf16(script: &str) -> String {
    use base64::{engine::general_purpose, Engine as _};
    let utf16: Vec<u16> = script.encode_utf16().collect();
    let mut bytes = Vec::with_capacity(utf16.len() * 2);
    for word in utf16 {
        bytes.push((word & 0xFF) as u8);
        bytes.push((word >> 8) as u8);
    }
    general_purpose::STANDARD.encode(&bytes)
}

#[cfg(windows)]
fn perform_self_update_blocking(
    app: &AppHandle,
    download_url: &str,
    target_version: &str,
    asset_kind: &str,
) -> Result<(), String> {
    use std::fs;
    use std::io::{BufRead, BufReader, Read};
    use std::os::windows::process::CommandExt;
    use std::process::{Command, Stdio};

    const CREATE_NO_WINDOW: u32 = 0x08000000;
    const CREATE_NEW_PROCESS_GROUP: u32 = 0x00000200;

    validate_github_release_url(download_url)?;
    let clean_ver = sanitize_version(target_version)?;
    let env_info = detect_install_environment()?;
    if env_info.isDevBuild {
        return Err("Development build cannot self-replace. Test with a release binary.".to_string());
    }

    let kind_norm = match asset_kind.trim() {
        "setup" => "setup",
        "portable-bundle" => "portable-bundle",
        _ => "portable-single",
    };

    let stage_dir = std::env::temp_dir().join(format!("IpName2_Updater_{}", std::process::id()));
    if stage_dir.exists() {
        let _ = fs::remove_dir_all(&stage_dir);
    }
    fs::create_dir_all(&stage_dir)
        .map_err(|e| format!("Failed to create staging directory: {}", e))?;

    if UPDATE_CANCELLED.load(Ordering::SeqCst) {
        let _ = fs::remove_dir_all(&stage_dir);
        emit_progress(app, "cancelled", 0, 0, 0, "Update cancelled by user.");
        return Err("UPDATE_CANCELLED".to_string());
    }

    let staged_filename = match kind_norm {
        "setup" => format!("IpName2_v{}_Setup.exe", clean_ver),
        "portable-bundle" => format!("IpName2_v{}_Portable.zip", clean_ver),
        _ => format!("IpName2_v{}_Portable.exe", clean_ver),
    };
    let part_path = stage_dir.join(format!("{}.part", staged_filename));
    let staged_path = stage_dir.join(&staged_filename);

    emit_progress(app, "downloading", 0, 0, 0, "Connecting to GitHub Releases...");

    let dl_script = r#"
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Net.Http
try {
  [System.Net.ServicePointManager]::SecurityProtocol = ([System.Net.SecurityProtocolType]::Tls12 -bor 3072)
} catch {
  [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.SecurityProtocolType]::Tls12
}
$url = $env:IPNAME_DL_URL
$dest = $env:IPNAME_DL_DEST
$handler = New-Object System.Net.Http.HttpClientHandler
$handler.AllowAutoRedirect = $true
$client = New-Object System.Net.Http.HttpClient($handler)
$client.Timeout = [TimeSpan]::FromMinutes(10)
$ua = if ($env:IPNAME_UA) { $env:IPNAME_UA } else { 'IpName2-AutoUpdater/1.0' }
$client.DefaultRequestHeaders.UserAgent.ParseAdd($ua)
$response = $null
$stream = $null
$fs = $null
try {
  $response = $client.GetAsync($url, [System.Net.Http.HttpCompletionOption]::ResponseHeadersRead).GetAwaiter().GetResult()
  $null = $response.EnsureSuccessStatusCode()
  $total = $response.Content.Headers.ContentLength
  if ($null -eq $total) { $total = [int64]0 }
  $stream = $response.Content.ReadAsStreamAsync().GetAwaiter().GetResult()
  $fs = [System.IO.File]::Open($dest, [System.IO.FileMode]::Create, [System.IO.FileAccess]::Write, [System.IO.FileShare]::None)
  $buffer = New-Object byte[] 65536
  $downloaded = [int64]0
  $sw = [System.Diagnostics.Stopwatch]::StartNew()
  [Console]::WriteLine("PROG|0|$total")
  [Console]::Out.Flush()
  while ($true) {
    $read = $stream.Read($buffer, 0, $buffer.Length)
    if ($read -le 0) { break }
    $fs.Write($buffer, 0, $read)
    $downloaded += $read
    if ($sw.ElapsedMilliseconds -ge 100) {
      [Console]::WriteLine("PROG|$downloaded|$total")
      [Console]::Out.Flush()
      $sw.Restart()
    }
  }
  $fs.Flush()
  [Console]::WriteLine("PROG|$downloaded|$total")
  [Console]::Out.Flush()
} finally {
  if ($fs) { $fs.Dispose() }
  if ($stream) { $stream.Dispose() }
  if ($response) { $response.Dispose() }
  $client.Dispose()
  $handler.Dispose()
}
"#;

    let encoded_dl = encode_powershell_utf16(dl_script);
    let mut child = Command::new("powershell")
        .args([
            "-NoProfile",
            "-NonInteractive",
            "-ExecutionPolicy",
            "Bypass",
            "-WindowStyle",
            "Hidden",
            "-EncodedCommand",
            &encoded_dl,
        ])
        .env("IPNAME_DL_URL", download_url)
        .env("IPNAME_DL_DEST", part_path.to_string_lossy().as_ref())
        .env("IPNAME_UA", concat!("IpName2-AutoUpdater/", env!("CARGO_PKG_VERSION")))
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .creation_flags(CREATE_NO_WINDOW)
        .spawn()
        .map_err(|e| {
            let _ = fs::remove_dir_all(&stage_dir);
            format!("Failed to start update downloader: {}", e)
        })?;

    // Drain stderr concurrently on a background thread to prevent pipe buffer deadlocks.
    let mut stderr_handle = child.stderr.take().map(|mut err_pipe| {
        std::thread::spawn(move || {
            let mut buf = Vec::new();
            let _ = err_pipe.read_to_end(&mut buf);
            String::from_utf8_lossy(&buf).trim().to_string()
        })
    });

    // Spawn a lightweight cancellation watchdog so stalled HTTP headers/reads abort promptly when cancelled.
    let dl_finished = std::sync::Arc::new(AtomicBool::new(false));
    let dl_finished_wd = dl_finished.clone();
    let child_pid = child.id();
    let watchdog = std::thread::spawn(move || {
        while !dl_finished_wd.load(Ordering::SeqCst) {
            if UPDATE_CANCELLED.load(Ordering::SeqCst) {
                let mut tk = Command::new("taskkill");
                tk.args(["/F", "/T", "/PID", &child_pid.to_string()])
                    .stdout(Stdio::null())
                    .stderr(Stdio::null())
                    .creation_flags(CREATE_NO_WINDOW);
                let _ = tk.status();
                break;
            }
            std::thread::sleep(std::time::Duration::from_millis(120));
        }
    });

    let mut last_downloaded: u64 = 0;
    let mut last_total: u64 = 0;

    if let Some(stdout) = child.stdout.take() {
        let reader = BufReader::new(stdout);
        for line_res in reader.lines() {
            if UPDATE_CANCELLED.load(Ordering::SeqCst) {
                dl_finished.store(true, Ordering::SeqCst);
                let _ = child.kill();
                let _ = child.wait();
                let _ = watchdog.join();
                if let Some(h) = stderr_handle.take() {
                    let _ = h.join();
                }
                let _ = fs::remove_dir_all(&stage_dir);
                emit_progress(app, "cancelled", last_downloaded, last_total, 0, "Update cancelled by user.");
                return Err("UPDATE_CANCELLED".to_string());
            }
            if let Ok(line) = line_res {
                if let Some(rest) = line.strip_prefix("PROG|") {
                    let mut parts = rest.split('|');
                    if let (Some(d_str), Some(t_str)) = (parts.next(), parts.next()) {
                        let dl = d_str.trim().parse::<u64>().unwrap_or(last_downloaded);
                        let tot = t_str.trim().parse::<u64>().unwrap_or(last_total);
                        last_downloaded = dl;
                        last_total = tot;
                        let pct = if tot > 0 {
                            ((dl.saturating_mul(100)) / tot).min(100) as u8
                        } else {
                            0
                        };
                        emit_progress(app, "downloading", dl, tot, pct, "Downloading update package...");
                    }
                }
            }
        }
    }

    dl_finished.store(true, Ordering::SeqCst);
    let _ = watchdog.join();

    if UPDATE_CANCELLED.load(Ordering::SeqCst) {
        let _ = child.kill();
        let _ = child.wait();
        if let Some(h) = stderr_handle.take() {
            let _ = h.join();
        }
        let _ = fs::remove_dir_all(&stage_dir);
        emit_progress(app, "cancelled", last_downloaded, last_total, 0, "Update cancelled by user.");
        return Err("UPDATE_CANCELLED".to_string());
    }

    let wait_res = child.wait();
    let err_msg = stderr_handle
        .take()
        .and_then(|h| h.join().ok())
        .unwrap_or_default();

    let exit_status = wait_res.map_err(|e| {
        let _ = fs::remove_dir_all(&stage_dir);
        format!("Download process wait failed: {}", e)
    })?;

    if !exit_status.success() {
        let _ = fs::remove_dir_all(&stage_dir);
        let detail = if err_msg.is_empty() {
            "Failed to download update package from GitHub Releases.".to_string()
        } else {
            err_msg
        };
        emit_progress(app, "error", last_downloaded, last_total, 0, &detail);
        return Err(detail);
    }

    if UPDATE_CANCELLED.load(Ordering::SeqCst) {
        let _ = fs::remove_dir_all(&stage_dir);
        emit_progress(app, "cancelled", last_downloaded, last_total, 0, "Update cancelled by user.");
        return Err("UPDATE_CANCELLED".to_string());
    }

    // Verify downloaded file size and binary magic header
    emit_progress(app, "verifying", last_downloaded, last_total.max(last_downloaded), 100, "Verifying binary integrity...");

    let meta = fs::metadata(&part_path).map_err(|e| {
        let _ = fs::remove_dir_all(&stage_dir);
        format!("Downloaded update file missing: {}", e)
    })?;
    if meta.len() < 102_400 {
        let _ = fs::remove_dir_all(&stage_dir);
        let msg = format!("Downloaded update file is too small ({} bytes).", meta.len());
        emit_progress(app, "error", last_downloaded, last_total, 0, &msg);
        return Err(msg);
    }

    let mut header = [0u8; 2];
    {
        let mut f = fs::File::open(&part_path).map_err(|e| {
            let _ = fs::remove_dir_all(&stage_dir);
            format!("Failed to inspect downloaded artifact: {}", e)
        })?;
        f.read_exact(&mut header).map_err(|e| {
            let _ = fs::remove_dir_all(&stage_dir);
            format!("Failed to read artifact header: {}", e)
        })?;
    }

    let valid_magic = match kind_norm {
        "portable-bundle" => &header == b"PK",
        _ => &header == b"MZ",
    };
    if !valid_magic {
        let _ = fs::remove_dir_all(&stage_dir);
        let msg = "Downloaded artifact failed PE/ZIP signature verification.".to_string();
        emit_progress(app, "error", last_downloaded, last_total, 0, &msg);
        return Err(msg);
    }

    fs::rename(&part_path, &staged_path).map_err(|e| {
        let _ = fs::remove_dir_all(&stage_dir);
        format!("Failed to finalize staged update artifact: {}", e)
    })?;

    if UPDATE_CANCELLED.load(Ordering::SeqCst) {
        let _ = fs::remove_dir_all(&stage_dir);
        emit_progress(app, "cancelled", meta.len(), meta.len(), 0, "Update cancelled by user.");
        return Err("UPDATE_CANCELLED".to_string());
    }

    emit_progress(
        app,
        "installing",
        meta.len(),
        meta.len(),
        100,
        "Preparing self-replacement and automatic relaunch...",
    );

    let apply_script_path = stage_dir.join("apply_update.ps1");
    let apply_script_body = r#"$ErrorActionPreference = 'Stop'
$parentPid = [int]$env:IPNAME_PARENT_PID
$targetExe = $env:IPNAME_TARGET_EXE
$stagedFile = $env:IPNAME_STAGED_FILE
$mode = $env:IPNAME_UPDATE_MODE
$stageDir = $env:IPNAME_STAGE_DIR
$targetDir = Split-Path -Parent $targetExe

$sw = [System.Diagnostics.Stopwatch]::StartNew()
while ($sw.Elapsed.TotalSeconds -lt 25) {
  $proc = Get-Process -Id $parentPid -ErrorAction SilentlyContinue
  if (-not $proc) { break }
  Start-Sleep -Milliseconds 200
}
Start-Sleep -Milliseconds 450

function Copy-WithRetry([string]$src, [string]$dst) {
  $backup = "$dst.ipname_bak"
  if (Test-Path -LiteralPath $backup) {
    Remove-Item -LiteralPath $backup -Force -ErrorAction SilentlyContinue
  }
  $swapped = $false
  for ($i = 0; $i -lt 25; $i++) {
    try {
      if (Test-Path -LiteralPath $dst) {
        Move-Item -LiteralPath $dst -Destination $backup -Force
      }
      Copy-Item -LiteralPath $src -Destination $dst -Force
      if ((Test-Path -LiteralPath $dst) -and ((Get-Item -LiteralPath $dst).Length -gt 0)) {
        $swapped = $true
        break
      }
    } catch {
      if ((Test-Path -LiteralPath $backup) -and (-not (Test-Path -LiteralPath $dst))) {
        try { Move-Item -LiteralPath $backup -Destination $dst -Force } catch {}
      }
      Start-Sleep -Milliseconds 250
    }
  }
  if ((-not $swapped) -and (Test-Path -LiteralPath $backup) -and (-not (Test-Path -LiteralPath $dst))) {
    try { Move-Item -LiteralPath $backup -Destination $dst -Force } catch {}
  }
  if ($swapped -and (Test-Path -LiteralPath $backup)) {
    Remove-Item -LiteralPath $backup -Force -ErrorAction SilentlyContinue
  }
  return $swapped
}

$launchExe = $targetExe
try {
  if ($mode -eq 'setup') {
    $setupProc = Start-Process -FilePath $stagedFile -ArgumentList '/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART','/CLOSEAPPLICATIONS' -Wait -PassThru
    Start-Sleep -Milliseconds 500
    $candidates = @($targetExe)
    $pfDir = [Environment]::GetFolderPath('ProgramFiles')
    if ($pfDir) { $candidates += (Join-Path $pfDir 'IpName2\IpName2.exe') }
    foreach ($regPath in @(
      'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\{42CD47A3-E248-4866-B615-90BC4296A253}_is1',
      'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\{42CD47A3-E248-4866-B615-90BC4296A253}_is1',
      'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\IpName2_is1',
      'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\IpName2_is1'
    )) {
      if (Test-Path $regPath) {
        $loc = (Get-ItemProperty -Path $regPath -Name 'InstallLocation' -ErrorAction SilentlyContinue).InstallLocation
        if ($loc) { $candidates += (Join-Path $loc.TrimEnd('\') 'IpName2.exe') }
      }
    }
    $resolved = $candidates | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -First 1
    if ($resolved) { $launchExe = $resolved }
    if ($setupProc -and ($setupProc.ExitCode -ne 0) -and ($setupProc.ExitCode -ne 3010)) {
      throw "Installer exited with code $($setupProc.ExitCode)."
    }
  } elseif ($mode -eq 'portable-bundle') {
    $extractDir = Join-Path $stageDir 'extracted'
    if (Test-Path -LiteralPath $extractDir) { Remove-Item -LiteralPath $extractDir -Recurse -Force }
    Expand-Archive -LiteralPath $stagedFile -DestinationPath $extractDir -Force
    $newExe = Get-ChildItem -LiteralPath $extractDir -Filter '*.exe' -File | Select-Object -First 1
    if (-not $newExe) {
      throw "Extracted portable archive does not contain an executable."
    }
    $exeSwapped = Copy-WithRetry $newExe.FullName $targetExe
    if (-not $exeSwapped) {
      throw "Failed to replace target executable cleanly."
    }
    foreach ($extra in @('ipname_core.dll', 'IpName2.ico', 'LICENSE')) {
      $extraSrc = Join-Path $extractDir $extra
      if (Test-Path -LiteralPath $extraSrc) {
        $null = Copy-WithRetry $extraSrc (Join-Path $targetDir $extra)
      }
    }
  } else {
    $exeSwapped = Copy-WithRetry $stagedFile $targetExe
    if (-not $exeSwapped) {
      throw "Failed to replace target executable cleanly."
    }
  }
} finally {
  if ($launchExe -and (Test-Path -LiteralPath $launchExe)) {
    Start-Sleep -Milliseconds 300
    Start-Process -FilePath $launchExe -WorkingDirectory (Split-Path -Parent $launchExe)
  }
  Start-Sleep -Milliseconds 800
  if ($stageDir -and (Test-Path -LiteralPath $stageDir)) {
    Remove-Item -LiteralPath $stageDir -Recurse -Force -ErrorAction SilentlyContinue
  }
}
"#;

    let mut bom_content = Vec::with_capacity(3 + apply_script_body.len());
    bom_content.extend_from_slice(&[0xEF, 0xBB, 0xBF]);
    bom_content.extend_from_slice(apply_script_body.as_bytes());
    fs::write(&apply_script_path, &bom_content).map_err(|e| {
        let _ = fs::remove_dir_all(&stage_dir);
        format!("Failed to write self-replace helper script: {}", e)
    })?;

    Command::new("powershell")
        .args([
            "-NoProfile",
            "-NonInteractive",
            "-ExecutionPolicy",
            "Bypass",
            "-WindowStyle",
            "Hidden",
            "-File",
            apply_script_path.to_string_lossy().as_ref(),
        ])
        .env("IPNAME_PARENT_PID", std::process::id().to_string())
        .env("IPNAME_TARGET_EXE", &env_info.exePath)
        .env("IPNAME_STAGED_FILE", staged_path.to_string_lossy().as_ref())
        .env("IPNAME_UPDATE_MODE", kind_norm)
        .env("IPNAME_STAGE_DIR", stage_dir.to_string_lossy().as_ref())
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .creation_flags(CREATE_NO_WINDOW | CREATE_NEW_PROCESS_GROUP)
        .spawn()
        .map_err(|e| {
            let _ = fs::remove_dir_all(&stage_dir);
            format!("Failed to launch self-replace helper: {}", e)
        })?;

    emit_progress(
        app,
        "relaunching",
        meta.len(),
        meta.len(),
        100,
        "Self-replacement scheduled. Relaunching updated application...",
    );

    std::thread::sleep(std::time::Duration::from_millis(350));
    app.exit(0);
    Ok(())
}

#[cfg(not(windows))]
fn perform_self_update_blocking(
    _app: &AppHandle,
    _download_url: &str,
    _target_version: &str,
    _asset_kind: &str,
) -> Result<(), String> {
    Err("Self-update replacement is only supported on Windows.".to_string())
}
