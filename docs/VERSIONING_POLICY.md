# 소프트웨어 버전 관리 및 문서화 정책 (Versioning & Documentation Policy)

본 문서는 **AhBiYout IpName2** 프로젝트의 소프트웨어 버전 관리(Semantic Versioning: MAJOR.MINOR.PATCH) 원칙과 코드 수정 시 패치노트 자동 기록 및 신규 문서화 규정을 정의합니다.

---

## 1. 시맨틱 버저닝 (Semantic Versioning 2.0.0) 3단계 원칙

모든 소프트웨어 릴리스 버전은 `MAJOR.MINOR.PATCH` 형식(예: `1.6.0`)으로 표기하며, 변경 규모와 성격에 따라 3단계로 명확히 분리하여 승급합니다.

```
  v [MAJOR] . [MINOR] . [PATCH]
       │         │         │
       │         │         └── 3단계: 버그 수정, 설정/포트 미세 조정, 리팩토링
       │         └──────────── 2단계: 하위 호환 가능한 신규 기능 및 모듈 추가
       └────────────────────── 1단계: 하위 호환성을 깨는 대규모 구조/아키텍처 변경
```

### 1.1. MAJOR (주요 버전 승급: `X.0.0`)
* **승급 기준**: 기존 동작과의 **하위 호환성이 깨지는 대규모 아키텍처 개편**이 발생했을 때 승급합니다.
* **적용 사례**:
  - 지원 운영체제(OS) 최소 사양의 근본적 변경 (예: 64-bit 전용화, 특정 Windows 빌드 미만 지원 중단)
  - 핵심 런타임 플랫폼 전면 전환 (예: Electron ➔ Tauri v2 전환)
  - Native API 통신 프로토콜 및 데이터 구조의 비호환 재설계
  - 데이터 저장소 포맷의 완전한 파괴적 변경

### 1.2. MINOR (부 버전 승급: `1.X.0`)
* **승급 기준**: 기존 시스템과의 **하위 호환성을 유지하면서 새로운 기능, 도구, 제어 모듈이 추가**되었을 때 승급합니다.
* **적용 사례**:
  - **랜카드(네트워크 어댑터) 사용/사용 안 함 원클릭 제어 기능 탑재** (v1.6.0)
  - **스마트 IP 보조 시스템(C-Class 게이트웨이 자동 동기화)** 추가 (v1.6.0)
  - **리얼 IP (외부 공인 IP & ISP 통신사) 실시간 감지 위젯 탑재** (v1.7.0)
  - **순수 창작 네이티브 DLL(`ipname_core.dll`) 및 Layer-2 ARP IP 충돌 감지 엔진 신규 탑재** (v1.9.0)
  - **GitHub Releases 실시간 자동 업데이트 팝업 및 핵심 빌드 파일 전용 관리 파이프라인 구축** (v1.10.0)
  - **단일 랜카드 다중 IP (Multi-IP) 할당 및 물리/가상 어댑터 분리 탭 UI 탑재** (v1.11.0)
  - **C99 C-ABI 네이티브 DLL 통합 및 IEEE 하이퍼바이저 OUI 기반 물리/가상 100% 구분 엔진** (v1.12.0)
  - **SWR 시작 캐시·병렬 Win32 선표시·지연 PowerShell 보강·Tokio `spawn_blocking` 및 적응형 폴링 고속화** (v1.13.0)
  - **GitHub Releases 자동 감지·무인 바이너리 셀프 교체 및 자동 재실행 업데이터 모듈(`updater.rs`) 탑재** (v1.14.0)
  - **Windows '네트워크 연결(ncpa.cpl)' 원클릭 열기 버튼 및 무깜빡임 네이티브 실행 커맨드(`open_network_connections`) 탑재** (v1.15.0)
  - **어댑터별 'IPv6 사용/해제(`ms_tcpip6`)' 원클릭 토글 스위치 및 Win32/PowerShell 이중 바인딩 상태 탐지 모듈 탑재** (v1.16.0)
  - **네트워크 유틸리티(`ipconfig /flushdns` · DHCP 갱신) 및 적용 직전 어댑터 설정 자동 백업·원클릭 복원 모달(`BackupRestoreModal.tsx`) 탑재** (v1.17.0)
  - **현장별 IP 프로필 저장·원클릭 전환, JSON 내보내기/불러오기 및 수동 어댑터 새로고침 통합 모달 탑재** (v1.18.0)

