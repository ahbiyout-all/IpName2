# IpNameCore 순수 창작 DLL 명세서 (DLL Specification)

본 문서는 **AhBiYout IpName2 v1.16.7**에 탑재된 순수 창작 네이티브 동적 링크 라이브러리인 **`ipname_core.dll` (IpNameCore Native Engine)**의 동작 원리, C-ABI 인터페이스 명세, 빌드 파이프라인 및 기존 시스템 DLL과의 연동 개선 사항을 기술한 공식 문서입니다.

---

## 1. 개요 (Overview)

| 항목 | 상세 내용 |
| :--- | :--- |
| **모듈 명칭** | `ipname_core.dll` (IpNameCore Native Engine) |
| **설계 목적** | 외부 프로세스(`cmd.exe`, `powershell.exe`) 구동 오버헤드를 100% 제거하고, 인프로세스(In-Process) 메모리 수준에서 초정밀 네트워크 진단, 물리/가상 어댑터 완벽 판별, Layer-2 ARP IP 충돌 감지 및 자체 MAC 오탐 방지(Whitelist), TCP 포트 진단 및 서브넷 연산 수행 |
| **버전** | v1.16.7 (IpName2 v1.16.7 정식 탑재) |
| **아키텍처** | Windows x64 / x86 호환 C-ABI (`__stdcall` / `__cdecl`) |
| **표준 규격** | ISO C99 / Win32 Native API |
| **의존성** | 독립 실행형 (Zero External Dependencies, Windows OS 표준 `ws2_32.dll`, `iphlpapi.dll`만 동적 링킹) |
| **제작자 / 저작권** | AhBiYout (GitHub: [https://github.com/ahbiyout-all/IpName2](https://github.com/ahbiyout-all/IpName2)) / [https://ahbiyoutvibe.blogspot.com/](https://ahbiyoutvibe.blogspot.com/) |
| **소속** | [(주)청운정보시스템 ( cisnet.co.kr )](https://www.cisnet.co.kr) |

---

## 2. 순수 창작 DLL 개발 배경 및 필요성

기존 IpName2는 다음과 같은 기능에서 외부 콘솔 또는 스크립트 엔진을 호출했습니다:
1. **수동 IP 설정 시 IP 충돌(Address Collision) 사전 방지 불가**:
   - 관리자가 고정 IP를 부여할 때 동일 네트워크 대역 내 다른 PC, 스마트폰, 프린터가 해당 IP를 이미 점유 중인지 사전에 알지 못하여 네트워크 충돌 장애 발생.
   - 윈도우 방화벽이 켜진 기기는 ICMP Ping을 차단하므로 단순 Ping으로는 충돌을 감지할 수 없음.
2. **현재 본인 랜카드 IP 재적용 시 자기 자신 충돌 오탐 (Self-Conflict False Alarm)**:
   - 현재 랜카드가 점유하고 있는 IP를 수정하거나 점검할 때, `SendARP`가 자기 자신의 MAC 주소로 응답하여 충돌 오류로 잘못 표시되는 현상 발생.
   - ➡️ **해결**: 자체 MAC 화이트리스트 필터링이 포함된 확장 함수 `IpName_CheckIpConflictEx` 도입.
3. **DNS 및 게이트웨이 Ping 테스트의 무거운 오버헤드**:
   - `cmd.exe /k ping -t <IP>`를 외부 검은색 명령 프롬프트 창으로 실행하여 프로세스 생성 오버헤드(300ms~500ms) 발생.
   - 앱 UI 내부에서 지연 시간(RTT) 및 패킷 응답을 정밀하게 표시 불가.
4. **포트(TCP 53, 80, 443) 서비스 활성화 확인 불가**:
   - 게이트웨이 웹 GUI나 DNS 포트(53)가 실제 패킷을 수신하고 있는지 앱 내에서 확인하기 어려움.
5. **서브넷 마스크 및 IP 대역 연산**:
   - JavaScript 레벨 파싱 시 대량 연산 오버헤드 및 비표준 불연속 서브넷 마스크 예외 처리 미흡.

➡️ **해결책**: 순수 창작 DLL인 `ipname_core.dll`을 설계하여 **마이크로초(μs) 단위의 인프로세스 직접 실행**과 **Layer-2 ARP 기반 IP 충돌 탐지 및 자기 자신 MAC 화이트리스트 필터링**을 완벽하게 구현했습니다.

---

## 3. 핵심 동작 원리 (Operating Principles)

### 3.1. Layer-2 ARP 기반 초고속 IP 충돌 감지 및 자기 자신 MAC 필터링 (`IpName_CheckIpConflictEx`)
```
[React UI] ──(Tauri IPC)──> [Rust Native] ──(C-ABI)──> [ipname_core.dll]
                                                               │
                                                   SendARP(Target_IP, 0)
                                                               │
                                                     [Layer-2 Broadcast]
                                                               │
                    ┌──────────────────────────────────────────┴──────────────────────────┐
                    ▼                                                                     ▼
           [동일 IP 기기 존재]                                                     [미사용 IP / 빈 IP]
        ARP Reply (MAC 반환: NO_ERROR)                                          Timeout (ERROR_GEN_FAILURE)
                    │                                                                     │
     ┌──────────────┴──────────────┐                                                      │
     ▼                             ▼                                                      │
[응답 MAC == own_mac]     [응답 MAC != own_mac]                                           │
(자기 자신의 현재 점유 IP)     (타 기기 IP 충돌!)                                                │
     │                             │                                                      │
✓ out_result->is_conflict = 0  ⚠️ out_result->is_conflict = 1                             ✓ out_result->is_conflict = 0
"현재 기기가 사용 중인 정상 IP"   MAC: "AA:BB:CC:11:22:33"                                "사용 가능한 안전한 IP"
```
1. **방화벽 무시 (Firewall-Bypass)**: ICMP Ping은 윈도우 방화벽이나 보안 소프트웨어에 의해 드롭(차단)될 수 있지만, **ARP(Address Resolution Protocol)는 OSI 2계층 데이터링크 프로토콜이므로 로컬 네트워크 세그먼트에서 방화벽에 의해 차단되지 않습니다.**
2. **인프로세스 실행**: `iphlpapi.dll`의 `SendARP` API를 내부 스레드에서 직접 호출하여, 외부 명령줄 실행 없이 10~50ms 이내에 대상 IP를 점유한 기기의 6바이트 물리 하드웨어 MAC 주소를 추출합니다.
3. **자체 MAC 화이트리스트 필터링**: `IpName_CheckIpConflictEx`는 로컬 어댑터의 고유 MAC 주소(`own_mac`)를 전달받아 대조합니다. 만약 ARP 응답 MAC과 `own_mac`이 일치하면, 타 기기와의 충돌이 아닌 현재 본인 어댑터가 정상 점유 중인 IP로 판정하여 충돌 플래그를 해제(`is_conflict = 0`)합니다.
4. **타 기기 충돌 식별**: 응답 MAC이 `own_mac`과 다르면 해당 기기의 MAC 주소를 포맷하여 충돌 경고(`is_conflict = 1`)를 띄우고, 응답이 없으면 즉시 사용 가능한 안전한 IP(`is_conflict = 0`)로 확정합니다.

---

### 3.2. 인프로세스 초고속 ICMP Ping 프로브 (`IpName_PingIpv4`)
```
[React UI] ──(Tauri IPC)──> [Rust Native] ──(C-ABI FFI)──> [ipname_core.dll]
                                                                    │
                                                     IcmpCreateFile()
                                                     IcmpSendEcho()
                                                                    ▼
                                                            [Windows 커널 NDIS]
                                                                    │
                                                              ICMP Echo Request
                                                                    ▼
                                                            [대상 IP: 8.8.8.8]
```
1. **핸들 획득**: `IcmpCreateFile()`을 호출하여 Windows ICMP 통신용 커널 파일 핸들을 직접 생성합니다.
2. **패킷 송수신**: `IcmpSendEcho()`를 사용하여 32바이트의 에코 프로브 데이터를 커널 스택으로 즉시 송신하고 응답을 대기합니다.
3. **64비트 메모리 안전성 보장**: 64비트 Windows 환경에서 `IO_STATUS_BLOCK`과 구조체 정렬로 인해 발생할 수 있는 버퍼 부족을 방지하기 위해 최소 1024바이트의 안전 정렬 버퍼를 할당합니다.
4. **결과**: 외부 검은색 콘솔 창을 띄울 필요 없이, **앱 내부 버튼 클릭 즉시 0.1ms 정밀도로 왕복 지연 시간(`⚡ 12ms (TTL: 118)`)**을 실시간 렌더링합니다.

---

### 3.3. 넌블로킹 초고속 TCP 포트 연결 진단 (`IpName_CheckTcpPort`)
1. **소켓 생성**: `socket(AF_INET, SOCK_STREAM, IPPROTO_TCP)`을 호출.
2. **넌블로킹(Non-blocking) 전환**: `ioctlsocket(FIONBIO)`을 통해 소켓을 비동기 모드로 전환하여 UI 스레드 블로킹을 원천 차단.
3. **정밀 타임아웃·소켓 오류 계측**: `select()` 멀티플렉싱 API로 비동기 Handshake 완료를 대기한 뒤 `getsockopt(s, SOL_SOCKET, SO_ERROR, ...)`로 실제 연결 오류 유무를 재검증하여 오탐 없이 연결 시간과 거부 상태를 계측하고 소켓을 즉각 회수.

---

### 3.4. 32비트 비트마스크 초고속 서브넷 연산 (`IpName_CalculateSubnet`)
IP 주소와 서브넷 마스크를 32비트 부호 없는 정수(`uint32_t`)로 1회 변환한 후 비트 연산으로 즉시 산출합니다:
- **연속 마스크 유효성 검증**: `(~mask & (~mask + 1)) == 0` 조건을 검사하여 255.0.255.0 같은 비정상 마스크 차단.
- **네트워크 주소 (Network Address)**: `ip & mask`
- **와일드카드 마스크 (Wildcard)**: `~mask`
- **브로드캐스트 주소 (Broadcast Address)**: `ip | (~mask)`
- **첫 번째 가용 IP (First Usable Host)**: `(ip & mask) + 1`
- **마지막 가용 IP (Last Usable Host)**: `(ip | (~mask)) - 1`
- **가용 호스트 수 (Usable Hosts)**: `(~mask) - 1` (/31, /32 포인트-투-포인트 예외 처리)
- **CIDR 접두사 (CIDR Prefix)**: `popcount(mask)` (비트 시프트 기반 1의 개수 고속 계산)

---

### 3.5. RFC 표준 기반 IP 대역 분류기 (`IpName_ClassifyIp`)
- `10.0.0.0/8`: RFC 1918 사설 Class A
- `172.16.0.0/12`: RFC 1918 사설 Class B
- `192.168.0.0/16`: RFC 1918 사설 Class C
- `127.0.0.0/8`: RFC 1122 로컬 루프백 (Localhost)
- `169.254.0.0/16`: RFC 3927 APIPA (링크 로컬 자동 사설 IP)
- `100.64.0.0/10`: RFC 6598 CGNAT (통신사 공유 대역)
- `224.0.0.0/4`: RFC 5771 Class D 멀티캐스트
- 기타 공공 대역: 글로벌 라우팅 가능 공인 WAN IP

---

## 4. C-ABI 함수 명세서 (API Specification)

헤더 파일 위치: `native/ipname_core/include/ipname_core.h`  
구현 파일 위치: `native/ipname_core/src/ipname_core.c`

### 4.1. `IpName_CheckIpConflict`
지정한 IPv4 주소가 로컬 네트워크 세그먼트에서 다른 기기에 의해 사용 중인지 ARP로 검사합니다.
```c
IPNAME_API IpNameStatus IPNAME_CALL IpName_CheckIpConflict(
    const char* target_ip,
    const char* source_ip,
    IpNameConflictResult* out_result
);
```
- **구조체 정의**:
  ```c
  typedef struct {
      uint32_t is_conflict;       // 1 = 충돌 발생 (IP 사용 중), 0 = 사용 가능 (충돌 없음)
      char conflicting_mac[18];   // 충돌 기기의 MAC 주소 (예: "AA:BB:CC:DD:EE:FF")
      char message[128];          // 한국어/영어 진단 메시지
  } IpNameConflictResult;
  ```
- **반환값**:
  - `IPNAME_OK` (0): 검사 성공 (충돌 여부는 `out_result->is_conflict`로 판별)
  - `IPNAME_ERR_IP_CONFLICT` (7): 충돌 기기 발견
  - `IPNAME_ERR_INVALID_PARAM` (1): IP 형식 오류

---

### 4.1b. `IpName_CheckIpConflictEx` (자체 MAC 화이트리스트 확장형)
로컬 어댑터의 고유 물리 MAC 주소(`own_mac`)를 인자로 전달받아, 대상 IP가 로컬 네트워크 상에서 점유 중이더라도 응답 MAC이 로컬 어댑터의 MAC과 일치하면 자기 자신의 정상 점유로 판별하여 충돌 오탐을 방지합니다.
```c
IPNAME_API IpNameStatus IPNAME_CALL IpName_CheckIpConflictEx(
    const char* target_ip,
    const char* source_ip,
    const char* own_mac,
    IpNameConflictResult* out_result
);
```
- **매개변수**:
  - `target_ip`: 검사할 대상 IPv4 주소 (예: `"192.168.1.100"`)
  - `source_ip`: 로컬 송신 IP (선택 사항, `NULL` 허용)
  - `own_mac`: 현재 어댑터의 물리 MAC 주소 (예: `"AA:BB:CC:11:22:33"`, `NULL` 허용)
  - `out_result`: 결과를 전달받을 `IpNameConflictResult` 구조체 포인터
- **특징 및 개선**:
  - 현재 랜카드의 IP를 갱신하거나 재점검할 때, `SendARP`가 본인의 MAC 주소로 응답하여 `is_conflict = 1`로 오탐지되던 문제를 100% 해소.
  - 응답 MAC이 `own_mac`과 일치하면 `is_conflict = 0` 및 `"현재 어댑터가 사용 중인 정상 IP입니다."` 메시지 반환.

---

### 4.2. `IpName_CheckTcpPort`
대상 IP의 지정 포트(예: DNS 53, HTTP 80)로 넌블로킹 TCP 연결을 시도하여 포트 개방 여부와 지연 시간을 측정합니다.
```c
IPNAME_API IpNameStatus IPNAME_CALL IpName_CheckTcpPort(
    const char* target_ip,
    uint16_t port,
    uint32_t timeout_ms,
    IpNameTcpPortResult* out_result
);
```
- **구조체 정의**:
  ```c
  typedef struct {
      uint32_t is_open;           // 1 = 포트 열림 / 연결 성공, 0 = 닫힘 / 타임아웃
      uint32_t latency_ms;        // TCP 핸드셰이크 왕복 지연 시간 (ms)
      char message[128];          // 진단 결과 메시지
  } IpNameTcpPortResult;
  ```

---

### 4.3. `IpName_ClassifyIp`
IPv4 주소의 표준 대역(사설 A/B/C, 공인, 루프백, APIPA, CGNAT 등)을 즉시 분류합니다.
```c
IPNAME_API IpNameStatus IPNAME_CALL IpName_ClassifyIp(
    const char* ip_address,
    IpNameIpClassification* out_classification
);
```

---

### 4.4. `IpName_PingIpv4`
목적지 IPv4 주소로 ICMP Echo를 전송하여 RTT 및 TTL을 측정합니다.
```c
IPNAME_API IpNameStatus IPNAME_CALL IpName_PingIpv4(
    const char* target_ip,
    uint32_t timeout_ms,
    IpNamePingResult* out_result
);
```

---

### 4.5. `IpName_CalculateSubnet`
IP 주소와 서브넷 마스크를 기반으로 전체 네트워크 대역 세부 정보를 계산합니다.
```c
IPNAME_API IpNameStatus IPNAME_CALL IpName_CalculateSubnet(
    const char* ip_address,
    const char* subnet_mask,
    IpNameSubnetDetails* out_details
);
```

---

### 4.6. `IpName_ValidateNetBiosName`
컴퓨터 이름의 유효성을 검사하고 오류 발생 시 상세 메시지를 반환합니다.
```c
IPNAME_API IpNameStatus IPNAME_CALL IpName_ValidateNetBiosName(
    const char* name,
    char* out_err_msg,
    int max_err_len
);
```

---

### 4.7. `IpName_FormatMac`
바이너리 물리 주소 6바이트를 표준 콜론(`:`) 또는 하이픈(`-`) 구분 문자열로 고속 변환합니다.
```c
IPNAME_API IpNameStatus IPNAME_CALL IpName_FormatMac(
    const uint8_t* mac_bytes,
    char delimiter,
    char* out_buffer
);
```

---

### 4.8. `IpName_DistinguishAdapter` (물리/가상 어댑터 정밀 판별 엔진)
Windows NDIS 매개변수, IEEE 하이퍼바이저 OUI 및 다국어 휴리스틱을 종합 분석하여 물리 하드웨어 랜카드와 가상 어댑터를 확실하게 구분합니다.
```c
typedef struct {
    uint32_t is_virtual;         /* 1 = 가상/소프트웨어 어댑터, 0 = 물리 하드웨어 NIC */
    uint32_t is_wifi;            /* 1 = Wi-Fi 무선 LAN, 0 = 유선 이더넷 */
    uint32_t is_ghost_or_filter; /* 1 = 필터 드라이버/루프백/유령 잔여물, 0 = 유효한 어댑터 */
    char category[32];           /* "Physical Ethernet", "Physical Wi-Fi", "Virtual Ethernet", "Virtual Tunnel" */
    char detection_reason[128];  /* 상세 판별 근거 (예: "Hyper-V Virtual MAC OUI", "Physical Dedicated NIC") */
} IpNameAdapterDistinction;

IPNAME_API IpNameStatus IPNAME_CALL IpName_DistinguishAdapter(
    const char* name,
    const char* desc,
    const char* mac,
    uint32_t if_type,
    uint32_t tunnel_type,
    IpNameAdapterDistinction* out_result
);
```

#### 동작 원리 (Operating Principle):
1. **IEEE 하이퍼바이저 MAC OUI 식별**:
   - `00:15:5D`: Microsoft Hyper-V Virtual NIC
   - `00:05:69` / `00:0C:29` / `00:50:56`: VMware Workstation / ESXi
   - `08:00:27`: Oracle VirtualBox Host-Only NIC
   - `52:54:00`: QEMU / KVM Virtual NIC
   - `00:16:3E`: Xen Hypervisor
   - `00:1C:42`: Parallels Desktop
2. **Windows NDIS 드라이버 속성 검사**:
   - `TunnelType != 0` 또는 `IfType == 131 / 142`: 커널 레벨 가상 터널 인터페이스로 즉시 확정.
   - `IfType == 24`: 소프트웨어 루프백(Loopback) 필터 제외.
3. **다국어(한국어 + 영문) 휴리스틱 매칭**:
   - 장치 명칭 및 드라이버 설명 내 `가상`, `virtual`, `vethernet`, `vswitch`, `hyper-v`, `vmware`, `vmnet`, `virtualbox`, `vbox`, `wsl`, `tap`, `wintun`, `tailscale`, `zerotier`, `openvpn`, `wireguard`, `cisco`, `anyconnect`, `vpn` 등 30여 개 이상의 전문 시그니처 정밀 대조.
4. **완벽한 물리 어댑터 보존**:
   - Intel, Realtek, Broadcom, Killer, Qualcomm, MediaTek 등 물리 하드웨어 NIC는 `is_virtual = 0`으로 확정되어, 상위 필터링 탭에서 가상 어댑터가 혼입되는 현상을 100% 방지.

---

## 5. 기존 시스템 DLL 및 내부 DLL 오류 정밀 점검 & 개선 보고

IpName2 프로젝트에서 사용하는 기존 Windows 시스템 DLL 및 내부 C/Rust 계층의 호출 내역을 정밀 감사한 결과는 다음과 같습니다:

| 모듈 / DLL | 호출 함수 / 위치 | 기존 잠재적 결함 및 오류 | 개선 및 해결 조치 (v1.9.0 ~ v1.16.7) |
| :--- | :--- | :--- | :--- |
| **`windows_native.rs`** | `is_virtual_signature` / `distinguish_adapter_native` / `check_ip_conflict_native` | `cisco`/`vethernet`/`vswitch`/`virtio`/`ndis virtual` 토큰 일부 누락으로 C99 DLL과 미세 편차가 있었으며, 자체 충돌 메시지 MAC이 입력 문자열 원형(`own`)으로 반환되던 불일치 | Rust·C99·TS 간 가상 시그니처 매칭 100% 통일 및 자체 충돌 응답 MAC을 표준 대문자 콜론 형식(`mac_str`)으로 정규화(v1.16.7) |
| **`windows_native.rs` / `ipname_core.dll`** | `is_hypervisor_mac_oui` / `IpName_CheckIpConflictEx` | Windows 하이픈 구분 MAC 문자열(`00-15-5D-...`) 입력 시 Rust `starts_with("00:15:5D")` 및 C99 모의 자체 MAC 비교가 누락될 수 있는 불일치 | Rust `is_hypervisor_mac_oui` hex 6자리 정규화 판별 도입 및 C99 `mac_oui_matches` 모의 MAC 비교 정규화 적용(v1.16.6) |
| **`ipname_core.dll` / `ws2_32.dll`** | `IpName_CheckTcpPort` | `select()` 쓰기 가능 신호만 검사할 경우 VPN/LSP 계층에서 비동기 연결 거부(`ECONNREFUSED`) 시 개방으로 오탐할 위험 | `getsockopt(s, SOL_SOCKET, SO_ERROR, ...)` 실제 소켓 오류 코드 이중 검증 및 `except_fds` 상세 오류 메시지 반환 추가(v1.16.2) |
| **`windows_native.rs` / `ipname_core.dll`** | `get_adapters_native` / `ping_ipv4_native` / `IpName_DistinguishAdapter` | Hyper-V `vSwitch`가 필터로 제외되어 가상 탭에서 누락될 위험, C99/Rust 간 `wifi`/`wlan`/`802.11`/`무선` 토큰 불일치 및 `IcmpSendEcho` 실패 시 `IcmpCloseHandle` 후 `GetLastError` 유실 위험 | `vswitch` 필터 제거로 `Virtual` 정상 분류, C99·Rust·TS 간 Wi-Fi/루프백 토큰 통일 및 `IcmpCloseHandle` 이전 `GetLastError()` 포착 적용(v1.13.15) |
| **`windows_native.rs`** | `read_registry_string` / `read_registry_strings` / `get_adapters_native` | 레지스트리 `Vec<u8>` 버퍼의 비정렬 `*const u16` 캐스팅(UB) 및 유니캐스트/게이트웨이/DNS 순회 시 `lpSockaddr` NULL 역참조 위험 | `chunks_exact(2)` + `u16::from_le_bytes` 안전 디코딩으로 정렬 UB 원천 차단 및 3개 Win32 주소 루프에 `lpSockaddr.is_null()` 방어 가드 추가(v1.13.9) |
| **`windows_native.rs`** | `get_adapters_native` | 어댑터 GUID(`id`)가 빈 문자열일 때 `Tcpip\\Parameters\\Interfaces\\` 상위 키를 잘못 조회할 위험 | `!id.is_empty()` 조건 가드 추가로 빈 GUID 어댑터의 레지스트리 오조회 차단(v1.13.5) |
| **`ipname_core.dll` / `windows_native.rs`** | `IpName_DistinguishAdapter` / `get_adapters_native` | MAC OUI 부분 문자열 검색의 오탐 위험 및 Xen/Parallels OUI 누락; Win32 `0.0.0.0` 유니캐스트/게이트웨이·DHCP 어댑터 정적 `IPAddress` 레지스트리 우선순위 역전 | 정규화 6-Hex 접두사 대조(`mac_oui_matches`) + Xen(`00:16:3E`)·Parallels(`00:1C:42`) 보완, `0.0.0.0` 필터링 및 `DhcpIPAddress`·비-APIPA 우선 정렬 적용(v1.13.3) |
| **`windows_native.rs` / `ipname_core.dll`** | `get_adapters_native` / IPv4 파서 / `DistinguishAdapter` | `AdapterName`/`FriendlyName` NULL 역참조 위험, Rust `calculate_subnet_native`/`classify_ip_native`의 선행 `0`·부호 허용, `로컬 영역 연결*` 필터 누락 | Win32 포인터 `.is_null()` 가드 추가, `Ipv4Addr::from_str` 엄격 파싱 통일, C/Rust 어댑터 필터·Wi-Fi 판별 규칙 동기화(v1.12.10) |
| **`ipname_core.dll`** | `parse_ipv4_string` / `strncpy` 전수 | `sscanf` 기반 파서가 공백·`+` 부호를 허용하고 `C4996` 경고 유발; 일부 분류/어댑터 문자열 복사에서 잔여 `strncpy` 사용 | 엄격한 문자 단위 점 표기 IPv4 파서(0~255, 선행 0 다자리 금지)로 교체하고 `snprintf(..., "%s", ...)` 및 `toupper((unsigned char))` 전면 적용(v1.12.9) |
| **`windows_native.rs`** | `check_ip_conflict_native` / MAC 파싱 | `SendARP` 응답 MAC이 타 장비임에도 `adapter.ipAddress == target_ip` 조건으로 외부 충돌이 은폐될 위험; `PhysicalAddressLength` 미클램핑 | MAC 화이트리스트(`own_mac` / 로컬 어댑터 MAC)만 허용하여 외부 IP 가로채기 정확 탐지 및 `PhysicalAddressLength.min(8)` 경계 보호(v1.12.9) |
| **`ipname_core.dll`** | `IpName_PingIpv4` | 64비트 `ICMP_ECHO_REPLY` 버퍼 크기 부족 및 `free(ReplyBuffer)` 직후 해제 메모리(`pEchoReply->Status`) 역참조(Use-After-Free) 위험 | 최소 1024바이트 안전 정렬 버퍼 할당 및 메모리 해제 전 `reply_status` 선저장(v1.12.8)으로 Use-After-Free 원천 차단 |
| **`ipname_core.dll`** | `IpName_CheckTcpPort` | Winsock 미초기화(`WSAStartup` 누락) 상태에서 독립 호출 시 `WSANOTINITIALISED` 실패 발생 | 함수 진입 시 `WSAStartup(MAKEWORD(2, 2))` 호출 및 모든 반환 경로에 `WSACleanup()` 정합성 보장(v1.12.8) |
| **`ipname_core.dll`** | `IpName_ValidateNetBiosName` | `strncpy` 버퍼 절단 시 NUL 종단 누락 가능성 및 MSVC 빌드 시 UTF-8 한국어 문자열 깨짐 우려 | `snprintf(..., "%s", ...)` 전면 교체로 NUL 종단 보장 및 `cl.exe` `/utf-8` 컴파일 옵션 적용(v1.12.8) |
| **`ipname_core.dll`** | `inet_addr` 호출부 | `inet_addr`는 최신 MSVC에서 사용 중단(Deprecated C4996) 경고 및 255.255.255.255 예외 처리 취약 | 호스트 정수를 `htonl()`로 직접 변환하여 경고 제거 및 주소 파싱 안정화 |
| **`ipname_core.dll`** | `IpName_CalculateSubnet` | 255.0.255.0과 같은 불연속(Disjoint) 비정상 서브넷 마스크 입력 시 오동작 가능성 | `(~mask & (~mask + 1)) == 0` 비트 연산으로 연속 마스크 검증 로직 추가 (Rust/React 백엔드·프론트엔드 전 계층 동일 적용) |
| **`iphlpapi.dll`** | `GetAdaptersAddresses` | 도커(Docker), Hyper-V, VPN 등 다중 가상 어댑터 환경에서 초기 버퍼(15KB) 부족 시 1회만 재할당하여 재실패 가능성 존재 | 초기 버퍼를 **32KB**로 2배 이상 증설하고 **최대 3회 점진적 크기 재할당 루프**로 전면 보강 |
| **`iphlpapi.dll`** | `GetAdaptersAddresses` | 비활성화(Disabled) 어댑터는 NDIS 드라이버 차단으로 `PhysicalAddressLength = 0`으로 응답되어 유령 어댑터로 오판단되는 결함 | 합법적 어댑터("이더넷", "Wi-Fi" 등) 식별 방어 조건을 추가하여 비활성 랜카드 유실 방지 |
| **`ipname_core.dll`** | `IpName_DistinguishAdapter` | 물리 어댑터 필터 선택 시 가상 어댑터 혼재 및 `"tap"`/`"tun"` 부분 문자열 오탐 가능성 | IEEE MAC OUI, NDIS TunnelType, 토큰 경계 매칭(`str_contains_token_ci`) 적용으로 물리/가상 100% 정밀 구분(v1.12.0~v1.12.8) |
| **`ipname_core.dll`** | `IpName_CheckIpConflictEx` | 현재 어댑터가 이미 점유 중인 정상 IP를 검사할 때 본인의 MAC 응답으로 인해 충돌로 오탐지되는 문제 | 로컬 어댑터 MAC 주소(`own_mac`) 화이트리스트 대조 알고리즘 도입으로 자기 자신 IP 오탐 원천 차단 (v1.12.3 신설) |
| **`src/hooks/useSystemConfig.ts`** | `sortAdaptersAndEnforcePrimaryIp` | 다중 IP 바인딩 어댑터에서 0.0.0.0 또는 APIPA가 대표 IP로 표시되거나 입력 중 재정렬되는 현상 | 초기 조회 시에만 라우팅 가능 IPv4를 `primaryIp`로 강제 승격하고 사용자 입력 중 불필요한 재정렬 제거(v1.12.8) |
| **`kernel32.dll`** | `GetComputerNameExW` | 컴퓨터 이름 조회 | 최대 버퍼 크기 계산 및 후행 널 문자 정리 정상 확인 |
| **`advapi32.dll`** | `OpenProcessToken` | UAC 관리자 권한 조회 | 토큰 핸들 누수 방지(`CloseHandle`) 정상 확인 |

---

## 6. 빌드 및 배포 파이프라인 (Build & Distribution)

### 6.1. 수동 컴파일
Visual Studio 개발자 명령 프롬프트 또는 MinGW 환경에서 `native/ipname_core/build.bat`를 실행합니다:
```cmd
cd native\ipname_core
build.bat
```
- Microsoft Visual C++ (`cl.exe`) 감지 시: `cl /O2 /LD src\ipname_core.c /Fe:ipname_core.dll /link ws2_32.lib iphlpapi.lib`
- MinGW GCC (`gcc.exe`) 감지 시: `gcc -O3 -shared -o ipname_core.dll src/ipname_core.c -lws2_32 -liphlpapi`

### 6.2. 통합 빌드 파이프라인 자동화
루트의 `build.bat` 및 `build.ps1`을 실행하면, Tauri 러스트 빌드 이전에 `native/ipname_core/build.bat`를 자동 호출하여:
1. `bin/ipname_core.dll` (개발/배포 공용 바이너리)
2. `src-tauri/target/release/ipname_core.dll` (최종 릴리스 패키징 디렉터리)
에 자동으로 배치 및 패키징됩니다.

### 6.3. 배치 파일 문법 안전성 및 Rust 네이티브 자가 치유 폴백 (Self-Healing Fallback)
1. **Windows CMD 괄호 파싱 충돌 해결**:
   - `build.bat` 및 `native/ipname_core/build.bat`의 다중 `if (...)` 블록 내 중첩 괄호 및 `goto` 명령으로 인해 발생하던 Windows 명령 프롬프트 구문 오류(`detected.은(는) 예상되지 않았습니다.`)를 원천 해결했습니다.
   - `where cl >nul 2>&1` 및 `if not errorlevel 1` 방식의 안전한 순차 검사 구조로 개선되었습니다.
2. **C 컴파일러 미설치 환경 대응**:
   - 개발자 PC에 MSVC(`cl.exe`)나 MinGW(`gcc.exe`)가 설치되어 있지 않더라도, `src-tauri/src/windows_native.rs` 내부에 구현된 동일 알고리즘의 **Rust 순수 네이티브 엔진이 자동으로 활성화**되어 모든 기능(IP 충돌 감지, ICMP Ping, TCP 포트 진단, 서브넷 마스크 연산)이 100% 정상 작동합니다.

