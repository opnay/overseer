# 비동기 작업

Docker 리소스와 VM 변경, 도구 설치·업데이트 등은 작업 큐에서 실행합니다. 요청 검증을 통과한 작업은 SQLite에 대기 상태와 ID를 기록한 뒤 `202 Accepted`와 `{ operation }`을 반환합니다. 요청이 거부되면 API 오류가 반환되고, 접수 이후 실행이 실패하면 해당 작업의 `error`에 오류가 남습니다. [API 조립](../../src/server/app/api.ts) · [작업 큐](../../src/server/modules/operations/operations.ts)

```text
API 요청 검증 → queued → running → succeeded 또는 failed
                 └─ 취소 요청 → cancelled
```

큐는 서로 다른 리소스의 작업을 최대 3개까지 실행합니다. 잠금 키가 같은 작업은 앞선 작업이 끝날 때까지 대기합니다. VM 상태 변경처럼 배타적인 작업은 실행 중인 작업이 끝난 뒤 단독으로 실행되며, 큐가 배타적인 작업에 도달하면 그 뒤의 작업도 기다립니다. [동시 실행·취소 테스트](../../tests/operations.test.ts)

## 상태와 출력

작업 목록 API는 큐와 저장소에서 작업 스냅샷을 읽습니다. 검색과 상태·리소스·분류 필터를 적용한 뒤 페이지와 전체 건수를 반환합니다. [조회 계약](api/operations.md) · [앱의 작업 기록](../app/operation-history.md)

작업에 수집된 출력, 상태와 재시도용 요청은 호스트 SQLite의 `operation_history`에 저장됩니다. 기본 경로는 `~/Library/Application Support/Overseer/overseer.sqlite`이며 `OVERSEER_DATA_DIR`과 `OVERSEER_DATABASE_PATH`로 바꿀 수 있습니다. 출력은 단계가 바뀌거나 작업이 끝날 때 저장되므로 갑작스러운 종료 직전의 출력 일부는 기록에 없을 수 있습니다. [작업 이력 저장소](../../src/server/modules/operations/operation-history.ts)

명령 출력을 수집하는 작업은 실행 명령을 표시용으로 변환한 뒤 출력을 이어 붙입니다. 명령 표시는 환경 변수 값, 민감 옵션, URL 인증 정보와 인라인 스크립트를 가립니다. 표준입력은 기록하지 않습니다. [프로세스 실행기](../../src/server/infrastructure/process.ts) · [표시용 명령 처리](../../src/server/infrastructure/command-display.ts) · [출력 이력 테스트](../../tests/operations.test.ts)

## 취소와 재시도

- 대기 중인 작업에 취소가 접수되면 큐에서 제거하고 `cancelled`로 기록합니다. 실행을 시작한 작업의 취소 요청에는 `409 operation_not_queued`를 반환합니다.
- 서버가 다시 시작되면 이전에 `queued`나 `running`이던 작업은 `failed`와 `operation_interrupted`로 기록합니다. 해당 명령의 실제 적용 결과는 작업 대상에서 확인할 수 있습니다.
- 실패 기록에 원래 요청이 저장되어 있으면 재시도할 수 있습니다. 서버는 저장된 메서드·경로·본문을 원래 라우트로 보내 현재 상태에서 다시 검증합니다. 접수에 성공하면 새 ID를 발급하고 `retriedFromId`에 원래 ID를 남깁니다. 재시도 대상 여부는 `retryable`로 확인합니다. [작업 API](api/operations.md) · [재시도 라우트](../../src/server/app/routes/operation-routes.ts) · [재시도·복구 테스트](../../tests/operations.test.ts)
