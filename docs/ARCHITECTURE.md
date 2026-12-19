# IpName2 시스템 아키텍처 (System Architecture)

본 문서는 **AhBiYout IpName2 v1.18.0**의 프론트엔드, 데스크톱 런타임(Tauri v2), Win32 Native C++ 계층, 순수 창작 DLL(`ipname_core.dll`), 셀프 교체·자동 재실행 업데이터(`updater.rs`), Inno Setup 인스톨러, 포터블 배포 파이프라인, GitHub Releases 실시간 업데이트 및 핵심 파일 관리 파이프라인의 전체 소프트웨어 구조를 기술합니다.

---

## 1. 전체 아키텍처 개요 (High-Level Overview)

IpName2는 **초경량 무설치(Portable)** 실행과 **초고속 오프라인 동작**, **실시간 자동 업데이트** 및 **무결성 패키징**을 보장하기 위해 다음과 같은 다계층 구조(Multi-Tier Architecture)로 설계되었습니다:

```
┌─────────────────────────────────────────────────────────────────┐
│                    Presentation Layer (React 19)                │
│   - Windows 11 Fluent Design System (Tailwind CSS, Lucide)      │
│   - Real Public IP & ISP Real-Time Widget (RealIpSection)       │
│   - Segmented Filter [Physical / Virtual / All] Tabs            │
│   - Multi-Adapter Tabs, Multi-IP (Secondary IPs) Manager        │
│   - SubnetMaskSelector, ConfirmModal (Destructive Action Prev.) │
│   - React.lazy Modal Splitting & SWR Cache Instant First-Paint    │
│   - GitHub Releases Live Updater (UpdateModal, useGitHubUpdate) │
└────────────────────────────────┬────────────────────────────────┘
                                 │ IPC (Tauri Invoke)
┌────────────────────────────────▼────────────────────────────────┐
│                   Desktop Core (Rust / Tauri v2)                │
│   - src-tauri/src/lib.rs (IPC + spawn_blocking Thread Pool)     │
│   - Single-Instance Lock, Window Sizing (650x920, min 650x760) │
│   - Shell Plugin (tauri_plugin_shell), Process Plugin           │
└────────────────────────────────┬────────────────────────────────┘
                                 │ Direct Win32 FFI / C-ABI / Elevated Execution
        ┌────────────────────────┼────────────────────────┐
        ▼                        ▼                        ▼
┌───────────────────────┐ ┌───────────────────────┐ ┌───────────────────────┐
│  순수 창작 네이티브 DLL │ │  Win32 Native API 계층  │ │ Elevated PowerShell   │
│ - ipname_core.dll     │ │ - iphlpapi.dll (Get-  │ │ - Enable-NetAdapter   │
│ - SendARP IP 충돌 검사 │ │   AdaptersAddresses)  │ │ - Disable-NetAdapter  │
│ - IcmpSendEcho Ping   │ │ - kernel32.dll (Host) │ │ - New-NetIPAddress    │
│ - 넌블로킹 TCP 포트   │ │ - 32KB 버퍼 3회 재시도│ │ - Set-DnsClientServer │
│ - 32bit Subnet Math   │ │ - NDIS Filter Engine  │ │ - UAC RunAs Execution │
└───────────────────────┘ └───────────────────────┘ └───────────────────────┘
                                 │
┌────────────────────────────────▼────────────────────────────────┐
│             Packaging & Distribution Pipeline                   │
│   - Inno Setup Professional (installer/setup.iss)               │
│   - Portable Standalone EXE & Bundled ZIP (dist-portable/)      │
│   - GitHub Actions CI/CD (Node 24 + npm/Rust Cache + Fast-Fail Gate)│
│   - Dual Push Triggers (branches: main & tags: v*)              │
│   - 6-Stage Auditor (scripts/github/verify-core-files.cjs)        │
│   - Dynamic Version Git Pusher (git-push.bat)                   │
└─────────────────────────────────────────────────────────────────┘
```

