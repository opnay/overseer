# Overseer

Overseer는 macOS에서 Lima 가상 머신의 Docker Engine을 관리하는 앱입니다. 앱과 브라우저에서 Docker 리소스를 관리하고 터미널에서도 같은 엔진을 사용할 수 있습니다.

[최신 버전 다운로드](https://github.com/opnay/overseer/releases/latest) · [개발 환경 설정](#개발) · [전체 문서](docs/README.md)

## 주요 기능

- Lima 인스턴스를 만들고 사용할 Docker Engine을 선택합니다.
- 컨테이너, 이미지, 볼륨을 관리하고 빌드 기록을 확인합니다.
- Docker CLI, Compose, Buildx, Lima의 버전을 확인하고 업데이트합니다.

## 설치

Apple Silicon Mac용 앱을 설치하려면 다음 단계를 따르세요.

1. [GitHub Releases](https://github.com/opnay/overseer/releases/latest)에서 `Overseer_<버전>_aarch64.dmg`와 `SHA256SUMS.txt`를 다운로드합니다.
2. 터미널에서 `shasum -a 256 <DMG 파일 경로>`를 실행합니다. 결과가 체크섬 파일의 같은 이름 항목과 일치하는지 확인합니다.
3. DMG를 열고 **Overseer**를 **응용 프로그램** 폴더로 복사한 뒤 실행합니다.

## 첫 실행

1. **시작 준비** 화면의 안내에 따라 Homebrew, Docker CLI, Lima 2.0 이상을 준비합니다. Docker Compose는 필요한 경우에만 설치합니다.
2. 가상 머신에 할당할 CPU, 메모리, 디스크 용량을 선택하고 **Docker Engine 만들기**를 누릅니다.

Overseer는 macOS Docker CLI의 기본 컨텍스트를 `overseer`로 변경합니다. 터미널에서 다음 명령으로 연결을 확인하세요.

```sh
docker context show
docker ps
```

첫 명령이 `overseer`를 표시하고 두 번째 명령이 오류 없이 컨테이너 목록을 출력하면 준비가 끝났습니다. 실행 중인 컨테이너가 없으면 표 제목만 표시됩니다.

[단계별 설치와 설정](docs/app/first-run.md) · [Docker Engine과 컨텍스트](docs/docker-cli/engine-and-context.md)

## 개발

### 브라우저에서 실행

[Node.js 26.14.0](.node-version)과 [pnpm 12.25.1](package.json)을 준비합니다. City DS 패키지를 설치하려면 GitHub Packages에서 해당 패키지를 읽을 수 있는 계정과 `read:packages` 권한이 필요합니다. [패키지 인증 설정](docs/app/local-development.md#의존성-설치)을 완료한 뒤 다음 명령을 실행하세요.

```sh
git clone https://github.com/opnay/overseer.git
cd overseer
pnpm install --frozen-lockfile
pnpm dev
```

브라우저에서 <http://overseer.localhost:1355>를 엽니다. Docker 기능을 사용하려면 [첫 실행](#첫-실행) 안내에 따라 엔진을 준비하세요.

### macOS 앱 실행과 빌드

위의 의존성 설치를 마친 뒤 Rust stable, Xcode 개발 도구와 Bun을 추가로 준비합니다.

| 명령               | 용도                                                      |
| ------------------ | --------------------------------------------------------- |
| `pnpm tauri:dev`   | 개발 모드로 macOS 앱 실행                                 |
| `pnpm tauri:build` | `src-tauri/target/release/bundle/macos/Overseer.app` 생성 |

### 변경 사항 검증

`pnpm test:ci`로 테스트를 한 번 실행합니다. 포맷, 린트, 타입 검사, 테스트와 웹 빌드를 모두 확인하려면 `pnpm check`를 실행합니다.

## 문서

- [로컬 개발 가이드](docs/app/local-development.md) — 도구 버전, 패키지 인증, 실행 옵션과 빌드 방법
- [주제별 문서](docs/README.md) — 앱, 프론트엔드, 백엔드, 디자인, Docker CLI
- [설계 결정 기록](docs/decisions/) · [릴리즈 노트](docs/releases/)
