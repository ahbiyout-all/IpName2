# GitHub 저장소 운영, 배포 및 릴리스 가이드 (GitHub Repository & Release Guide)

본 문서는 **AhBiYout IpName2 (v1.18.0)** 공식 GitHub 저장소([https://github.com/ahbiyout-all/IpName2](https://github.com/ahbiyout-all/IpName2))의 코드 동기화, 6단계 무결성·보안 감사, GitHub Actions 자동 빌드/릴리스 배포 및 릴리스 노트 작성을 위한 공식 운영 지침서입니다.

---

## 1. 공식 저장소 및 메타데이터 규격

| 항목 | 공식 정보 |
| :--- | :--- |
| **GitHub 저장소** | [https://github.com/ahbiyout-all/IpName2](https://github.com/ahbiyout-all/IpName2) |
| **최신 안정 버전** | `v1.18.0` (`IpName2 v1.18.0`) |
| **개발자 / 저작권** | **AhBiYout** ([https://github.com/ahbiyout-all/IpName2](https://github.com/ahbiyout-all/IpName2)) |
| **공식 구글 블로그** | [https://ahbiyoutvibe.blogspot.com/](https://ahbiyoutvibe.blogspot.com/) |
| **소속회사** | [(주)청운정보시스템 ( cisnet.co.kr )](https://www.cisnet.co.kr) |
| **데스크톱 창 규격** | 가로 `650px` × 세로 `920px` (최소 `650x760`, 하단 푸터까지 단일 화면 표시) |
| **기본 개발 포트** | `3030` (`vite.config.ts`, `tauri.conf.json`, `build.bat`, `build.ps1` 통일) |
| **라이선스** | MIT License ([LICENSE](../LICENSE)) |

---

## 2. GitHub 업로드 전 6단계 무결성·보안 감사 (`scripts/github/`)

저장소에 소스를 푸시하거나 PR/Sync를 수행하기 전 반드시 6단계 감사 도구를 실행하여 불필요한 파일, 시크릿 유출, 버전 불일치가 없는지 검증해야 합니다.

```cmd
:: 1) 스크래치·비표준 파일 자동 삭제(--clean) 및 6단계 무결성 검증
node scripts\github\verify-core-files.cjs --clean

:: 2) 읽기 전용 최종 확인
node scripts\github\verify-core-files.cjs

:: 3) TypeScript 정적 타입 검사
npm run lint
```

### 감사 게이트 6단계 점검 항목
1. **Stage 1 (필수 빌드 파일 존재 검증)**: `scripts/github/core-manifest.json`에 명시된 **53개 핵심 파일**(다국어 README 4종, 프론트엔드, Tauri Rust + `updater.rs`, C99 DLL, Inno Setup, CI 워크플로, 11종 공식 문서) 누락 여부 확인.
2. **Stage 2 (금지·스크래치 파일 정리)**: `bun.lock`, `yarn.lock`, `pnpm-lock.yaml`, `*.tmp`, `*.bak`, `*.log`, 임시 아이콘 변환 스크립트 등 자동 탐지 및 `--clean` 옵션 시 삭제.
3. **Stage 3 (화이트리스트 구조 검증)**: 루트 디렉터리 및 `public/` 내 미등록 잔여 파일·디렉터리 탐지.
4. **Stage 4 (시크릿·개인정보 스캔)**: API 키(Google, AWS), GitHub PAT 토큰, 개인 키 블록, 개인 이메일 유출 여부 전수 검사.
5. **Stage 5 (10지점 버전 삼중 동기화 검증)**: 아래 10개 대상이 모두 `package.json` 버전(`1.18.0`)과 일치하는지 자동 검증:
   - `package.json` (`version`)
   - `package-lock.json` (`version` & `packages[""].version`)
   - `scripts/github/core-manifest.json` (`version`)
   - `src-tauri/tauri.conf.json` (`version`, `productName`, `window.title`)
   - `src-tauri/Cargo.toml` (`version`)
   - `src/hooks/useGitHubUpdate.ts` (`CURRENT_VERSION`)
   - `native/ipname_core/src/ipname_core.c` (`IPNAME_VERSION`)
   - `installer/setup.iss` (`MyAppVersion`)
   - `index.html` (`<title>`, `og:title`)
   - `docs/PATCH_NOTES.md` (최상단 `## [vX.Y.Z]` 헤더)
6. **Stage 6 (로컬 자동화 스크립트 격리 검증)**: `git-push.bat` 및 `scripts/git-push.bat`이 `.gitignore`에 등록되어 있고 Git 인덱스에서 추적 해제(Untracked) 상태인지 검증.

> 💡 Windows 환경에서는 `scripts\github\prepare-github-sync.bat`을 실행하면 Stage 1~6 정리와 Git 인덱스 동기화 안내를 한 번에 처리할 수 있습니다.

---

## 3. 로컬 자동 커밋/태그 푸시 및 CI/CD 릴리스 파이프라인

### 3.1. 로컬 원클릭 푸시 (`git-push.bat` — 원격 업로드 제외)
* **격리 원칙**: `git-push.bat`은 `.gitignore` 및 `excludedFiles`에 의해 GitHub 원격 저장소에는 업로드되지 않습니다.
* **동작 순서**:
  1. `package.json` ➔ PowerShell ➔ `docs/PATCH_NOTES.md` 순으로 최신 버전(`1.18.0`) 동적 추출.
  2. `node scripts\github\verify-core-files.cjs --clean` 실행으로 스테이징 전 6단계 감사 통과 확인.
  3. `git-push.bat` 자체 인덱스 격리 후 `v1.18.0` 커밋 및 태그 생성, `origin main --tags` 푸시.

### 3.2. GitHub Actions 자동 빌드 & 인스톨러 릴리스 (`.github/workflows/release.yml`)
* **트리거 조건**:
  - `branches: [ main ]` 푸시 시 (웹 GitHub Sync 포함)
  - `tags: [ 'v*' ]` 푸시 시 (정식 릴리스 태그)
  - `workflow_dispatch` (GitHub Actions 웹 UI 수동 실행)
* **런타임 및 빌드 파이프라인**:
  1. `FORCE_JAVASCRIPT_ACTIONS_TO_NODE24: true` + `actions/checkout@v5` + `actions/setup-node@v5` (`node-version: 22`, `cache: 'npm'`).
  2. **Fast-Fail 선행 게이트**: Rust 컴파일 전에 `verify-core-files.cjs` 및 `npm run lint` (`tsc --noEmit`) 우선 검증.
  3. **Rust 툴체인 & 캐시**: `dtolnay/rust-toolchain@stable` (`x86_64-pc-windows-msvc`) + `Swatinem/rust-cache@v2` (`workspaces: src-tauri`).
  4. **C99 DLL + Frontend + Tauri 빌드**: `native/ipname_core/build.bat` ➔ `npm run build` ➔ `npm run tauri build`.
  5. **Inno Setup 6 인스톨러 & 포터블 패키지 생성 및 배포**: `installer/setup.iss` 컴파일(`dist-installer/IpName2_v1.18.0_Setup.exe`)과 동시에 단일 실행 포터블(`dist-portable/IpName2_v1.18.0_Portable.exe`) 및 DLL 포함 포터블 압축본(`dist-portable/IpName2_v1.18.0_Portable.zip`)을 패키징하여 `softprops/action-gh-release@v3`로 GitHub Releases에 일괄 첨부.
  6. **최신 3개 릴리즈 바이너리 유지 & 이전 릴리즈 에셋 정리**: 배포 완료 후 GitHub Releases 목록을 최신순으로 조회하여 **최신 3개 릴리즈의 바이너리 파일만 유지**하고, 그 이전 릴리즈는 릴리즈 노트·제목·태그·이력을 그대로 남긴 채 첨부된 바이너리 에셋만 자동 삭제 (로컬 빌드 정리 로직은 변경하지 않음).

---

## 4. GitHub Release 노트 복사용 템플릿 (v1.18.0)

새 버전 릴리스 시 GitHub Releases 본문 작성에 바로 활용할 수 있는 표준 템플릿입니다:

```markdown
## AhBiYout IpName2 v1.18.0 Release

Windows 10/11(64-bit)용 초고속 시스템 이름 및 네트워크 어댑터·다중 IP 관리 유틸리티 **IpName2 v1.18.0** 정식 배포입니다.

### ✨ 주요 개선 사항 (v1.14.0 ~ v1.18.0)
- **현장별 IP 프로필 저장·원클릭 전환, JSON 내보내기/불러오기 및 수동 어댑터 새로고침 추가 (`v1.18.0`)**: 기존 백업/복원 모달을 `[IP 프로필]` / `[자동 백업]` 2탭 통합 모달(`BackupRestoreModal.tsx`)로 확장해 현장별 DHCP·고정 IP·DNS·다중 보조 IP 프리셋을 저장(최대 50건)·검색·편집·원클릭 적용(자동 백업 및 확인 모달 연동)할 수 있습니다. JSON 내보내기(`ipname2-profiles-YYYYMMDD.json`) 및 엄격 검증 기반 JSON 가져오기, 백업 스냅샷의 프로필 승격 버튼, 그리고 어댑터 헤더 바 **수동 어댑터 새로고침** 버튼을 함께 제공합니다.
- **왼쪽 하단 푸터 화면 확대/축소 슬라이더 추가 (`v1.17.2`)**: 왼쪽 하단 푸터에 컴팩트 UI 배율 슬라이더(`75%~125%`, 5% 단위, `-`/`+` 버튼·클릭/더블클릭 100% 복원, `ipname_ui_zoom` 영속 저장)를 추가했습니다. CSS `--ui-zoom` 비례 스케일링으로 푸터 위치와 모달은 100%로 고정한 채 상단 헤더와 본문만 깔끔하게 확대·축소할 수 있습니다.
- **단일 화면 세로 간격 최적화 (`v1.17.1`)**: 전 구간 세로 패딩·여백과 3×2 유틸리티 덱·어댑터 탭 바 높이를 균형 있게 압축(약 95~105px 확보)해 `650×920` 창에서 스크롤 없이 하단 푸터까지 한 화면에 표시되도록 개선했습니다.
- **네트워크 유틸리티(DNS 플러시·DHCP 갱신) 및 어댑터 설정 자동 백업·복원 모달 (`v1.17.0`)**: 650×920 단일 화면을 유지하는 슬림 3×2 유틸리티 덱에 원클릭 `DNS 캐시 비우기`(`ipconfig /flushdns`), 확인 모달 연동 `DHCP 갱신`(`ipconfig /release & /renew`), 그리고 `백업/복원` 모달(`BackupRestoreModal.tsx`)을 추가했습니다. 설정 적용 및 복원 직전 기존 어댑터 구성을 `localStorage`(최대 20건)에 자동 스냅샷으로 저장해 언제든 안전하게 되돌릴 수 있습니다.
- **12차 자아성찰 및 심층 감사 전 계층 안정화 (`v1.16.7`)**: `updater.rs` 스테이징·설치 직전 취소 이중 검사 및 스테이징 디렉터리 정리를 추가하고, `windows_native.rs`·`useSystemConfig.ts` 간 가상 어댑터 시그니처(`cisco`/`vethernet`/`vswitch`/`virtio`) 통일·MAC 포맷 정규화·웹 미리보기 편집 보존을 반영했습니다. 또한 `useGitHubUpdate.ts` 대소문자 무관 에셋 매칭·온디맨드 `installEnv` 조회, `useRealIp.ts` 엄격 IP 리터럴 검증 및 `ConfirmModal`/`CopyButton` 접근성을 강화했습니다.
- **11차 자아성찰 및 심층 감사 전 계층 안정화 (`v1.16.6`)**: PowerShell `Invoke-NetStep` 래퍼로 `netsh` 무음 실패(Exit 0 오판)를 차단하고 작업 그룹 단독 저장을 지원했으며, `SubnetMaskSelector` 포커스 재오픈 트랩 해소, DHCP/비활성 상태 MAC 복사 버튼 활성화, 업데이터 조기 버전 잠금·`"error"` 이벤트·설치기 종료 코드 검증 및 Rust/C99 하이픈 MAC OUI 정규화를 반영했습니다.
- **Windows 11 Fluent 글래스 신규 앱 아이콘 & 손상 Tauri PNG 자산 전면 복구 (`v1.16.5`)**: 딥 코발트 아크릴 바탕 위에 3노드 네트워크 심볼과 프로스트 화이트 **`IpName2`** 명패를 결합한 신규 공식 아이콘을 적용하고, 멀티 해상도 `.ico`(`16/32/48/128`) 및 PNG 시그니처가 손상되었던 `src-tauri/icons/*.png` 14종을 유효한 투명 RGBA PNG로 일괄 복구했습니다.
- **라이선스 정의 검토 및 4개 국어(KO/EN/JA/ZH) 다국어 적용 (`v1.16.4`)**: 구버전 약관 잔재 및 미사용 키를 정리하고, 정보 & 라이선스 모달에 프로젝트 MIT 라이선스 3단 요약·전문 뷰어·감사 완료된 12종 컴포넌트 목록(`IpNameCore`, `Tauri`, `React`, `windows-sys`, `Serde`, `TypeScript` 등)을 4개 국어로 완비했습니다. `docs/LICENSE_NOTICE.md` 다국어 개편 및 Inno Setup 일본어 언어팩(`Japanese.isl`)도 함께 적용했습니다.
- **보조 IP 추가 시 인터넷 끊김 방지 (`SkipAsSource=True` 기본 적용 & 토글 제어, `v1.16.3`)**: 다중 보조 IP 등록 시 `netsh interface ipv4 add address ... skipassource=true`를 기본 적용해 Windows가 보조 IP를 인터넷 발신 주소로 오선택해 연결이 끊기는 현상을 차단했습니다. Phase 2 `Get-NetIPAddress`를 통해 OS 실제 `SkipAsSource` 상태를 실시간 동기화하며, 보조 IP별 `[발신 제외 ON / 발신 허용 OFF]` 칩으로 즉시 전환할 수 있습니다.
- **10차 자아성찰 및 심층 감사 전 계층 안정화 (`v1.16.2`)**: 업데이트·리얼 IP 훅 초기 실행 단일화 및 언어/상태 변경 시 불필요한 HTTP 재호출 차단, 업데이터 URL 파싱·사전 취소·번들 교체 선검증 강화, 미연결 고정 IP 게이트웨이/DNS 레지스트리 복원 및 `{GUID}` 정규화, C99 TCP `SO_ERROR` 검증과 `build.rs` `static_vc_runtime(true)` 정합성을 반영했습니다.
- **9차 자아성찰 및 심층 감사 (`v1.16.1`)**: 자동 업데이터 다운로드 즉시 취소 워치독(`taskkill`)·병렬 `stderr` 드레인·동적 UA 및 취소 직후 재시도 경합 차단, Win32 GUID 우선 비활성 격리, `toggleAdapterIpv6` 적응형 폴링·엄격 ID 매칭, `info` 토스트 및 서버 연결 실패 경고 UI 교정을 반영했습니다.
- **어댑터별 'IPv6 사용/해제(`ms_tcpip6`)' 원클릭 토글 탑재 (`v1.16.0`)**: 각 어댑터 카드 헤더 아래 슬림 토글 스위치를 추가해 자동/수동 모드 어디서나 한 번의 클릭으로 `Enable/Disable-NetAdapterBinding -ComponentID ms_tcpip6`를 즉시 적용할 수 있으며, Win32(`Tcpip6\Linkage\Bind`) + PowerShell 이중 탐지 및 실패 시 미저장 편집 보존 롤백을 지원합니다.
- **셀프 교체 및 자동 재실행 자동 업데이트 모듈 탑재 (`v1.14.0 ~ v1.18.0`)**: GitHub Releases에서 새 버전을 인식하면 5초 자동 카운트다운 후 실행 환경(설치형 `_Setup.exe` / 포터블 번들 `_Portable.zip` / 단일 포터블 `_Portable.exe`)에 맞춰 스트리밍 다운로드·`MZ`/`PK` 바이너리 무결성 검증·`.ipname_bak` 안전 교체(또는 무인 업그레이드) 후 업데이트된 앱을 자동으로 재실행합니다. (일시정지/즉시 실행/취소 및 수동 다운로드 폴백 지원)
- **비활성('사용 안 함') 랜카드 Win32/WMI 이중 탐지 & 어댑터별 격리 (`v1.15.1 ~ v1.15.2`)**: SetupAPI/CfgMgr32(`CM_PROB_DISABLED`) + `Get-NetAdapter` + Tcpip 레지스트리를 결합해 사용 안 함 상태의 랜카드도 저장된 IP/DNS 미리보기와 함께 정확히 표시하며, 단일 랜카드 비활성화 시 다른 미연결 물리/가상 랜카드가 오표시되지 않습니다.
- **GitHub Releases 최신 3개 릴리즈 바이너리 유지 정책 적용**: 배포 완료 후 최신 3개 릴리즈의 바이너리 자산만 유지하고, 이전 릴리즈는 릴리즈 노트·제목·태그·이력을 보존한 채 첨부된 바이너리 에셋만 자동 정리합니다.
- **GitHub Releases 포터블 배포본(`_Portable.exe` & `_Portable.zip`) 동시 제공**: 무설치 단독 실행 파일(`IpName2_v1.18.0_Portable.exe`)과 C99 DLL 포함 무설치 압축 패키지(`IpName2_v1.18.0_Portable.zip`)를 CI/CD에서 자동 생성·업로드하며 인앱 자동 업데이터가 실행 환경에 맞는 최적 에셋을 자동 선택합니다.
- **Inno Setup 6단계 스마트 인스톨러 & Windows 프로그램 추가/제거 정식 등록**: `실행 중 앱 자동 강제 종료 ➔ 기존 설치 감지 시 자동 삭제 진행 ➔ MIT 라이선스 선언 ➔ 설치 및 Windows 프로그램 추가/제거·방화벽 등록 ➔ 완료 화면 바탕화면 바로가기 체크 ➔ 앱 실행` 순서로 매끄러운 설치·업데이트 경험을 제공합니다.
- **사용자 기본 언어 자동 감지 & 4개 국어(KO/EN/JA/ZH) 완전 동적 지원**: OS/브라우저 로캘 자동 감지와 상·하단 원클릭 4개 국어 전환, 모든 UI 레이블·업데이트 모달·ARP/Ping 진단 메시지 및 생성된 PowerShell 스크립트 주석의 실시간 다국어 동적 생성을 구현했습니다.

### 📦 다운로드 및 설치
- **`IpName2_v1.18.0_Setup.exe`**: Windows 10/11 64비트 공식 Inno Setup 설치 프로그램 (관리자 권한 UAC 실행 지원)
- **`IpName2_v1.18.0_Portable.exe`**: 별도 설치 없이 바로 실행 가능한 단일 포터블 실행 파일
- **`IpName2_v1.18.0_Portable.zip`**: `IpName2.exe`, `ipname_core.dll`, `IpName2.ico`, `LICENSE` 포함 무설치 포터블 압축 패키지

### 🔗 공식 링크
- **개발자 / 저작권**: AhBiYout
- **GitHub 저장소**: https://github.com/ahbiyout-all/IpName2
- **공식 블로그**: https://ahbiyoutvibe.blogspot.com/
- **소속**: (주)청운정보시스템 ( https://www.cisnet.co.kr )
```
