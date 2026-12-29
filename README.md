# cosmos-fe

나를 소개하는 행성을 만들어 우주에 띄우는 웹 서비스 **cosmos**의 화면입니다. API 서버는 [cosmos-be](https://github.com/Jeongmokjin/cosmos-be)에 있습니다.

![행성 화면](docs/images/planet.jpg)

- **행성 만들기**: 태양계 8개 템플릿에서 시작해 크기, 색, 바다·지형, 대기·구름, 고리·위성을 정합니다.
- **대륙**: 기술, 프로젝트 같은 주제마다 실제 대륙이 하나씩 생기고, 누르면 카메라가 다가가 내용을 보여 줍니다. 가스 행성에서는 폭풍이 됩니다.
- **지층**: 행성을 갈라 경력과 학력을 시간순으로 보여 줍니다.
- **주소**: 행성 이름이 곧 주소입니다. (`/행성이름`)

React · TypeScript · Vite · three.js · react-three-fiber · GLSL

## 실행

Node.js 22 이상이 필요하고, cosmos-be가 8000번 포트에서 실행 중이어야 합니다.

```powershell
npm install
npm run dev      # http://localhost:5173
npm test
npm run build
```

공유 링크에 쓸 도메인은 `.env`의 `VITE_SITE_ORIGIN`으로 바꿉니다.

## 측정 스크립트

두 서버를 실행한 상태에서 설치된 Chrome으로 동작합니다. `shots.mjs`는 행성을 만들고 지우므로 백엔드를 테스트 DB로 실행해 주세요.

```powershell
node scripts/shots.mjs          # 주요 흐름을 따라가며 화면 저장
node scripts/compile-bench.mjs  # 셰이더 최초 컴파일 시간
node scripts/perf-bench.mjs     # 렌더링 시간 (cosmos-be의 scripts.seed_test 1000 필요)
```

설계 결정과 문제 해결 기록은 [docs/PORTFOLIO.md](docs/PORTFOLIO.md)에 있습니다.
