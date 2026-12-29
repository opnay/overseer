# API 전송

브라우저와 macOS 앱은 같은 Hono API에 요청을 보냅니다. 경로의 `/api` 접두사는 HTTP 서버에서 붙습니다. [API 조립](../../src/server/app/api.ts) · [클라이언트 요청 구현](../../src/client/shared/api/api-request.ts)

| 환경     | 전달 경로                                                   | 상태 조회 예시                |
| -------- | ----------------------------------------------------------- | ----------------------------- |
| 브라우저 | `fetch` → Vite 개발 서버 또는 독립 HTTP 서버 → Hono         | `GET /api/dashboard`          |
| macOS 앱 | Tauri `api_request` → `overseer-server`의 표준입출력 → Hono | `path`가 `/dashboard`인 `GET` |

## HTTP

개발 서버와 독립 서버는 `127.0.0.1`에 바인딩합니다. 독립 서버는 `PORT`로 포트를 지정할 수 있으며 기본값 `0`은 비어 있는 포트를 할당합니다. 브라우저는 화면과 같은 출처의 `/api/...`를 호출합니다. 미들웨어는 로컬 `Host`만 허용합니다. `GET`, `HEAD`, `OPTIONS` 외 요청에 `Origin`이 있으면 로컬 주소인지 확인합니다. 허용 범위 밖의 요청은 `403`을 반환합니다. [Vite 설정](../../vite.config.ts) · [개발 서버](../../src/server/dev.ts) · [독립 서버](../../src/server/start.ts) · [로컬 요청 검사](../../src/server/app/security.ts)

## Tauri

Tauri가 실행한 sidecar가 `{"ready":true}`를 보내면 요청을 처리할 수 있습니다. Rust는 `id`, `method`, `path`, 선택적인 문자열 `body`를 JSON 한 줄로 보내고, sidecar는 같은 `id`의 `status`와 문자열 `body`를 한 줄로 돌려줍니다. Rust는 요청을 순차 처리하고 응답 ID를 확인한 뒤 상태 코드와 본문을 WebView에 반환합니다. sidecar가 내부에서 로컬 Hono `Request`를 만들며 독립 HTTP 포트 없이 동작합니다. [Rust 브리지](../../src-tauri/src/sidecar.rs) · [sidecar 진입점](../../src/server/desktop-sidecar.ts) · [요청 변환](../../src/server/infrastructure/desktop-api.ts)

## 응답과 취소

- 리소스 조회는 JSON을 반환합니다. 비동기 명령의 `202 Accepted`와 `{ operation }`은 큐 접수를 뜻합니다. 완료 상태는 [작업 API](api/operations.md)에서 조회합니다.
- Hono가 처리하는 예상 오류는 해당 상태 코드와 `{ error: { code, message } }`를 반환합니다. 처리 도중 발생한 예기치 않은 오류는 `500 internal_error`, sidecar가 요청을 전달하지 못하면 `500 desktop_bridge_error`를 반환합니다. Rust 프로세스·전송 오류는 Tauri 명령 오류로 전달됩니다. 클라이언트는 API의 JSON 오류를 `ApiRequestError`로 변환합니다. [Hono 오류 처리](../../src/server/app/api.ts) · [sidecar 오류 처리](../../src/server/desktop-sidecar.ts)
- 브라우저는 `AbortSignal`을 `fetch`에 전달합니다. Tauri에서는 `AbortSignal`이 WebView의 응답 대기만 끝내므로 이미 호출한 sidecar 요청은 계속 처리될 수 있습니다. 접수된 작업은 `DELETE /api/operations/:id`로 대기 중에만 취소할 수 있습니다. [클라이언트 취소 테스트](../../tests/api-request.test.ts) · [sidecar 전달 테스트](../../tests/desktop-api.test.ts) · [API 계약 테스트](../../tests/api.test.ts)

리소스 입력과 명령의 범위는 [Docker API](api/docker.md), [런타임 API](api/runtime.md), [도구 API](api/tools.md)를 참고하십시오.
