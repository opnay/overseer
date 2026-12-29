# 로컬 macOS 릴리즈 빌드와 검증

개발자 Mac에서 서명된 DMG와 updater 자산을 준비해 설치 동작을 확인합니다. 정식 GitHub 게시는 [릴리즈 워크플로](release-process.md)가 담당합니다. 개발용 앱 번들은 [로컬 개발](local-development.md#데스크톱-실행과-빌드)을 참고하십시오.

## 준비

- [로컬 개발 도구](local-development.md)와 함께 정식 빌드와 같은 Xcode 27.2·macOS SDK 27.2를 준비합니다.
- Keychain에 Developer ID Application 인증서와 해당 개인키가 있어야 합니다. `security find-identity -v -p codesigning`으로 설치된 서명 ID를 확인합니다.
- `xcrun notarytool store-credentials overseer-notary`로 공증 Keychain 프로필을 준비합니다. 다른 이름을 쓰면 `OVERSEER_NOTARY_PROFILE`로 지정합니다.
- [앱의 updater 공개키](../../src-tauri/tauri.conf.json)와 짝을 이루는 개인키를 준비합니다. 기본 키 파일은 `~/.tauri/overseer.key`입니다. 다른 파일은 `TAURI_SIGNING_PRIVATE_KEY_PATH`로 지정합니다. `TAURI_SIGNING_PRIVATE_KEY`에는 키 내용이나 파일 경로를 설정할 수 있습니다. 기존 설치본의 공개키와 맞지 않으면 새 자산의 서명 검증에 실패합니다.
- 로컬 도구는 현재 Mac의 자격 증명을 사용합니다. 키와 비밀번호는 저장소 밖에서 관리합니다.

zsh에서 다음 변수의 서명 ID를 Keychain의 실제 값으로 바꾸고 비밀번호를 숨김 입력으로 전달합니다. 비밀번호가 없는 updater 키는 `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`를 빈 문자열로 내보냅니다.

```zsh
export APPLE_SIGNING_IDENTITY='<Keychain의 Developer ID Application 서명 ID>'
read -rs 'TAURI_SIGNING_PRIVATE_KEY_PASSWORD?업데이트 키 비밀번호: '
printf '\n'
export TAURI_SIGNING_PRIVATE_KEY_PASSWORD
```

## 빌드와 자산 검증

1. [버전과 태그 준비](release-process.md#버전과-태그-준비)의 버전과 노트가 포함된 커밋을 사용합니다. 기존 버전을 검증한다면 해당 태그의 커밋을 체크아웃합니다. 새 버전에 해당 태그가 없으면 버저닝 커밋에 로컬 `vX.Y.Z` 태그를 만듭니다. 이 단계에 필요한 태그는 로컬에 있으면 됩니다.
2. 작업 트리가 깨끗한지 확인합니다. 추적되지 않은 파일도 검사 대상입니다. 커밋된 버전별 노트를 사용하거나 다른 초안을 저장소 밖에 저장합니다.
3. 아래 `X.Y.Z`를 확인할 버전으로 바꿔 빌드합니다.

   ```sh
   version=X.Y.Z
   pnpm release:build "docs/releases/$version.md" &&
     pnpm release:verify
   ```

4. 결과를 확인한 뒤 `unset TAURI_SIGNING_PRIVATE_KEY_PASSWORD`로 터미널 환경에서 키 비밀번호를 지웁니다.

빌드는 Developer ID로 macOS 앱과 DMG를 서명합니다. 앱 ZIP과 DMG의 공증 결과가 `Accepted`면 앱과 DMG에 티켓을 첨부하고 Gatekeeper를 확인합니다. 공증된 앱을 macOS 메타데이터 없이 다시 압축한 뒤 최종 updater 아카이브를 서명합니다. 압축 구조와 필수 파일을 확인하고, 압축을 푼 앱의 서명과 Gatekeeper를 다시 검사합니다. `release:verify`는 현재 태그의 커밋, updater 공개키 서명, 아카이브 구조, 매니페스트, 자산 목록과 체크섬을 확인합니다. [로컬 빌드와 검증 구현](../../scripts/release.ts)

결과물은 `src-tauri/target/release/release-assets/vX.Y.Z/<아키텍처>/`에 생성됩니다. Apple Silicon은 `aarch64`와 `darwin-aarch64`, Intel은 `x86_64`와 `darwin-x86_64`를 사용합니다. 로컬 도구는 한 번에 빌드 머신의 아키텍처 하나를 사용합니다.

| 파일                                            | 용도                                                   |
| ----------------------------------------------- | ------------------------------------------------------ |
| `Overseer_X.Y.Z_<아키텍처>.dmg`                 | 설치 이미지                                            |
| `Overseer_X.Y.Z_<아키텍처>.app.tar.gz`와 `.sig` | updater 아카이브와 서명                                |
| `latest.json`                                   | 버전, 릴리즈 노트, 대상 아키텍처의 다운로드 URL과 서명 |
| `SHA256SUMS.txt`                                | 배포 자산 SHA-256                                      |
| `release-record.json`, `release-notes.md`       | 로컬 빌드 출처와 게시용 노트                           |
| `notarization.zip`                              | Apple 공증 제출용 ZIP                                  |

## 설치본 확인

1. 테스트 Mac에서 DMG의 SHA-256을 `SHA256SUMS.txt`와 비교합니다. Overseer가 실행 중이면 메뉴바의 **Overseer 종료**를 선택합니다. DMG를 열어 앱을 `/Applications`로 복사합니다.
2. 복사한 앱의 버전과 번들 식별자 `com.opnay.overseer`, 아키텍처, 서명, 공증 티켓을 확인합니다. Apple Silicon 정식 배포본은 `arm64`입니다.

   ```sh
   app_path=/Applications/Overseer.app
   /usr/libexec/PlistBuddy -c 'Print CFBundleShortVersionString' "$app_path/Contents/Info.plist"
   /usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$app_path/Contents/Info.plist"
   file "$app_path/Contents/MacOS/overseer-desktop"
   codesign --verify --deep --strict "$app_path"
   xcrun stapler validate "$app_path"
   spctl --assess --type execute --verbose=2 "$app_path"
   ```

3. Finder에서 앱을 실행합니다. 메뉴바와 창이 열리고 [macOS 실행과 설정 검증](macos-lifecycle-testing.md)의 설치본 시나리오를 통과하는지 확인합니다.

## 업데이트 검증

자동 테스트는 조회·실패·진행률 UI, 작업 잠금과 실패 복구, 태그·버전 불일치, 폐기용 키로 수행한 실제 Tauri CLI 서명과 파일·서명 변조 거부를 확인합니다. 실제 A→B 업데이트에는 updater가 있는 설치본 A와 앱이 조회할 수 있는 더 높은 버전 B의 정식 매니페스트·서명 자산이 필요합니다. 로컬 앱 부팅·자산 검증, Apple 공증, GitHub 게시와 실제 업데이트는 수행한 항목별로 확인합니다. [앱 업데이트 테스트](../../tests/app-updates.test.tsx) · [작업 잠금 테스트](../../src-tauri/src/sidecar.rs) · [릴리즈 테스트](../../tests/release.test.ts)

| 상황                                        | 기대 결과                                                                                                     |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| 더 높은 버전 없음                           | 최신 버전 안내가 표시되고 설치 버튼은 표시되지 않습니다.                                                      |
| 더 높은 정식 버전 조회                      | 새 버전과 **자세히**, **업데이트 설치**가 표시됩니다. 사용자가 설치를 선택하기 전까지 현재 버전을 사용합니다. |
| 오프라인·매니페스트 누락·지원 아키텍처 없음 | 오류가 표시되고 조회를 다시 시도할 수 있습니다.                                                               |
| 다운로드 실패·서명 불일치·설치 권한 오류    | 오류가 표시됩니다. 작업 잠금이 풀리고 설치를 다시 시도할 수 있습니다.                                         |
| 대기·실행 중인 작업이 있음                  | 작업을 끝낸 뒤 설치하라는 안내가 표시됩니다.                                                                  |
| 설치 중 창 닫기·`Cmd+Q`                     | 설치가 계속됩니다. 완료 후 새 앱이 창을 표시합니다.                                                           |
| 로그인 자동 시작 후 설치                    | 새 앱이 창과 Dock 아이콘을 표시합니다.                                                                        |
| 설치 성공                                   | 기존 sidecar와 소켓을 정리합니다. 새 앱 프로세스와 sidecar가 각각 하나만 실행되고 데이터와 설정이 유지됩니다. |
| 재실행 후                                   | 새 버전이 표시됩니다. VM·컨테이너가 유지되고 메뉴바와 다음 로그인 시 자동 시작이 동작합니다.                  |

설치가 성공했는데 LaunchServices 재실행에 실패하면 Finder에서 설치된 Overseer를 직접 실행합니다.
