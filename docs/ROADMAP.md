# IpName2 Implementation Roadmap

## Overview
This document tracks high-priority features, reliability fixes, and architecture improvements for **AhBiYout IpName2**.

---

### Task Inventory & Execution Status

#### [ROADMAP-001] CI/CD `npm ci` Lockfile Integrity & Fallback
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `package.json`, `package-lock.json`, `.github/workflows/release.yml`
- **Description**: Resolve `npm ci` EUSAGE failure in GitHub Actions where `@tauri-apps/cli` lockfile version (2.11.3) did not satisfy exact pinned version.
- **Acceptance Criteria**: `npm ci` executes cleanly without error; GitHub Actions release pipeline has fallback protection.
- **Validation**: Executed `npm ci` in clean environment; packages installed and audited cleanly.

#### [ROADMAP-002] Registry Ghost Physical Ethernet Adapter Exclusion
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `src-tauri/src/windows_native.rs`, `src/hooks/useSystemConfig.ts`, `src/App.tsx`
- **Description**: Differentiate and exclude physical Ethernet NICs that only remain as registry remnants (phantom NICs without attached hardware).
- **Acceptance Criteria**:
  1. Interfaces with `OperStatus == IfOperStatusNotPresent` (6) are bypassed.
  2. Physical adapters lacking valid 6-byte hardware MAC addresses or possessing all-zero MACs are strictly excluded regardless of name.
  3. Real PnP hardware presence verified via PowerShell `Get-NetAdapter -IncludeHidden:$false`.
- **Validation**: Source code logic and filter tests pass; ghost entries removed from physical and virtual lists.

#### [ROADMAP-003] Space-Safe Build Automation Pipeline & `.gitkeep-ignore`
- **Priority**: P2
- **Status**: VERIFIED
- **Target Files**: `build.bat`, `.gitkeep-ignore`
- **Description**: Quote environment variables consistently (`set "VAR=VAL"`) to prevent path space failures; parse `.gitkeep-ignore` to clean transient scratch files before build.
- **Acceptance Criteria**: `build.bat` executes without syntax crashes in spaced directory paths.
- **Validation**: Variable syntax standardized; ignore pattern loop tested.

#### [ROADMAP-004] Pure Native DLL & Win32 IPC Layer
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `native/ipname_core/`, `src-tauri/src/windows_native.rs`, `src-tauri/src/lib.rs`
- **Description**: Layer-2 ARP conflict detection (`SendARP`), ICMP Echo ping (`IcmpSendEcho`), and non-blocking TCP port diagnostics.
- **Acceptance Criteria**: Clean FFI types, proper resource cleanup (`IcmpCloseHandle`), and safe Rust wrappers.
- **Validation**: Type definitions and FFI bindings verified.

#### [ROADMAP-005] Triple Lockstep Semantic Version Synchronization (v1.10.4)
- **Priority**: P2
- **Status**: VERIFIED
- **Target Files**: `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `docs/PATCH_NOTES.md`, `docs/DEVELOPMENT.md`, `docs/ARCHITECTURE.md`, `docs/README.md`
- **Description**: Synchronize version numbers across all package manifests, Tauri configuration, Rust metadata, and technical documentation.
- **Acceptance Criteria**: Version `1.10.4` unified across all configuration files and documentation.
- **Validation**: Verified consistency across all repository manifests.

#### [ROADMAP-006] Clean Native Rust Compilation (0 Warnings) & STATIC_VCRUNTIME Migration
- **Priority**: P2
- **Status**: VERIFIED
- **Target Files**: `src-tauri/src/windows_native.rs`, `src-tauri/build.rs`
- **Description**: Eliminate all 11 Rust compiler warnings (`non_snake_case` on struct fields, unused `Ndis` import) and replace deprecated `STATIC_VCRUNTIME` with official `WindowsAttributes::static_vc_runtime(true)` API.
- **Acceptance Criteria**: Rust compilation generates 0 warnings; static VC runtime correctly configured for standalone deployment without external MSVC redistributable dependencies.
- **Validation**: Source code attributes applied and inspected; unused import removed; build script updated.

#### [ROADMAP-007] Multi-IP (One or More IPs per Ethernet Adapter) Full-Stack Support (v1.11.0)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `src-tauri/src/windows_native.rs`, `src/types.ts`, `src/hooks/useSystemConfig.ts`, `src/components/AdapterItem.tsx`, `src/i18n/translations.ts`
- **Description**: Add full-stack support for assigning one or more IP addresses to a single network interface (Ethernet/Wi-Fi). Collect multiple IPv4 unicast addresses via Win32 IP Helper in Rust, bind primary and secondary IPs using `netsh interface ipv4 add address` in PowerShell, provide dynamic "+ Add IP" UI with ARP conflict checking, and enforce strict IP validation.
- **Acceptance Criteria**: Single network interface supports multiple IPs; secondary IPs can be added, edited, conflict-checked, and deleted; netsh commands properly bind all IPs; Semantic Versioning elevated to MINOR `v1.11.0`.
- **Validation**: TypeScript compile passed; UI components and hooks validated; Rust structs updated; documentation synchronized.

#### [ROADMAP-008] Physical vs Virtual Ethernet Rigorous Distinction & UI Indicator (v1.11.0)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `src-tauri/src/windows_native.rs`, `src/types.ts`, `src/hooks/useSystemConfig.ts`, `src/components/AdapterItem.tsx`, `src/App.tsx`, `src/i18n/translations.ts`
- **Description**: Establish unambiguous detection and visual differentiation between physical hardware Ethernet NICs and virtual network adapters (Hyper-V, VMware, WSL, VirtualBox, TAP/TUN, WireGuard, VPNs).
- **Acceptance Criteria**:
  1. `NetworkAdapter` includes `isVirtual: bool` field across Rust and TypeScript.
  2. PowerShell `Get-NetAdapter` queries `Virtual` boolean property and `InterfaceDescription` to cross-validate hardware identity.
  3. UI horizontal tab bar displays clear `[물리]` / `[가상]` / `[Wi-Fi]` tags and color-coded icons (emerald for physical, amber for virtual, blue for Wi-Fi).
  4. Adapter card header shows dedicated `물리 이더넷` / `가상 이더넷` badges and descriptive helper labels (`물리적 하드웨어 랜카드` vs `가상 네트워크 어댑터`).
  5. Segmented filter tabs (`물리 어댑터` / `가상 어댑터` / `전체`) allow instantaneous filtering.
  6. Web preview mock data includes physical Ethernet, Wi-Fi, and virtual Ethernet (`vEthernet (WSL)`) for full fidelity testing.

#### [ROADMAP-009] Secondary IP Conflict Check Self-MAC & Local Adapter Filtering (v1.12.3)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `src/components/AdapterItem.tsx`, `src-tauri/src/windows_native.rs`, `src-tauri/src/lib.rs`, `native/ipname_core/include/ipname_core.h`, `native/ipname_core/src/ipname_core.c`
- **Description**: Prevent secondary IP conflict checks from erroneously flagging the local adapter's own MAC address as a collision when the IP address is already bound to the local network interface.
- **Acceptance Criteria**:
  1. `check_ip_conflict` IPC and `check_ip_conflict_native` accept `own_mac` parameter and whitelist all local network adapters on the host.
  2. If ARP probe receives an answer matching the local adapter's MAC or any local adapter, result is treated as safe (`is_conflict: false`) with positive informative message.
  3. Frontend `AdapterItem.tsx` includes normalized hardware MAC matching (`isSameMac`), form-level internal duplicate validation (primary vs secondary, secondary vs secondary), and automatic state reset on input edit.
  4. Native C DLL provides `IpName_CheckIpConflictEx` with `own_mac` filtering.
- **Validation**: `compile_applet` and `lint_applet` passed cleanly; frontend and backend types synchronized; zero compiler warnings.

#### [ROADMAP-010] Core Files Audit Whitelist & Local Git Script Tracking Isolation (v1.12.5)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `scripts/github/core-manifest.json`, `scripts/github/verify-core-files.cjs`, `scripts/github/prepare-github-sync.bat`, `git-push.bat`, `.gitignore`
- **Description**: Establish a strict 32-file core repository manifest to ensure zero untracked scratch files, temp build artifacts, or prohibited scripts enter GitHub. Ensure `git-push.bat` is strictly retained locally for automated one-click pushing but excluded from remote Git synchronization.
- **Acceptance Criteria**:
  1. `verify-core-files.cjs` strictly audits all 32 build-critical files and purges untracked files with `--clean`.
  2. `git-push.bat` operates locally without being committed to git tracking.
  3. Windows CMD syntax handles special characters (`&`) without premature execution errors.
- **Validation**: Executed `node scripts/github/verify-core-files.cjs --clean` passing with 0 warnings and all 32 files intact.

#### [ROADMAP-011] Node 24 GitHub Actions Runner Migration & Dual Push Triggers (v1.12.6)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `.github/workflows/release.yml`, `git-push.bat`
- **Description**: Upgrade GitHub Actions workflow to eliminate Node 20 deprecation warnings on GitHub Actions runners, and configure dual push triggers (`branches: [ main ]` and `tags: [ 'v*' ]`) plus `workflow_dispatch` so CI/CD compiles Windows installers regardless of whether changes are pushed via AI Studio web sync or local `git-push.bat`.
- **Acceptance Criteria**:
  1. Action steps use Node 24 native versions (`actions/checkout@v5`, `actions/setup-node@v5`, `softprops/action-gh-release@v3`).
  2. Job environment variable `FORCE_JAVASCRIPT_ACTIONS_TO_NODE24: true` applied.
  3. CI/CD workflow triggers on both `main` branch pushes and semantic version tags `v*`.
  4. `git-push.bat` uses label-based error handling (`goto :push_failed`) to prevent CMD parenthesis parsing crashes.
- **Validation**: Workflow syntax verified; batch script executed without command parsing errors.

#### [ROADMAP-012] AI Multi-Project Migration Work Instruction Specification (v1.12.7)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `docs/UPDATE_WORK_INSTRUCTION.md`, `docs/README.md`, `scripts/github/core-manifest.json`
- **Description**: Author comprehensive, copy-pasteable work instructions and AI prompt templates enabling any AI coding assistant to apply the exact v1.12.x architectural upgrades (Layer-2 ARP SendARP with MAC whitelisting, C99 C-ABI DLL engine, Node 24 dual-trigger CI/CD, 32-file core whitelist) to other legacy IP Name applications.
- **Acceptance Criteria**:
  1. Create standalone `docs/UPDATE_WORK_INSTRUCTION.md` with 8 core engineering principles, complete copy-pasteable AI system prompt, and exact C / Rust / TypeScript / YAML code implementations.
  2. Register document in `docs/README.md` index and `scripts/github/core-manifest.json`.
  3. Update all cross-referenced documents in `docs/` (`ARCHITECTURE.md`, `DEVELOPMENT.md`, `DLL_SPECIFICATION.md`, `PATCH_NOTES.md`, `ROADMAP.md`, `VERSIONING_POLICY.md`, `LICENSE_NOTICE.md`).
- **Validation**: Document audited and registered in 34-file core manifest; build and linting clean.

#### [ROADMAP-013] Full-Stack Self-Reflection Audit & Multi-Layer Bugfix (v1.12.8)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `native/ipname_core/src/ipname_core.c`, `native/ipname_core/build.bat`, `src-tauri/src/windows_native.rs`, `installer/setup.iss`, `.github/workflows/release.yml`, `bin/postbuild-rename.cjs`, `build.bat`, `src/hooks/useSystemConfig.ts`, `src/components/AdapterItem.tsx`, `src/App.tsx`, `src/components/Footer.tsx`, `src/components/Modal.tsx`, `src/components/QuickDnsSettings.tsx`, `src/hooks/useGitHubUpdate.ts`, `src/hooks/useRealIp.ts`, `src/i18n/translations.ts`
- **Description**: Perform a comprehensive self-reflection audit across all layers (C99 DLL, Rust Win32 backend, Inno Setup & CI/CD pipeline, React/TypeScript frontend) and resolve memory safety, packaging, build failure masking, and React state-desync bugs.
- **Acceptance Criteria**:
  1. Fix `IpName_PingIpv4` use-after-free, `IpName_CheckTcpPort` missing `WSAStartup`/`WSACleanup`, `strncpy` NUL termination, MSVC `/utf-8` compilation, and `"tap"`/`"tun"` token-boundary matching in C99 & Rust.
  2. Replace runtime `{src}` existence checks in `installer/setup.iss` with compile-time `#ifexist` directives so `ipname_core.dll` and `LICENSE` are properly packaged; propagate CI/CD exit codes in `release.yml` and `postbuild-rename.cjs`.
  3. Stop re-sorting `primaryIp` during user typing, reset conflict/ping states cleanly on adapter/mode changes, enforce strict 4-octet/NetBIOS validation, and derive displayed versions dynamically from `CURRENT_VERSION`.
