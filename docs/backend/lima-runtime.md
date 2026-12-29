# Lima 런타임

Overseer는 로컬 Lima VM의 rootless Docker Engine을 사용합니다. 여러 인스턴스에서 한 번에 하나를 활성 Engine으로 선택하며, 리소스의 기본 조회와 작업은 해당 인스턴스에 연결됩니다. 새 VM은 Lima의 `template:docker`로 만듭니다. 기본값은 VZ, CPU 4개, 메모리 4GiB, 디스크 100GiB입니다. QEMU는 실행 파일이 감지된 경우 선택할 수 있습니다. [Lima 런타임 구현](../../src/server/infrastructure/lima/lima-docker-runtime.ts) · [런타임 API](api/runtime.md)

## 인스턴스 발견과 선택

서버는 `limactl list --json`으로 인스턴스 상태, 드라이버, CPU, 메모리와 디스크를 읽습니다. 목록은 지원 드라이버와 Docker socket forwarding을 바탕으로 호환성을 표시하고, macOS 홈 공유도 쓰기 가능하면 준비 완료로 표시합니다. 실행 중인 호환 인스턴스에서는 Docker 버전과 컨테이너 수도 조회합니다. 값은 Docker 조회가 성공한 경우에 표시됩니다. [런타임 테스트](../../tests/runtime.test.ts)

활성 이름은 `OVERSEER_LIMA_INSTANCE`, SQLite에 저장된 선택, 기본 이름 `overseer` 순으로 결정합니다. 환경 변수로 지정하면 선택이 해당 이름으로 고정됩니다. SQLite의 `runtime_settings`에 활성 이름을, `runtime_managed_instances`에 관리 인스턴스의 이름을 저장합니다. 실제 VM 자원과 상태의 원본은 Lima입니다. SQLite 기본 경로는 `~/Library/Application Support/Overseer/overseer.sqlite`이며 `OVERSEER_DATA_DIR`과 `OVERSEER_DATABASE_PATH`를 사용해 경로를 바꿀 수 있습니다. [인스턴스 저장소](../../src/server/modules/instances/runtime-instance-store.ts) · [저장소 테스트](../../tests/runtime-instance-store.test.ts)

외부에서 만든 호환 인스턴스도 준비·선택·시작·중지할 수 있습니다. 자원 수정·삭제·재생성은 관리 인스턴스에 적용하며, 기존 설치 호환을 위해 기본 이름 `overseer`는 관리 대상으로 취급합니다. 실행 중인 관리 VM의 자원 수정은 중지·편집·다시 시작 순으로 진행하며 디스크 축소를 거부합니다. 이 인스턴스 관리 계약은 앞선 결정의 단일 `overseer` VM 가정을 대체합니다. [인스턴스 관리 결정](../decisions/0005-lima-instance-management.md) · [기존 런타임 결정](../decisions/0001-local-runtime-and-addressing.md) · [초기 설정 결정](../decisions/0002-docker-engine-initial-configuration.md) · [daemon 설정 결정](../decisions/0004-docker-daemon-configuration.md)

## Docker 연결

준비된 인스턴스를 선택하면 `overseer` Docker context를 생성하거나 갱신하고 기본 context로 선택한 뒤 호스트 CLI의 응답을 확인합니다. 성공한 선택은 SQLite에 저장됩니다. context의 endpoint는 해당 Lima 디렉터리의 `sock/docker.sock`이며 `/var/run/docker.sock`은 그대로 둡니다. 서버는 자체 Docker 명령에 해당 인스턴스의 Unix socket을 명시합니다. 터미널 동작은 [Engine과 context](../docker-cli/engine-and-context.md)를 참고하십시오.

홈 공유가 읽기 전용인 인스턴스는 **준비** 작업에서 쓰기 가능으로 바꿉니다. 원래 실행 중이던 인스턴스는 이 과정에서 중지 후 다시 시작합니다. 준비 작업은 활성 선택을 유지하며 현재 활성 인스턴스에는 context도 갱신합니다. 쓰기 가능 공유가 있으면 컨테이너에서 bind mount한 macOS 경로에 쓸 수 있으므로 신뢰하는 Compose 파일을 실행하십시오. [Lima 런타임 구현](../../src/server/infrastructure/lima/lima-docker-runtime.ts) · [Compose 사용 범위](../docker-cli/compose.md)

## Docker daemon과 macOS 연결

daemon 설정은 활성 VM의 `~/.config/docker/daemon.json`에서 읽습니다. 적용할 JSON을 검증한 뒤 파일을 교체하고 Docker Engine을 재시작합니다. 적용 후 재시작이나 연결 확인이 실패하면 이전 파일 복원을 시도합니다. [daemon 설정 API](api/runtime.md#docker-daemon) · [daemon 적용 테스트](../../tests/runtime.test.ts)

새 관리 VM과 최초 전환 대상인 기존 관리 VM은 VM 안의 `host.lima.internal`에서 확인한 주소를 Docker `host-gateway`에 연결합니다. 실행 중인 기존 VM의 전환은 작업 이력에 기록하며, 중지된 관리 VM은 다음 시작 때 전환합니다. 완료 표시는 VM 안에 저장되어 이후 사용자가 변경한 설정을 유지합니다. 기존 Compose 컨테이너에 변경된 주소를 적용하려면 다시 생성해야 합니다. [마이그레이션 작업](../../src/server/app/runtime-migrations.ts) · [마이그레이션 테스트](../../tests/runtime-migrations.test.ts) · [host-gateway 테스트](../../tests/host-gateway.test.ts)
