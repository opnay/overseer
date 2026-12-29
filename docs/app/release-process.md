# macOS 릴리즈 절차

정식 배포는 `opnay/overseer`의 `vX.Y.Z` 태그를 푸시해 **Release macOS** 워크플로를 실행합니다. 이 워크플로가 draft 빌드부터 latest 공개까지 담당합니다. 일반 브랜치 푸시는 Check를 실행할 수 있으며 릴리즈 트리거는 태그 푸시입니다. 배포 전 개발자 Mac에서 서명된 결과물을 확인할 때는 [로컬 릴리즈 검증](local-release-verification.md)을 사용합니다.

## 버전과 태그 준비

1. 작업 트리가 깨끗한 상태에서 `X.Y.Z`를 현재보다 높은 정식 버전으로 바꿔 `pnpm release:version X.Y.Z`를 실행합니다. 이 명령은 `package.json`과 Cargo 패키지·잠금 파일 버전을 맞춥니다. Tauri는 `package.json`을 참조합니다.
2. `docs/releases/X.Y.Z.md`에 해당 버전의 변경점을 기록합니다. `git diff`, `pnpm check`, `cargo test --manifest-path src-tauri/Cargo.toml`로 버전과 변경 사항을 확인합니다.
3. 버전 파일과 릴리즈 노트를 커밋하고 저장소의 절차에 따라 `origin/main`에 반영합니다. 원격 `main`에 포함된 버저닝 커밋에서 버전과 노트 파일을 다시 확인합니다.
4. 버저닝 커밋을 체크아웃하고 아래 `X.Y.Z`를 해당 버전으로 바꿉니다. 로컬 검증에서 만든 태그가 현재 커밋을 가리키면 그대로 푸시합니다. 태그가 없으면 새로 만들고, 다른 커밋을 가리키면 푸시를 중단합니다.

```sh
(
  set -e
  tag=vX.Y.Z
  if git show-ref --verify --quiet "refs/tags/$tag"; then
    if [ "$(git rev-parse "refs/tags/$tag^{commit}")" != "$(git rev-parse HEAD)" ]; then
      echo "$tag 태그가 현재 커밋과 다릅니다." >&2
      exit 1
    fi
  else
    git tag "$tag" HEAD
  fi
  git push origin "refs/tags/$tag"
)
```

CI는 태그 이름, 코드 버전, 체크아웃한 커밋과 `origin/main`의 관계를 검사합니다. 기존 공개 버전과 태그를 유지하고 다음 배포에는 새 버전을 사용합니다. [버전 확인 구현](../../scripts/release.ts) · [버전별 릴리즈 노트](../releases)

## CI 빌드와 게시

- [Check](../../.github/workflows/check.yml)는 Ubuntu에서 `pnpm check`를 실행합니다. [Release macOS](../../.github/workflows/release.yml)의 macOS job은 Check 통과를 기다립니다. 두 job은 저장소의 npm 레지스트리와 `.npmrc.ci`를 사용하며 인증 토큰은 Actions가 `NODE_AUTH_TOKEN`으로 전달합니다.
- macOS job은 Apple Silicon `xcode-27` runner에서 `DEVELOPER_DIR`로 Xcode 27.2를 선택합니다. arm64와 macOS SDK 27.2를 확인한 뒤 Bun으로 API sidecar를 빌드합니다. 정식 updater 매니페스트는 Apple Silicon용 자산을 가리킵니다.
- `tauri-apps/tauri-action@v1`이 앱·DMG 빌드, Apple 서명과 공증, updater 매니페스트 생성과 draft 업로드를 담당합니다. CI는 빌드 전에 Rust 홈·작업 경로를 치환합니다. `tauriScript` 빌드 후크는 번들 안의 경로, 서명, 앱 공증 티켓과 버전을 확인합니다. 아카이브 소유자를 정규화하고 최종 updater 아카이브의 서명을 다시 생성합니다. Apple 서명 인증서의 개발자명은 서명 정보에 표시됩니다. [CI 빌드 후크](../../scripts/tauri-release-ci.ts)
- 게시 단계는 draft 자산을 다시 내려받아 GitHub digest, updater 서명, 매니페스트 버전과 다운로드 URL, 원격 태그의 커밋을 검증합니다. 매니페스트가 GitHub API 자산 URL을 사용하면 해당 아카이브의 asset ID까지 확인합니다. 검증 후 `SHA256SUMS.txt`를 추가하고 정식 latest 릴리즈로 공개합니다. CI는 미리 푸시한 태그를 사용합니다. [CI 게시 스크립트](../../scripts/publish-release-ci.ts)

### CI 서명 자격 증명

저장소 Actions Secrets에 다음 값을 구성합니다. Apple 인증서는 runner의 임시 키체인에 가져오며 job 종료 시 제거됩니다.

| 목적               | Secrets                                                                                            |
| ------------------ | -------------------------------------------------------------------------------------------------- |
| Apple 서명         | `APPLE_CERTIFICATE`(Base64로 인코딩한 p12), `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY` |
| Apple 공증         | `APPLE_ID`, `APPLE_PASSWORD`(앱 전용 암호), `APPLE_TEAM_ID`                                        |
| Tauri updater 서명 | `TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`                                  |

## 실패 후 재실행

1. 검사나 빌드가 실패하면 워크플로 로그에서 원인을 확인합니다. 원격 태그만 있고 소스 변경 없이 복구할 수 있으면 같은 태그의 워크플로를 다시 실행합니다.
2. draft가 남았으면 게시 상태, 해당 태그와 자산, 실패 원인을 확인합니다. 같은 소스로 재시도할 때는 실패한 draft를 정리한 뒤 워크플로를 재실행합니다.
3. 이미 공개한 버전이나 다른 커밋을 가리키는 태그가 있으면 새 버전으로 배포를 준비합니다.

태그를 푸시하는 순간 CI가 같은 릴리즈의 게시를 시작합니다. 저장소의 `pnpm release:publish`도 같은 원격 태그를 사용해 draft를 만들기 때문에 두 게시 경로를 함께 실행하면 충돌합니다. 정식 게시에는 CI를 사용하고, 로컬 절차는 빌드와 검증에서 끝냅니다.