- **Validation**: Triple Lockstep version `1.12.8` synchronized; core-manifest audit (`--clean`), Vite production build, and TypeScript lint verified.

#### [ROADMAP-014] Round 2 Deep Audit: Strict Parsing, ARP Hijack Protection & Build Hygiene (v1.12.9)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `native/ipname_core/src/ipname_core.c`, `src-tauri/src/windows_native.rs`, `src/hooks/useSystemConfig.ts`, `src/hooks/useGitHubUpdate.ts`, `src/App.tsx`, `src/components/{Footer,CopyButton,Modal,ConfirmModal,Header,SystemSection,AdapterItem}.tsx`, `build.bat`, `build.ps1`, `fix-icon.cjs`
- **Description**: Resolve deeper edge-case flaws uncovered in a full-file Round 2 review: strict C99 IPv4 parsing and `snprintf`/`toupper((unsigned char))` hygiene, Rust MAC length clamping and removal of external IP conflict masking, React contiguous subnet mask + error rollback + CMD ping injection/hang fixes, and safe `build.bat`/`build.ps1` cleanup without risking `git-push.bat`.
- **Acceptance Criteria**:
  1. Replace `sscanf` & remaining `strncpy` calls in `ipname_core.c`; clamp `PhysicalAddressLength` and eliminate non-MAC target-IP masking in `windows_native.rs`.
  2. Enforce contiguous subnet mask & valid host IPv4 checks, roll back failed adapter toggles, sanitize CMD ping fallback, add `AbortController` fetch timeout and `Escape`/clipboard fallbacks.
  3. Fix `build.bat` unsafe `.gitkeep-ignore` deletion loop, standardize `build.ps1` step counters/exit checks, and propagate non-zero errors in `fix-icon.cjs`.
- **Validation**: Triple Lockstep version `1.12.9` synchronized; core-manifest audit (`--clean`), Vite production build, and TypeScript lint verified.

#### [ROADMAP-015] Round 3 Deep Audit: Theme Token Parity, CMD Shell Quoting & Async/Pointer Hardening (v1.12.10)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `src/index.css`, `src/App.tsx`, `src/components/AdapterItem.tsx`, `src/hooks/{useSystemConfig,useRealIp,useGitHubUpdate}.ts`, `src-tauri/src/windows_native.rs`, `native/ipname_core/src/ipname_core.c`, `installer/setup.iss`
- **Description**: Resolve Round 3 deep audit defects across CSS theme tokens, Windows `cmd /c start` invocation arguments, async ping/Real-IP race conditions, whitespace/secondary-DNS/workgroup banner edge cases, Win32 NULL pointer checks, and Inno Setup uninstaller robustness.
- **Acceptance Criteria**:
  1. Complete Tailwind v4 `@theme` and per-theme CSS variables (`--primary-foreground`, `--card-hover`, `--foreground`, `--background`, `--secondary`, `--muted`, `--muted-foreground`) in `src/index.css`.
  2. Pass explicit `start` window titles and separate `'ping', '-t', dnsTarget` args in `src/App.tsx`; guard async ping/Real-IP/conflict mock timers on unmount or adapter switch; trim optional network inputs and preserve standalone `secondaryDns` in `useSystemConfig.ts`.
  3. Add Win32 `AdapterName`/`FriendlyName` `.is_null()` checks and `Ipv4Addr::from_str` strict parsing in `windows_native.rs`, align `ipname_core.c` filter parity, and add `FileExists`/`waituntilterminated` guards in `installer/setup.iss`.
- **Validation**: Triple Lockstep version `1.12.10` synchronized; core-manifest audit (`--clean`), Vite production build, and TypeScript lint verified.

#### [ROADMAP-016] Fast Startup SWR Cache, Parallel Win32 Fast Path & Async Runtime Optimization (v1.13.0)
- **Priority**: P0
- **Status**: VERIFIED
- **Target Files**: `src/hooks/{useSystemConfig,useRealIp,useGitHubUpdate}.ts`, `src/App.tsx`, `src/i18n/translations.ts`, `src-tauri/src/lib.rs`, `src-tauri/Cargo.toml`, `vite.config.ts`
- **Description**: Eliminate blocking full-screen startup spinners and PowerShell cold-start stalls via SWR snapshot caching, parallel Win32 enumeration with non-blocking deferred PowerShell enrichment, Tokio `spawn_blocking` offloading, adaptive post-apply polling, lazy modal loading, and Cargo/Vite build optimizations.
- **Acceptance Criteria**:
  1. Hydrate cached system info and adapters on mount (`ipname2_startup_snapshot_v1`), fetch `get_system_info` + `get_adapters` in parallel, and merge deferred `Get-NetAdapter` disabled/virtual results without overwriting in-progress edits (`dirtyAdapterIdsRef`).
  2. Offload blocking Win32/PowerShell commands to `tauri::async_runtime::spawn_blocking` and configure `[profile.release]` (`opt-level = 3`, `lto = "thin"`, `codegen-units = 1`, `panic = "abort"`, `strip = true`).
  3. Replace hardcoded `2.5s–3.0s` post-apply sleeps with adaptive `get_adapters` polling, defer background WAN IP & GitHub API fetches via `requestIdleCallback`, lazy-load modals, and configure Vite `manualChunks`.
- **Validation**: Triple Lockstep version `1.13.0` synchronized; core-manifest audit (`--clean`), Vite production build, and TypeScript lint verified.

#### [ROADMAP-017] Round 4 Deep Audit: Adaptive Polling Parity, Dirty-Edit Preservation & Input/Native Hardening (v1.13.1)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `src/hooks/useSystemConfig.ts`, `src/components/{AdapterItem,SystemSection}.tsx`, `src/index.css`, `src-tauri/src/windows_native.rs`, `native/ipname_core/src/ipname_core.c`, `vite.config.ts`
- **Description**: Resolve Round 4 deep self-reflection defects uncovered after the `v1.13.0` fast-startup optimization across adaptive post-apply polling, failed-save dirty edit preservation, keyboard/mid-save input locking, Win32/C99 DNS & ARP edge cases, and Vite port parsing.
- **Acceptance Criteria**:
  1. Verify all applied fields (`ipAddress`, `gateway`, `primaryDns`, `secondaryDns`, `additionalIps`, `isEnabled`, `isDhcp`) in `saveNetworkConfig` polling and `matched?.isEnabled === true` in `toggleAdapterEnabled` polling; preserve dirty user edits on `response.code !== 0`, scope dirty-ref clearing per target, pass `!systemInfo.isAdmin` to `rebootSystem`, and synchronize Web Preview mock SWR snapshots.
  2. Enforce `disabled` attributes across primary/secondary IP & system inputs and controls during DHCP, disabled-adapter, or `isSaving` states, and align `.input-field:disabled` CSS styling.
  3. Skip `0.0.0.0`/duplicate DNS entries in `windows_native.rs`, ignore all-zero MAC `SendARP` replies in both Rust & C99 DLL, and harden `VITE_PORT` parsing in `vite.config.ts`.
- **Validation**: Triple Lockstep version `1.13.1` synchronized; core-manifest audit (`--clean`), Vite production build, and TypeScript lint verified.

#### [ROADMAP-018] GitHub Repository Hygiene, 6-Stage Secret/Lockstep Gate & CI Caching (v1.13.2)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `package.json`, `package-lock.json`, `fix-icon.cjs`, `.env.example`, `src/components/Footer.tsx`, `scripts/github/{core-manifest.json,verify-core-files.cjs}`, `.github/workflows/release.yml`, `README.md`, `docs/*`
- **Description**: Clean unused dependencies/native addons and duplicate unreferenced binary icon assets before GitHub upload, upgrade `verify-core-files.cjs` to a 6-stage hygiene/secret/version-lockstep gate covering 48 essential files, add npm/Rust caching and fast-fail validation steps to CI/CD while preserving `main` + `v*` dual auto-release triggers, and align all repository documentation.
- **Acceptance Criteria**:
  1. Remove unused packages (`@google/genai`, `better-sqlite3`, `dotenv`, `express`, `@types/express`, `autoprefixer`, `tsx`, `vite-plugin-pwa`), move `jimp` to `devDependencies`, clean `Footer.tsx` & `.env.example`, delete duplicate `public/appIcon.png` & `public/icon1.ico`, and regenerate `package-lock.json`.
  2. Expand `core-manifest.json` to 48 required core files and upgrade `verify-core-files.cjs` with whitelist extra-file detection, secret/PII leak scanning, and 10-target Triple Lockstep version validation.
  3. Enable `cache: 'npm'`, `Swatinem/rust-cache@v2`, `verify-core-files.cjs`, and `npm run lint` fast-fail gates in `.github/workflows/release.yml`.