### 1.3. PATCH (수정 버전 승급: `1.X.Y`)
* **승급 기준**: 하위 호환성을 유지하는 **버그 수정, 성능 최적화, UI/UX 미세 조정 및 단순 설정 변경**이 발생했을 때 승급합니다.
* **적용 사례**:
  - 데스크톱 기본 창 크기 조정 (650x920 단일 화면 전체 표시 최적화)
  - 기본 개발/통신 포트 변경 (3030 표준화)
  - 유효 IPv4 주소 우선 탐색 및 `primaryIp` 강제 승격 (`sortAdaptersAndEnforcePrimaryIp`, v1.12.2)
  - 자체 어댑터 MAC 주소 대조를 통한 본인 IP 재적용 시 충돌 오탐 방지 (`IpName_CheckIpConflictEx`, v1.12.3)
  - 34개 핵심 필수 파일 화이트리스트 감사 파이프라인 및 로컬 푸시 스크립트 Git 추적 격리 (v1.12.5)
  - GitHub Actions Node 24 러너 마이그레이션 및 웹/태그 듀얼 푸시 CI/CD 파이프라인 구축 (v1.12.6)
  - 타 IP Name 앱 대상 AI 통합 마이그레이션 작업지시서(`UPDATE_WORK_INSTRUCTION.md`) 수립 (v1.12.7)
  - 전 계층(C99 DLL, Rust Win32, Inno Setup/CI-CD, React/TypeScript) 정밀 감사 및 결함 일괄 수정 (v1.12.8)
  - 2차 심층 감사(C99 엄격 IPv4 파서/UB 차단, ARP 외부 충돌 은폐 제거, 연속 서브넷 검증, `build.bat` 안전 정리 및 `build.ps1` 종료 코드 보강) (v1.12.9)
  - 3차 심층 감사(Tailwind v4 누락 테마 토큰 복구, `cmd /c start` 인자 분리, 비동기 Ping/IP 조회 경합 및 언마운트 정리, 단독 보조 DNS·Win32 NULL 가드·Inno Setup 삭제 대기 보강) (v1.12.10)
  - 4차 심층 감사(적응형 폴링 조기 종료·실패 시 편집 유실 방지·재부팅 UAC 승급·입력 필드 잠금·`0.0.0.0`/0-MAC 방어·`VITE_PORT` 안전 파싱) (v1.13.1)
  - GitHub 공개 저장소 위생 점검(미사용 의존성·중복 아이콘 정리, 6단계 시크릿/버전 감사 게이트 48종 확장, CI npm/Rust 캐시·Fast-Fail 도입) (v1.13.2)
  - 5차 심층 감사(플레이스홀더 격리·비동기 ARP 경합 차단·외부 링크 안전화·비활성 어댑터 GUID 연속성·Win32 `0.0.0.0`/DHCP 정렬 교정·C99 strict 6-Hex OUI 접두사 매칭·`build.ps1` 위생 게이트 통일) (v1.13.3)
  - 하단 푸터 및 정보 모달 소속 표기 변경(`(주)청운정보시스템 ( cisnet.co.kr )`) 및 문서 동기화 (v1.13.4)
  - 6차 심층 감사(푸터 Tauri 외부 링크 보호·ARP 예외 오표기 차단·동기 저장 잠금 `isSavingRef`·서브넷 마스크 폴링 검증·업데이트 체크 경합 방지·Win32 빈 GUID 방어) (v1.13.5)
  - 세로 창 크기 확장(`650x920`) 및 `ExternalLink` 컴포넌트를 통한 푸터/모달 외부 링크 중복 실행 방지 (v1.13.6)
  - 하단 푸터 및 정보 모달 GitHub 링크를 공식 저장소 직통 경로(`https://github.com/AhBiYout-all/IpName2`)로 수정 (v1.13.7)
  - 브라우저 로캘 4개 국어(`ko/en/ja/zh`) 자동 감지·수동 전환 UI, 동적 스크립트 헤더 현지화 및 다국어 README 정비 (v1.13.8)
  - 7차 심층 감사(헤더 4개 국어 순환·`useSystemConfig.ts` 스크립트 `language` 의존성 및 명령별 주석 확장·`<html lang>` 동기화·업데이트/ARP/Ping/서브넷 4개 국어 완전 현지화·Rust Win32 레지스트리 `u16` 정렬 UB 및 `lpSockaddr.is_null()` 방어, 52종 핵심 파일) (v1.13.9)
  - Inno Setup 인스톨러 6단계 표준 진행 순서(실행 앱 강제 종료 → 기존 설치 삭제/덮어쓰기 선택 → MIT 라이선스 선언 → 설치 → 완료 화면 바탕화면 바로가기 체크 → 앱 실행) 개편 (v1.13.10)
  - GitHub Releases 포터블 배포본(`_Portable.exe`, `_Portable.zip`) CI/CD 자동 생성 및 인앱 자동 업데이터 인스톨러(`_Setup.exe`) 우선순위 보호 (v1.13.11)
  - GitHub Releases 배포 완료 후 최신 3개 릴리즈 바이너리 유지 및 이전 릴리즈 첨부 바이너리 에셋만 자동 삭제(노트·제목·태그·이력 보존, 로컬 정리 로직 무변경) (v1.13.12)
  - Inno Setup Windows 프로그램 추가/제거(Apps & Features) 정식 등록(`Uninstallable`/`CreateUninstallRegKey`/`VersionInfo*`), 기존 설치 레지스트리 `{{` 탐지 버그 교정(`MyAppGuid`) 및 6단계 설치 순서 보강 (v1.13.13)
  - Inno Setup 기존 설치 감지 시 덮어쓰기 프롬프트 없이 자동 삭제 진행(`InitializeSetup`) 및 `DisableDirPage`/`DisableReadyPage` 직결 6단계 설치 흐름 확정 (`라이선스 선언 ➔ 설치 ➔ 바탕화면 바로가기 체크 ➔ 앱 실행`) (v1.13.14)
  - 8차 자아성찰 및 심층 감사(Tailwind v4 `@custom-variant dark`·애니메이션 복구, `Modal`/`UpdateModal` 접근성·`isChecking`, 4개 국어 Ping/ARP 진단·로캘 타임스탬프 현지화, 보조 IP 안정 행 키, `toggleAdapterEnabled` 롤백·편집 보존, Win32/C99 `vSwitch`/Wi-Fi/`GetLastError` 및 Inno Setup 다국어 정합성 보강) (v1.13.15)
  - 제작자·저작권(`AhBiYout`), GitHub 채널(`https://github.com/AhBiYout-all`), 공식 구글 블로그(`https://ahbiyoutvibe.blogspot.com/`) 및 소속 웹사이트(`https://www.cisnet.co.kr` / `(주)청운정보시스템 ( cisnet.co.kr )`) 일괄 정비 및 `Footer.tsx` 저작권 표시 추가 (v1.14.1)
  - 공식 GitHub 저장소 경로를 `https://github.com/ahbiyout-all/IpName2`로 전수 통일 및 `GITHUB_OWNER`·인스톨러·문서 동기화 (v1.14.2)
  - 비활성화('사용 안 함') 상태 랜카드 Win32 SetupAPI/CfgMgr32 + WMI/PowerShell + Tcpip 레지스트리 이중 탐지, 유령 필터 예외 보호 및 저장 고정 IP·DNS 읽기 전용 미리보기 복구 (v1.15.1)
  - 단일 랜카드 비활성화 시 다른 미연결 물리/가상 랜카드가 `Disabled`로 오표시되던 Win32 `0x20` 플래그 및 PowerShell/MAC 교차 매칭 결함 교정 (v1.15.2)
  - 9차 자아성찰 및 심층 감사(업데이터 취소 워치독·병렬 `stderr` 드레인·동적 UA 및 취소 직후 재시도 경합 차단, Win32 GUID 우선 격리 및 미연결 고정 IP 레지스트리 복원, `toggleAdapterIpv6` 적응형 폴링·엄격 ID 매칭, `info` 토스트·`connect_failed` 경고 배너 및 `650px` 줄바꿈 가드, `/docs` 전체 동기화) (v1.16.1)
  - 10차 자아성찰 및 심층 감사(업데이터·리얼 IP 훅 Ref 안정화 및 중복 API 재요청 차단, `updater.rs` URL 호스트·사전 취소·번들 교체 검증, 미연결 고정 IP 게이트웨이/DNS 보완·`{GUID}` 정규화, C99 `IpName_CheckTcpPort` `SO_ERROR` 검증 및 `build.rs` `static_vc_runtime(true)` 정렬, `/docs` 전체 동기화) (v1.16.2)
  - 다중(보조) IP 추가 시 인터넷 끊김 방지를 위한 `netsh ... skipassource=true` 기본 적용, `Get-NetIPAddress.SkipAsSource` OS 실상태 실시간 동기화 및 보조 IP별 `[발신 제외 ON / 발신 허용 OFF]` 토글 칩 도입 (v1.16.3)
  - 라이선스 정의 전수 감사·구버전 잔재 문구 정리, 12종 컴포넌트 목록 완성, 인앱 MIT 요약/전문 뷰어 및 `docs/LICENSE_NOTICE.md` 4개 국어(KO/EN/JA/ZH) 다국어 적용·인스톨러 일본어 언어팩 추가 (v1.16.4)
  - Windows 11 Fluent 글래스 신규 `IpName2` 앱 아이콘(시안 A) 적용, 멀티 해상도 `.ico`/`favicon.ico` 재생성 및 손상되었던 `src-tauri/icons/*.png` 14종 헤더 전면 복구 (v1.16.5)
  - 11차 자아성찰 및 심층 감사(`Invoke-NetStep` `netsh` 종료 코드 검증·작업 그룹 단독 저장, `SubnetMaskSelector` 포커스 트랩 및 DHCP MAC 복사 복구, 업데이터 오류 이벤트·조기 잠금 해제·`$setupProc.ExitCode` 검증, `useRealIp` 캐시 타임스탬프, Rust/C99 하이픈 MAC OUI 정규화 및 `/docs` 전수 동기화) (v1.16.6)
  - 12차 자아성찰 및 심층 감사(`updater.rs` 스테이징/설치 직전 취소 이중 검사, `windows_native.rs`·`useSystemConfig.ts` 가상 어댑터 시그니처 통일·MAC 포맷 정규화·모의 토글 편집 보존, `useGitHubUpdate.ts` 대소문자 무관 에셋 매칭·온디맨드 `installEnv` 조회·상태 초기화, `useRealIp.ts` 엄격 IP 리터럴 검증·PowerShell 가드, `ConfirmModal`/`CopyButton` 접근성·빈 값 비활성화 및 `/docs` 전수 동기화) (v1.16.7)
  - 전 구간 세로 패딩·간격 최적화(~95~105px 확보)로 3×2 유틸리티 덱 및 하단 푸터까지 단일 화면 표시 개선 (v1.17.1)
  - 왼쪽 하단 푸터 UI 확대/축소 슬라이더(75%~125%, 5% 단위, `ipname_ui_zoom` 영속 저장) 및 `--ui-zoom` 비례 뷰포트 스케일링 추가 (v1.17.2)
  - 전수 기능 점검 및 결함 8건 수정(프로필 적용 토스트 `{name}` 치환자 교정·중복/한도/건너뜀 보호·백업 복원 검증·연결된 DHCP 갱신 및 `release` 안전 보호·`gateway=none`·수동 새로고침 2단계 대기·빠른 DNS 안내·로캘 타임스탬프) (v1.18.1)
  - 랜카드 탭 및 상세 카드 헤더 마우스 오버 시 실제 하드웨어 장치 이름(`adapter.description`) 툴팁 표시, 2단계 동기화 설명 보완 및 웹 미리보기 모의 장치 이름 추가 (v1.18.2)
  - 전수 기능 점검 및 결함 4건 수정(`BackupRestoreModal` 세로 스크롤 잘림 방지·보조 IP `SkipAsSource` 토글 및 고유 행 키·저장 중 입력 잠금, 삭제된 어댑터 백업 복원 오안내 방지·`originalAdaptersRef` 정리·공백 DNS 핑 버튼 비활성화) (v1.18.3)
  - 경계 상황 4건 보완(프로필 JSON 병합 시 누락 필드 보존, 가상 어댑터 전용 PC 초기 필터 자동 전환, 백업→프로필 중복 이름 자동 회피, 웹 미리보기 `.99` 충돌 모의 검사 순서 교정) (v1.18.4)
  - 13차 자아성찰 및 심층 감사(IP 프로필 원본 보조 IP 선검증으로 빈/중복 행 우회 차단, `Modal` 닫기 `aria-label`, `CopyButton` 언마운트 가드·공백 차단, `SystemSection` 복사 트리밍, `/docs` 버전 이력 정합성 교정) (v1.18.5)
  - UI 확대(120% 등) 시 Edge WebView2 표준 CSS `zoom` 이중 축소 여백·레이아웃 겹침 오류 수정 및 고배율 헤더/카드 반응형 줄바꿈 보강 (v1.18.6)
  - 배치 스크립트 특수문자(`&`) 구문 오류 방지 및 CMD 중첩 괄호 파싱 결함 해결