---

## 2. 주요 모듈 및 파일 구조

### 2.1. 프론트엔드 계층 (`/src`)
* `src/App.tsx`: 최상위 뷰 컨트롤러, 시스템 정보, **리얼 IP(공인 IP) 위젯**, **[물리 어댑터] / [가상 어댑터] / [전체]** 필터링·수동 어댑터 새로고침 제어 및 수평 스크롤 어댑터 탭 관리, 안전 확인 모달(`ConfirmModal`) 및 푸터 UI 배율(`--ui-zoom`) 연동.
* `src/components/RealIpSection.tsx`: 리얼 IP(공인 WAN IP), ISP 통신사, 위치 정보 실시간 표시 위젯.
* `src/hooks/useRealIp.ts`: `ipwho.is`·`api.ipify.org`·`ipapi.co` 병렬 비동기 조회, 엄격 IP 리터럴 검증(`isValidPublicIpLiteral`) 및 예외 보호 PowerShell 무정지 폴백 엔진.
* `src/components/AdapterItem.tsx`: 네트워크 어댑터 상세 카드 컴포넌트, 랜카드 전원 제어, 어댑터별 IPv6(`ms_tcpip6`) 원클릭 토글 스위치, [IP 충돌 검사] 배지, DHCP/비활성 시에도 활성화된 MAC 복사 버튼(`pointer-events-auto`, 빈 값 비활성화) 및 스마트 IP 동기화 연동.
* `src/components/ExternalLink.tsx`: Tauri 데스크톱 환경에서 `<a target="_blank">` 중복 실행을 차단하고 `@tauri-apps/plugin-shell` `open()` 단일 호출을 보장하는 공용 외부 링크 컴포넌트.
* `src/components/UpdateModal.tsx`: GitHub Releases 실시간 업데이트 알림 모달 (버전 차이 비교, 직접 다운로드 및 외부 브라우저 런처).
* `src/hooks/useGitHubUpdate.ts`: GitHub REST API 비동기 쿼리 및 Semantic Versioning 비교 엔진 (대소문자 무관 에셋 매칭, 온디맨드 `get_update_environment` 조회, `'cancelled'`/`'error'` 이벤트 처리, 404/재조회 시 상태 초기화 및 `installing`/`relaunching` 재트리거 방지 키 기록).
* `src/components/SubnetMaskSelector.tsx`: `/24`, `/25`, `/26`, `/29`, `/16` 서브넷 마스크 프리셋 오버레이 셀렉터 (`suppressNextFocusOpenRef` 선택 후 재오픈 방지 가드 포함).
* `src/components/ConfirmModal.tsx`: 네트워크 단절(비활성화, DHCP 임대 갱신), 현장 IP 프로필 적용 및 설정 복원 등 파괴적/중요 작업 시 사용자 실수를 방지하는 안전 확인 모달 (백드롭 클릭 닫기 및 닫기 `aria-label` 지원).
* `src/components/BackupRestoreModal.tsx`: **`[IP 프로필]` / `[자동 백업]`** 통합 탭을 제공하는 지연 로딩(`React.lazy`) 모달. 현장별 IP 프로필(`localStorage` 최대 50건) 생성·편집·검색·원클릭 적용·JSON 내보내기/불러오기 및 자동/수동 스냅샷(`localStorage` 최대 20건) 필터링·복원·프로필 승격(`BookmarkPlus`)을 지원.
* `src/components/QuickDnsSettings.tsx`: KT, SKB, LGU+, Google DNS 원클릭 프리셋 주입 컨트롤 (650×920 단일 화면 유지를 위한 슬림 레이아웃).
* `src/contexts/LanguageContext.tsx` & `src/i18n/translations.ts`: `navigator.language` 기반 4개 국어(`ko`/`en`/`ja`/`zh`) 자동 감지, `<html lang>` 실시간 동기화, 4종 언어 완전 대칭 딕셔너리(각 344키) 제공.
* `src/hooks/useSystemConfig.ts`: 통합 시스템 상태 머신 (어댑터 목록, IP/DNS, 공통 `buildAdapterIpNetshScript`/`buildNetshWrapperScript` 및 `Invoke-NetStep` 종료 코드 검증, `flushDnsCache`, `renewDhcpLease`, `refreshAdapters`, 현장 IP 프로필 CRUD·JSON 내보내기/불러오기·`applyProfileToAdapter`, 자동·수동 백업/복원 엔진, 작업 그룹 단독 저장 `isNameModified` 가드, IPv6 바인딩 제어 `toggleAdapterIpv6`, 선택 언어 기반 PowerShell 명령별 동적 주석 생성).

