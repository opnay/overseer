# 로컬 개발

브라우저 개발에는 Node.js와 pnpm이 필요합니다. 데스크톱 개발과 빌드에는 macOS, Rust stable, Xcode 도구와 Bun을 추가로 준비합니다.

| 도구    | 저장소 기준                                                                                                                              |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Node.js | [`.node-version`](../../.node-version)은 26.14.0입니다. [`package.json`](../../package.json)은 26.13.1 이상을 허용합니다.                |
| pnpm    | [`package.json`](../../package.json)의 `packageManager`는 12.25.1입니다.                                                                 |
| Bun     | [릴리즈 워크플로](../../.github/workflows/release.yml)는 API sidecar 빌드에 1.4.5를 사용합니다.                                          |
| Rust    | [`src-tauri/Cargo.toml`](../../src-tauri/Cargo.toml)의 최소 버전은 1.92입니다.                                                           |
| Xcode   | 정식 릴리즈 환경과 창 제어 영역을 비교할 때는 Xcode 27.2와 macOS SDK 27.2를 사용합니다. [릴리즈 빌드](release-process.md#ci-빌드와-게시) |

Docker 기능을 확인하려면 [시작 준비](first-run.md#시작-준비)에서 Homebrew·Docker CLI·Lima와 Docker Engine을 준비합니다.

## 의존성 설치

City DS는 GitHub Packages의 `@opnay/city-ds-react@0.3.0`을 사용합니다. 패키지 접근 권한이 있는 GitHub 계정으로 `gh`에 로그인한 뒤 `read:packages` 권한을 추가합니다. 토큰은 사용자 npm 설정에 저장합니다.

```sh
gh auth refresh -s read:packages
npm config set //npm.pkg.github.com/:_authToken "$(gh auth token)" --location=user
```

저장소를 복제한 뒤 프로젝트 루트에서 의존성을 설치합니다.

```sh
pnpm install --frozen-lockfile
```

저장소 [`.npmrc`](../../.npmrc)는 `@opnay` 레지스트리를 지정합니다. CI는 [`.npmrc.ci`](../../.npmrc.ci)와 `NODE_AUTH_TOKEN`을 사용합니다.

## 브라우저 실행

```sh
pnpm dev
```

`http://overseer.localhost:1355`를 엽니다. Portless가 빈 포트에 Vite를 띄우고 이 주소로 연결합니다. `pnpm dev:direct`는 Portless 없이 Vite를 띄웁니다. 해당 모드에서는 터미널에 표시된 `127.0.0.1` 주소를 엽니다. Vite는 React 화면과 로컬 API를 같은 주소에서 제공합니다. [Vite 설정](../../vite.config.ts)

배포용 웹 빌드를 로컬에서 확인하려면 `pnpm build` 후 `pnpm start`를 실행합니다. 서버는 `127.0.0.1`에 바인딩하고 실제 포트를 출력합니다. [웹 서버 진입점](../../src/server/start.ts)

## 데스크톱 실행과 빌드

```sh
pnpm tauri:dev
```

Tauri 개발 실행은 Bun으로 API sidecar를 컴파일하고 `http://127.0.0.1:1420`에서 Vite를 띄웁니다. 포트 1420이 사용 중이면 실행에 실패합니다. 개발 빌드는 로그인 자동 시작을 등록하지 않습니다. [Tauri 설정](../../src-tauri/tauri.conf.json) · [sidecar 빌드](../../scripts/build-sidecar.ts)

```sh
pnpm tauri:build
```

기본 출력은 `src-tauri/target/release/bundle/macos/Overseer.app`입니다. 앱 번들에는 Vite 빌드와 Bun API sidecar가 들어갑니다. 일반 로컬 빌드에는 updater 서명 키가 필요하지 않습니다. 배포 인증서 없이 테스트 Mac에서 설치가 필요하면 번들을 ad hoc 서명한 뒤 Finder에서 `/Applications`로 복사합니다. 기존 정식 설치본과 경로·번들 식별자가 같으므로 설치본이 없는 테스트 Mac을 사용하십시오.

```sh
app_path=src-tauri/target/release/bundle/macos/Overseer.app
codesign --force --deep --sign - --timestamp=none "$app_path"
codesign --verify --deep --strict "$app_path"
```

앱 버전은 [`package.json`](../../package.json)의 버전을 사용합니다. Tauri는 같은 파일을 참조하고, Rust 패키지 버전은 `Cargo.toml`과 `Cargo.lock`에 기록합니다. 버전을 올릴 때는 [릴리즈 절차](release-process.md)의 `pnpm release:version`을 사용합니다.

## 시작 준비 미리보기

개발 서버에서 다음 주소를 열면 도구를 제거하지 않고 미설치 화면을 확인할 수 있습니다.

| URL                                 | 확인할 단계 |
| ----------------------------------- | ----------- |
| `/startup?startup-preview=homebrew` | Homebrew    |
| `/startup?startup-preview=docker`   | Docker CLI  |
| `/startup?startup-preview=lima`     | Lima        |

미리보기를 열면 대상보다 앞선 단계가 완료 상태로 표시됩니다. 주소를 여는 동작은 화면에 표시되는 상태만 바꿉니다. 설치 버튼과 복사한 명령은 실제 설치에 사용되므로 모양만 확인할 때는 실행하지 마십시오. [미리보기 상태 변환](../../src/client/app/startup/StartupGate.tsx)

## 검증

```sh
pnpm check
```

포맷, 린트, TypeScript 타입, Vitest, Vite 빌드를 검사합니다. macOS 셸을 변경하면 Rust 포맷과 단위 테스트를 확인하고, 설치본에서 [macOS 실행과 설정 검증](macos-lifecycle-testing.md)을 진행합니다.

```sh
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo test --manifest-path src-tauri/Cargo.toml
```
