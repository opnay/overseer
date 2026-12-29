# Overseer 문서

[macOS에서 처음 실행하기](app/first-run.md) · [소스에서 실행하고 검증하기](app/local-development.md)

## 주제별 문서

| 주제       | 다루는 내용                                        | 시작할 문서                                                                                                                                                                                       |
| ---------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 앱         | macOS 제품의 설치, 사용, 실행과 배포               | [데스크톱 생명주기](app/desktop-lifecycle.md), [앱 업데이트](app/app-updates.md), [작업 기록](app/operation-history.md), [정식 릴리즈](app/release-process.md)                                    |
| 프론트엔드 | React 화면 조립, URL 탐색과 화면 상태              | [클라이언트 구조](frontend/architecture.md), [라우팅](frontend/routing.md), [요청과 화면 상태](frontend/data-and-actions.md)                                                                      |
| 백엔드     | 서버 경계, 요청 전달, 작업 처리와 외부 시스템 연결 | [서버 구조](backend/architecture.md), [전송 경계](backend/transport.md), [작업 처리](backend/operations.md), [Lima 런타임](backend/lima-runtime.md), [API 참조](backend/api/)                     |
| 디자인     | City DS와 Overseer 화면·상호작용 규칙              | [City DS 가이드 경로](../DESIGN.md), [프로젝트 패턴](design/project-patterns.md)                                                                                                                  |
| Docker CLI | 호스트 도구, 엔진 연결, Compose, 리소스와 빌드     | [도구 관리](docker-cli/tools.md), [엔진과 컨텍스트](docker-cli/engine-and-context.md), [Compose](docker-cli/compose.md), [Docker 리소스](docker-cli/resources.md), [Buildx](docker-cli/buildx.md) |

[결정 기록](decisions/)에서 ADR의 채택 이유와 대체 이력을 확인합니다. [버전별 릴리즈 노트](releases/)는 정식 배포가 읽는 버전별 변경 기록입니다.

## 문서를 추가하거나 수정할 때

1. **소유 주제를 고릅니다.** 독자가 답을 찾을 첫 문서에 사실을 기록합니다. 화면 사용 절차는 실제 메뉴와 동작 테스트, API는 라우트와 공유 타입, 기술 경계는 진입점과 관련 테스트를 근거로 삼습니다.
2. **기존 본문을 먼저 확인합니다.** 같은 질문에는 해당 문서를 갱신합니다. 따로 찾는 작업, 별도 절차, 독립적으로 바뀌는 구현이나 검증 경계는 주제 파일로 나눕니다.
3. **관련 본문이 여러 개일 때 폴더로 묶습니다.** 예를 들어 백엔드 API는 Docker 리소스, 런타임, 호스트 도구, 작업 추적의 요청 계약이 각각 달라 [API 폴더](backend/api/)로 묶습니다. 이 문서는 대표 경로를 안내하고, 각 본문은 다음에 읽을 문서를 연결합니다.
4. **이전할 때 소비 지점을 확인합니다.** 상대 링크와 앵커를 갱신합니다. 릴리즈 워크플로는 `releases/<버전>.md`를 읽고, 프로젝트 지침과 검사는 일부 ADR과 루트 디자인 가이드를 참조합니다. 기존 결정이 대체되면 현재 계약을 설명하는 문서에서 후속 ADR과 적용 범위를 연결합니다.
5. **변경과 함께 근거를 확인합니다.** 메뉴, 실행 방법, 응답 필드 또는 제한이 바뀌면 관련 문서와 근거를 같은 변경에서 확인합니다. 문서 변경을 검토할 때 해당 페이지를 찾을 수 있는지, 링크가 열리는지, 주요 동작이 현재 소스와 맞는지 확인합니다.

빌드 캐시를 여는 방법은 [Buildx](docker-cli/buildx.md), 조회 계약은 [Docker API](backend/api/docker.md), 화면 구성 규칙은 [프로젝트 패턴](design/project-patterns.md)에 기록합니다. sidecar의 시작과 종료는 [데스크톱 생명주기](app/desktop-lifecycle.md), 요청 형식과 전달 실패는 [전송 경계](backend/transport.md)에서 찾습니다.
