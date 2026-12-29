# Docker Engine과 macOS Docker context

Overseer는 macOS에서 여러 Lima VM을 관리하고 그중 한 대를 활성 Docker Engine으로 사용합니다. Overseer 화면과 macOS Docker CLI는 이 인스턴스의 Docker socket에 연결합니다.

## Lima 인스턴스

**시작 준비**의 **Docker Engine 만들기**는 기본 `overseer` 인스턴스를 Lima의 공식 Docker 템플릿으로 만듭니다. **엔진 > 인스턴스**(`/instances`)에서는 이름을 지정해 추가 VM을 만들거나 기존 인스턴스를 선택할 수 있습니다. 실행 환경은 Lima VM이며 기본 구성은 VZ, CPU 4개, 메모리 4 GiB, 디스크 100 GiB입니다. 다른 드라이버인 QEMU는 호스트에 QEMU를 설치한 뒤 선택할 수 있습니다.

```sh
brew install qemu
```

인스턴스 목록에서 상태, VM 드라이버, 할당 자원을 확인합니다. 상세(`/instances/:name`)에는 컨테이너 수, VM 설정, Docker 연결 상태, 터미널 접속 명령이 있습니다. 기존 VM을 사용하려면 지원되는 VM 드라이버와 Docker socket forwarding이 필요합니다. macOS 홈 공유가 읽기 전용이면 **준비**를 실행해 쓰기 가능하게 만듭니다. 이 과정은 실행 중인 VM을 중지했다가 다시 시작합니다.

호환되는 외부 VM은 준비·선택·시작·중지할 수 있습니다. 자원 수정과 삭제는 Overseer가 만든 VM과 기본 이름인 `overseer`를 사용하는 VM에서 지원합니다. 실행 중인 VM의 자원을 바꾸면 VM을 재시작하며 디스크는 늘릴 수 있습니다. 인스턴스 삭제에는 이름 확인이 필요하며 VM 내부의 컨테이너, 이미지, 볼륨과 네트워크가 함께 사라집니다.

선택한 활성 인스턴스는 호스트 SQLite에 저장됩니다. `OVERSEER_LIMA_INSTANCE`를 설정하면 활성 대상이 해당 인스턴스로 고정됩니다.

## macOS Docker CLI 연결

인스턴스 메뉴에서 **Docker Engine으로 사용**을 선택하면 Overseer는 Lima가 호스트에 전달한 Unix socket을 대상으로 `overseer` Docker context를 만들거나 갱신하고 기본 context로 선택합니다. `/var/run/docker.sock`은 그대로 유지됩니다. 별도 환경 변수를 지정하지 않은 터미널에서 연결을 확인할 수 있습니다.

```sh
docker context show
docker ps
docker compose version
```

마지막 명령은 Compose 플러그인이 설치된 경우에 사용할 수 있습니다. macOS 홈을 쓰기 가능하게 공유하면 Compose가 해당 경로를 컨테이너에 bind mount할 수 있습니다. 쓰기 가능하게 마운트한 디렉터리는 컨테이너 프로세스에서도 수정할 수 있으므로 신뢰하는 Compose 파일을 사용하세요. [Compose 관리](compose.md)

## Engine 설정

- **엔진 > 엔진 설정**(`/settings?section=engine`)에서 daemon 동작, 진단, 로그, 전송과 고급 JSON을 관리합니다.
- **엔진 > 네트워크 설정**(`/settings?section=network`)에서 DNS, 기본 주소 풀, Registry, Proxy와 macOS 접근을 관리합니다.

실행 중인 활성 VM에서 저장할 수 있습니다. 각 섹션은 VM의 rootless Docker가 사용하는 `~/.config/docker/daemon.json`의 최신 내용에 병합됩니다. 폼에 없는 키는 고급 JSON에 보존되며 폼과 고급 JSON에 같은 키를 지정할 수 없습니다. 데이터 경로, 스토리지 백엔드, daemon socket, cgroup, iptables와 OCI runtime은 구조화 폼의 대상에서 제외됩니다.

저장 시 `dockerd --validate`를 통과한 설정을 적용하고 Docker 서비스만 다시 시작합니다. 서비스 재시작 또는 Docker socket 연결 확인이 실패하면 이전 설정 복구를 시도합니다. 기본 로그 설정은 새 컨테이너부터, 주소 풀 변경은 새 네트워크부터 적용됩니다. Live restore의 보호 범위는 Docker daemon 중단까지입니다. [Rootless Docker daemon 설정 결정](../decisions/0004-docker-daemon-configuration.md)

### 컨테이너에서 macOS 접근

**host-gateway를 macOS에 연결**을 켜면 `host-gateway`를 사용하는 컨테이너에 macOS 접근 주소를 전달합니다. 주소는 VM의 `host.lima.internal`에서 확인합니다. Compose에서는 다음처럼 이름을 지정할 수 있습니다.

```yaml
extra_hosts:
  - "host.docker.internal:host-gateway"
```

새 VM에서는 기본으로 켜집니다. 기존 기본 `overseer` VM과 Overseer 관리 VM도 최초 마이그레이션에서 이 주소로 전환합니다. 실행 중이라면 필요한 Docker 서비스 재시작이 [작업 기록](../app/operation-history.md)에 남고, 중지된 VM은 다음 시작에 전환합니다. 완료 표시는 VM에 남으므로 이후 끈 설정과 사용자가 지정한 고급 JSON 주소는 보존됩니다. macOS 주소 연결을 끄고 별도 주소를 지정하지 않으면 Docker의 기본 브리지 주소를 사용합니다.

설정을 저장할 때 Docker 서비스가 다시 시작됩니다. 이미 생성된 Compose 컨테이너에 새 주소를 적용하려면 해당 프로젝트에서 `docker compose up -d --force-recreate`로 컨테이너를 다시 만드세요.

런타임 내부 동작과 접수 경로는 [Lima 런타임](../backend/lima-runtime.md)과 [런타임 API](../backend/api/runtime.md)를 참고하세요.
