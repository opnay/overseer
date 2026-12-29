# Compose 관리

**도커 > Compose**(`/compose`)에는 활성 Docker Engine이 보고한 Compose 프로젝트와 Overseer에 등록한 프로젝트가 표시됩니다. 프로젝트 상세(`/compose/:name`)에서 개요, 서비스, 구성, 로그를 확인합니다. Docker Compose 플러그인이 필요합니다. [CLI 도구](tools.md)

## 직접 작성

**직접 작성**의 **폼** 탭에서 프로젝트 이름과 여러 서비스를 구성합니다. 서비스별로 이미지·태그, 명령 인수, 포트, 환경 변수, named volume, 네트워크와 재시작 정책을 지정합니다. 호스트 포트를 비우면 Docker가 배정합니다. 지정 여부와 관계없이 폼에서 생성하는 포트는 `127.0.0.1`에 게시합니다. 폼은 이미지 기반 서비스용이며 build context, bind mount, privileged, device, host network 설정을 생성하지 않습니다.

**YAML로 작성** 탭에서는 폼에서 생성한 `compose.yaml`을 확인하고 편집하거나 직접 작성할 수 있습니다. 저장 시 선택한 탭의 입력을 사용합니다. 직접 작성한 YAML은 최대 1 MiB입니다. 서버는 Docker Compose의 JSON config 출력으로 구성을 검증하고 입력과 YAML을 SQLite의 `builder_compose_projects` 테이블에 저장합니다. 프로젝트 이름은 등록 후 고정되며 구성 편집은 config hash로 오래된 요청을 감지합니다.

## URL로 등록과 업데이트

**URL로 등록**은 인증 없이 열리는 공개 HTTPS의 원본 Compose 파일을 받습니다. 각 리다이렉트 대상에도 HTTPS와 DNS 검사를 적용해 loopback, 사설, link-local 주소를 거부합니다. HTTP 요청당 제한 시간은 15초이며 리다이렉트는 최대 3회, 파일은 최대 1 MiB입니다. 가져온 파일은 Docker Compose의 JSON config 출력으로 검증합니다.

**업데이트 확인**은 ETag와 Last-Modified를 사용한 조건부 요청과 콘텐츠 해시로 변경 여부를 확인합니다. 검증된 변경본은 대기 버전으로 저장합니다. **업데이트 적용**은 현재 파일을 대기 버전으로 교체하는 작업입니다. 실행 중인 서비스에 변경을 적용하려면 이후 **Compose 적용**을 실행합니다. 파일에 서비스의 `build` 설정이 있으면 등록과 업데이트는 가능하지만, URL에서 가져온 파일에 로컬 빌드 소스가 없으므로 **Compose 적용**은 실패합니다.

## 실행 파일과 데이터

기본 데이터 디렉터리는 `~/Library/Application Support/Overseer`입니다. SQLite 파일 `overseer.sqlite`에는 등록 정보와 YAML을 저장하며, URL 프로젝트에는 원본 URL, 현재·대기 본문, ETag, Last-Modified, 콘텐츠 해시, 확인 결과도 저장합니다. 데이터 디렉터리는 `OVERSEER_DATA_DIR`, SQLite 경로는 `OVERSEER_DATABASE_PATH`로 바꿀 수 있습니다.

Overseer에서 등록한 프로젝트는 데이터 디렉터리의 `compose/<project>/compose.yaml`을 macOS Docker CLI로 실행합니다. 예를 들어 URL 또는 직접 작성한 YAML의 상대 bind mount `./data`는 그 파일 옆의 macOS 디렉터리를 가리킵니다. macOS의 쓰기 가능 경로를 컨테이너에 마운트하는 구성은 신뢰하는 파일에서만 사용하세요. 외부 CLI로 실행한 프로젝트는 Docker가 보고한 이름과 구성 파일로 작업합니다. [Docker context와 홈 공유](engine-and-context.md)

## 실행, 내리기와 삭제

- 등록은 구성만 저장합니다. **Compose 적용**은 프로젝트를 백그라운드에서 실행합니다. 실행한 프로젝트는 화면에서 중지하거나 재시작할 수 있습니다.
- **Compose Down**은 프로젝트의 컨테이너와 Compose가 만든 네트워크를 제거합니다. 등록 정보, 구성 파일, named volume과 이미지는 유지됩니다.
- Docker가 프로젝트를 계속 보고하는 동안에는 직접 작성한 구성을 편집하거나 Overseer 등록을 삭제하려면 먼저 프로젝트를 내려야 합니다. 중지 상태에도 이 조건이 적용됩니다.
- **Compose 삭제**는 등록 정보와 로컬 프로젝트 디렉터리를 삭제합니다. 그 디렉터리 안의 상대 bind mount 데이터도 삭제 대상입니다. Docker의 named volume과 이미지는 유지됩니다.

등록, 편집, 업데이트, 실행과 삭제 결과는 [작업 기록](../app/operation-history.md)에서 확인합니다. 요청 경로는 [Docker API](../backend/api/docker.md)를 참고하세요.
