# macOS 앱 실행과 종료

Tauri 프로세스 하나가 메뉴바 아이콘과 창, Bun API sidecar를 관리합니다. WebView의 API 요청은 Tauri를 통해 sidecar로 전달됩니다. [앱 시작과 종료](../../src-tauri/src/app.rs) · [sidecar 요청 처리](../../src-tauri/src/sidecar.rs) · [API 전송 경로](../backend/transport.md)

| 동작                                                                  | 결과                                                                                                              |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Finder나 Dock에서 직접 실행                                           | 메뉴바와 sidecar를 시작하고 창과 Dock 아이콘을 표시합니다.                                                        |
| macOS 로그인 자동 시작                                                | `--background`로 실행하여 메뉴바와 sidecar를 시작합니다. 창과 Dock 아이콘은 숨긴 상태를 유지합니다.               |
| 메뉴바에서 **Overseer 열기**, Dock에서 다시 열기, 실행 중인 앱 재실행 | 기존 창을 표시하고 포커스를 줍니다. Compose 프로젝트나 컨테이너 메뉴 항목에서 열면 해당 상세 화면으로 이동합니다. |
| 창 닫기, `Cmd+Q`, Dock의 일반 종료 요청                               | 창과 Dock 아이콘을 숨깁니다. 메뉴바와 sidecar는 계속 실행됩니다.                                                  |
| 메뉴바에서 **Overseer 종료**                                          | Tauri와 sidecar를 종료하고 `app.sock`을 제거합니다. 실행 중인 VM과 컨테이너는 유지됩니다.                         |

앱 시작과 메뉴 갱신은 VM을 자동으로 시작하지 않습니다. 메뉴바에서 활성 VM 상태에 따라 **VM 시작**, **VM 중지**, **VM 재시작**을 선택할 수 있습니다. Compose 하위 메뉴에는 프로젝트 상태에 맞는 시작·중지·재시작과 컨테이너 상세 링크가 표시됩니다. [메뉴바 항목](../../src-tauri/src/tray/menu.rs)

## 로그인 시작과 단일 실행

설치본은 macOS 사용자 LaunchAgent에 `Overseer --background`를 등록합니다. 이전 `OverseerHelper` 로그인 항목을 정리합니다. 등록에 실패해도 앱 실행은 계속되며 원인은 표준 오류에 기록됩니다. [로그인 자동 시작](../../src-tauri/src/autostart.rs)

기본 소켓은 `~/Library/Application Support/Overseer/processes/app.sock`입니다. `OVERSEER_DATA_DIR`을 지정하면 해당 디렉터리의 `processes/app.sock`을 사용합니다. 일반 재실행은 소켓으로 `show`를 전달하고 종료합니다. `--background` 재실행은 `ping`만 전달합니다. 이전 프로세스가 남긴 소켓에 연결할 수 없으면 새 앱이 정리하고 다시 바인딩합니다. [단일 실행 처리](../../src-tauri/src/single_instance.rs)

## 시작 준비와 실패 처리

- Homebrew·Docker CLI·Lima가 없거나 Engine을 만들거나 복구해야 하면 [시작 준비](first-run.md#시작-준비)를 엽니다. 필수 도구 감지는 대시보드 조회 결과와 독립적입니다. 설정된 VM의 단순 중지와 Compose·QEMU 미설치는 자동 준비 진입 사유에 포함되지 않습니다. [시작 준비 상태 처리](../../src/client/app/startup/StartupGate.tsx)
- 메뉴바는 처음 상태를 확인하는 동안, 설정 준비가 필요할 때, 상태 조회에 실패했을 때 **Overseer 열기**와 **Overseer 종료**만 제공합니다. 메뉴바는 10초마다 상태를 조회하므로 정상 응답을 받으면 운영 메뉴가 돌아옵니다. [메뉴바 상태 갱신](../../src-tauri/src/tray/mod.rs)
- 실행 중 창을 다시 열지 못한 경우 오류를 표준 오류에 기록하고 메뉴바와 sidecar를 유지합니다. 번들 속 sidecar를 실행하거나 준비할 수 없는 경우에는 앱 시작 자체가 실패합니다. 앱을 강제로 종료하면 sidecar는 부모의 표준입력이 닫힐 때 종료합니다. [창 이벤트](../../src-tauri/src/app.rs) · [sidecar 시작](../../src-tauri/src/sidecar.rs) · [sidecar 입력 루프](../../src/server/desktop-sidecar.ts)
- [앱 업데이트](app-updates.md)를 설치하는 동안 전체 종료 요청을 막습니다. 설치가 성공하면 sidecar와 소켓을 정리하고 새 앱을 열어 창을 표시합니다.

설계 배경은 [macOS 백그라운드 앱 생명주기](../decisions/0008-macos-background-app-lifecycle.md)와 [Tauri 셸 모듈](../decisions/0009-tauri-shell-modules.md)을 참고하십시오.