### 2.2. 백엔드 및 Native 계층 (`/src-tauri`)
* `src-tauri/src/lib.rs`: Tauri IPC 커맨드 라우팅 (`open_network_connections`, `get_system_info`, `get_adapters`, `ping_ipv4`, `calculate_subnet`, `check_ip_conflict`, `check_tcp_port`, `classify_ip`, `updater::*`).
* `src-tauri/src/updater.rs`: **셀프 교체 및 자동 재실행 업데이터 엔진**. 실행 형태(`installed` vs `portable-bundle` vs `portable-single` vs `dev`) 자동 판별, GitHub HTTPS 호스트(`@`/포트/제어문자 차단 포함) 화이트리스트 검증, 실시간 진행률·검증 실패 `"error"` 이벤트 스트리밍(`self-update-progress`), 사전·스테이징 후·실시간 중단 워치독(`taskkill`)·병렬 `stderr` 드레인·동적 버전 User-Agent, `MZ`/`PK` 바이너리 서명 검증, `$setupProc.ExitCode`(`0`/`3010`) 확인, 안전 백업(`.ipname_bak`)·번들 EXE 선검증 및 분리형 PowerShell 헬퍼(`apply_update.ps1`)를 통한 무중단 셀프 교체·자동 재실행 수행.
* `src-tauri/src/windows_native.rs`: Windows Win32 API FFI 바인딩. `GetAdaptersAddresses`, `Tcpip6\Linkage\Bind` 레지스트리 및 `SetupDiGetClassDevsW`/`CM_Get_DevNode_Status`(`setupapi`/`cfgmgr32`)·`{GUID}` 정규화 Tcpip 레지스트리를 결합해 활성·비활성(`CM_PROB_DISABLED = 22`) 어댑터, GUID 우선 격리, C99/TS 동기화된 `is_virtual_signature`/`is_hypervisor_mac_oui` 판별, 표준 콜론 MAC 충돌 메시지 반환, IPv6 바인딩 상태 및 비활성·미연결 고정 IP의 저장 IP/게이트웨이/DNS 구성을 마이크로초 단위로 쿼리 (`#[allow(non_snake_case)]` 적용으로 0 Warnings 달성).
* `src-tauri/tauri.conf.json`: 창 크기(650x920, 최소 650x760), 단일 인스턴스 락, NSIS 타깃 번들 설정.
* `src-tauri/build.rs`: `tauri_build::WindowsAttributes::new().static_vc_runtime(true).app_manifest(...)`를 통한 UAC `requireAdministrator` 실행 권한 매니페스트, 정적 VC 런타임 링크 및 Common Controls v6 내장.

### 2.3. 순수 창작 네이티브 DLL (`/native/ipname_core`)
* `native/ipname_core/include/ipname_core.h`: 순수 C-ABI 헤더. 결과 코드 열거형, 결과 구조체 및 함수 원형 정의.
* `native/ipname_core/src/ipname_core.c`: Win32 Native 소스코드.
  - `IpName_CheckIpConflictEx`: Layer-2 ARP `SendARP` 기반 IP 충돌 탐지 및 `own_mac` 하드웨어 화이트리스트 기반 자가 충돌(Self-Conflict) 오탐 원천 차단.
  - `IpName_PingIpv4`: Windows NDIS ICMP Echo 커널 파일 직접 제어 (인프로세스 초고속 Ping).
  - `IpName_CheckTcpPort`: 넌블로킹 소켓 `select` 및 `getsockopt(..., SO_ERROR)` 기반 포트 연결성·응답 시간 정밀 계측.
  - `IpName_CalculateSubnet` / `IpName_ClassifyIp`: 32비트 고속 비트마스크 연산기.