- **Validation**: Triple Lockstep version `1.13.2` synchronized; 6-stage `verify-core-files.cjs --clean`, Vite production build, and TypeScript lint verified.

#### [ROADMAP-019] Round 5 Deep Audit: Placeholder Filtering, ARP Race Guards, Win32 DHCP Alignment & Strict OUI Prefix (v1.13.3)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `src/App.tsx`, `src/components/{AdapterItem,UpdateModal}.tsx`, `src/hooks/useSystemConfig.ts`, `src-tauri/src/windows_native.rs`, `native/ipname_core/src/ipname_core.c`, `build.ps1`, `docs/*`
- **Description**: Resolve Round 5 self-reflection findings across frontend placeholder isolation, async ARP conflict race conditions, safe external link handling, disabled adapter GUID continuity, Win32 `0.0.0.0` & DHCP registry priority alignment, C99 DLL strict 6-hex OUI prefix matching, PowerShell build hygiene parity, and duplicate ROADMAP cleanup.
- **Acceptance Criteria**:
  1. Derive `validAdapters` in `App.tsx` so `loading`/`error`/ghost stubs never inflate counts or expose bottom controls; add request-generation tracking in `AdapterItem.tsx` conflict probes and replace `window.open` in `UpdateModal.tsx` with guarded `<a target="_blank">`.
  2. Select `InterfaceGuid` in `useSystemConfig.ts` Phase 2 `Get-NetAdapter` enrichment; skip `0.0.0.0` unicast/gateway entries and prioritize `DhcpIPAddress` when `is_dhcp` is true in `windows_native.rs`.
  3. Replace OUI substring matching in `ipname_core.c` with strict 6-hex prefix comparison including Xen (`00:16:3E`) and Parallels (`00:1C:42`), align `build.ps1` with `build.bat`, and clean duplicated `ROADMAP-018`.
- **Validation**: Triple Lockstep version `1.13.3` synchronized across all 10 targets; 6-stage `verify-core-files.cjs`, Vite production build, and TypeScript lint verified.

#### [ROADMAP-020] Footer & About Modal Affiliation Branding Update (v1.13.4)
- **Priority**: P2
- **Status**: VERIFIED
- **Target Files**: `src/components/Footer.tsx`, `README.md`, `docs/*`
- **Description**: Update the bottom footer and About modal affiliation link/tooltip to `(주)청운정보시스템 ( cisnet.co.kr )` (`https://cisnet.co.kr`) with `whitespace-nowrap` layout protection for the 650px fixed desktop viewport.
- **Acceptance Criteria**:
  1. Display `(주)청운정보시스템 ( cisnet.co.kr )` cleanly in both the footer bar and the About modal without mid-phrase line breaking.
  2. Synchronize Triple Lockstep version `1.13.4` across all 10 targets and documentation.
- **Validation**: Triple Lockstep version `1.13.4` synchronized across all 10 targets; 6-stage `verify-core-files.cjs`, Vite production build, and TypeScript lint verified.

#### [ROADMAP-021] Round 6 Deep Audit: Tauri External Link Guard, ARP Rejection Safety, Save Re-entrancy Lock & Mask Polling (v1.13.5)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `src/components/{Footer,AdapterItem}.tsx`, `src/hooks/{useSystemConfig,useGitHubUpdate}.ts`, `src-tauri/src/windows_native.rs`, `.github/workflows/release.yml`, `docs/*`
- **Description**: Resolve Round 6 self-reflection findings across desktop WebView2 external navigation, Tauri string error handling in ARP probes, synchronous single-flight save locking, subnet mask adaptive polling, overlapping update check cancellation, and empty GUID registry safety.
- **Acceptance Criteria**:
  1. Route all external links in `Footer.tsx` through `isTauriEnv()` + `@tauri-apps/plugin-shell` `open()`.
  2. Validate host IPv4 upfront in `AdapterItem.tsx` conflict probes and treat Tauri string rejections as `is_conflict: true` warnings rather than green success.
  3. Enforce `isSavingRef` single-flight guard and `subnetMask` adaptive polling parity in `useSystemConfig.ts`; cancel overlapping fetches via `AbortController` + generation counter in `useGitHubUpdate.ts`.
  4. Guard empty adapter GUIDs in `windows_native.rs` registry reads and align `release.yml` affiliation text.
- **Validation**: Triple Lockstep version `1.13.5` synchronized across all 10 targets; 6-stage `verify-core-files.cjs`, Vite production build, and TypeScript lint verified.

#### [ROADMAP-022] Vertical Viewport Expansion (650x920) & ExternalLink Duplicate Launch Fix (v1.13.6)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `src-tauri/tauri.conf.json`, `src/App.tsx`, `src/components/{ExternalLink,Footer,UpdateModal}.tsx`, `AGENTS.md`, `README.md`, `docs/*`
- **Description**: Expand the desktop window vertical height from `800px` to `920px` so the entire interface down to the bottom footer fits in a single view without vertical scrolling, and eliminate simultaneous duplicate browser window launches when clicking external links in Tauri WebView2.
- **Acceptance Criteria**:
  1. Set Tauri main window dimensions to `650x920` (`minWidth: 650`, `minHeight: 760`) and refine `App.tsx` / `Footer.tsx` spacing so all panels and footer items display together cleanly.
  2. Introduce `ExternalLink.tsx` rendering a cooldown-guarded `<button>` backed by `@tauri-apps/plugin-shell` `open()` inside Tauri and a standard `<a target="_blank">` in web preview, replacing raw external anchors in `Footer.tsx` and `UpdateModal.tsx`.
  3. Synchronize documentation and Triple Lockstep version `1.13.6` across all 10 targets.
- **Validation**: Triple Lockstep version `1.13.6` synchronized across all 10 targets; 6-stage `verify-core-files.cjs`, Vite production build, and TypeScript lint verified.

#### [ROADMAP-023] Footer & About Modal Direct GitHub Repository URL Alignment (v1.13.7)
- **Priority**: P2
- **Status**: VERIFIED
- **Target Files**: `src/components/Footer.tsx`, `README.md`, `docs/*`
- **Description**: Point the bottom footer GitHub shortcut, About modal GitHub link, and `IpNameCore Native DLL` license entry directly to `https://github.com/AhBiYout-all/IpName2` with overflow-safe truncation in the About grid.
- **Acceptance Criteria**:
  1. Update all GitHub links/tooltips/labels in `Footer.tsx` to `https://github.com/AhBiYout-all/IpName2`.
  2. Synchronize Triple Lockstep version `1.13.7` across all 10 targets and documentation.
- **Validation**: Triple Lockstep version `1.13.7` synchronized across all 10 targets; 6-stage `verify-core-files.cjs`, Vite production build, and TypeScript lint verified.

#### [ROADMAP-024] Automatic Browser Language Detection & 4-Language Dynamic Support (v1.13.8)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `src/contexts/LanguageContext.tsx`, `src/i18n/translations.ts`, `src/components/Footer.tsx`, `src/hooks/useSystemConfig.ts`, `README_EN.md`, `README_JA.md`, `README_ZH.md`, `docs/*`
- **Description**: Implement automatic user language detection (`ko`, `en`, `ja`, `zh`) based on browser locale (`navigator.language`) on first load, provide manual language switcher buttons in the footer (KR, EN, JP, CN), fully translate all UI labels and messages for Korean, English, Japanese, and Chinese, and dynamically localize PowerShell execution script comment headers matching the active app language.
- **Acceptance Criteria**:
  1. `LanguageContext` auto-detects browser locale on startup if no manual override is saved in `safeStorage`.
  2. Footer provides quick language toggle buttons for Korean, English, Japanese, and Chinese.
  3. `translations.ts` includes complete dictionaries for all 4 languages.
  4. Generated PowerShell scripts in `useSystemConfig.ts` include localized header comments (`# ...`) matching the active language.
  5. Synchronize Triple Lockstep version `1.13.8` across all 10 targets and documentation.
- **Validation**: Triple Lockstep version `1.13.8` synchronized across all 10 targets; 6-stage `verify-core-files.cjs`, Vite production build, and TypeScript lint verified.

#### [ROADMAP-025] Round 7 Self-Reflection & Deep Audit: Complete 4-Lang Parity, Closure Fix & Win32 UB Safety (v1.13.9)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `src/i18n/translations.ts`, `src/contexts/LanguageContext.tsx`, `src/components/{Header,SubnetMaskSelector,CopyButton,Footer,UpdateModal,AdapterItem}.tsx`, `src/hooks/{useSystemConfig,useGitHubUpdate,useRealIp}.ts`, `src/App.tsx`, `src-tauri/src/windows_native.rs`, `README*.md`, `docs/*`
- **Description**: Conduct a comprehensive Round 7 Self-Reflection audit resolving Header 2-language cycling bug, stale `language` closure in dynamic PowerShell scripts, `<html lang>` sync, all remaining hardcoded Korean UI/diagnostic/update strings across 4 languages, unaligned `*const u16` UB & missing `lpSockaddr.is_null()` guards in Win32 native Rust code, and 52-file documentation parity.
- **Acceptance Criteria**:
  1. Cycle through `['ko', 'en', 'ja', 'zh']` cleanly in `Header.tsx` and sync `document.documentElement.lang` in `LanguageContext.tsx`.
  2. Fix missing `language` dependencies in `useSystemConfig.ts` (`saveSystemInfo`, `saveNetworkConfig`, `toggleAdapterEnabled`) and inject localized per-command PowerShell comments via `getScriptComments(language)`.
  3. Add 48 symmetrical keys to `translations.ts` and localize `UpdateModal`, `useGitHubUpdate`, `SubnetMaskSelector`, `AdapterItem`, `App`, `Footer`, `CopyButton`, and `useRealIp` across all 4 languages.
  4. Replace unaligned `*const u16` casts in `windows_native.rs` with `chunks_exact(2)` + `u16::from_le_bytes` and guard `lpSockaddr.is_null()` across all 3 Win32 address loops.
  5. Synchronize Triple Lockstep version `1.13.9` across all 10 targets, 52 manifest files, multilingual READMEs, and `docs/*`.
- **Validation**: Triple Lockstep version `1.13.9` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (52 core files), Vite production build, and TypeScript lint verified.