---

## 2. 코드 수정 특이점 발생 시 자동 기록 프로세스 (Automated Workflow)

AI 코딩 어시스턴트 및 개발자는 소스 코드 수정 시 **특이점(Significant Change)**이 감지되면 다음 절차를 **의무적으로 자동 수행**합니다.

### 2.1. 특이점 감지 기준
1. **신규 기능/UI 요소 추가**: 새로운 버튼, 모달, 입력기능, 시스템 제어 로직이 추가된 경우
2. **동작 로직 변경**: 네트워크 명령, API 호출, 권한 승급 방식 등이 변경된 경우
3. **규격 및 환경 변경**: 윈도우 크기, 통신 포트, 의존성 라이브러리, 빌드 스크립트 수정 시
4. **버그 수정**: 오작동, 예외 처리, 레이아웃 깨짐 현상을 교정한 경우

### 2.2. 자동 반영 단계
1. **버전 산정**:
   - 변경 규모에 따라 `PATCH` 또는 `MINOR`, `MAJOR` 중 적합한 버전을 결정합니다.
2. **버전 동기화 (Triple Lockstep & Multi-Tier Sync)**:
   - `package.json` ➔ `"version": "X.Y.Z"` 업데이트
   - `src-tauri/tauri.conf.json` ➔ `"version": "X.Y.Z"` 및 `"productName"` 업데이트
   - `src-tauri/Cargo.toml` ➔ `version = "X.Y.Z"` 업데이트
   - `native/ipname_core/src/ipname_core.c` ➔ `#define IPNAME_CORE_VERSION "X.Y.Z"` 동기화
   - `scripts/github/core-manifest.json` ➔ `"version": "X.Y.Z"` 업데이트
   - `src/i18n/translations.ts` ➔ 버전 표기 문자열 일치
   - `installer/setup.iss` ➔ `#define MyAppVersion "X.Y.Z"` 업데이트
   - `git-push.bat` 및 `bin/postbuild-rename.cjs` ➔ 동적 버전 자동 파싱 반영
