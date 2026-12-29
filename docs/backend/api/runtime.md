# 런타임 API

HTTP 경로에는 `/api`를 붙입니다. 변경 요청이 큐에 접수되면 `202 Accepted`와 `{ operation }`을 반환합니다. 인스턴스 선택 순서, Docker context와 저장 범위는 [Lima 런타임](../lima-runtime.md)을 참고하십시오. [런타임 라우트](../../../src/server/app/routes/runtime-routes.ts) · [작업 API](operations.md)

## 인스턴스

| 요청                                           | 동작                                                                                  |
| ---------------------------------------------- | ------------------------------------------------------------------------------------- |
| `GET /api/runtime/configuration`               | 실제 VM 설정 또는 기본값, 드라이버 가용성과 Docker CLI 연결 상태 조회                 |
| `GET /api/runtime/instances`                   | 로컬 Lima 인스턴스와 관리·호환·준비·선택 상태 조회. 응답 가능한 VM은 컨테이너 수 포함 |
| `POST /api/runtime/instances`                  | `name`과 `configuration`으로 관리 인스턴스 생성 작업 접수                             |
| `PATCH /api/runtime/instances/:name`           | 관리 인스턴스의 CPU·메모리·디스크 수정 작업 접수                                      |
| `DELETE /api/runtime/instances/:name`          | `confirmation`이 해당 이름과 일치하면 관리 인스턴스 삭제 작업 접수                    |
| `POST /api/runtime/instances/:name/select`     | 준비된 인스턴스를 활성 Engine으로 선택하는 작업 접수                                  |
| `POST /api/runtime/instances/:name/prepare`    | 쓰기 가능한 홈 공유 준비 작업 접수. 활성 인스턴스이면 Docker context도 연결           |
| `POST /api/runtime/instances/:name/start`      | 경로에 지정한 Lima 인스턴스 시작 작업 접수                                            |
| `POST /api/runtime/instances/:name/stop`       | 경로에 지정한 Lima 인스턴스 중지 작업 접수                                            |
| `POST /api/runtime/instances/:name/force-stop` | 경로에 지정한 Lima 인스턴스 강제 중지 작업 접수                                       |

생성의 `configuration`은 `provider`에 `lima`, `vmType`에 `vz` 또는 `qemu`, 그리고 `cpus`, `memoryGiB`, `diskGiB`를 받습니다. 자원 수정의 `configuration`에는 CPU·메모리·디스크만 들어갑니다. CPU와 메모리는 1 이상, 디스크는 10 이상인 정수이며 기존 디스크의 축소는 거부합니다. [입력 검증](../../../src/server/modules/instances/runtime-configuration.ts) · [VM 관리 테스트](../../../tests/runtime.test.ts)

## 활성 VM

| 요청                              | 동작                                                                                  |
| --------------------------------- | ------------------------------------------------------------------------------------- |
| `POST /api/runtime/start`         | 기존 VM 시작 또는 현재 대상 이름의 새 VM 생성. 생성에는 선택적인 `configuration` 사용 |
| `POST /api/runtime/cli/connect`   | 활성 VM의 쓰기 가능한 홈 공유와 `overseer` Docker context 연결 작업 접수              |
| `POST /api/runtime/stop`          | 활성 VM 중지 작업 접수                                                                |
| `POST /api/runtime/restart`       | 활성 VM을 중지하고 같은 VM을 다시 시작하는 작업 접수                                  |
| `POST /api/runtime/force-restart` | 활성 VM을 강제로 중지하고 같은 VM을 다시 시작하는 작업 접수                           |
| `POST /api/runtime/recreate`      | `confirmation` 값 `overseer`와 `configuration`으로 활성 관리 VM 재생성 작업 접수      |

재생성은 선택한 VM을 먼저 삭제한 뒤 같은 이름으로 새 VM을 만듭니다. 시작과 재시작은 기존 디스크와 VM 설정을 사용합니다. [런타임 구현](../../../src/server/infrastructure/lima/lima-docker-runtime.ts) · [상태 변경 테스트](../../../tests/runtime.test.ts)

## Docker daemon

| 요청                                               | 동작                                                              |
| -------------------------------------------------- | ----------------------------------------------------------------- |
| `GET /api/runtime/engine/configuration`            | rootless Docker daemon 설정과 변경 가능 여부 조회                 |
| `PATCH /api/runtime/engine/configuration`          | daemon 설정 검증·적용 작업 접수. 적용 실패 시 이전 파일 복구 시도 |
| `PATCH /api/runtime/engine/configuration/:section` | 최신 daemon 설정에 선택 섹션의 변경을 병합하는 작업 접수          |

섹션은 `advanced`, `logging`, `network`, `proxy`, `registry`, `stability`, `transfer`입니다. 변경 작업은 실행 중인 활성 VM을 대상으로 하며 Docker daemon을 다시 시작합니다. [daemon 계약](../../../src/shared/contracts.ts) · [검증과 병합](../../../src/server/modules/engine/docker-daemon-configuration.ts) · [daemon 테스트](../../../tests/docker-daemon-configuration.test.ts)