#### [ROADMAP-026] Inno Setup 6-Stage Installer Flow Optimization (v1.13.10)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `installer/setup.iss`, `docs/*`, `README*.md`
- **Description**: Restructure the Inno Setup installer execution sequence into a streamlined 6-stage workflow: force-kill running instances -> uninstall/overwrite/cancel prompt on existing install -> MIT license declaration -> installation -> Finish-page desktop shortcut checkbox -> Finish-page app launch.
- **Acceptance Criteria**:
  1. Force-terminate running `IpName2.exe`/`ipname2.exe` instances immediately at the beginning of `InitializeSetup()` and `InitializeUninstall()`.
  2. Query 64-bit/32-bit uninstall registry entries and present a clear `MB_YESNOCANCEL` prompt (`Yes`: clean uninstall & install, `No`: direct overwrite, `Cancel`: abort).
  3. Enable `LicenseFile=..\LICENSE` and `DisableWelcomePage=yes`, remove the intermediate `[Tasks]` page, and place the default-checked `CreateDesktopShortcut` checkbox cleanly above the default-checked app launch option on `wpFinished` (plus `[UninstallDelete]` cleanup and silent install support).
  4. Synchronize Triple Lockstep version `1.13.10` across all 10 targets and documentation.
- **Validation**: Triple Lockstep version `1.13.10` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (52 core files), Vite production build, and TypeScript lint verified.

#### [ROADMAP-027] GitHub Releases Portable EXE & ZIP Packaging (v1.13.11)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `.github/workflows/release.yml`, `src/hooks/useGitHubUpdate.ts`, `.gitignore`, `scripts/github/verify-core-files.cjs`, `docs/*`, `README*.md`
- **Description**: Extend the GitHub Actions CI/CD release pipeline to package and publish both a standalone single-file portable executable (`IpName2_vX.Y.Z_Portable.exe`) and a bundled portable ZIP archive (`IpName2_vX.Y.Z_Portable.zip` containing `IpName2.exe`, `ipname_core.dll`, `IpName2.ico`, `LICENSE`) alongside the Inno Setup installer (`_Setup.exe`), while safeguarding in-app updater asset selection priority.
- **Acceptance Criteria**:
  1. Generate `dist-portable/IpName2_v*_Portable.exe` and `dist-portable/IpName2_v*_Portable.zip` in `.github/workflows/release.yml` and attach all three artifacts (`_Setup.exe`, `_Portable.exe`, `_Portable.zip`) to GitHub Releases.
  2. Prioritize `/setup.*\.exe$/i` (and non-portable `.exe`/`.msi`) over `_Portable.exe` in `useGitHubUpdate.ts` so in-app auto-updates always download the installer first regardless of GitHub asset alphabetical ordering.
  3. Register `dist-portable/` in `.gitignore` and `verify-core-files.cjs` `ignoredScanDirs`.
  4. Synchronize Triple Lockstep version `1.13.11` across all 10 targets, multilingual READMEs, and documentation.
- **Validation**: Triple Lockstep version `1.13.11` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (52 core files), Vite production build, and TypeScript lint verified.

#### [ROADMAP-028] GitHub Releases Latest-3 Binary Asset Retention Policy (v1.13.12)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `.github/workflows/release.yml`, `docs/*`, `README*.md`
- **Description**: Automatically retain binary assets only for the latest 3 published GitHub Releases after CI/CD upload completes, while deleting only attached binary assets on older releases and preserving release notes, titles, tags, and release history (with local build cleanup logic left unchanged).
- **Acceptance Criteria**:
  1. Paginate and sort published releases in `.github/workflows/release.yml` after `softprops/action-gh-release@v3` completes, protecting the top 3 releases (including the current tag).
  2. Delete only attached binary assets (`DELETE /repos/{owner}/{repo}/releases/assets/{asset_id}`) from releases beyond the latest 3 while preserving release notes, title, tag, and history.
  3. Keep local build file cleanup logic (`build.bat`, `build.ps1`, `verify-core-files.cjs`) untouched.
  4. Synchronize Triple Lockstep version `1.13.12` across all 10 targets, multilingual READMEs, and documentation.
- **Validation**: Triple Lockstep version `1.13.12` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (52 core files), Vite production build, and TypeScript lint verified.

#### [ROADMAP-029] Inno Setup Windows Add/Remove Programs Registration & Existing Install Detection Fix (v1.13.13)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `installer/setup.iss`, `docs/*`, `README*.md`
- **Description**: Explicitly register IpName2 in Windows Add/Remove Programs (Apps & Features) with complete `VersionInfo*` and uninstall metadata, fix the Pascal Script `{{` AppId brace mismatch that prevented existing installation registry detection, reinforce `ssInstall` pre-copy force-termination, and standardize desktop shortcut creation/cleanup across all 6 setup stages.
- **Acceptance Criteria**:
  1. Set `Uninstallable=yes`, `CreateUninstallRegKey=yes`, `VersionInfo*`, `UninstallDisplayName`, and `UninstallDisplayIcon` in `[Setup]`.
  2. Separate `#define MyAppGuid` (single `{`) from `#define MyAppId` (double `{{`) so `QueryUninstallKey` accurately detects `{42CD47A3-...}_is1` and fallback `IpName2_is1` across 64-bit/32-bit registry views before prompting Uninstall/Overwrite/Cancel.
  3. Enforce `ForceKillRunningApp()` in `InitializeSetup`, `InitializeUninstall`, and `CurStepChanged(ssInstall)`, keep `wpLicense`, place Desktop Shortcut (`{autodesktop}\IpName2.lnk`) checkbox above Launch Application (`shellexec`) on `wpFinished`, and clean both `{autodesktop}`/`{userdesktop}` shortcuts on uninstall.
  4. Synchronize Triple Lockstep version `1.13.13` across all 10 targets, multilingual READMEs, and documentation.
- **Validation**: Triple Lockstep version `1.13.13` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (52 core files), Vite production build, and TypeScript lint verified.

#### [ROADMAP-030] Inno Setup Streamlined Auto-Uninstall & Direct License-to-Install 6-Stage Flow (v1.13.14)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `installer/setup.iss`, `.github/workflows/release.yml`, `docs/*`, `README*.md`
- **Description**: Streamline the Inno Setup installer flow by removing the Uninstall/Overwrite confirmation prompt and performing automatic clean uninstallation of any detected prior installation before proceeding directly through MIT License (`wpLicense`) -> Install (`DisableDirPage=yes`, `DisableReadyPage=yes`, official Windows Add/Remove Programs registration & Firewall rules) -> Finish-page Desktop Shortcut checkbox -> Launch Application (`shellexec`).
- **Acceptance Criteria**:
  1. Force-terminate running `IpName2.exe`/`ipname2.exe` processes (`ForceKillRunningApp()`), then automatically execute silent clean uninstall (`/VERYSILENT /NORESTART /SUPPRESSMSGBOXES`) when `GetUninstallString()` locates an existing `{#MyAppGuid}_is1` or `{#MyAppName}_is1` registry entry.
  2. Configure `DisableWelcomePage=yes`, `DisableProgramGroupPage=yes`, `DisableDirPage=yes`, and `DisableReadyPage=yes` so `wpLicense` transitions directly into installation (`wpInstalling`) and `wpFinished` (`DesktopShortcutCheck` + `shellexec` launch).
  3. Preserve full Windows Add/Remove Programs registration (`Uninstallable=yes`, `CreateUninstallRegKey=yes`, `VersionInfo*`) and firewall cleanup (`[UninstallRun]`/`[UninstallDelete]`).
  4. Synchronize Triple Lockstep version `1.13.14` across all 10 targets, CI release notes, multilingual READMEs, and documentation.
- **Validation**: Triple Lockstep version `1.13.14` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (52 core files), Vite production build, and TypeScript lint verified.

#### [ROADMAP-031] Round 8 Self-Reflection & Deep Audit: Theme Variant, Localized Diagnostics, Stable Keys & Win32/Installer Parity (v1.13.15)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `src/index.css`, `src/App.tsx`, `src/components/*`, `src/hooks/*`, `src/i18n/translations.ts`, `src-tauri/src/windows_native.rs`, `native/ipname_core/src/ipname_core.c`, `installer/setup.iss`, `docs/*`, `README*.md`
- **Description**: Resolve Tailwind v4 `@custom-variant dark` and missing utility/keyframe definitions, wire `UpdateModal` `isChecking` feedback and modal ARIA semantics, eliminate hardcoded Korean leaks in Ping/ARP diagnostics across 4 languages, stabilize secondary IP row keys (`secRowKeysRef`), harden `toggleAdapterEnabled` rollback & `isWifiAdapter`/`isFilterOrPseudoAdapter` matching in `useSystemConfig.ts`, align Win32/C99 `vSwitch`/Wi-Fi/ICMP `GetLastError` handling, and localize Inno Setup shortcut/firewall labels.
- **Acceptance Criteria**:
  1. Restore `@custom-variant dark`, `.no-scrollbar`, `spin-slow`, `.animate-in`, synchronous `Header.tsx` theme initialization, accessible modal attributes (`role="dialog" aria-modal="true"`), and `UpdateModal` `isChecking` spinner.
  2. Localize all Ping/ARP diagnostic states (`PingDisplayState`, `ConflictDisplayState`) and timestamps across `ko`/`en`/`ja`/`zh`, and replace mutable `additionalIps` index keys with monotonic `rowKey` references.
  3. Synchronize `vSwitch`/Wi-Fi classification and `IcmpSendEcho` `GetLastError` handling across `windows_native.rs`, `ipname_core.c`, and `useSystemConfig.ts`, and localize `[Icons]`/`[Run]` labels in `installer/setup.iss`.
  4. Synchronize Triple Lockstep version `1.13.15` across all 10 targets, multilingual READMEs, and documentation.
- **Validation**: Triple Lockstep version `1.13.15` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (52 core files), Vite production build, and TypeScript lint verified.