* `native/ipname_core/build.bat`: MSVC `cl.exe` 및 MinGW `gcc.exe` 감지 기반 순차 컴파일 스크립트.

### 2.4. 패키징, GitHub 관리 및 표준화 파이프라인 (`/installer`, `/.github`, `/scripts`, `/docs`)
* `installer/setup.iss`: Inno Setup 6단계 표준 인스톨러 (실행 앱 강제 종료 ➔ 기존 설치 감지 시 자동 삭제 진행 ➔ MIT 라이선스 선언 ➔ 설치(`DisableDirPage`/`DisableReadyPage` 생략)·Windows 프로그램 추가/제거 정식 등록·방화벽 등록 ➔ 완료 화면 바탕화면 바로가기 체크 ➔ 앱 실행).
* `.github/workflows/release.yml`: Node.js 24 런타임(`checkout@v5`, `setup-node@v5` npm 캐시, `rust-cache@v2`), `verify-core-files.cjs` + `npm run lint` 선행 Fast-Fail 게이트, Inno Setup 인스톨러(`_Setup.exe`) 및 포터블 패키지(`_Portable.exe`, `_Portable.zip`) 듀얼 릴리스, 배포 후 **최신 3개 릴리즈 바이너리 유지 및 구버전 에셋 자동 정리**(노트·제목·태그 보존) 자동화 (AI Studio Web Sync 및 Git Tag 듀얼 트리거).
* `scripts/github/core-manifest.json`: 53개 빌드 필수 파일 화이트리스트 및 금지·중복 파일 패턴 정의.
* `scripts/github/verify-core-files.cjs`: 작업 트리 실시간 6단계 감사(필수 파일·스크래치 정리·미등록 탐지·시크릿/이메일 스캔·10지점 버전 정합성·로컬 스크립트 격리) 도구.
* `git-push.bat`: 다단 동적 버전 자동 추출 및 STEP 3 사전 무결성 감사 연동 푸시 파이프라인 (GitHub 원격 업로드 격리).
* `docs/GITHUB_GUIDE.md` & `docs/BLOGGER_POST.md`: GitHub 저장소 운영·릴리스 템플릿 및 구글 블로거 작성/HTML 모드 배포 문서.
* `docs/UPDATE_WORK_INSTRUCTION.md`: 타 IP Name 시리즈 및 신규 파생 데스크톱 앱을 최신 표준으로 일괄 업그레이드하기 위한 AI 전용 작업 지시 프롬프트.

---

## 3. 핵심 동작 흐름 (Data & Execution Flow)

### 3.1. 랜카드 사용 / 사용 안 함 제어 흐름
```
[사용자 클릭] ──> [ConfirmModal 경고] ──> [useSystemConfig.ts] ──> [PowerShell UAC]
                                                                        │
[초록/빨강 상태 점 갱신] <── [Win32 적응형 폴링 & 재조회] <── [Enable/Disable-NetAdapter]
```

### 3.2. Layer-2 ARP 기반 IP 충돌 감지 흐름
```
[IP 입력 후 검사 클릭] ──(Tauri IPC)──> [lib.rs] ──> [windows_native.rs / DLL]
                                                            │
                                              SendARP(Target_IP, 0)
                                                            │
                            ┌───────────────────────────────┴───────────────────────────────┐
                            ▼                                                               ▼
                   [ARP Reply 수신: 충돌]                                         [Timeout: 사용 가능]
              MAC: "AA:BB:CC:DD:EE:FF"                                      "충돌 없는 안전한 IP"
              경고 배너 및 차단 알림                                         녹색 사용 가능 배지
```

