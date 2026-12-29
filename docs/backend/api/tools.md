# 호스트 도구 API

조회 요청은 호스트 도구 상태를 읽습니다. 설치·업데이트 확인·업데이트는 서버가 구성한 Homebrew 명령과 허용된 formula로 제한하며 비동기 작업으로 실행합니다. Homebrew 설치는 관리자 인증이 필요한 터미널 단계입니다. [첫 실행](../../app/first-run.md) · [작업 API](operations.md)

## 시작 준비

| 요청                                          | 동작                                                                                        |
| --------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `GET /api/startup`                            | Homebrew·Docker CLI·Compose·Lima 설치 상태 조회                                             |
| `POST /api/startup/prerequisites/:id/install` | `docker`, `docker-with-compose`, `compose`, `lima` 설치 작업 접수                           |
| `GET /api/startup/updates`                    | Docker CLI·Compose·Lima의 현재 버전과 마지막 확인 결과, 관리 방식 조회                      |
| `POST /api/startup/updates/check`             | Homebrew 저장소 갱신과 업데이트 확인 작업 접수                                              |
| `POST /api/startup/prerequisites/:id/update`  | `docker`, `compose`, `lima` 중 Homebrew 관리가 확인되고 업데이트할 수 있는 항목의 작업 접수 |

자동 설치 여부는 시작 준비 상태의 `automaticInstall`에서 확인합니다. `homebrew`는 수동 설치 안내 항목이며, 설치 요청은 `409 startup_manual_install_required`를 반환합니다. 이미 설치된 항목의 설치 요청 역시 `409`입니다. [시작 준비 라우트](../../../src/server/app/routes/startup-routes.ts) · [도구 설치와 업데이트 테스트](../../../tests/startup.test.ts)

## CLI 도구

| 요청                                          | 동작                                                                                                   |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `GET /api/docker-cli/plugins`                 | Docker CLI·Compose·Buildx·Lima의 실제 실행 경로, 현재 버전, 관리 출처와 마지막 업데이트 확인 결과 조회 |
| `POST /api/docker-cli/plugins/updates/check`  | Homebrew 저장소 갱신과 도구별 배포 버전 확인 작업 접수                                                 |
| `POST /api/docker-cli/plugins/:id/update`     | `docker`, `compose`, `buildx`, `lima` 중 개별 도구의 업데이트 작업 접수                                |
| `POST /api/docker-cli/plugins/buildx/install` | Buildx 설치·플러그인 연결·실행 검증 작업 접수                                                          |

도구 목록은 Engine이 중지된 상태에서도 읽을 수 있습니다. 각 도구의 실제 실행 파일이 Homebrew 관리 경로에 있으며 더 새 버전이 확인된 경우 업데이트를 진행합니다. 출처가 외부이거나 확인되지 않으면 자동 업데이트를 제한하고 사유를 제공합니다. 설치·업데이트 요청은 Docker CLI와 관련 호스트 도구를 대상으로 하며 Lima VM과 컨테이너 재생성은 [런타임 API](runtime.md)의 별도 작업입니다. [CLI 도구 라우트](../../../src/server/app/routes/docker-plugin-routes.ts) · [실행 경로·업데이트 테스트](../../../tests/docker-cli-plugins.test.ts) · [Buildx 사용 범위](../../docker-cli/buildx.md)