#### [ROADMAP-032] Self-Replacing & Auto-Relaunching Auto-Update Module (v1.14.0)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `src-tauri/src/updater.rs`, `src-tauri/src/lib.rs`, `src/hooks/useGitHubUpdate.ts`, `src/components/UpdateModal.tsx`, `src/components/Modal.tsx`, `src/App.tsx`, `src/types.ts`, `src/i18n/translations.ts`, `scripts/github/core-manifest.json`, `docs/*`, `README*.md`
- **Description**: Implement an end-to-end Windows self-update module that automatically recognizes newer GitHub Releases, selects the matching asset for installed (`_Setup.exe`), portable bundle (`_Portable.zip`), or portable standalone (`_Portable.exe`) deployments, downloads with real-time progress events, verifies PE/ZIP signatures, safely self-replaces the running binary via a detached helper with rollback protection, and automatically relaunches the updated application.
- **Acceptance Criteria**:
  1. Detect runtime install mode (`installed` via `unins000.exe`/registry vs `portable-bundle` vs `portable-single` vs `dev`) in `src-tauri/src/updater.rs` and enforce HTTPS GitHub host allowlisting plus `MZ`/`PK` binary header verification.
  2. Stream download progress (`self-update-progress`) with cancel support (`cancel_self_update`), exit cleanly (`app.exit(0)`), replace running binary (or run silent Inno Setup upgrade) with `.ipname_bak` rollback safety, and automatically relaunch the updated app.
  3. Trigger a 5-second grace countdown upon recognizing an update when auto self-update is enabled, lock modal close during critical replacement (`preventClose`), prevent restart loops (`ipname_last_self_updated_*`), and translate all UI/progress states across `ko`/`en`/`ja`/`zh`.
  4. Register `src-tauri/src/updater.rs` in `core-manifest.json` (53 essential files) and synchronize version `1.14.0` across all 10 lockstep targets, multilingual READMEs, and documentation.
- **Validation**: Triple Lockstep version `1.14.0` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (53 core files), Vite production build, and TypeScript lint verified.

#### [ROADMAP-033] Official Channel, Copyright, GitHub URL & Affiliation (`www.cisnet.co.kr`) Parity (v1.14.1)
- **Priority**: P2
- **Status**: VERIFIED
- **Target Files**: `src/components/Footer.tsx`, `installer/setup.iss`, `.github/workflows/release.yml`, `native/ipname_core/{src/ipname_core.c,include/ipname_core.h}`, `AGENTS.md`, `docs/*`, `README*.md`
- **Description**: Standardize all creator, copyright (`AhBiYout`), GitHub channel (`https://github.com/AhBiYout-all`), Google Blog (`https://ahbiyoutvibe.blogspot.com/`), and affiliation (`(주)청운정보시스템 ( cisnet.co.kr )` -> `https://www.cisnet.co.kr`) references across the desktop UI, About modal, installer metadata, C99 headers, release notes, and documentation while keeping release download/update URLs functional.
- **Acceptance Criteria**:
  1. Display `저작권: © 2026 AhBiYout` in the About modal grid and point footer/About GitHub channel links to `https://github.com/AhBiYout-all` and affiliation links to `https://www.cisnet.co.kr`.
  2. Separate `MyAppURL` (`https://github.com/AhBiYout-all`) and `MyAppReleasesURL` (`https://github.com/AhBiYout-all/IpName2/releases`) in `installer/setup.iss` so `AppUpdatesURL` remains valid.
  3. Synchronize Triple Lockstep version `1.14.1` across all 10 targets, multilingual READMEs, and documentation.
- **Validation**: Triple Lockstep version `1.14.1` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (53 core files), Vite production build, and TypeScript lint verified.

#### [ROADMAP-034] Official GitHub Repository URL Parity (`https://github.com/ahbiyout-all/IpName2`) (v1.14.2)
- **Priority**: P2
- **Status**: VERIFIED
- **Target Files**: `src/components/Footer.tsx`, `src/hooks/useGitHubUpdate.ts`, `installer/setup.iss`, `src-tauri/Cargo.toml`, `.github/workflows/release.yml`, `AGENTS.md`, `docs/*`, `README*.md`
- **Description**: Standardize the official GitHub repository URL to `https://github.com/ahbiyout-all/IpName2` across the desktop footer/About modal, updater `GITHUB_OWNER`, Inno Setup `MyAppURL`, Rust package metadata, CI release body, and documentation.
- **Acceptance Criteria**:
  1. Point all repository links in `Footer.tsx`, `useGitHubUpdate.ts`, `installer/setup.iss`, `Cargo.toml`, `AGENTS.md`, `release.yml`, and docs to `https://github.com/ahbiyout-all/IpName2`.
  2. Synchronize Triple Lockstep version `1.14.2` across all 10 targets, multilingual READMEs, and documentation.
- **Validation**: Triple Lockstep version `1.14.2` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (53 core files), Vite production build, and TypeScript lint verified.

#### [ROADMAP-035] One-Click Windows 'Network Connections' (`ncpa.cpl`) Launcher Button (v1.15.0)
- **Priority**: P2
- **Status**: VERIFIED
- **Target Files**: `src-tauri/src/lib.rs`, `src/App.tsx`, `src/i18n/translations.ts`, `docs/*`, `README*.md`
- **Description**: Add a dedicated `'네트워크 연결 열기'` quick-tool button alongside `CMD 열기` and `주 DNS Ping 테스트` backed by a flicker-free native Rust command (`open_network_connections` spawning `control.exe ncpa.cpl` with `rundll32.exe` and `cmd /c start` fallbacks) and 4-language UI/tooltip/toast localization.
- **Acceptance Criteria**:
  1. Register `open_network_connections` Tauri command in `src-tauri/src/lib.rs` with `CREATE_NO_WINDOW`.
  2. Render a 3-column quick-tools bar (`CMD 열기`, `네트워크 연결 열기`, `주 DNS Ping 테스트`) in `src/App.tsx` with toast feedback in both Tauri desktop and Web preview modes.
  3. Synchronize Triple Lockstep version `1.15.0` across all 10 targets, multilingual READMEs, and documentation.
- **Validation**: Triple Lockstep version `1.15.0` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (53 core files), Vite production build, and TypeScript lint verified.

#### [ROADMAP-036] Disabled NIC Dual Discovery (Win32 SetupAPI/CfgMgr32 + WMI/PowerShell + Tcpip Registry) & Saved IP Preview (v1.15.1)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `src-tauri/src/windows_native.rs`, `src/hooks/useSystemConfig.ts`, `src/components/AdapterItem.tsx`, `docs/*`, `README*.md`
- **Description**: Ensure network adapters disabled in Windows (`사용 안 함` / `CM_PROB_DISABLED`) still appear in IpName2's adapter tab bar and detail view at startup, while preserving and previewing their saved static IPv4/subnet/gateway/DNS and secondary IP settings from the Windows Tcpip registry.
- **Acceptance Criteria**:
  1. Add native Win32 SetupAPI/CfgMgr32 (`SetupDiGetClassDevsW`, `CM_Get_DevNode_Status`, `SetupDiOpenDevRegKey`) and Tcpip `Interfaces\{GUID}` registry parsing in `src-tauri/src/windows_native.rs` (`discover_disabled_adapters_win32`, `read_saved_tcpip_config`).
  2. Preserve disabled physical adapters with empty/zero MACs in `isGhostOrInvalidAdapter`, and enrich/deduplicate Phase 1 adapters via Phase 2 dual PowerShell (`Get-NetAdapter` + `Win32_NetworkAdapter` `ConfigManagerErrorCode=22` + Tcpip registry) in `src/hooks/useSystemConfig.ts`.
  3. Keep the disabled banner + `[랜카드 사용]` button in `src/components/AdapterItem.tsx` while rendering saved static IP/DNS and secondary IP values in legible read-only preview (`opacity-75 pointer-events-none`).
  4. Synchronize Triple Lockstep version `1.15.1` across all 10 targets, multilingual READMEs, and documentation.
- **Validation**: Triple Lockstep version `1.15.1` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (53 core files), `compile_applet`, and `lint_applet` verified.

#### [ROADMAP-037] Per-Adapter Disabled State Isolation Across Physical & Virtual NICs (v1.15.2)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `src-tauri/src/windows_native.rs`, `src/hooks/useSystemConfig.ts`, `docs/*`, `README*.md`
- **Description**: Fix a bug where disabling one physical NIC caused other unplugged physical NICs and virtual NICs to falsely display as Disabled (`사용 안 함`).
- **Acceptance Criteria**:
  1. Replace the mistaken `Flags & 0x20` (`IP_ADAPTER_IPV6_OTHER_STATEFUL_CONFIG`) check in `get_adapters_native` with authoritative `CM_PROB_DISABLED (22)` GUID/name membership from SetupAPI/CfgMgr32 so disconnected enabled adapters stay `Disconnected` (`isEnabled: true`).
  2. Remove invalid `[int]$_.Status` / `[int]$_.AdminStatus` casts in Phase 2 PowerShell `psDualScript`, prevent cross-adapter MAC collisions in `findMatchingDual` when adapters share a hardware MAC (e.g., Hyper-V `vEthernet`), and let Phase 2 authoritative status override stale `Disabled` flags.
  3. Synchronize Triple Lockstep version `1.15.2` across all 10 targets, multilingual READMEs, and documentation.
- **Validation**: Triple Lockstep version `1.15.2` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (53 core files), `compile_applet`, and `lint_applet` verified.

#### [ROADMAP-038] Per-Adapter One-Click IPv6 (`ms_tcpip6`) Toggle & Dual Binding Detection (v1.16.0)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `src-tauri/src/windows_native.rs`, `src/types.ts`, `src/hooks/useSystemConfig.ts`, `src/components/AdapterItem.tsx`, `src/App.tsx`, `src/i18n/translations.ts`, `docs/*`, `README*.md`
- **Description**: Add a per-adapter one-click IPv6 (`ms_tcpip6`) enable/disable toggle switch directly inside each adapter card without inflating the `650x920` IPv4-focused interface, backed by dual Win32 + PowerShell binding detection.
- **Acceptance Criteria**:
  1. Detect per-adapter `ipv6Enabled` state in Phase 1 Win32 native (`HKLM\SYSTEM\CurrentControlSet\Services\Tcpip6\Linkage\Bind` + `IP_ADAPTER_IPV6_ENABLED`) and merge authoritative Phase 2 `Get-NetAdapterBinding -ComponentID 'ms_tcpip6'` state across active and disabled adapters.
  2. Implement `toggleAdapterIpv6(adapterId)` in `useSystemConfig.ts` with `isSavingRef` guard, optimistic UI update + error rollback preserving dirty edits, automatic UAC elevation via `Enable-NetAdapterBinding` / `Disable-NetAdapterBinding`, and 4-language (`ko/en/ja/zh`) UI/toast/script comments.
  3. Render an accessible `role="switch"` toggle strip below the adapter header in `AdapterItem.tsx` (available in both Auto and Manual modes) and synchronize MINOR version `1.16.0` across all 10 targets and documentation.
- **Validation**: Triple Lockstep version `1.16.0` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (53 core files), `compile_applet`, and `lint_applet` verified.