### 3.3. GitHub Releases 실시간 자동 감지·셀프 교체 및 자동 재실행 흐름
```
[앱 시작 / 푸터 클릭] ──> [useGitHubUpdate.ts] ──(GitHub REST API)──> [api.github.com/releases/latest]
                                                                                   │
                                     ┌─────────────────────────────────────────────┴─────────────┐
                                     ▼                                                           ▼
                           [remoteVer > currentVer]                                    [최신 버전 유지 중]
                        UpdateModal 팝업 + 5초 자동 카운트다운                             최신 상태 안내 배너
                        - 버전 차이(v1.16.3 vs vX.Y.Z)
                        - get_update_environment (설치형/포터블 번들/포터블 단품)
                        - perform_self_update ──► 스트리밍 다운로드 + MZ/PK 검증
                        - apply_update.ps1 ──► 앱 종료(exit 0) ➔ 셀프 교체 ➔ 자동 재실행
```

### 3.4. GitHub 핵심 파일 검증 및 자동 푸시 흐름
```
[git-push.bat 실행]
       │
       ▼
[STEP 1: 다단 동적 버전 추출] (package.json ➔ PowerShell ➔ PATCH_NOTES.md) ➔ %APP_VER%
       │
       ▼
[STEP 3: 6단계 저장소 정밀 감사] (scripts/github/verify-core-files.cjs --clean)
       ├── 53개 필수 빌드 파일 존재 및 미등록·중복 에셋 탐지
       ├── 시크릿·개인 이메일 유출 스캔 및 10지점 버전 삼중 동기화 검증
       └── 스크래치 파일 및 비표준 락파일(bun.lock 등) 자동 제거
       │
       ▼
[STEP 4: 푸시 스크립트 자체 격리] (git rm --cached git-push.bat)
       │
       ▼
[STEP 5~7: 안전 스테이징 & 푸시] (git add . ➔ v%APP_VER% 태그 ➔ GitHub 원격 저장소 푸시)
```

### 3.5. 다중 IP (한 개 이상의 IP) 바인딩 및 `SkipAsSource` Netsh 제어 흐름
```
[사용자 수동 IP 입력] ──> [+ 보조 IP 추가] ──> [보조 IP #1, #2 ... 서브넷 & 발신 제외(ON/OFF) 지정]
                                                      │
                                                      ▼
[각 보조 IP별 SendARP 충돌 검사] ─────────────> [유효성 & 중복 IP 검증]
                                                      │
                                                      ▼ (저장 클릭)
                                            [useSystemConfig.ts]
                                                      │
                       ┌──────────────────────────────┴──────────────────────────────┐
                       ▼                                                             ▼
         [기본 IP 설정: 초기화 & 바인딩]                              [보조 IP 순차 등록 (반복)]
 netsh interface ipv4 set address "이더넷"                   netsh interface ipv4 add address "이더넷"
 static 192.168.1.100 255.255.255.0 gw 192.168.1.1           192.168.2.100 255.255.255.0 skipassource=true
```

