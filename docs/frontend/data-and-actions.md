# 요청과 화면 상태

[AppSession](../../src/client/app/runtime/AppSession.tsx)은 시작 준비, 대시보드, 작업 스냅샷과 공통 갱신 신호를 조합합니다. 각 페이지는 고유 데이터 조회, 전용 다이얼로그, 페이지에 속한 액션과 오류를 소유합니다. 공통 셸은 전역 조회와 공통 작업 피드백을 보여 줍니다.

## 데이터 조회와 변경 요청

1. 페이지는 공통 [API 요청 함수](../../src/client/shared/api/api-request.ts)로 조회합니다. 브라우저에서는 `/api` HTTP 요청을 보내고, Tauri에서는 명령을 호출합니다. [백엔드 전송 경계](../backend/transport.md)가 요청과 응답 형식을 설명합니다.
2. 비동기 작업을 시작하는 페이지는 [작업 클라이언트](../../src/client/shared/api/operation-client.tsx)에 요청과 액션 키를 전달합니다. [전역 작업 훅](../../src/client/app/runtime/use-operations.ts)은 접수된 작업 ID와 상태를 추적합니다. 접수 응답을 받으면 시작 알림을 표시합니다.
3. 대기·실행 작업이 있으면 상태를 조회합니다. 작업이 끝나면 결과를 알리고 영향을 받은 리소스를 갱신합니다. [페이지 갱신 훅](../../src/client/app/routing/use-page-refresh.ts)은 현재 상세 리소스와 완료 작업을 연결합니다.

## 실패와 화면 전환

- 목록·상세를 불러오지 못한 경우 조회 영역에서 원인과 재시도를 안내합니다. 작업 접수에 실패하면 해당 액션의 위치에 오류를 표시하고 관련 버튼에 메시지를 연결합니다. 표시 위치와 모양은 [프로젝트 패턴](../design/project-patterns.md)을 따릅니다.
- 전역 액션의 오류는 요청을 시작한 Router 위치에 귀속됩니다. 화면이 바뀐 뒤 늦게 도착한 오류는 새 화면에 표시하지 않습니다.
- Tauri에서 요청 신호를 중단하면 클라이언트가 응답 대기를 끝냅니다. 이미 접수된 작업은 서버의 작업 취소 절차를 따릅니다. [API 요청 테스트](../../tests/api-request.test.ts)와 [작업 취소 계약](../backend/api/operations.md)에서 각 경계를 확인합니다.
- 도구 일괄 업데이트처럼 화면을 떠난 뒤에도 추적할 변경은 [앱 세션의 도구 업데이트 훅](../../src/client/app/runtime/use-tool-updates.ts)이 소유합니다.

작업 화면에서 사용자가 보는 상태와 출력은 [작업 기록](../app/operation-history.md)을 참고합니다. 서버에서 작업을 접수하고 복구하는 방식은 [백엔드 작업 처리](../backend/operations.md)에서 확인합니다. [앱 테스트](../../tests/app.test.tsx)는 접수 실패, 실패 버튼의 메시지 연결, 일괄 업데이트와 조회 오류를 다룹니다.
