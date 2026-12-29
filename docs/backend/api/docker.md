# Docker 리소스 API

경로는 브라우저 HTTP 기준입니다. Tauri 경로와 오류 형식은 [API 전송](../transport.md)을, `202 Accepted` 이후 상태 조회는 [작업 API](operations.md)를 참고하십시오.

## 컨테이너

| 요청                                       | 동작                                                     |
| ------------------------------------------ | -------------------------------------------------------- |
| `GET /api/containers`                      | 활성 Engine의 컨테이너 목록                              |
| `POST /api/containers`                     | 이미지와 컨테이너 설정으로 실행 작업 접수                |
| `GET /api/containers/:id`                  | 상세 설정, 수정 가능 범위와 config hash 조회             |
| `GET /api/containers/:id/inspect`          | 전체 Docker inspect JSON과 Health Check 이력 조회        |
| `GET /api/containers/:id/logs`             | 컨테이너 로그 조회                                       |
| `GET /api/containers/:id/terminal`         | 사용 가능한 셸과 터미널에서 실행할 접속 명령 조회        |
| `PATCH /api/containers/:id`                | 기존 `expectedConfigHash`와 새 `spec`으로 수정 작업 접수 |
| `POST /api/containers/:id/actions/:action` | `start`, `stop`, `restart` 작업 접수                     |
| `DELETE /api/containers/:id`               | 컨테이너 삭제 작업 접수                                  |

생성·편집 입력은 복수 포트, 환경 변수, 명령 인수, named volume, 네트워크, 재시작 정책, CPU·메모리, hostname과 label을 지원합니다. 지정하거나 자동 배정하는 호스트 포트는 `127.0.0.1`에 게시합니다. 연결에 사용할 마운트는 named volume으로 제한합니다. 상세의 bind mount는 기존 호스트 소스 경로와 액세스 모드를 표시하며 편집할 수 없습니다. 생성·편집 입력 범위는 privileged, device, host network를 제외합니다. [라우트](../../../src/server/app/routes/container-routes.ts) · [입력 검증](../../../src/server/modules/containers/container-spec.ts)

이름·재시작 정책·CPU·메모리는 Docker에서 직접 수정합니다. 다른 설정으로 컨테이너를 교체하는 작업은 Overseer가 만든 컨테이너에 한해 지원합니다. 새 컨테이너 생성 또는 시작이 실패하면 임시 보관한 컨테이너의 이름과 실행 상태 복구를 시도합니다. 컨테이너 삭제를 실행하기 전 UI에서 확인합니다. [컨테이너 서비스](../../../src/server/modules/containers/docker-container-service.ts) · [컨테이너 화면](../../../src/client/pages/containers/ui/ContainersPage.tsx) · [런타임 테스트](../../../tests/runtime.test.ts)

## 이미지

| 요청                           | 동작                                                                  |
| ------------------------------ | --------------------------------------------------------------------- |
| `GET /api/images`              | 로컬 이미지 목록                                                      |
| `GET /api/images/:id`          | 이미지 설정과 전체 Docker inspect JSON 조회                           |
| `GET /api/images/:id/history`  | 이미지 레이어 이력 조회                                               |
| `GET /api/images/:id/tags`     | 지원하는 Docker Hub 저장소의 태그 조회. `page`로 페이지 지정          |
| `POST /api/images/pull`        | `image` 참조를 받을 작업 접수                                         |
| `POST /api/images/tags/remove` | 이미지 `id`와 `reference`가 여전히 일치하는지 확인하고 단일 태그 제거 |
| `DELETE /api/images/:id`       | 컨테이너 사용 여부를 확인한 뒤 모든 태그와 이미지 삭제                |

UI는 태그 제거와 이미지 ID 전체 삭제를 별도 확인 작업으로 제공합니다. [라우트](../../../src/server/app/routes/image-routes.ts) · [이미지 서비스](../../../src/server/modules/images/docker-image-service.ts) · [이미지 화면](../../../src/client/pages/images/ui/ImagesPage.tsx) · [이미지 테스트](../../../tests/images.test.ts)

