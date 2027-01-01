# 구글 블로거(Google Blogger) 공식 포스팅 가이드 및 콘텐츠

본 문서는 공식 블로그 [AhBiYout Vibe (https://ahbiyoutvibe.blogspot.com/)](https://ahbiyoutvibe.blogspot.com/)에 게시할 수 있도록 최신 **AhBiYout IpName2 (v1.18.6)** 사양으로 작성된 공식 배포 소개 글입니다.

구글 블로거 글쓰기 화면의 **`[작성 모드 (서식 있는 텍스트)]`**와 **`[HTML 편집 모드]`** 모두에 바로 붙여넣어 발행할 수 있도록 메타데이터, 일반 서식 본문, 완성형 반응형 HTML 소스 코드를 함께 제공합니다.

---

## 1. 블로거(Blogger) 발행 설정 정보

| 설정 항목 | 권장 입력값 |
| :--- | :--- |
| **포스트 제목 (Title)** | **[추천]** [Windows 유틸리티] AhBiYout IpName2 v1.18.6 - 초고속 네트워크 IP 설정 & 관리자 도구 (보조 IP 인터넷 보호, IPv6 원클릭 사용/해제, 자동 업데이트, 4개 국어) |
| **대체 제목 (영문/간결)** | AhBiYout IpName2 v1.18.6: The Ultimate Windows Network & IP Management Tool |
| **커스텀 퍼머링크 (Permalink)** | `ahbiyout-ipname2-network-manager-v1-14` |
| **라벨 / 태그 (Labels)** | `Windows 유틸리티`, `네트워크 관리`, `IP설정`, `Tauri v2`, `IpName2`, `오픈소스`, `CisNet`, `청운정보시스템`, `AhBiYout`, `고정IP`, `DNS설정`, `다중IP`, `다국어지원`, `포터블`, `자동업데이트` |
| **검색 설명 (Meta Description)** | Windows 10/11 전용 초경량 네트워크 관리 도구 AhBiYout IpName2 v1.18.6 출시! 보조 IP 추가 시 인터넷 끊김 방지(SkipAsSource) 기본 보호, 어댑터별 IPv6 원클릭 토글, 셀프 교체 자동 업데이트, 설치본(_Setup.exe)과 무설치 포터블(_Portable.exe/.zip), 4개 국어 UI·다국어 라이선스를 무료로 만나보세요. |

---

## 2. [작성 모드 (서식 있는 텍스트)] 블로그 본문

> 💡 **사용 방법**: 구글 블로거 글쓰기 화면이 **[작성 보기(서식 있는 텍스트)]** 상태일 때, 아래 구분선(`---`) 사이의 내용을 복사해 붙여넣거나 마크다운 변환기에 그대로 넣어 발행하세요.

---

### 복잡한 윈도우 네트워크 설정 창과 작별하세요! 초경량 초고속 네트워크 도구 AhBiYout IpName2 v1.18.6 공개

사무실이나 개발 환경, 공장 인라인 장비 또는 데이터센터에서 네트워크 설정을 변경할 때, 윈도우 제어판의 '네트워크 연결'과 속성 창을 열고, IPv4 속성을 클릭하고, 관리자 창을 수없이 거치느라 번거로우셨나요?

**AhBiYout IpName2**는 네트워크 엔지니어, 시스템 관리자, 개발자 및 일반 사용자가 윈도우 환경에서 **단 한 번의 클릭만으로 IP 주소, 서브넷 마스크, 게이트웨이, DNS, 컴퓨터 이름까지 안전하고 신속하게 변경하고 진단**할 수 있도록 설계된 차세대 Windows 전용 데스크톱 유틸리티입니다.

무거운 Electron 프레임워크 대신 **Rust 기반의 Tauri v2.11과 순수 C99 네이티브 Win32 엔진(`ipname_core.dll`)**으로 개발되어 **설치 용량 단 15MB, 메모리 점유율 30MB 미만, SWR 캐시 기반 0초대 즉시 기동**의 압도적인 반응 속도를 제공합니다.

---

#### 🚀 IpName2 v1.18.6의 9대 핵심 기능

1. **원클릭 네트워크 속성 변경 & 재부팅 없는 즉각 반영**
   - IP 주소, 서브넷 마스크(`/24`~`/30` 프리셋 지원), 기본 게이트웨이, 기본/보조 DNS 서버를 직관적인 입력 폼에서 한 번에 수정합니다.
   - DHCP(자동 IP 할당)와 고정 IP 모드를 버튼 하나로 전환하며, 적응형 Win32 상태 폴링으로 반영 즉시 UI가 갱신됩니다.

2. **단일 랜카드 다중 IP (Multi-IP) 무제한 바인딩 & `SkipAsSource` 인터넷 보호 (`v1.16.3` 강화)**
   - 가상화 서버, 사내 인트라넷, 설비·PLC 통신 등에 필수적인 **보조 IP(Secondary IP)**를 손쉽게 추가·삭제하고 `netsh ... skipassource=true`를 기본 적용해 인터넷 발신 IP가 보조 IP로 바뀌며 인터넷이 끊기는 현상을 방지합니다.
   - 기본 게이트웨이·DHCP 연결 IPv4 주소를 대표 IP(Primary)로 자동 우선 정렬하며, 보조 IP별 원클릭 `[발신 제외 ON / 발신 허용 OFF]` 전환 및 실시간 OS 상태 동기화를 지원합니다.

3. **물리(Physical) vs 가상(Virtual) 어댑터 100% 정밀 분리**
   - Hyper-V, VMware, VirtualBox, QEMU, Xen, Parallels, WSL2, WireGuard, OpenVPN 등 가상 어댑터가 섞여 있어도 **NDIS 커널 플래그와 IEEE 6-Hex MAC OUI 분석**으로 물리 랜카드와 가상 인터페이스를 정확히 분리합니다.
   - 상단 **[물리 어댑터] / [가상 어댑터] / [전체]** 필터 탭으로 필요한 카드만 깔끔하게 관리할 수 있습니다.

4. **방화벽을 통과하는 Layer-2 ARP 기반 IP 충돌 사전 감지**
   - 고정 IP 적용 전, **OSI 2계층 ARP(`SendARP`)** 패킷으로 동일 대역 내 점유 기기의 MAC 주소를 10~50ms 내에 탐지합니다.
   - **자체 MAC 화이트리스트 필터링**으로 본인 PC가 사용 중인 IP를 검사할 때 발생하는 오탐을 원천 차단하며, 오류 예외 상황도 정확히 경고로 구분해 표시합니다.

5. **인프로세스 초고속 ICMP Ping & 리얼 공인 IP 실시간 감지**
   - 별도의 검은 CMD 창이 깜빡이지 않고 앱 내부에서 DNS·게이트웨이 RTT(ms)와 TTL을 즉시 계측합니다.
   - 상단 **리얼 IP(WAN) 바**에서 현재 회선의 외부 공인 IP와 ISP 통신사(KT, SK, LG U+ 등), 위치 정보를 한눈에 확인하고 복사할 수 있습니다.

6. **랜카드 전원 & 어댑터별 IPv6(ms_tcpip6) 원클릭 제어 & 안전 잠금 (`v1.16.0+`)**
   - 네트워크 먹통 시 제어판에 들어가지 않고 카드 상단 전원 버튼으로 즉시 비활성화 후 재가동할 수 있으며, 중복 클릭 방지(`isSavingRef`)와 안전 확인 모달로 오작동을 예방합니다.
   - 각 어댑터 카드 헤더 아래에 배치된 **IPv6 사용/해제 원클릭 토글 스위치**로 불필요한 IPv6(`ms_tcpip6`) 프로토콜 바인딩을 한 번의 클릭만으로 즉시 켜고 끌 수 있습니다.

7. **SWR 즉시 화면 복원 & 650x920 한눈에 보는 단일 화면 뷰포트 (`v1.13.6+`)**
   - 앱 실행 즉시 직전 네트워크 스냅샷을 표시하고 `<50ms` 내에 Win32 네이티브 정보로 실시간 갱신해 대기 시간을 없앴습니다.
   - 세로 창 크기를 **`650px × 920px`**(최소 `650x760`)로 최적화해 상단 헤더부터 어댑터 설정, 빠른 DNS(KT/SKT/LG U+), CMD/Ping 버튼, 최하단 푸터까지 스크롤 없이 한 화면에 모두 들어옵니다.

8. **4개 국어(한국어·영어·일본어·중국어) 자동 감지 & 동적 스크립트 주석 (`v1.13.8 ~ v1.13.9` 신규)**
   - 앱 실행 시 사용자 OS/브라우저 언어를 자동으로 감지해 한국어(`KO`), 영어(`EN`), 일본어(`JP`), 중국어 간체(`CN`) 중 최적의 UI로 즉시 전환하며, 헤더/푸터 버튼으로 언제든지 수동 변경할 수 있습니다.
   - 업데이트 모달, ARP 충돌 진단, Ping 상태, 서브넷 프리셋 설명은 물론 **실행되는 PowerShell 설정 스크립트 내부의 명령별 주석까지 현재 선택된 언어에 맞춰 실시간 동적 생성**됩니다.

9. **현장별 IP 프로필 원클릭 전환, 화면 배율 슬라이더, 네트워크 유틸리티 & 셀프 업데이트 (`v1.18.6` 최신)**
   - **`[프로필/백업]` 통합 모달 (`BackupRestoreModal.tsx`)**: 자주 방문하는 현장·사무실 IP 구성을 **현장별 IP 프로필**(최대 50건)로 저장해 클릭 한 번으로 전환(적용 직전 자동 백업 & 확인 모달 보호)할 수 있으며, **JSON 내보내기/불러오기**와 백업 스냅샷의 프로필 승격 기능을 지원합니다. 어댑터 목록 헤더에는 **수동 새로고침** 버튼을 추가해 네트워크 변경 시 즉시 최신 상태를 불러올 수 있습니다.
   - 왼쪽 하단 푸터에 **화면 확대/축소 슬라이더(75%~125%, 5% 단위, 클릭/더블클릭 100% 복원, 배율 자동 저장)**를 탑재해 고해상도/소형 모니터 어디서나 푸터 조작이 흐트러지지 않는 비례 스케일링을 제공합니다.
   - 650×920 단일 화면을 유지하는 슬림 3×2 유틸리티 덱에 원클릭 **`DNS 캐시 비우기`**(`ipconfig /flushdns`), 안전 확인 연동 **`DHCP 갱신`**(`ipconfig /release & /renew`), 그리고 **`자동 백업`**(최대 20건 보관 및 양방향 복원)을 지원합니다.
   - GitHub Releases에서 새 릴리스를 감지하면 5초 카운트다운 후 설치형(`_Setup.exe`)·포터블 번들(`_Portable.zip`)·단일 포터블(`_Portable.exe`) 실행 환경을 자동 판별하여 다운로드·`MZ`/`PK` 무결성 검증·`.ipname_bak` 안전 교체(또는 무인 업그레이드) 후 업데이트된 앱을 자동으로 재실행합니다.
   - 12차 심층 감사(`v1.16.7`)로 업데이터 취소 경계 보호·에셋/환경 판별 강화, Win32/C99/TS 가상 어댑터 통일, 엄격 리얼 IP 검증, `ExternalLink` 단일 브라우저 실행 보호 및 **한국어·영어·일본어·중국어 4개 국어 MIT 라이선스/오픈소스 고지 UI·문서**를 제공합니다.

---

#### 📊 기존 도구와의 비교 분석

| 비교 항목 | 기존 윈도우 기본 설정 창 | 일반 오픈소스 도구 (Electron 기반) | **AhBiYout IpName2 (v1.18.6)** |
| :--- | :--- | :--- | :--- |
| **설치 용량** | 윈도우 내장 (진입 경로 복잡) | 120MB ~ 250MB | **단 15MB (경량 인스톨러 & 포터블)** |
| **메모리 점유율** | N/A | 180MB ~ 350MB | **25MB ~ 35MB (Rust 최적화)** |
| **초기 기동 속도** | 클릭 5회 이상 필요 | 3~5초 (Chromium 구동) | **SWR 즉시 표시 + 50ms Win32 동기화** |
| **화면 구성** | 여러 창 중첩 이동 | 스크롤·메뉴 분산 | **650x920 단일 화면 전체 표시** |
| **다중 IP 할당** | 고급 설정 깊숙이 위치 | 미지원 또는 불안정 | **단일 UI 내 원클릭 추가/삭제** |
| **IP 충돌 감지** | 사전 감지 불가 (적용 후 에러) | ICMP Ping (방화벽 시 미감지) | **Layer-2 SendARP + 본인 MAC 예외 필터** |
| **물리/가상 분리** | 단순 텍스트 나열 | 구분 모호 | **IEEE 6-Hex OUI + NDIS 다중 필터링** |
| **진단 도구** | 별도 CMD 창 실행 필요 | 외부 프로세스 래핑 | **인프로세스 ICMP / TCP 직접 진단** |

---

#### 📥 다운로드 및 설치 안내

IpName2는 광고나 불필요한 번들이 일절 없는 100% 클린 오픈소스 소프트웨어입니다.

* **최신 릴리스 다운로드**: [GitHub 공식 릴리스 페이지 (https://github.com/AhBiYout-all/IpName2/releases)](https://github.com/AhBiYout-all/IpName2/releases)
* **공식 설치 프로그램**: `IpName2_v1.18.6_Setup.exe`
* **단일 실행 포터블**: `IpName2_v1.18.6_Portable.exe` (무설치 단독 실행)
* **포터블 압축 패키지**: `IpName2_v1.18.6_Portable.zip` (`IpName2.exe`, `ipname_core.dll`, `IpName2.ico`, `LICENSE` 포함)
* **지원 운영체제**: Microsoft Windows 10 / Windows 11 (64-bit 권장)
* **필요 권한**: Windows 네트워크 어댑터 제어를 위한 관리자(UAC) 권한

> 💡 **설치 팁**: Inno Setup 6 기반 6단계 스마트 인스톨러(`실행 앱 강제 종료 ➔ 기존 설치 감지 시 자동 삭제 진행 ➔ MIT 라이선스 동의 ➔ 설치 및 프로그램 추가/제거·방화벽 등록 ➔ 바탕화면 바로가기 체크 ➔ 앱 실행`)와 무설치 포터블(`_Portable.exe`, `_Portable.zip`) 중 원하는 방식을 선택해 바로 사용하세요.

---

#### 🌐 공식 링크 및 문의 채널

* **공식 블로그**: [AhBiYout Vibe (https://ahbiyoutvibe.blogspot.com/)](https://ahbiyoutvibe.blogspot.com/)
* **소속**: [(주)청운정보시스템 ( cisnet.co.kr )](https://www.cisnet.co.kr)
* **GitHub 저장소**: [https://github.com/ahbiyout-all/IpName2](https://github.com/ahbiyout-all/IpName2)
* **개발자 / 저작권**: AhBiYout ([https://github.com/ahbiyout-all/IpName2](https://github.com/ahbiyout-all/IpName2))

사용 중 개선 건의 사항이나 버그가 발견되면 블로그 댓글이나 GitHub Issue를 통해 남겨주세요. 감사합니다!

---

## 3. [HTML 편집 모드] 완성형 반응형 HTML 코드

> 💡 **사용 방법**: 구글 블로거 글쓰기 화면 좌측 상단 연필/HTML 전환 버튼에서 **`[<>] HTML 보기`**를 선택한 뒤, 아래 HTML 코드 블록 전체를 복사해 붙여넣으시면 다크·네온 카드 스타일 레이아웃이 즉시 적용됩니다.

```html
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans KR', Helvetica, Arial, sans-serif; line-height: 1.7; color: #2d3748; max-width: 820px; margin: 0 auto; padding: 15px;">

  <!-- Hero Header Banner -->
  <div style="background: linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #0369a1 100%); color: #ffffff; padding: 36px 25px; border-radius: 16px; margin-bottom: 28px; box-shadow: 0 10px 25px rgba(0,0,0,0.16); text-align: center;">
    <div style="display: inline-block; background-color: rgba(56, 189, 248, 0.2); border: 1px solid #38bdf8; color: #38bdf8; font-size: 13px; font-weight: 600; padding: 4px 12px; border-radius: 20px; margin-bottom: 12px;">
      공식 출시 &middot; Windows 10 / 11 (64-bit) 전용 유틸리티
    </div>
    <h1 style="font-size: 28px; font-weight: 800; margin: 0 0 12px 0; line-height: 1.3; color: #f8fafc;">
      AhBiYout IpName2 v1.18.6
    </h1>
    <p style="font-size: 15.5px; color: #cbd5e1; max-width: 660px; margin: 0 auto 22px auto; line-height: 1.55;">
      보조 IP 인터넷 보호(SkipAsSource) &middot; IPv6 원클릭 토글 &middot; 셀프 교체·자동 재실행 업데이터 &middot; 4개 국어 자동 감지 &middot; ARP 충돌 감지
    </p>
    <a href="https://github.com/AhBiYout-all/IpName2/releases" target="_blank" rel="noopener noreferrer" style="display: inline-block; background: #0284c7; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 15px; padding: 12px 28px; border-radius: 10px; box-shadow: 0 4px 14px rgba(2, 132, 199, 0.4);">
      🚀 최신 릴리스 v1.18.6 무료 다운로드
    </a>
  </div>

  <!-- Introduction -->
  <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; margin-bottom: 24px; box-shadow: 0 2px 8px rgba(0,0,0,0.04);">
    <h2 style="font-size: 20px; font-weight: 700; color: #0f172a; margin-top: 0; margin-bottom: 14px; border-bottom: 2px solid #0284c7; padding-bottom: 8px;">
      🌟 복잡한 윈도우 네트워크 설정 창과 작별하세요!
    </h2>
    <p style="font-size: 15px; color: #475569; margin: 0 0 12px 0;">
      사무실, 연구실, 공장 자동화 현장 또는 데이터센터에서 네트워크 설정을 변경할 때, 제어판과 어댑터 속성 창을 수없이 클릭하느라 시간을 허비하셨나요?
    </p>
    <p style="font-size: 15px; color: #475569; margin: 0;">
      <strong>AhBiYout IpName2 v1.18.6</strong>은 관리자가 단 한 번의 조작으로 <strong>IPv4 주소, 다중 보조 IP(SkipAsSource 인터넷 보호), 서브넷 마스크, 게이트웨이, DNS 서버, 어댑터별 IPv6 사용/해제, 컴퓨터 이름(NetBIOS)을 안전하고 신속하게 변경</strong>할 수 있는 스마트 네트워크 유틸리티입니다. <strong>Tauri v2 + Rust + 순수 C99 Win32 엔진(<code>ipname_core.dll</code>)</strong>을 결합해 설치 용량 단 15MB, SWR 즉시 부팅과 자동 셀프 업데이트·재실행, 4개 국어 자동 감지·다국어 라이선스, 세로 스크롤 없는 한 화면 뷰포트를 제공합니다.
    </p>
  </div>

  <!-- v1.18.6 Highlight Banner -->
  <div style="background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 12px; padding: 18px 22px; margin-bottom: 26px;">
    <h3 style="font-size: 16.5px; font-weight: 700; color: #0369a1; margin: 0 0 10px 0;">
      ✨ v1.18.6 주요 업데이트 하이라이트
    </h3>
    <ul style="margin: 0; padding-left: 20px; font-size: 14px; color: #334155; line-height: 1.65;">
      <li><strong>UI 확대(120% 등) 시 우측·하단 여백 및 헤더 겹침 오류 수정 (v1.18.6)</strong>: Edge WebView2(Chromium 128+) 표준 CSS <code>zoom</code>에서 <code>calc(100% / var(--ui-zoom))</code>가 이중 축소되던 문제를 <code>width: 100%; height: 100%</code>로 수정하고, 고배율 환경에서 헤더·시스템 정보·어댑터 카드·필터 버튼·기본 IP 라벨이 겹치거나 세로로 깨지지 않도록 반응형 줄바꿈 가드를 추가했습니다.</li>
      <li><strong>13차 자아성찰 &amp; 심층 감사 안정화 (v1.18.5)</strong>: IP 프로필 저장·JSON 가져오기 시 <code>toProfileConfig</code> 선행 필터링으로 빈/중복 보조 IP 검증이 우회되던 결함을 수정하고, <code>Modal</code> 닫기 버튼 접근성(<code>aria-label</code>), <code>CopyButton</code> 비동기 언마운트 가드·공백 차단 및 <code>SystemSection</code> 복사 트리밍을 보완했습니다.</li>
      <li><strong>랜카드 실제 장치 이름 툴팁 &amp; 경계 상황 보완 (v1.18.2 ~ v1.18.4)</strong>: 어댑터 탭/카드 헤더 마우스 오버 시 실제 하드웨어 장치 이름 툴팁을 표시하고, 통합 모달 세로 스크롤, 보조 IP <code>SkipAsSource</code> 편집 토글, JSON 병합 시 누락 필드 보존, 가상 어댑터 전용 PC 초기 필터 자동 전환, 백업→프로필 중복 이름 회피를 반영했습니다.</li>
      <li><strong>현장별 IP 프로필 원클릭 전환 &amp; JSON 백업/수동 새로고침 (v1.18.0)</strong>: 기존 백업/복원 모달을 <code>[IP 프로필]</code> &middot; <code>[자동 백업]</code> 통합 모달로 확장해 현장별 IP 프리셋(최대 50건) 저장, 검색, JSON 내보내기/불러오기, 자동 백업 기반 원클릭 전환 및 어댑터 헤더 수동 새로고침을 제공합니다.</li>
      <li><strong>왼쪽 하단 푸터 화면 배율 슬라이더 &amp; 단일 화면 최적화 (v1.17.2)</strong>: 왼쪽 하단 푸터에 75%~125% UI 확대/축소 슬라이더(클릭·더블클릭 100% 복원, <code>ipname_ui_zoom</code> 영속 저장)를 탑재하고 전 구간 세로 간격을 압축해 스크롤 없는 단일 화면과 배율 조절을 동시에 제공합니다.</li>
      <li><strong>네트워크 유틸리티 &amp; 설정 자동 백업·복원 (v1.17.0)</strong>: 650&times;920 단일 화면의 슬림 3&times;2 유틸리티 덱에 <code>DNS 캐시 비우기</code>(<code>ipconfig /flushdns</code>), <code>DHCP 갱신</code>(확인 모달 연동), 적용 직전 자동 스냅샷(최대 20건) 및 양방향 원클릭 복원을 지원하는 <code>BackupRestoreModal</code>을 탑재했습니다.</li>
      <li><strong>12차 자아성찰 &amp; 심층 감사 전 계층 안정화 (v1.16.7)</strong>: <code>updater.rs</code> 설치 직전 취소 이중 검사, Win32/C99/TS 가상 어댑터 판별 통일 및 MAC 포맷 정규화, <code>useGitHubUpdate.ts</code> 에셋 매칭·온디맨드 환경 판별, <code>useRealIp.ts</code> 엄격 IP 리터럴 검증 및 모달/복사 버튼 접근성을 강화했습니다.</li>
      <li><strong>11차 자아성찰 &amp; 심층 감사 전 계층 안정화 (v1.16.6)</strong>: PowerShell <code>Invoke-NetStep</code> 래퍼로 <code>netsh</code> 무음 실패를 차단하고, 작업 그룹 단독 저장·서브넷 마스크 포커스 트랩·DHCP MAC 복사·업데이터 오류 복구 및 하이픈 MAC OUI 정규화를 반영했습니다.</li>
      <li><strong>Windows 11 Fluent 글래스 신규 아이콘 적용 &amp; PNG 자산 복구 (v1.16.5)</strong>: 딥 코발트 아크릴 글래스 바탕 위에 3노드 네트워크 심볼과 프로스트 화이트 <code>IpName2</code> 명패를 결합한 공식 앱 아이콘으로 전면 리뉴얼했습니다.</li>
      <li><strong>라이선스 정의 검토 및 4개 국어(KO/EN/JA/ZH) 다국어 적용 (v1.16.4)</strong>: 앱 정보 모달과 <code>LICENSE_NOTICE.md</code>에 MIT 라이선스 3단 요약·전문 뷰어·감사 완료 12종 컴포넌트 목록을 4개 국어로 완비하고, 인스톨러 일본어 언어팩을 추가했습니다.</li>
      <li><strong>보조 IP 추가 시 인터넷 끊김 방지 (<code>SkipAsSource</code> 기본 보호, v1.16.3)</strong>: 보조 IP 등록 시 <code>skipassource=true</code>를 기본 적용해 인터넷 발신 IP가 보조 IP로 바뀌는 현상을 원천 차단하고, <code>Get-NetIPAddress</code> 실시간 동기화 및 개별 토글 칩을 제공합니다.</li>
      <li><strong>어댑터별 'IPv6 사용/해제(ms_tcpip6)' 원클릭 토글 탑재</strong>: 각 어댑터 카드 상단에 슬림 토글 스위치를 배치해 자동/수동 모드와 무관하게 한 번의 클릭만으로 IPv6 프로토콜 바인딩을 즉시 켜거나 끌 수 있습니다.</li>
      <li><strong>원클릭 셀프 교체 및 자동 재실행 업데이터 탑재</strong>: GitHub Releases에서 새 버전을 인식하면 5초 자동 카운트다운 후 설치형(<code>_Setup.exe</code>)·포터블 번들(<code>_Portable.zip</code>)·단일 포터블(<code>_Portable.exe</code>)을 자동 식별하여 다운로드·무결성 검증(<code>MZ</code>/<code>PK</code>)·안전 교체 후 최신 버전을 자동으로 다시 실행합니다.</li>
      <li><strong>10차 자아성찰 &amp; 심층 감사 안정화 (v1.16.2)</strong>: 초기 업데이트/공인 IP 조회 중복 호출 차단, 업데이터 URL·번들 교체 안전 검증, 미연결 고정 IP 게이트웨이·DNS 레지스트리 복원 및 C99 TCP <code>SO_ERROR</code> 정밀 검증을 반영했습니다.</li>
      <li><strong>8~9차 자아성찰 &amp; 심층 감사 안정화</strong>: Tailwind 다크 변형 복구, 4개 국어(KO/EN/JA/ZH) Ping·ARP 충돌 진단 실시간 현지화, 업데이터 취소 워치독, 어댑터 전원·IPv6 적응형 폴링 및 Win32/인스톨러 정합성을 강화했습니다.</li>
      <li><strong>GitHub Releases 포터블 배포본(_Portable.exe &amp; _Portable.zip) 추가</strong>: 별도 설치 없는 단일 실행 포터블 파일과 <code>ipname_core.dll</code>이 포함된 무설치 ZIP 패키지를 정식 릴리스에 함께 제공합니다.</li>
      <li><strong>Inno Setup 6단계 스마트 인스톨러 개편</strong>: 실행 중 앱 자동 강제 종료 ➔ 기존 설치 감지 시 자동 삭제 진행 ➔ MIT 라이선스 동의 ➔ 설치(Windows 프로그램 추가/제거 정식 등록) 및 방화벽 등록 ➔ 완료 화면 바탕화면 바로가기 체크 ➔ 앱 실행 순서로 깔끔하게 설치됩니다.</li>
      <li><strong>4개 국어(KO/EN/JA/ZH) 자동 감지 &amp; 동적 스크립트 주석</strong>: OS/브라우저 언어를 자동 인식하고 헤더·푸터에서 원클릭 전환하며, 모든 진단 메시지·업데이트 모달과 실행 PowerShell 스크립트 주석까지 선택 언어로 동적 생성합니다.</li>
    </ul>
  </div>

  <!-- Feature Grid -->
  <h2 style="font-size: 21px; font-weight: 700; color: #0f172a; margin: 28px 0 16px 0; border-left: 4px solid #0284c7; padding-left: 10px;">
    🔥 핵심 기능 한눈에 보기
  </h2>

  <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 15px; margin-bottom: 28px;">

    <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 18px;">
      <div style="font-size: 24px; margin-bottom: 8px;">⚡</div>
      <h3 style="font-size: 16px; font-weight: 700; color: #0f172a; margin: 0 0 6px 0;">SWR 0초 기동 &amp; 원클릭 전환</h3>
      <p style="font-size: 13.5px; color: #64748b; margin: 0; line-height: 1.5;">직전 캐시 즉시 표시 후 Win32 병렬 조회로 50ms 내 갱신되며 DHCP/고정 IP를 재부팅 없이 전환합니다.</p>
    </div>

    <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 18px;">
      <div style="font-size: 24px; margin-bottom: 8px;">🌐</div>
      <h3 style="font-size: 16px; font-weight: 700; color: #0f172a; margin: 0 0 6px 0;">단일 랜카드 다중 IP 지원</h3>
      <p style="font-size: 13.5px; color: #64748b; margin: 0; line-height: 1.5;">보조 IP를 무제한 추가하고 대표 IP를 게이트웨이 기준 자동 정렬하며 netsh로 완벽 바인딩합니다.</p>
    </div>

    <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 18px;">
      <div style="font-size: 24px; margin-bottom: 8px;">🛡️</div>
      <h3 style="font-size: 16px; font-weight: 700; color: #0f172a; margin: 0 0 6px 0;">Layer-2 ARP 충돌 감지</h3>
      <p style="font-size: 13.5px; color: #64748b; margin: 0; line-height: 1.5;">방화벽을 통과하는 ARP SendARP와 본인 MAC 화이트리스트 기술로 오탐 없는 정밀 충돌 검사를 제공합니다.</p>
    </div>

    <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 18px;">
      <div style="font-size: 24px; margin-bottom: 8px;">🔍</div>
      <h3 style="font-size: 16px; font-weight: 700; color: #0f172a; margin: 0 0 6px 0;">물리/가상 어댑터 정밀 분리</h3>
      <p style="font-size: 13.5px; color: #64748b; margin: 0; line-height: 1.5;">Hyper-V, VMware, VirtualBox, Xen, WSL, VPN 인터페이스를 6-Hex MAC OUI 및 NDIS 분석으로 100% 구분합니다.</p>
    </div>

    <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 18px;">
      <div style="font-size: 24px; margin-bottom: 8px;">📡</div>
      <h3 style="font-size: 16px; font-weight: 700; color: #0f172a; margin: 0 0 6px 0;">초고속 Ping &amp; 리얼 공인 IP</h3>
      <p style="font-size: 13.5px; color: #64748b; margin: 0; line-height: 1.5;">외부 CMD 창 없는 인프로세스 ICMP Ping 계측과 실시간 외부 공인 WAN IP·ISP 통신사 표시를 지원합니다.</p>
    </div>

    <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 18px;">
      <div style="font-size: 24px; margin-bottom: 8px;">🔌</div>
      <h3 style="font-size: 16px; font-weight: 700; color: #0f172a; margin: 0 0 6px 0;">랜카드 전원 제어 &amp; 650x920 UI</h3>
      <p style="font-size: 13.5px; color: #64748b; margin: 0; line-height: 1.5;">어댑터 사용/사용 안 함 원클릭 제어와 스크롤 없는 650x920 단일 화면 레이아웃(4종 테마)을 제공합니다.</p>
    </div>

  </div>

  <!-- Comparison Table -->
  <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 22px; margin-bottom: 28px;">
    <h2 style="font-size: 19px; font-weight: 700; color: #0f172a; margin-top: 0; margin-bottom: 14px;">
      📊 도구별 성능 및 사양 비교
    </h2>
    <div style="overflow-x: auto;">
      <table style="width: 100%; border-collapse: collapse; font-size: 13.5px; text-align: left;">
        <thead>
          <tr style="background: #f1f5f9; border-bottom: 2px solid #cbd5e1;">
            <th style="padding: 10px 12px; font-weight: 700; color: #334155;">비교 항목</th>
            <th style="padding: 10px 12px; font-weight: 700; color: #64748b;">윈도우 기본 제어판</th>
            <th style="padding: 10px 12px; font-weight: 700; color: #0369a1;">AhBiYout IpName2 v1.18.6</th>
          </tr>
        </thead>
        <tbody>
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="padding: 10px 12px; font-weight: 600; color: #475569;">설치 용량</td>
            <td style="padding: 10px 12px; color: #64748b;">내장 (경로 5단계 이상)</td>
            <td style="padding: 10px 12px; font-weight: 700; color: #0284c7;">단 15MB 경량 설치본 (Inno Setup)</td>
          </tr>
          <tr style="border-bottom: 1px solid #e2e8f0; background: #fafafa;">
            <td style="padding: 10px 12px; font-weight: 600; color: #475569;">메모리 &amp; 실행 속도</td>
            <td style="padding: 10px 12px; color: #64748b;">N/A (메뉴 탐색 지연)</td>
            <td style="padding: 10px 12px; font-weight: 700; color: #0284c7;">약 25~35MB &middot; SWR 즉시 표시</td>
          </tr>
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="padding: 10px 12px; font-weight: 600; color: #475569;">화면 뷰포트</td>
            <td style="padding: 10px 12px; color: #64748b;">다중 팝업 창 이동</td>
            <td style="padding: 10px 12px; font-weight: 700; color: #0284c7;">650x920 단일 화면 전체 표시</td>
          </tr>
          <tr style="border-bottom: 1px solid #e2e8f0; background: #fafafa;">
            <td style="padding: 10px 12px; font-weight: 600; color: #475569;">IP 충돌 검사</td>
            <td style="padding: 10px 12px; color: #dc2626;">사전 검사 불가 (충돌 시 끊김)</td>
            <td style="padding: 10px 12px; font-weight: 700; color: #16a34a;">Layer-2 SendARP + 본인 MAC 보호</td>
          </tr>
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="padding: 10px 12px; font-weight: 600; color: #475569;">다중 IP 추가</td>
            <td style="padding: 10px 12px; color: #64748b;">고급 옵션 진입 필요</td>
            <td style="padding: 10px 12px; font-weight: 700; color: #0284c7;">UI 내 원클릭 추가 &amp; 자동 정렬</td>
          </tr>
          <tr style="background: #fafafa;">
            <td style="padding: 10px 12px; font-weight: 600; color: #475569;">물리/가상 분류</td>
            <td style="padding: 10px 12px; color: #64748b;">단순 이름 나열</td>
            <td style="padding: 10px 12px; font-weight: 700; color: #0284c7;">전용 탭 분리 &amp; 6-Hex OUI 판별</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>

  <!-- Download & Links Callout -->
  <div style="background: linear-gradient(to right, #f0fdf4, #e0f2fe); border: 1px solid #bbf7d0; border-radius: 12px; padding: 22px; margin-bottom: 26px;">
    <h3 style="font-size: 17px; font-weight: 700; color: #166534; margin: 0 0 10px 0;">
      📥 지금 바로 무료로 다운로드하세요
    </h3>
    <p style="font-size: 14px; color: #374151; margin: 0 0 15px 0;">
      IpName2는 모든 개인 및 기업 환경에서 100% 무료로 사용할 수 있는 순수 MIT 오픈소스 프로젝트입니다.<br>
      (설치본: <code>IpName2_v1.18.6_Setup.exe</code> &middot; 포터블: <code>IpName2_v1.18.6_Portable.exe</code> / <code>IpName2_v1.18.6_Portable.zip</code>)
    </p>
    <div style="display: flex; flex-wrap: wrap; gap: 10px;">
      <a href="https://github.com/AhBiYout-all/IpName2/releases" target="_blank" rel="noopener noreferrer" style="background: #16a34a; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; padding: 9px 18px; border-radius: 8px;">
        📦 GitHub Release 다운로드
      </a>
      <a href="https://github.com/ahbiyout-all/IpName2" target="_blank" rel="noopener noreferrer" style="background: #334155; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; padding: 9px 18px; border-radius: 8px;">
        💻 GitHub 저장소 보기
      </a>
      <a href="https://www.cisnet.co.kr" target="_blank" rel="noopener noreferrer" style="background: #ffffff; color: #1e293b; border: 1px solid #cbd5e1; text-decoration: none; font-weight: 700; font-size: 14px; padding: 9px 18px; border-radius: 8px;">
        🏢 (주)청운정보시스템 ( cisnet.co.kr )
      </a>
    </div>
  </div>

  <!-- Footer Info -->
  <div style="border-top: 1px solid #e2e8f0; padding-top: 15px; font-size: 12.5px; color: #94a3b8; text-align: center;">
    &copy; 2026 AhBiYout. All rights reserved. &middot; Official Blog: <a href="https://ahbiyoutvibe.blogspot.com/" target="_blank" rel="noopener noreferrer" style="color: #64748b;">AhBiYout Vibe</a> &middot; Affiliation: <a href="https://www.cisnet.co.kr" target="_blank" rel="noopener noreferrer" style="color: #64748b;">(주)청운정보시스템 ( cisnet.co.kr )</a>
  </div>

</div>
```

---

## 4. 블로그 포스팅 체크리스트

발행 전 아래 항목들을 최종 점검하세요:
- [ ] 구글 블로거 새 글 작성 진입 (`https://draft.blogger.com/` 또는 `blogger.com`)
- [ ] 제목에 권장 제목(`AhBiYout IpName2 v1.18.6`) 입력
- [ ] 라벨(Labels)에 `Windows 유틸리티`, `네트워크 관리`, `IP설정`, `Tauri v2`, `IpName2`, `다중IP`, `다국어지원`, `자동업데이트` 추가
- [ ] 우측 메뉴 **[링크]**에서 맞춤 URL 선택 후 `ahbiyout-ipname2-network-manager-v1-14` 입력
- [ ] 우측 메뉴 **[검색 설명]**에 메타 설명 붙여넣기
- [ ] 본문 입력창에서 **`[작성 모드 (서식 있는 텍스트)]`**(2번 섹션) 또는 **`[<>] HTML 보기`**(3번 섹션 HTML 코드) 중 원하는 모드로 내용 붙여넣기
- [ ] 실제 프로그램 실행 스크린샷(650x920 단일 화면 전체 UI, ARP 충돌 검사, 가상 어댑터 분리) 1~3장 삽입
- [ ] **[게시]** 클릭하여 공개 발행
