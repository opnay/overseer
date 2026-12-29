# 화면 라우팅

앱은 React Router의 `BrowserRouter`를 사용합니다. [라우트 정의](../../src/client/shared/routes/routes.ts)는 화면 경로, 탐색 영역, 상세 경로 생성과 검증을 소유합니다. [AppRoutes](../../src/client/app/routing/AppRoutes.tsx)는 공개 페이지 컴포넌트를 지연 로드하고 URL에 맞는 화면을 조립합니다.

## 현재 탐색 영역

| 영역   | 화면 경로                                                                                              |
| ------ | ------------------------------------------------------------------------------------------------------ |
| 도커   | `/compose`, `/containers`, `/images`, `/volumes`, `/networks`                                          |
| 빌드   | 기록 `/builds`, 캐시 `/build-cache`                                                                    |
| 엔진   | 인스턴스 `/instances`, 엔진 설정 `/settings?section=engine`, 네트워크 설정 `/settings?section=network` |
| 공급자 | 이미지 저장소 `/image-repositories`                                                                    |
| CLI    | 도구 `/docker-plugins`                                                                                 |
| 공통   | `/operations`, `/operations/lima`, `/operations/docker-cli`, 일반 설정 `/settings?section=general`     |

[AppNavigation](../../src/client/app/ui/AppNavigation.tsx)은 현재 URL과 영역을 기준으로 항목을 표시합니다. 세부 섹션은 필요한 화면에서 쿼리로 선택합니다. 목록에서 개별 리소스를 열 때는 `/containers/:id`, `/instances/:name`, `/builds/:id`처럼 검증된 상세 경로를 사용합니다.

## 직접 진입과 이동

- [위치 훅](../../src/client/app/routing/use-app-location.ts)은 Router의 pathname과 query를 읽고, 인식할 수 없는 pathname을 기본 리소스 경로로 바꿉니다.
- [시작 준비 가드](../../src/client/app/startup/StartupGate.tsx)는 필수 도구와 엔진 상태를 보고 `/startup` 진입을 조정합니다. 원래 화면의 경로를 보관하고 준비가 끝나면 해당 화면으로 돌아갈 수 있게 합니다. 이미 설정된 엔진의 단순 정지는 시작 준비 조건에 포함되지 않습니다.
- 메뉴바에서 상세 화면을 여는 요청도 `overseer:navigate`를 통해 Router에 전달합니다. [화면 이력 훅](../../src/client/app/routing/use-app-history.ts)은 같은 이력으로 타이틀바, 브라우저와 앱의 화면 이동을 처리합니다.

라우트를 수정할 때는 [라우트 검사](../../tests/routes.test.ts)에서 직접 URL, 경로 인코딩과 잘못된 상세 경로를 확인합니다. [앱 테스트](../../tests/app.test.tsx)에서 시작 준비, 영역 이동과 메뉴바 이동 후 뒤로가기를 확인합니다. 데스크톱에서 창을 여는 책임은 [데스크톱 생명주기](../app/desktop-lifecycle.md)를 참고합니다.