#### [ROADMAP-039] Round 9 Self-Reflection & Deep Audit: Updater Cancellation/Pipe Safety, Win32 GUID Isolation & UI/Hook Parity (v1.16.1)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `src-tauri/src/{updater,windows_native}.rs`, `src/hooks/{useSystemConfig,useGitHubUpdate}.ts`, `src/components/{UpdateModal,Toast,AdapterItem,Header}.tsx`, `src/App.tsx`, `docs/*`, `README*.md`
- **Description**: Conduct a comprehensive Round 9 Self-Reflection & Deep Audit resolving updater download cancellation hang/stderr pipe deadlock/hardcoded UA, cancel-then-retry race condition, Win32 GUID-first disabled isolation & disconnected static Tcpip fallback, `toggleAdapterIpv6` adaptive polling & strict `adapterId` matching, `'info'` toast & `connect_failed` amber warning UI, `650px` responsive no-wrap layout guards, and full `/docs` synchronization.
- **Acceptance Criteria**:
  1. Add non-blocking `UPDATE_CANCELLED` `taskkill` watchdog, background `stderr` draining thread, and dynamic `CARGO_PKG_VERSION` User-Agent in `updater.rs`, plus `updateGenRef`/`activeUpdatePromiseRef` serialization in `useGitHubUpdate.ts`.
  2. Enforce GUID-authoritative `is_cm_disabled`/merge deduplication with normalized GUID sets and extend saved Tcpip registry lookup (`(!is_enabled || !is_dhcp)`) to unplugged static NICs in `windows_native.rs`.
  3. Add adaptive `Tcpip6\Linkage\Bind` polling to `toggleAdapterIpv6`, tighten `toggleAdapterEnabled`/`toggleAdapterIpv6` state updates to strict `a.id === adapterId`, support `'info'` toast styling in `Toast.tsx`, render `AlertTriangle` warning banner on `connect_failed` in `UpdateModal.tsx`, and harden `650px` `AdapterItem`/`Header` no-wrap guards.
  4. Verify 232-key 4-language (`ko/en/ja/zh`) parity and synchronize PATCH version `1.16.1` across all 10 lockstep targets, multilingual READMEs, and `/docs/*`.
- **Validation**: Triple Lockstep version `1.16.1` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (53 core files), `compile_applet`, and `lint_applet` verified.

#### [ROADMAP-040] Round 10 Self-Reflection & Deep Audit: Hook Fetch Stability, Updater URL/Bundle Safety, Disconnected Static Tcpip Backfill & C99 TCP SO_ERROR Verification (v1.16.2)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `src/hooks/{useGitHubUpdate,useRealIp,useSystemConfig}.ts`, `src-tauri/{build.rs,src/{updater,windows_native}.rs}`, `native/ipname_core/src/ipname_core.c`, `docs/*`, `README*.md`
- **Description**: Conduct a comprehensive Round 10 Self-Reflection & Deep Audit stabilizing startup update/WAN-IP hooks against re-triggering on state/language switches, hardening updater URL/cancel/bundle-swap checks, extending disconnected static Tcpip gateway/DNS restoration and `{GUID}` normalization, verifying `SO_ERROR` via `getsockopt` in `IpName_CheckTcpPort`, aligning `build.rs` with `static_vc_runtime(true)`, and synchronizing all documentation.
- **Acceptance Criteria**:
  1. Refactor `useGitHubUpdate.ts` (`startupCheckDoneRef` + refs + `mockTimersRef`) and `useRealIp.ts` (`initialFetchDoneRef` + refs) so background startup HTTP checks execute once without re-firing on language, env, or toggle changes.
  2. Tighten `validate_github_release_url` (`@`, `:`, whitespace/control/backslash rejection), add pre-spawn `UPDATE_CANCELLED` check, and enforce `$exeSwapped` verification before extra bundle asset overwrite in `updater.rs`.
  3. Normalize `{GUID}` registry paths and backfill missing gateway/DNS/secondary IPs from Tcpip registry for disconnected static NICs in `windows_native.rs`.
  4. Verify `SO_ERROR` via `getsockopt` in `IpName_CheckTcpPort` (`ipname_core.c`), restore `WindowsAttributes::static_vc_runtime(true)` in `build.rs`, simplify redundant WMI predicate in `useSystemConfig.ts`, and synchronize PATCH version `1.16.2` across all 10 lockstep targets, multilingual READMEs, and `/docs/*`.
- **Validation**: Triple Lockstep version `1.16.2` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (53 core files), `compile_applet`, and `lint_applet` verified.

#### [ROADMAP-041] Secondary IP `SkipAsSource=True` Default Outbound Internet Protection & Per-IP OS Sync Toggle (v1.16.3)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `src/types.ts`, `src/hooks/useSystemConfig.ts`, `src/components/AdapterItem.tsx`, `src/i18n/translations.ts`, `docs/*`, `README*.md`
- **Description**: Prevent Windows from selecting newly added secondary IPv4 addresses as the outbound internet source IP (which disconnected internet access when RFC 6724 preferred a secondary IP over the Main IP) by applying `skipassource=true` by default, syncing real Windows `Get-NetIPAddress.SkipAsSource` state in Phase 2, and exposing a compact per-IP toggle chip.
- **Acceptance Criteria**:
  1. Add `skipAsSource?: boolean` to `SecondaryIp` (`src/types.ts`) and preserve it across `sortAdaptersAndEnforcePrimaryIp` in `src/hooks/useSystemConfig.ts`.
  2. Emit `netsh interface ipv4 add address ... skipassource=true` by default (or `skipassource=false` when explicitly toggled off) alongside localized script comments in `saveNetworkConfig`.
  3. Query `Get-NetIPAddress -AddressFamily IPv4` `.SkipAsSource` in Phase 2 PowerShell (`psDualScript`) and merge exact OS flags per secondary IP (so legacy unprotected secondary IPs show as `Outbound Allowed` and can be fixed in one click + Apply).
  4. Render a compact `skipAsSource` toggle chip inside each secondary IP header row in `src/components/AdapterItem.tsx` without expanding the `650x920` viewport, add 4-language (`ko/en/ja/zh`) keys, and synchronize PATCH version `1.16.3` across all 10 lockstep targets and documentation.
- **Validation**: Triple Lockstep version `1.16.3` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (53 core files), 4-language parity, `compile_applet`, and `lint_applet` verified.

#### [ROADMAP-042] License Definition Audit & 4-Language License/Notice Integration (v1.16.4)
- **Priority**: P2
- **Status**: VERIFIED
- **Target Files**: `src/components/Footer.tsx`, `src/i18n/translations.ts`, `docs/LICENSE_NOTICE.md`, `installer/setup.iss`, `README*.md`, `docs/*`
- **Description**: Audit project and third-party license definitions across `LICENSE`, `package.json`, `Cargo.toml`, `Footer.tsx`, `translations.ts`, and `docs/LICENSE_NOTICE.md`, eliminate stale startup-overlay copy, complete the 12-component inventory, and apply full 4-language (`ko`/`en`/`ja`/`zh`) MIT license summaries, terms, and component descriptions while extending Inno Setup with official Japanese language support.
- **Acceptance Criteria**:
  1. Keep root `LICENSE` as canonical English SPDX MIT text while removing 5 obsolete startup-timer keys and updating `termsPoint1~3`, MIT Permissions/Conditions/Limitations summary, full MIT text toggle, and 12-component localized descriptions across `ko`/`en`/`ja`/`zh` in `translations.ts` and `Footer.tsx`.
  2. Align the audited 12-component inventory (`IpNameCore Native DLL`, `Tauri & Plugins`, `React`, `Tailwind CSS`, `Lucide React`, `Motion`, `Serde & Serde JSON`, `windows-sys`, `base64 & log`, `Vite`, `TypeScript`, `Jimp`) across `Footer.tsx` and multilingual `docs/LICENSE_NOTICE.md`.
  3. Add stock Inno Setup 6 `Languages\Japanese.isl` and Japanese `[CustomMessages]` to `installer/setup.iss`, and synchronize PATCH version `1.16.4` across all 10 lockstep targets, multilingual READMEs, and `/docs/*`.
- **Validation**: Triple Lockstep version `1.16.4` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (53 core files), 4-language parity, `compile_applet`, and `lint_applet` verified.

#### [ROADMAP-043] Windows 11 Fluent Glass App Icon Refresh & Tauri Icon Asset Integrity Repair (v1.16.5)
- **Priority**: P2
- **Status**: VERIFIED
- **Target Files**: `IpName2.png`, `app-icon.png`, `IpName2.ico`, `public/favicon.ico`, `src-tauri/icons/*`, `README*.md`, `docs/*`
- **Description**: Replace legacy app icons with the newly designed Windows 11 Fluent modern glass cobalt squircle icon featuring a 3-node network emblem and frosted `IpName2` nameplate (Concept A), rebuild transparent PNGs and multi-resolution ICO/favicon assets, and repair corrupted PNG magic headers across all 14 `src-tauri/icons/*.png` size variants.
- **Acceptance Criteria**:
  1. Flood-fill and anti-aliased defringe transparent master artwork into `512x512` RGBA PNGs (`IpName2.png`, `app-icon.png`, `src-tauri/icons/icon.png`).
  2. Regenerate all 14 valid RGBA PNG icon dimensions (`32x32.png` through `Square310x310Logo.png` and `StoreLogo.png`) with clean `89 50 4E 47` PNG signatures, write multi-size (`16/32/48/128`) 32-bit DIB `IpName2.ico` + `public/favicon.ico`, and run `node fix-icon.cjs` for `rc.exe`-compatible `src-tauri/icons/icon.ico`.
  3. Clean temporary preview assets and synchronize PATCH version `1.16.5` across all 10 lockstep targets, multilingual READMEs, and `/docs/*`.
- **Validation**: All 15 `src-tauri/icons/*.png` assets verified readable via Jimp with transparent corners; Triple Lockstep version `1.16.5` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (53 core files), `compile_applet`, and `lint_applet` verified.

