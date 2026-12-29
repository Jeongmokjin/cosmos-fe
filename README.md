# cosmos-fe

나를 소개하는 행성을 만들어 우주에 띄우는 웹 서비스 **cosmos**의 화면입니다. API 서버는 [cosmos-be](https://github.com/Jeongmokjin/cosmos-be)에 있습니다.

![행성 화면](docs/images/planet.jpg)

**서비스 주소**: https://cosmos-planet.vercel.app

## 기획

자기소개 페이지는 대부분 글과 카드의 나열입니다. cosmos는 소개하는 내용이 곧 행성의 모습이 되게 합니다. 주제를 하나 추가하면 대륙이 하나 생기고, 지나온 시간은 땅속 지층으로 쌓입니다. 완성한 행성은 다른 사람들의 행성과 함께 우주에 놓이고, 행성 이름이 그대로 주소가 됩니다.

| 자기소개 | 행성에서의 표현 | 보는 방법 |
| --- | --- | --- |
| 기술, 프로젝트, 취미 같은 주제 | 대륙 (가스 행성은 폭풍) | 대륙을 누르면 카메라가 다가가 내용을 보여 줍니다 |
| 경력, 학력 같은 시간순 이력 | 지층 (위가 최근, 아래가 과거) | 행성을 갈라 층마다 내용을 봅니다 |
| 나만의 분위기 | 크기, 색, 바다·지형, 대기·구름, 고리·위성 | 우주에서 멀리서도 보입니다 |

| 은하 | 대륙 | 지층 |
| --- | --- | --- |
| ![은하](docs/images/galaxy-1000.jpg) | ![대륙](docs/images/continent.jpg) | ![지층](docs/images/strata.jpg) |

## 주요 기능

- 가입 없이 비밀번호만 정해 행성 만들기, 수정, 삭제
- 태양계 행성 8개 템플릿과 실시간 3D 미리보기
- 은하를 날아다니며 다른 사람의 행성 탐색, 이름으로 검색
- `/행성이름` 주소로 바로 접속, 주소 복사
- 좁은 화면에서는 아래쪽 시트로 바뀌는 반응형 화면

## 유저 플로우

```mermaid
flowchart TD
    Home["은하 /"] -->|행성 만들기| Template[템플릿 고르기]
    Template --> Look[모습 꾸미기]
    Look --> Intro[대륙·지층에 자기소개 쓰기]
    Intro --> Name[이름과 비밀번호 정하기]
    Name -->|우주에 띄우기| Planet["행성 /행성이름"]
    Home -->|행성 누르기, 검색| Planet
    Link[공유받은 주소] --> Planet
    Planet --> Continent[대륙 내용 보기]
    Planet --> Strata[지층 열어 보기]
    Planet -->|편집| Unlock{비밀번호 확인}
    Unlock -->|맞음| Edit["편집 /행성이름/edit"]
    Edit -->|저장| Planet
    Edit -->|삭제| Home
    Link -->|없는 행성| Empty[이 이름으로 만들기]
    Empty --> Template
```

## 기술 스택

React · TypeScript · Vite · three.js · react-three-fiber · GLSL · Zustand · React Router · Vitest

## 폴더 구조

```text
src/
├─ main.tsx, App.tsx    시작점, 라우팅, 화면 전체에 깔린 3D 캔버스
├─ api.ts               서버 요청, 편집 토큰 보관
├─ store.ts             화면(React)과 3D 씬이 함께 쓰는 상태
├─ styles.css
├─ pages/               주소별 화면
│  ├─ HomePage.tsx      은하, 검색
│  ├─ PlanetPage.tsx    행성과 자기소개 보기
│  └─ EditorPage.tsx    만들기, 편집, 비밀번호 확인
├─ planet/              행성 데이터와 규칙
│  ├─ templates.ts      태양계 템플릿
│  ├─ layout.ts         대륙·지층·은하 위치 계산과 클릭 판정
│  ├─ shaders.ts        지형, 구름, 대기, 고리, 지층 셰이더
│  ├─ bake.ts           지형을 큐브맵에 미리 굽기
│  └─ naming.ts         행성 이름 규칙과 주소
└─ scene/               3D 씬
   ├─ Universe.tsx      캔버스와 카메라
   ├─ GalaxyScene.tsx   은하 탐색
   ├─ PlanetScene.tsx   행성 하나를 볼 때의 카메라와 빛
   ├─ PlanetModel.tsx   행성 본체
   ├─ farPlanets.ts     많은 행성을 한 번에 그리기
   └─ labels.tsx        3D 위치를 따라다니는 이름표
scripts/                브라우저 흐름 확인, 성능 측정
```

## 실행

Node.js 22 이상이 필요하고, cosmos-be가 8000번 포트에서 실행 중이어야 합니다.

```powershell
npm install
npm run dev      # http://localhost:5173
npm test
npm run build
```

공유 링크에 쓸 도메인은 `.env`의 `VITE_SITE_ORIGIN`으로 바꿉니다.
