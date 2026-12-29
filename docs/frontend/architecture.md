# 클라이언트 구조

브라우저와 Tauri 데스크톱 앱은 같은 React 화면을 사용합니다. [클라이언트 진입점](../../src/client/app/entrypoint/main.tsx)은 City DS 스타일과 앱을 마운트합니다. [App](../../src/client/app/ui/App.tsx)은 Router와 전역 세션, 창 프레임, 시작 준비 가드와 공통 셸을 조립합니다.

## 레이어별 책임

| 레이어   | 소유하는 코드                                                 | 예시                                                                                                               |
| -------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `app`    | 전역 조립, 화면 경로 연결, 대시보드와 공통 작업 추적          | [AppRoutes](../../src/client/app/routing/AppRoutes.tsx), [AppSession](../../src/client/app/runtime/AppSession.tsx) |
| `pages`  | 한 리소스나 워크플로의 목록·상세 화면, 전용 요청과 다이얼로그 | [컨테이너 slice의 공개 API](../../src/client/pages/containers/index.ts)                                            |
| `shared` | 공통 요청·라우팅 도구와 재사용 UI                             | [API 공개 API](../../src/client/shared/api/index.ts), [라우트 공개 API](../../src/client/shared/routes/index.ts)   |

의존성 방향은 `app → pages → shared`를 따릅니다. 페이지 slice끼리 직접 import하지 않습니다. 다른 slice나 공유 모듈을 참조할 때는 해당 모듈의 `index.ts` 공개 API를 사용합니다. HTTP와 데스크톱이 함께 쓰는 타입은 `src/shared`에 두고 `@contracts` alias로 참조합니다.

## 변경 위치 찾기

- 새 리소스 진입점과 lazy loading은 [AppRoutes](../../src/client/app/routing/AppRoutes.tsx)에서 조합합니다. 경로 검증과 탐색 이름은 [라우팅 문서](routing.md)에서 소유 위치를 확인합니다.
- 특정 페이지에 같은 도메인의 목록, 상세, 폼이 필요한 경우 해당 slice 내에서 조합합니다. 공통 셸에서는 페이지가 제공한 헤더 액션이나 이동 요청을 표시·전달합니다.
- 두 페이지의 조정이 필요하면 앱이 공개 인터페이스를 연결합니다. 예를 들어 이미지 저장소에서 시작한 컨테이너 생성 요청은 [AppShell](../../src/client/app/ui/AppShell.tsx)이 전달합니다.
- 요청 상태와 화면 피드백이 바뀌면 [요청과 화면 상태](data-and-actions.md)와 [프로젝트 패턴](../design/project-patterns.md)을 확인합니다.

[ADR 0006](../decisions/0006-client-fsd-lite.md)은 경계의 결정 근거를 설명합니다. [클라이언트 구조 검사](../../tests/client-architecture.test.ts)는 의존 방향과 공개 API import를 확인합니다.