#### [ROADMAP-044] Round 11 Self-Reflection & Deep Audit: PowerShell Netsh Exit Propagation, SubnetMask Focus Guard, Updater Failure Recovery & Hyphenated MAC Normalization (v1.16.6)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `src/hooks/{useSystemConfig,useGitHubUpdate,useRealIp}.ts`, `src/components/{SubnetMaskSelector,AdapterItem,Footer,RealIpSection}.tsx`, `src/App.tsx`, `src-tauri/src/{updater,windows_native}.rs`, `native/ipname_core/src/ipname_core.c`, `bin/postbuild-rename.cjs`, `build.bat`, `docs/*`, `README*.md`
- **Description**: Execute Round 11 Self-Reflection & Deep Audit resolving silent `netsh.exe` failures swallowed by PowerShell `Out-Null`, workgroup-only saves blocked by >15-char unchanged computer names, `SubnetMaskSelector` dropdown focus re-open trap, unclickable MAC `CopyButton` in DHCP/disabled modes, invalid `py-0.2` Tailwind spacing tokens, premature self-update version lockout on failure, stale `useRealIp` `cacheTimestampRef`, missing `"error"` progress event & `$setupProc.ExitCode` verification in `updater.rs`, and hyphenated MAC OUI normalization parity across Rust and C99.
- **Acceptance Criteria**:
  1. Wrap `netsh interface ipv4 ...` invocations in `Invoke-NetStep` checking `$LASTEXITCODE` explicitly in `useSystemConfig.ts`, and gate NetBIOS 15-char validation on `isNameModified` (`trimmedName !== origName`).
  2. Guard `SubnetMaskSelector.tsx` `handleSelect` focus restoration with `suppressNextFocusOpenRef`, isolate `pointer-events-none` away from the MAC copy slot in `AdapterItem.tsx`, and normalize `py-0.2` -> `py-0.5` across UI components.
  3. Record `LAST_SELF_UPDATED_VER_KEY` only upon `installing`/`relaunching` progress (clearing on cancel/error) in `useGitHubUpdate.ts`, refresh `cacheTimestampRef` on live fetch in `useRealIp.ts`, and emit `"error"` progress + verify `$setupProc.ExitCode` in `updater.rs`.
  4. Normalize hyphenated MAC strings in `windows_native.rs` (`is_hypervisor_mac_oui`) and `ipname_core.c` (`mac_oui_matches`), align `1.16.6` across build scripts/10 lockstep targets/4-language READMEs/`docs/*`, and verify `verify-core-files.cjs --clean`, `compile_applet`, and `lint_applet`.
- **Validation**: 4-language (`ko/en/ja/zh`) 258-key translation parity verified; Triple Lockstep version `1.16.6` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (53 core files), `compile_applet`, and `lint_applet` verified.

#### [ROADMAP-045] Round 12 Self-Reflection & Deep Audit: Updater Cancel Race Guard, Win32/C99/TS Adapter Parity, Real IP Validation & UI Accessibility (v1.16.7)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `src-tauri/src/{updater,windows_native}.rs`, `src/hooks/{useSystemConfig,useGitHubUpdate,useRealIp}.ts`, `src/components/{ConfirmModal,CopyButton,AdapterItem,SystemSection}.tsx`, `docs/*`, `README*.md`
- **Description**: Execute Round 12 Self-Reflection & Deep Audit across Rust backend, Win32 adapter detection, React hooks, and UI components to close late updater cancellation races, restore Win32/C99/TS virtual adapter signature parity, reject captive-portal non-IP strings in `useRealIp`, prevent mock state corruption on adapter toggles, and tighten modal/copy accessibility.
- **Acceptance Criteria**:
  1. Re-check `UPDATE_CANCELLED` before `"verifying"` and immediately after `fs::rename` before `"installing"`/`apply_update.ps1` spawn in `updater.rs`, cleaning `stage_dir` on late cancellation.
  2. Align `windows_native.rs` (`is_virtual_signature`, `distinguish_adapter_native`) with C99/TS tokens (`cisco`, `vethernet`, `vswitch`, `virtio`, `ndis virtual`), normalize `check_ip_conflict_native` MAC output to uppercase colon `mac_str`, expand `useSystemConfig.ts` `vethernet`/`vswitch` checks to `includes()`, and preserve dirty edits/refs during Web Preview mock `toggleAdapterEnabled`/`toggleAdapterIpv6`.
  3. Match release `.exe`/`.msi` assets case-insensitively, fetch `get_update_environment` on demand inside `startSelfUpdate`, handle `'cancelled'`/`'error'` events cleanly, and clear stale errors on manual retry or 404 in `useGitHubUpdate.ts`.
  4. Enforce strict `isValidPublicIpLiteral` validation + hardened PowerShell fallback in `useRealIp.ts`, add backdrop dismiss + close `aria-label` in `ConfirmModal.tsx`, and disable `CopyButton` for empty MAC/computerName values.
  5. Synchronize PATCH version `1.16.7` across all 10 lockstep targets, build scripts, 4-language READMEs, and `/docs/*`.
- **Validation**: 4-language (`ko/en/ja/zh`) 258-key translation parity verified; Triple Lockstep version `1.16.7` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (53 core files), `compile_applet`, and `lint_applet` verified.

#### [ROADMAP-046] Network Utilities (DNS Flush & DHCP Renew) and Pre-Apply Adapter Backup/Restore Modal (v1.17.0)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `src/types.ts`, `src/hooks/useSystemConfig.ts`, `src/components/BackupRestoreModal.tsx`, `src/components/QuickDnsSettings.tsx`, `src/App.tsx`, `src/i18n/translations.ts`, `docs/*`, `README*.md`
- **Description**: Add one-click DNS cache flush (`ipconfig /flushdns`), DHCP lease release/renew (`ipconfig /release & /renew`), automatic pre-apply adapter configuration snapshots with reversible one-click restore (`localStorage`, max 20 entries), and a lazy-loaded `BackupRestoreModal` while maintaining the 650x920 single-screen layout via a symmetrical 3×2 utility deck.
- **Acceptance Criteria**:
  1. Refactor `netsh` command generation into shared helpers (`buildAdapterIpNetshScript`, `buildNetshWrapperScript`) used by both `saveNetworkConfig` and `restoreAdapterBackup`.
  2. Implement `flushDnsCache` (`requireAdmin: false`, `Invoke-NetStep`) and `renewDhcpLease` (active DHCP guard + `ConfirmModal` + soft release + strict renew + refresh) with Web Preview mock fallbacks.
  3. Capture automatic `reason: 'auto'` backups before `saveNetworkConfig` and `restoreAdapterBackup` when configuration differs (deduplicating identical latest snapshots), and provide manual snapshot, filter, single delete, and clear-all controls in `BackupRestoreModal.tsx`.
  4. Compact `QuickDnsSettings.tsx` and arrange the bottom bar into a 3×2 utility deck with backup count badge preserving the 650×920 viewport.
  5. Add 37 symmetric translation keys across `ko/en/ja/zh` (295 total per language) and bump MINOR version to `1.17.0` across all 10 lockstep targets, build scripts, 4-language READMEs, and `/docs/*`.
- **Validation**: 4-language (`ko/en/ja/zh`) 295-key translation parity verified; Triple Lockstep version `1.17.0` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (53 core files), `compile_applet`, and `lint_applet` verified.

#### [ROADMAP-047] Single-Screen Vertical Spacing Optimization for Full-Height Visibility (v1.17.1)
- **Priority**: P2
- **Status**: VERIFIED
- **Target Files**: `src/App.tsx`, `src/components/{Header,SystemSection,RealIpSection,AdapterItem,QuickDnsSettings,Footer}.tsx`, `docs/*`, `README*.md`
- **Description**: Compact vertical margins, paddings, gaps, and icon boxes across all main viewport sections (~95-105px reclaimed) so the entire application including the 3×2 utility deck and footer displays cleanly within a single screen without scrolling.
- **Acceptance Criteria**:
  1. Tighten outer layout, `<main>`, adapter tab bar, and 3×2 utility deck vertical spacing in `App.tsx`.
  2. Proportionally tighten `Header`, `SystemSection`, `RealIpSection`, `AdapterItem`, `QuickDnsSettings`, and `Footer` while keeping readability and controls intact.
  3. Bump PATCH version to `1.17.1` across all 10 lockstep targets, build scripts, 4-language READMEs, and `/docs/*`.
- **Validation**: Triple Lockstep version `1.17.1` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (53 core files), `compile_applet`, and `lint_applet` verified.

#### [ROADMAP-048] Bottom-Left Footer UI Zoom Slider & Persistent Viewport Scaling (v1.17.2)
- **Priority**: P2
- **Status**: VERIFIED
- **Target Files**: `index.html`, `src/index.css`, `src/App.tsx`, `src/components/Footer.tsx`, `src/i18n/translations.ts`, `docs/*`, `README*.md`
- **Description**: Add a compact bottom-left UI zoom slider (`75%`–`125%`, `5%` steps, `-`/`+` buttons, percentage click & double-click reset to `100%`, `ipname_ui_zoom` `localStorage` persistence) scaling the header and main workspace cleanly without shifting the footer slider or modals.
- **Acceptance Criteria**:
  1. Restore `ipname_ui_zoom` early in `index.html` and style `.app-zoom-shell` / `.zoom-slider` in `src/index.css` using CSS `--ui-zoom`.
  2. Sync `--ui-zoom` and `safeStorage` (`ipname_ui_zoom`) in `src/App.tsx`, wrapping `<Header>`, pending banner, and `<main>` inside `.app-zoom-shell` while keeping `<Footer>`, `<Toast>`, and modals at 100% scale.
  3. Add bottom-left compact zoom slider controls to `src/components/Footer.tsx` and 5 symmetric translation keys across `ko/en/ja/zh` (300 total per language).
  4. Bump PATCH version to `1.17.2` across all 10 lockstep targets, build scripts, 4-language READMEs, and `/docs/*`.
- **Validation**: 4-language (`ko/en/ja/zh`) 300-key translation parity verified; Triple Lockstep version `1.17.2` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (53 core files), `compile_applet`, and `lint_applet` verified.

#### [ROADMAP-049] Site-Specific IP Profiles, JSON Export/Import & Manual Adapter Refresh (v1.18.0)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `src/types.ts`, `src/hooks/useSystemConfig.ts`, `src/components/BackupRestoreModal.tsx`, `src/App.tsx`, `src/i18n/translations.ts`, `docs/*`, `README*.md`
- **Description**: Add site-specific IP profile persistence (`ipname2_ip_profiles_v1`), one-click profile apply (with auto-backup and confirmation modal), JSON export/import (`ipname2-ip-profiles`), snapshot-to-profile promotion, and manual adapter refresh in the adapter header while unifying profiles and backups as tabs inside `BackupRestoreModal.tsx`.
- **Acceptance Criteria**:
  1. Define `IpProfileConfig` and `IpProfileEntry` in `src/types.ts` and implement strict IPv4/contiguous subnet validation, `saveProfile`, `deleteProfile`, `exportProfilesJson`, `importProfilesJson`, `applyProfileToAdapter`, and `refreshAdapters` in `src/hooks/useSystemConfig.ts`.
  2. Convert `BackupRestoreModal.tsx` into a tabbed interface (`IP Profiles` + `Auto Backups`) supporting create/edit/search/apply/JSON export-import and promoting backup snapshots into profiles without breaking the `650×920` viewport.
  3. Wire manual adapter refresh button, utility deck `Profiles/Backup` button, and `apply-profile` `ConfirmModal` in `src/App.tsx`, adding 44 symmetric translation keys across `ko/en/ja/zh` (344 total per language).
  4. Bump MINOR version to `1.18.0` across all 10 lockstep targets, build scripts, 4-language READMEs, and `/docs/*`.
