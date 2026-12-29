# 작업 API

비동기 변경 라우트는 `202 Accepted`로 `{ operation }`을 반환합니다. `operation.id`로 현재 상태와 진행 출력을 조회합니다. 실행 단계와 저장 범위는 [비동기 작업](../operations.md), Tauri 경로는 [API 전송](../transport.md)을 참고하십시오.

| 요청                             | 응답                                                             |
| -------------------------------- | ---------------------------------------------------------------- |
| `GET /api/operations`            | 최근 작업부터 정렬한 `operations`와 `pagination`                 |
| `GET /api/operations/:id`        | 상태·단계·출력·오류를 포함한 `{ operation }`                     |
| `DELETE /api/operations/:id`     | 대기 작업을 취소한 뒤 `200`과 `cancelled` 상태의 `{ operation }` |
| `POST /api/operations/:id/retry` | 저장된 요청을 다시 검증한 뒤 `202 Accepted`와 새 `{ operation }` |

목록의 `pagination`은 `page`, `pageSize`, `total`, `totalPages`를 반환합니다. 요청 페이지가 마지막 페이지보다 크면 마지막 페이지를 반환합니다. [작업 라우트](../../../src/server/app/routes/operation-routes.ts) · [공유 작업 계약](../../../src/shared/contracts.ts)

| 쿼리       | 값                                                                                                            |
| ---------- | ------------------------------------------------------------------------------------------------------------- |
| `page`     | 양의 정수. 기본값 `1`                                                                                         |
| `pageSize` | `1`~`100` 사이 정수. 기본값 `50`                                                                              |
| `query`    | 최대 100자. 작업 이름, 종류, 대상 이름, 단계와 오류 메시지 검색                                               |
| `status`   | `queued`, `running`, `succeeded`, `failed`, `cancelled`                                                       |
| `resource` | `compose`, `container`, `dockerPlugin`, `image`, `imageRepository`, `network`, `runtime`, `startup`, `volume` |
| `category` | `lima` 또는 `docker-cli`                                                                                      |

`category=lima`는 VM 생명주기와 자원 변경, `category=docker-cli`는 Docker 리소스 명령과 context 연결 작업을 찾습니다. 도구 설치, Compose 등록, 저장소 동기화, daemon 설정처럼 분류가 없는 작업은 `category`를 생략한 전체 목록에서 조회합니다. [작업 분류](../../../src/shared/operation-categories.ts)

존재하지 않는 작업은 `404 operation_not_found`입니다. 취소는 `queued`에서만 가능하며 그 외 상태는 `409 operation_not_queued`를 반환합니다. 재시도는 저장된 원래 요청이 있는 실패 작업에서만 가능합니다. 다른 상태는 `409 operation_not_failed`, 재시도 요청이 저장되지 않은 실패 작업은 `409 operation_not_retryable`을 반환합니다. 원래 라우트가 재시도 요청을 거부하면 해당 오류 응답을 전달합니다. [API 테스트](../../../tests/api.test.ts) · [큐 테스트](../../../tests/operations.test.ts)
