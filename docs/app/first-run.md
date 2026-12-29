# macOS 앱 설치와 첫 실행

1. [GitHub Releases](https://github.com/opnay/overseer/releases/latest)에서 Apple Silicon용 `Overseer_<버전>_aarch64.dmg`와 `SHA256SUMS.txt`를 받습니다. `shasum -a 256`으로 DMG의 SHA-256을 구해 체크섬 파일의 같은 이름 항목과 비교합니다.
2. DMG를 열고 **Overseer**를 `/Applications`로 복사합니다. Finder의 응용 프로그램에서 앱을 실행합니다.
3. **시작 준비**가 열리면 아래 순서로 필수 도구와 Docker Engine을 준비합니다.

배포용 앱의 서명과 공증을 확인하는 방법은 [로컬 릴리즈 검증](local-release-verification.md#설치본-확인)을 참고하십시오.

## 시작 준비

| 단계           | 할 일                                                                                                                                                               |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Homebrew       | 화면의 공식 설치 명령을 **터미널**에 붙여넣습니다. 관리자 인증은 터미널에서 진행합니다. 필요하면 화면의 **zshrc 등록** 명령을 실행한 뒤 **설치 확인**을 선택합니다. |
| Docker CLI     | 자동 설치를 선택하거나 화면의 Homebrew 명령을 터미널에서 실행합니다. **Docker 설치 옵션**에서 Docker Compose를 함께 설치할 수 있습니다.                             |
| Docker Compose | Docker CLI만 설치한 경우 별도 단계에서 Compose를 설치하거나 **건너뛰기**를 선택할 수 있습니다.                                                                      |
| Lima           | 자동 설치를 선택하거나 화면의 Homebrew 명령을 터미널에서 실행합니다. Lima 2.0 이상을 사용하십시오.                                                                  |
| Docker Engine  | 첫 Engine의 VM 드라이버와 자원을 선택한 뒤 **Docker Engine 만들기**를 누릅니다.                                                                                     |

기본 VM 설정은 Lima의 VZ, CPU 4개, 메모리 4GiB, 디스크 100GiB입니다. QEMU 드라이버를 쓰려면 먼저 `brew install qemu`를 실행합니다. `/startup`에서 이미 설정된 VM이 중지 상태라면 **Docker Engine 시작**을 사용할 수 있습니다. 준비를 미루려면 **나중에 설정**을 선택합니다.

시작 준비는 열린 동안 10초마다 상태를 확인합니다. 자동 설치가 끝나면 설치 로그가 접힌 상태로 표시됩니다. **다음**을 눌러 진행합니다. [시작 준비 화면](../../src/client/pages/startup/ui/startup-page.tsx) · [시작 준비 상태 처리](../../src/client/app/startup/StartupGate.tsx)

필수 도구가 빠져 있으면 다른 페이지에서 `/startup`으로 이동합니다. 준비를 마치면 원래 페이지로 돌아갑니다. Engine 설정이 필요해도 설정·작업 기록·CLI 도구·이미지 저장소·인스턴스 페이지에서 준비 상태를 점검할 수 있습니다. 설치 후에는 **일반 설정 → 시작 준비 → 시작 준비 열기**에서 과정을 다시 볼 수 있습니다.

## Docker CLI 연결 확인

기본 설정으로 만든 Engine의 Lima 인스턴스 이름은 `overseer`입니다. Overseer는 활성 인스턴스의 Docker 소켓을 가리키는 `overseer` context를 구성하고 기본 context로 선택합니다. 별도 Docker 환경 변수 없이 터미널에서 확인합니다.

```sh
docker context show
docker ps
docker compose version
```

첫 명령은 `overseer`를 표시하고, 두 번째 명령은 활성 Engine에 연결합니다. 마지막 명령은 Compose를 설치한 경우에만 실행합니다. 이후 Docker CLI·Compose·Buildx·Lima의 버전과 업데이트는 **CLI → 도구**에서 확인할 수 있습니다. [CLI 도구](../docker-cli/tools.md) · [Docker Engine과 context](../docker-cli/engine-and-context.md)
