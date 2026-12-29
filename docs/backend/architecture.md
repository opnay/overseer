# 백엔드 구조

Overseer 백엔드는 하나의 프로세스에서 동작하는 도메인 모듈형 모놀리스입니다. `createApi()`가 Hono 라우트, 로컬 요청 검사와 오류 처리를 조립합니다. `createPersistentApi()`는 Lima 어댑터, SQLite 저장소와 작업 큐를 연결합니다. [API 조립](../../src/server/app/api.ts) · [서버 구조 결정](../decisions/0007-server-modular-monolith.md)

| 경계             | 책임                                                                                                      |
| ---------------- | --------------------------------------------------------------------------------------------------------- |
| `app`            | Hono 라우트 등록, 요청 검증, 작업 접수, 응답 매핑과 시작 시 마이그레이션                                  |
| `application`    | Dashboard, Docker Engine, 인스턴스, Compose, 컨테이너, 이미지, 볼륨, 네트워크, 빌드의 컨트롤러 인터페이스 |
| `modules`        | 각 도메인의 정책·검증·서비스·저장 구현. 작업 이력, 시작 준비, CLI 도구와 이미지 저장소도 여기에 속함      |
| `infrastructure` | Lima 런타임, 호스트 명령 실행, Node.js·Bun SQLite와 데스크톱 요청 전달                                    |
| `core`           | 공통 오류, 입력 검증과 JSON Lines 파싱                                                                    |

Hono의 리소스 라우트는 [컨트롤러 인터페이스](../../src/server/application/overseer-controller.ts)를 호출합니다. [LimaDockerRuntime](../../src/server/infrastructure/lima/lima-docker-runtime.ts)은 이 인터페이스를 구현하고 VM과 Docker Engine 생명주기를 조정합니다. Compose·컨테이너·이미지·볼륨·네트워크 작업은 도메인 서비스에 위임하며, 서비스에 활성 Engine의 Unix socket을 사용하는 Docker 명령 실행기를 넘깁니다. 시작 준비, CLI 도구와 이미지 저장소 라우트는 각각 모듈의 컨트롤러를 직접 사용합니다.

요청·응답 타입은 [공유 계약](../../src/shared/contracts.ts)과 해당 `src/shared` 모듈에 있습니다. 읽기 요청은 서비스 결과를 반환하고, 비동기 작업 라우트는 큐에 등록한 스냅샷을 먼저 반환합니다. `GET /api/health`는 API 응답 가능 여부를, `GET /api/dashboard`는 현재 런타임과 리소스 상태를 제공합니다. `GET /api/menu-bar`는 필수 도구와 런타임 상태에 따라 시작 준비 여부와 메뉴바에 필요한 리소스를 제공합니다. [전송 방식](transport.md) · [비동기 작업](operations.md)

서버 실행 진입점은 `src/server/start.ts`, `dev.ts`, `desktop-sidecar.ts`입니다. `core`는 상위 서버 경계에 의존할 수 없고, `application`은 `app`과 `infrastructure`에, `modules`는 `app`과 `application`에 의존할 수 없습니다. 모듈 외부에서 모듈 기능을 사용하려면 해당 모듈의 `index.ts`를 통해 접근합니다. [서버 구조 테스트](../../tests/server-architecture.test.ts) · [API 계약 테스트](../../tests/api.test.ts)