3. **`docs/PATCH_NOTES.md` 기록**:
   - 해당 버전 항목(`## [vX.Y.Z] - YYYY-MM-DD`)을 최상단에 추가하고 변경 내역을 명확한 글머리 기호로 상세 기록합니다.
4. **관련 기술 문서 갱신**:
   - `docs/DEVELOPMENT.md`, `docs/ARCHITECTURE.md`, `docs/DLL_SPECIFICATION.md` 등 영향받는 기술 문서를 함께 수정합니다.

---

## 3. `docs` 폴더 내 신규 문서 자동 생성 규칙

다음과 같은 상황이 발생할 경우, 기존 문서를 무한정 늘리는 대신 **신규 마크다운 문서를 `docs/`에 생성**하여 전문성과 가독성을 유지합니다:

| 생성 상황 | 생성할 문서 예시 | 규칙 |
| :--- | :--- | :--- |
| **새로운 시스템 서브모듈 추가** | `docs/BACKUP_RESTORE.md` | 서브모듈 아키텍처, 저장 포맷, 복구 절차 기술 |
| **원격/CLI 명령어 확장** | `docs/CLI_REFERENCE.md` | 커맨드라인 파라미터 및 배치 사용법 기술 |
| **타 프로젝트/AI 마이그레이션 규격** | `docs/UPDATE_WORK_INSTRUCTION.md` | 타 AI를 위한 8대 아키텍처 원칙, 프롬프트, 소스 코드 템플릿 기술 |
| **보안 및 UAC 정책 변경** | `docs/SECURITY_GUIDE.md` | 관리자 권한 승급, PowerShell 서명, 무결성 검증 기술 |
| **배포 및 패키징 자동화** | `docs/DEPLOYMENT_GUIDE.md` | CI/CD 파이프라인 및 서명 인증서 설정 가이드 기술 |

> 📌 **규칙**: 신규 문서 생성 시 반드시 **`docs/README.md`**의 색인표 및 **`scripts/github/core-manifest.json`**의 필수 파일 목록(`requiredFiles`)에 즉시 추가하여 문서 간 연결성과 화이트리스트 무결성을 보장해야 합니다.