- **Validation**: 4-language (`ko/en/ja/zh`) 344-key translation parity verified; Triple Lockstep version `1.18.0` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (53 core files), `compile_applet`, and `lint_applet` verified.

#### [ROADMAP-050] Full Functional Audit & Reliability Bug Fixes (v1.18.1)
- **Priority**: P0
- **Status**: VERIFIED
- **Target Files**: `src/hooks/useSystemConfig.ts`, `src/App.tsx`, `src/i18n/translations.ts`, `docs/*`, `README*.md`
- **Description**: Resolve 8 verified functional defects discovered during full-app audit covering profile toast placeholder substitution, profile duplicate/limit protection, import skipped-count feedback, backup validation & matching-disabled handling, dirty-edit preservation on restore/apply, connected-only DHCP renewal with safe `ipconfig /release`, `gateway=none` clearing, Phase 2 await on manual refresh, Quick DNS empty-IP notice, Web Preview status sync, and localized backup restore confirmation timestamp.
- **Acceptance Criteria**:
  1. Fix `{adapter}` -> `{name}` mismatch in `profileAppliedToast` / `profileAppliedMockToast` and enforce duplicate-name & `MAX_IP_PROFILES` protection without silently deleting existing profiles.
  2. Guard `renewDhcpLease` by `status === 'Connected'` and isolate `ipconfig /release` stderr from aborting `ipconfig /renew`; await Phase 2 background sync in `refreshAdapters(true)`.
  3. Pass `gateway=none` when static gateway is empty, validate backups before restore, preserve unrelated dirty edits on restore/apply-profile, and add 5 symmetric i18n keys across `ko/en/ja/zh` (349 total per language).
  4. Bump PATCH version to `1.18.1` across all 10 lockstep targets, build scripts, 4-language READMEs, and `/docs/*`.
- **Validation**: 4-language (`ko/en/ja/zh`) 349-key translation parity and placeholder parity verified; Triple Lockstep version `1.18.1` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (53 core files), `compile_applet`, and `lint_applet` verified.

#### [ROADMAP-051] LAN Card Actual Device Name Hover Tooltip (v1.18.2)
- **Priority**: P2
- **Status**: VERIFIED
- **Target Files**: `src/App.tsx`, `src/components/AdapterItem.tsx`, `src/hooks/useSystemConfig.ts`, `src/i18n/translations.ts`, `docs/*`, `README*.md`
- **Description**: Display the actual hardware device name (`adapter.description`) as a hover tooltip on both adapter tab buttons and the selected adapter card header, preserve `matchedDual.description` during Phase 2 enrichment, and add realistic device descriptions to Web Preview mock adapters.
- **Acceptance Criteria**:
  1. Render native two-line `title` tooltips showing adapter name and localized `adapterDeviceNameLabel` + `adapter.description` on adapter tab buttons (`src/App.tsx`) and the adapter detail card header (`src/components/AdapterItem.tsx`), removing shadowing inner `title` attributes.
  2. Merge `matchedDual.description` during Phase 2 enrichment and populate `description` on all 4 Web Preview mock adapters (`src/hooks/useSystemConfig.ts`).
  3. Add symmetric `adapterDeviceNameLabel` key across `ko/en/ja/zh` (350 total per language) and bump PATCH version to `1.18.2` across all 10 lockstep targets, build scripts, 4-language READMEs, and `/docs/*`.
- **Validation**: 4-language (`ko/en/ja/zh`) 350-key translation parity and placeholder parity verified; Triple Lockstep version `1.18.2` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (53 core files), `compile_applet`, and `lint_applet` verified.

#### [ROADMAP-052] Functional Audit Fixes: Modal Scroll, Profile SkipAsSource Toggle & Restore Guard (v1.18.3)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `src/components/BackupRestoreModal.tsx`, `src/hooks/useSystemConfig.ts`, `src/App.tsx`, `docs/*`, `README*.md`
- **Description**: Resolve 4 verified functional defects discovered during follow-up full-codebase audit covering vertical modal overflow at `650×920`/`650×760`, missing secondary IP `SkipAsSource` toggle and unstable index keys / unsaved locking in the inline profile editor, missing-adapter guard in `restoreAdapterBackup`, `originalAdaptersRef` consistency, and whitespace-only DNS ping button disable guard.
- **Acceptance Criteria**:
  1. Add `max-h-[70vh] overflow-y-auto pr-1 custom-scrollbar` on the `BackupRestoreModal` body container so header and footer buttons remain accessible while the inline profile editor is expanded.
  2. Render compact `SkipAsSource` toggle chips with localized tooltips, replace array index keys with stable monotonic keys for draft secondary IP rows, and disable inline profile editor inputs/buttons while `isSaving`.
  3. Guard `!liveAdapter && !liveOriginal` in `restoreAdapterBackup` before falling through to `backupAlreadyMatchesToast`, read `originalAdaptersRef.current` in `saveNetworkConfig`, align Web Preview mock status in `applyProfileToAdapter`, and use `primaryDns?.trim()` on the Ping button in `src/App.tsx`.
  4. Bump PATCH version to `1.18.3` across all 10 lockstep targets, build scripts, 4-language READMEs, and `/docs/*`.
- **Validation**: 4-language (`ko/en/ja/zh`) 350-key translation parity and placeholder parity verified; Triple Lockstep version `1.18.3` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (53 core files), `compile_applet`, and `lint_applet` verified.

#### [ROADMAP-053] Edge Case Polish: Profile Merge, Virtual-Only Initial Filter, Backup Name Dedupe & Mock Conflict Order (v1.18.4)
- **Priority**: P2
- **Status**: VERIFIED
- **Target Files**: `src/hooks/useSystemConfig.ts`, `src/App.tsx`, `src/components/BackupRestoreModal.tsx`, `src/components/AdapterItem.tsx`, `docs/*`, `README*.md`
- **Description**: Resolve 4 minor edge cases covering omitted optional fields during IP profile JSON merge, initial `virtual` filter selection on virtual-only hosts, duplicate-name avoidance when promoting backup snapshots to profiles, and Web Preview `.99` conflict simulation priority.
- **Acceptance Criteria**:
  1. Preserve existing `note` / `preferredAdapterName` in `importProfilesJson` when omitted from imported JSON objects.
  2. Switch `adapterFilter` from `physical` to `virtual` once after initial load when `physicalAdapters.length === 0 && virtualAdapters.length > 0`.
  3. Generate a unique default profile name (with `(2)`, `(3)` suffix within 40 chars) in `promoteBackupToProfile` when the adapter name already exists.
  4. Evaluate `.99` mock conflict checks before the mock self-MAC match in `AdapterItem.tsx` Web Preview mode.
  5. Bump PATCH version to `1.18.4` across all 10 lockstep targets, build scripts, 4-language READMEs, and `/docs/*`.
- **Validation**: Triple Lockstep version `1.18.4` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (53 core files), `compile_applet`, and `lint_applet` verified.

#### [ROADMAP-054] 13th Self-Reflection & Deep Audit: Profile Raw Validation, Modal A11y, CopyButton Lifecycle Guard & Doc Accuracy (v1.18.5)
- **Priority**: P1
- **Status**: VERIFIED
- **Target Files**: `src/hooks/useSystemConfig.ts`, `src/components/Modal.tsx`, `src/components/CopyButton.tsx`, `src/components/SystemSection.tsx`, `docs/*`, `README*.md`
- **Description**: Execute 13th Self-Reflection & Deep Audit resolving silent bypass of empty/duplicate secondary IP validation in `saveProfile` / `importProfilesJson`, missing `aria-label` on `Modal` close button, async unmount guard and whitespace check in `CopyButton`, trimmed computer name copy in `SystemSection`, and stale version labels / roadmap range in `docs/README.md` and `docs/BLOGGER_POST.md`.
- **Acceptance Criteria**:
  1. Run `validateIpProfileConfig` on raw `input.config` / `rawItem.config` before `toProfileConfig` in `saveProfile` and `importProfilesJson`.
  2. Add localized `aria-label={t('close')}` to `Modal.tsx` close button, add `isMountedRef` and whitespace-only guards to `CopyButton.tsx`, and trim `computerName` in `SystemSection.tsx`.
  3. Restore accurate `v1.18.0 ~ v1.18.5` highlights in `docs/BLOGGER_POST.md` and `docs/README.md`, update roadmap index range to `ROADMAP-001 ~ ROADMAP-054`, and bump PATCH version to `1.18.5` across all 10 lockstep targets, build scripts, 4-language READMEs, and `/docs/*`.
- **Validation**: Triple Lockstep version `1.18.5` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (53 core files), `compile_applet`, and `lint_applet` verified.

#### [ROADMAP-055] Fix WebView2 CSS Zoom Double-Scaling & High-Zoom Header Overlap (v1.18.6)
- **Priority**: P0
- **Status**: VERIFIED
- **Target Files**: `src/index.css`, `src/components/Header.tsx`, `src/components/SystemSection.tsx`, `src/components/AdapterItem.tsx`, `src/App.tsx`, `docs/*`, `README*.md`
- **Description**: Resolve the 120% UI zoom layout bug in Windows 11 Edge WebView2 (Chromium 128+) where `calc(100% / var(--ui-zoom, 1))` double-divided the zoomed shell container causing right/bottom empty gaps and crushing inner card headers, and add clean flex-wrap / nowrap guards across high-zoom rows.
- **Acceptance Criteria**:
  1. Replace `width/height: calc(100% / var(--ui-zoom, 1))` with `width: 100%; height: 100%; min-width: 0; min-height: 0;` on `.app-zoom-shell`.
  2. Prevent adapter card header overlap (`flex-wrap` + `min-w-[140px]` + `ml-auto`) and keep titles/filter counts/conflict button crisp at `120%~125%` zoom across `Header`, `SystemSection`, `AdapterItem`, and `App`.
  3. Bump PATCH version to `1.18.6` across all 10 lockstep targets, build scripts, 4-language READMEs, and `/docs/*`.
- **Validation**: Triple Lockstep version `1.18.6` synchronized across all 10 targets; 6-stage `verify-core-files.cjs` (53 core files), `compile_applet`, and `lint_applet` verified.