### 3.6. 물리 vs 가상 이더넷 이중 식별 및 필터링 파이프라인
```
[어댑터 감지 트리거]
        │
        ├── [1단계: Win32 IP Helper + SetupAPI/CfgMgr32] (windows_native.rs)
        │      ├── OperStatus == 6 (Not Present) 유령 어댑터 즉시 차단
        │      ├── SetupDiGetClassDevsW + CM_Get_DevNode_Status로 비활성(CM_PROB_DISABLED=22) NIC 및 저장 Tcpip IP/DNS 탐지
        │      ├── 활성 물리 NIC의 하드웨어 6바이트 MAC 유효성 검증 (비활성 NIC 예외 보호)
        │      └── 어댑터명/설명 기반 1차 가상성 필터링 (Hyper-V, VMware, VirtualBox, WSL 등)
        │
        └── [2단계: Windows NDIS + WMI 이중 보강] (useSystemConfig.ts: Get-NetAdapter + Win32_NetworkAdapter + Get-NetAdapterBinding)
               ├── item.Virtual == true 공인 플래그 및 ConfigManagerErrorCode=22 교차 수집
               ├── InterfaceDescription 하드웨어 제조사명, Tcpip 레지스트리 및 ms_tcpip6 IPv6 바인딩 상태 보강
               └── MAC 주소·이름 기반 통합 가상 판별(`isVirtualAdapter`) 교차 검증
        │
        ▼
[NetworkAdapter { isVirtual: boolean, type: 'Ethernet'|'Wi-Fi'|'Virtual' }]
        │
        ├── UI 탭 바: [물리] (에메랄드) vs [가상] (호박색) vs [Wi-Fi] (파랑색)
        ├── 어댑터 카드 헤더: "물리 이더넷" 배지 vs "가상 이더넷" 배지
        └── 필터 세그먼트: [물리 어댑터] / [가상 어댑터] / [전체] 원클릭 분류
```

### 3.7. 게이트웨이 및 DHCP 기반 IPv4 Primary IP 강제 정렬 흐름
```
[다중 IP 수집 완료] (기본 IP + 보조 IP 목록)
        │
        ▼
[sortAdaptersAndEnforcePrimaryIp 알고리즘]
        ├── 1순위: 기본 게이트웨이(Default Gateway)와 서브넷이 일치하는 IPv4 탐색
        ├── 2순위: 169.254.x.x (APIPA 링크 로컬)가 아닌 유효 사설/공인 IPv4 탐색
        └── 3순위: DHCP로 임대받은 주소 우선 배정
        │
        ▼
[Primary IP ('ipAddress') 강제 치환 & 나머지 IP는 Secondary 목록으로 자동 재배치]
```

### 3.8. AI 작업 지시서 기반 멀티 프로젝트 표준 전파 아키텍처
```
[docs/UPDATE_WORK_INSTRUCTION.md] (8대 엔지니어링 표준 프롬프트)
        │
        ├── 불변 사양 보장 (창 크기 650x920, 포트 3030, 공식 메타데이터)
        ├── 순수 창작 C DLL (Layer-2 ARP SendARP 본인 MAC 오탐 방어)
        ├── 어댑터 Primary IP 정렬 & 물리/가상 NIC 엄격 필터링
        ├── Tauri v2 클린 컴파일 & GitHub Actions Node 24 + 캐시 + Fast-Fail 승급
        └── 53종 필수 빌드 파일 화이트리스트·시크릿 감사 & 버전 삼중 동기화
        │
        ▼
[타 IP Name 애플리케이션 AI 어시스턴트에 원클릭 전달 ➔ 100% 동일 규격 업그레이드 완료]
```

### 3.9. 고속 부팅(SWR 캐시) 및 2단계 비차단 어댑터 조회 아키텍처 (v1.13.x)
```
[앱 시작 (0ms)] ──► [SWR 스냅샷 캐시 복원] ──► 즉시 UI 렌더링 (React.lazy 모달 지연)
       │
       ├──► [1단계: 병렬 Win32 Fast Path (<50ms)]
       │      └── Promise.all(get_system_info, get_adapters) @ Tokio spawn_blocking
       │            └── 실시간 활성 어댑터·시스템 정보 즉시 반영 & 캐시 갱신
       │
       ├──► [2단계: 백그라운드 PowerShell + WMI 이중 보강 (비차단)]
       │      └── Get-NetAdapter + Win32_NetworkAdapter + Tcpip 레지스트리 ──► 편집 중 어댑터 보호 병합
       │
       └──► [3단계: 유휴 후순위 네트워크 작업]
              └── requestIdleCallback ➔ 리얼 IP 재조회 & GitHub 최신 릴리스 확인
```