## 이미지 저장소

| 요청                                                   | 동작                                                                              |
| ------------------------------------------------------ | --------------------------------------------------------------------------------- |
| `GET /api/image-repositories`                          | 등록한 저장소 목록                                                                |
| `POST /api/image-repositories`                         | `repository`를 등록하고 `201` 반환                                                |
| `GET /api/image-repositories/:id`                      | 등록한 저장소 상세 조회                                                           |
| `GET /api/image-repositories/:id/metadata`             | 저장소 메타데이터 조회                                                            |
| `GET /api/image-repositories/:id/tags`                 | 태그 조회. `page`, `sort`, `filter[tag]`, `filter[digest]`, `filter[search]` 지원 |
| `PATCH /api/image-repositories/:id/tags/:tag/favorite` | `favorite`의 불리언 값으로 즐겨찾기 변경                                          |
| `POST /api/image-repositories/:id/sync`                | 원격 저장소 동기화 작업 접수                                                      |
| `DELETE /api/image-repositories/:id`                   | 저장소 등록 해제                                                                  |

태그 조회에서 digest 인덱스를 준비 중이면 `202`와 `{ tags }`를 반환합니다. 인덱스 상태는 `tags.digestIndex`에서 확인합니다. [라우트](../../../src/server/app/routes/image-repository-routes.ts) · [저장소 테스트](../../../tests/image-repositories.test.ts)

## 볼륨과 네트워크

| 요청                         | 동작                                                               |
| ---------------------------- | ------------------------------------------------------------------ |
| `GET /api/volumes`           | 볼륨 목록                                                          |
| `GET /api/volumes/:name`     | 볼륨 설정과 전체 Docker inspect JSON 조회                          |
| `POST /api/volumes`          | `name`으로 볼륨 생성 작업 접수                                     |
| `DELETE /api/volumes/:name`  | 볼륨 삭제 작업 접수                                                |
| `GET /api/networks`          | 네트워크 목록                                                      |
| `GET /api/networks/:name`    | 네트워크·IPAM·연결 컨테이너와 전체 Docker inspect JSON 조회        |
| `POST /api/networks`         | `name`으로 네트워크 생성 작업 접수                                 |
| `DELETE /api/networks/:name` | 네트워크 삭제 작업 접수. Docker 기본 네트워크는 삭제 대상에서 제외 |

[볼륨 라우트](../../../src/server/app/routes/volume-routes.ts) · [네트워크 라우트](../../../src/server/app/routes/network-routes.ts) · [API 테스트](../../../tests/api.test.ts)

## Compose

| 요청                                               | 동작                                                   |
| -------------------------------------------------- | ------------------------------------------------------ |
| `GET /api/compose/projects`                        | Docker에서 발견한 프로젝트와 등록 프로젝트의 목록      |
| `GET /api/compose/projects/:name`                  | 프로젝트 설정과 서비스 상태 조회                       |
| `GET /api/compose/projects/:name/logs`             | 프로젝트 로그 조회                                     |
| `POST /api/compose/projects/:name/actions/:action` | `up`, `stop`, `restart`, `down` 작업 접수              |
| `POST /api/compose/builder`                        | 폼 또는 직접 작성한 YAML 등록 작업 접수                |
| `GET /api/compose/projects/:name/builder`          | 저장된 입력, YAML과 config hash 조회                   |
| `PATCH /api/compose/projects/:name/builder`        | `expectedConfigHash`와 새 입력으로 구성 수정 작업 접수 |
| `DELETE /api/compose/projects/:name/builder`       | 등록 정보와 로컬 프로젝트 디렉터리 삭제 작업 접수      |
| `POST /api/compose/remote`                         | `url`과 선택적인 `name`으로 URL 등록 작업 접수         |
| `POST /api/compose/projects/:name/remote/check`    | 조건부 HTTP 요청과 content hash로 변경 확인 작업 접수  |
| `POST /api/compose/projects/:name/remote/update`   | 변경된 파일을 현재 파일로 승격하는 작업 접수           |
| `DELETE /api/compose/projects/:name/remote`        | 등록 정보와 로컬 프로젝트 디렉터리 삭제 작업 접수      |

