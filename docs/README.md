# IpName2 문서 허브 (Documentation Hub)

본 디렉터리(`/docs`)는 **AhBiYout IpName2 (v1.18.6)** 데스크톱 애플리케이션의 개발, 아키텍처, 순수 창작 DLL, 버전 관리, 패치 노트 및 GitHub 배포 파이프라인을 체계적으로 관리하는 공식 문서 모음입니다.

---

## 📚 문서 색인 (Table of Contents)

| 문서명 | 설명 | 주요 내용 |
| :--- | :--- | :--- |
| **[GITHUB_GUIDE.md](./GITHUB_GUIDE.md)** | GitHub 저장소 운영 및 릴리스 가이드 | GitHub 업로드 6단계 무결성·보안 감사(53종), `git-push.bat` 로컬 푸시 격리, Node 24 CI/CD 자동 릴리스(설치본+포터블·최신 3개 보존), Release 노트 복사용 템플릿 |
| **[BLOGGER_POST.md](./BLOGGER_POST.md)** | 구글 블로거 공식 배포 소개 글 | 공식 블로그([AhBiYout Vibe](https://ahbiyoutvibe.blogspot.com/)) 발행용 `[작성 모드 (서식 있는 텍스트)]` 본문 및 `[HTML 편집 모드]` 완성형 소스 코드 |
| **[UPDATE_WORK_INSTRUCTION.md](./UPDATE_WORK_INSTRUCTION.md)** | 타 IP Name 앱 업데이트 작업 지시서 | 다른 AI 및 프로젝트에 즉시 전달 가능한 8대 핵심 원칙 통합 프롬프트, 모듈별 구현 코드, 53종 핵심 파일 검증표 |
| **[DEVELOPMENT.md](./DEVELOPMENT.md)** | 개발 및 빌드 가이드 | 환경 설정, 빌드 스크립트(`build.bat`/`ps1`), 데스크톱 규격(650x920), 포트(3030), 4개 국어 자동 감지·동적 스크립트 주석, 셀프 교체·자동 재실행 업데이터, Inno Setup 6단계 인스톨러 & 프로그램 추가/제거 등록 |
| **[PATCH_NOTES.md](./PATCH_NOTES.md)** | 버전별 패치 노트 | Semantic Versioning 기준 최신 `v1.18.6` 확대(120% 등) 여백·겹침 오류 수정, `v1.18.5` 13차 자아성찰 & 심층 감사, `v1.18.4` 경계 상황 4건 보완, `v1.18.3` 통합 모달 스크롤·`SkipAsSource` 토글 점검, `v1.18.2` 장치 이름 툴팁, `v1.18.0` 현장별 IP 프로필 저장·원클릭 전환·JSON 내보내기/불러오기·수동 어댑터 새로고침, `v1.17.2` 푸터 확대/축소 슬라이더(75%~125%), `v1.17.1` 단일 화면 세로 간격 최적화, `v1.17.0` 네트워크 유틸리티(DNS 플러시·DHCP 갱신) & 자동 백업·복원, `v1.16.7` 12차 자아성찰, `v1.16.3` `SkipAsSource` 보호, `IPv6` 토글, 공식 GitHub 저장소(`ahbiyout-all/IpName2`) 동기화 |
| **[ARCHITECTURE.md](./ARCHITECTURE.md)** | 시스템 아키텍처 명세서 | Rust Tauri Backend (`updater.rs`), Win32 Native C++ API (`SetupAPI`/`CfgMgr32`), 순수 창작 DLL(`ipname_core.dll`), 셀프 교체·자동 재실행 업데이트 파이프라인, IP 프로필·백업/복원 엔진, `LanguageContext` 다국어 파이프라인 |
| **[DLL_SPECIFICATION.md](./DLL_SPECIFICATION.md)** | 순수 창작 DLL 명세서 | `ipname_core.dll` C-ABI 규격, 물리/가상 어댑터 정밀 판별(`IpName_DistinguishAdapter`), Layer-2 ARP IP 충돌 감지(`SendARP`), 넌블로킹 TCP 포트 진단(`SO_ERROR` 검증), 서브넷 비트 연산기, 기존 시스템 DLL 감사 보고서 |
| **[ROADMAP.md](./ROADMAP.md)** | 기술 로드맵 & 작업 이력 | 프로젝트 마일스톤, 아키텍처 업그레이드 및 전 계층 감사·검증 완료 기록 (`ROADMAP-001` ~ `ROADMAP-055`) |
| **[VERSIONING_POLICY.md](./VERSIONING_POLICY.md)** | 버전 관리 및 기록 정책 | **MAJOR.MINOR.PATCH** 3단계 버전 관리 원칙, 버전 삼중 동기화(Triple Lockstep), 다단 동적 버전 자동 추출 및 특이점 기록 규칙 |
| **[LICENSE_NOTICE.md](./LICENSE_NOTICE.md)** | 다국어 라이선스 고지서 | 4개 국어(KO/EN/JA/ZH) 사용 조건·MIT 요약, 감사 완료 12종 컴포넌트 목록(`Tauri`/`React`/`windows-sys`/`Serde`/`IpNameCore` 등) 및 MIT License 전문 |

---

## 🚀 빠른 시작 (Quick References)

### 1. 개발 및 빌드
```cmd
:: 로컬 개발 서버 실행 (기본 포트 3030)
npm run dev

:: 프론트엔드 프로덕션 빌드
npm run build

:: Tauri 데스크톱 애플리케이션 원클릭 자동 빌드 & 패키징
build.bat
```

### 2. GitHub 핵심 파일 검증 및 자동 푸시
```cmd
:: 빌드 필수 핵심 파일 무결성 감사 및 스크래치 파일 자동 정리
node scripts\github\verify-core-files.cjs --clean

:: 동적 버전 추출, 커밋, 태그 생성 및 원클릭 GitHub 푸시 파이프라인
git-push.bat
```

---

## 🧭 문서 관리 및 작성 원칙

1. **지속적 동기화 (Continuous Sync)**:
   - 코드에 유의미한 변경(신규 기능 추가, UI 수정, 버그 해결, 빌드 환경 변경, 패키징 최적화)이 발생할 때마다 관련 문서를 실시간으로 동기화합니다.
2. **시맨틱 버저닝 3단계 준수**:
   - 모든 패치 노트는 `MAJOR.MINOR.PATCH` 원칙에 따라 명확히 분류되어 기록됩니다.
3. **신규 문서의 자동 확장**:
   - 새로운 기술 영역(예: 플러그인, 원격 관리, 백업/복원 엔진 등)이 도입되는 경우 `docs/` 내에 즉시 신규 마크다운 문서를 추가하고 본 색인표에 등록합니다.
4. **개인정보 보호 및 공식 채널 단일화**:
   - 문서 내에 개인 이메일을 노출하지 않으며, 공식 GitHub 저장소([https://github.com/ahbiyout-all/IpName2](https://github.com/ahbiyout-all/IpName2)), 공식 구글 블로그([https://ahbiyoutvibe.blogspot.com/](https://ahbiyoutvibe.blogspot.com/)) 및 소속([(주)청운정보시스템 ( cisnet.co.kr )](https://www.cisnet.co.kr))으로 안내를 일원화합니다.