**두 DELETE 요청 모두 프로젝트 디렉터리 안의 데이터까지 삭제합니다.** 상대 경로로 연결한 `./data` 같은 디렉터리도 삭제됩니다. Docker의 named volume과 이미지는 유지됩니다.

폼 등록은 `mode: "form"`과 `spec`, 직접 작성한 YAML은 `mode: "yaml"`, `name`, `yaml`을 받습니다. 폼은 이미지 기반 서비스와 named volume을 지원하고 호스트 포트를 `127.0.0.1`에 게시합니다. YAML 등록은 1MiB 이하의 Compose 파일을 받습니다. 등록과 URL 업데이트 적용은 구성 파일을 저장하며, 실행은 별도의 `up` 작업으로 요청합니다. 이미 리소스가 올라간 프로젝트는 `down` 이후 폼·YAML 구성을 수정하거나 프로젝트를 삭제할 수 있습니다. [Compose 라우트](../../../src/server/app/routes/compose-routes.ts) · [등록 테스트](../../../tests/compose-builder.test.ts)

URL 등록에는 인증 정보가 없는 공개 HTTPS만 허용합니다. 리다이렉트마다 공개 주소인지 확인하고 각 요청의 제한 시간은 15초, 리다이렉트는 최대 3회, 응답은 최대 1MiB입니다. URL 파일에 `build.context`가 있으면 등록과 업데이트 확인을 할 수 있으며, 로컬 소스가 필요한 `up`은 실패합니다. [URL 등록 구현](../../../src/server/modules/compose/remote-compose.ts) · [URL 등록 테스트](../../../tests/remote-compose.test.ts)

작업은 Docker 또는 등록 프로젝트가 보고한 이름과 구성 파일을 사용합니다. `down`은 해당 프로젝트의 named volume과 구성 파일을 보존합니다. 등록 프로젝트의 구성 파일은 macOS에 저장하고, 상대 bind mount는 구성 파일의 로컬 경로를 기준으로 해석합니다. [Compose 서비스](../../../src/server/modules/compose/compose-project-service.ts) · [Compose 실행 범위](../../docker-cli/compose.md)

## 빌드 이력과 캐시

| 요청                          | 동작                                                                                         |
| ----------------------------- | -------------------------------------------------------------------------------------------- |
| `GET /api/builds`             | 기본 빌더의 빌드 이력. `instance`, `page`, `pageSize`, `filter[name]`, `filter[status]` 지원 |
| `GET /api/builds/:id`         | 빌드 입력, 실행 시간과 결과 조회                                                             |
| `GET /api/builds/:id/logs`    | BuildKit에 보관된 로그 조회                                                                  |
| `GET /api/builds/:id/steps`   | 빌드 단계와 부분 결과 상태 조회                                                              |
| `GET /api/builds/:id/related` | 기록된 입력 조건과 일치하는 이전 빌드 조회                                                   |
| `GET /api/build-cache`        | 활성 Engine의 기본 빌더 캐시 조회                                                            |

캐시와 빌드 상세에는 `instance` 쿼리가 필요합니다. 캐시는 선택한 Engine의 Unix socket에서 `GET /system/df?type=build-cache`를 읽습니다. 이 API는 빌드를 실행하거나 Engine과 빌더를 시작하지 않습니다. 기록 보존·잘림과 기본 빌더의 범위는 [Buildx 이력·캐시](../../docker-cli/buildx.md)를 참고하십시오. [빌드 라우트](../../../src/server/app/routes/build-routes.ts) · [캐시 테스트](../../../tests/build-cache.test.ts) · [이력 테스트](../../../tests/build-history.test.ts)
