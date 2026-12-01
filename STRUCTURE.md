# FIRE DAY 폴더 구조와 연결 방식

작성: 2026-10-06 / 팀장 이도훈.

GitHub에서 이 파일을 열면 아래 다이어그램이 그림으로 보입니다. VS Code 기본 미리보기에서는 다이어그램이 글자로 보일 수 있습니다(1절 폴더 트리는 어디서나 보임).

## 1. 전체 폴더 한눈에 보기

```
webprogramming8/
├── README.md              프로젝트 소개, 실행 방법
├── TEAM.md                역할 분담, 일정, 작업 방법
├── STRUCTURE.md           (이 문서) 폴더 구조와 연결 방식
│
├── dist/                  ★ 웹사이트 원본 — 브라우저로 여는 곳
│   ├── index.html             시작 주소 → home으로 바로 이동
│   │
│   ├── common/            ★ 공통 — 모든 페이지가 불러옴 (이도훈)
│   │   ├── base.css           공통 디자인: 색, 글꼴, 버튼, 헤더/푸터, 카드, 입력칸, 표
│   │   ├── layout.js          모든 페이지에 같은 헤더(메뉴)·푸터를 넣음
│   │   ├── data.js            FireData  — 예시 데이터 (생활 유형, 활동 15개, 입력 기본값)
│   │   ├── calc.js            FireCalc  — 계산 (생활비, 입력 검사, 은퇴 시뮬레이션, 금액 표시)
│   │   ├── store.js           FireStore — 저장 (페이지 사이 데이터 전달, 계획 저장)
│   │   ├── README.md          공통 함수 설명서
│   │   └── fonts/             Pretendard 글꼴 + 라이선스
│   │
│   ├── home/              홈 (이도훈) ✅ 완료
│   │   ├── index.html · home.css · home.js
│   │   └── hero.jpg
│   ├── activities/        STEP 1 활동 고르기 (이동연) ✅ 완료
│   │   └── index.html · activities.css · activities.js
│   ├── plan/              STEP 2 내 정보 입력 (이상민) ✅ 완료
│   │   └── index.html · plan.css · plan.js
│   ├── result/            STEP 3 결과 보기 (이도훈) ✅ 완료
│   │   └── index.html · result.css · result.js
│   └── compare/           STEP 4 계획 비교 (이승훈) ✅ 완료
│       └── index.html · compare.css · compare.js
│
└── tests/                 계산 함수 테스트 (node로 실행)
```

## 2. 페이지 흐름 — 사용자가 이동하는 순서

```mermaid
flowchart LR
  home["홈<br/>생활 유형·생활비<br/>(이도훈)"]
  activities["STEP 1<br/>활동 고르기<br/>(이동연)"]
  plan["STEP 2<br/>내 정보 입력<br/>(이상민)"]
  result["STEP 3<br/>결과 보기<br/>(이도훈)"]
  compare["STEP 4<br/>계획 비교<br/>(이승훈)"]

  home -->|"내 계획 시작하기"| activities
  activities -->|"다음"| plan
  plan -->|"결과 보기"| result
  result -->|"계획 저장 후 비교"| compare
  result -.->|"정보 수정"| plan
  compare -.->|"불러오기"| result
```

모든 페이지 위쪽 메뉴에서 어느 페이지로든 바로 갈 수도 있습니다(`layout.js`가 메뉴를 넣음).

## 3. 페이지 하나는 이렇게 만들어진다 — 파일 연결

예: 활동 고르기 페이지. 다른 페이지도 폴더 이름만 다르고 똑같습니다.

```mermaid
flowchart TB
  subgraph PAGE["dist/activities/ — 담당자가 수정하는 곳"]
    html["index.html<br/>화면 구조"]
    pagecss["activities.css<br/>이 페이지 모양"]
    pagejs["activities.js<br/>이 페이지 동작"]
  end

  subgraph COMMON["dist/common/ — 불러다 쓰기만 하는 곳 (팀장)"]
    base["base.css<br/>공통 디자인"]
    layout["layout.js<br/>헤더·푸터"]
    data["data.js<br/>FireData 예시 데이터"]
    calc["calc.js<br/>FireCalc 계산"]
    store["store.js<br/>FireStore 저장"]
  end

  html -->|"불러옴"| base
  html -->|"불러옴"| pagecss
  html -->|"불러옴"| layout
  html -->|"불러옴"| pagejs
  pagejs -->|"데이터 읽기"| data
  pagejs -->|"계산 함수 호출"| calc
  pagejs -->|"저장·불러오기 호출"| store
  calc -.->|"사용"| data
  store -.->|"사용"| data
```

`index.html`이 파일을 불러오는 순서는 반드시 이대로입니다 (뒤의 파일이 앞의 파일을 쓰기 때문).

| 순서 | 파일 | 이유 |
|---|---|---|
| 1 | `../common/base.css` | 공통 디자인 먼저 |
| 2 | `<페이지>.css` | 내 페이지 모양이 공통 디자인을 덮어쓰도록 |
| 3 | `../common/data.js` | 예시 데이터 |
| 4 | `../common/calc.js` | data.js를 사용 |
| 5 | `../common/store.js` | data.js를 사용 |
| 6 | `../common/layout.js` | 헤더·푸터 넣기 |
| 7 | `<페이지>.js` | 위의 함수들을 모두 사용 |

## 4. 데이터는 어떻게 페이지를 건너가나

페이지끼리 직접 값을 주고받지 않고, 모두 `FireStore`(브라우저 저장소)를 거칩니다.

```mermaid
flowchart LR
  home["홈"]
  activities["활동 고르기"]
  plan["내 정보 입력"]
  result["결과 보기"]
  compare["계획 비교"]
  draft[("작성 중인 계획<br/>draft")]
  plans[("저장한 계획 목록<br/>plans")]

  home -->|"lifestyle, budget 저장"| draft
  activities -->|"activities, budget 저장"| draft
  plan -->|"finance 저장"| draft
  plan -->|"bigExpenses 저장"| draft
  draft -->|"읽어서 시뮬레이션"| result
  result -->|"savePlan"| plans
  plans -->|"listPlans"| compare
  compare -->|"loadPlanToDraft"| draft
```

작성 중인 계획(draft)의 칸별로 누가 쓰고 누가 읽는지:

| 칸 | 내용 (단위) | 쓰는 페이지 | 읽는 페이지 |
|---|---|---|---|
| `lifestyle` | 고른 생활 유형 (`slow` / `explore` / `create`) | 홈 | 홈, 결과 |
| `activities` | 고른 활동 id 목록 (직접 추가한 활동 id 포함) | 활동 고르기 | 활동 고르기, 결과 |
| `customActivities` | 직접 추가한 활동 목록 (이름·비용 주기·비용, 11/20 추가) | 활동 고르기 | 활동 고르기, 결과 |
| `budget.essential` | 월 기본 생활비 (만원) | 홈, 결과(생활비 슬라이더) | 활동 고르기, 내 정보 입력, 결과 |
| `budget.hobby` | 월 취미비 (만원) | 홈, 활동 고르기 | 내 정보 입력, 결과 |
| `budget.travel` | 1년 여행비 (만원) | 홈, 활동 고르기 | 내 정보 입력, 결과 |
| `finance.*` | 나이·자산(바로 쓸 수 있는 돈)·세전 연봉·세후 월 소득·월 저축액·은퇴 나이·종료 나이·실질 수익률(%)·국민연금 월 수령액·연금 시작 나이(소득 2개·연금 2개는 선택) | 내 정보 입력, 결과(은퇴 나이 슬라이더·예시 값) | 내 정보 입력, 결과 |
| `bigExpenses` | 큰 지출 목록 (이름·나이·금액(만원)·대출(금액·연 금리·상환 기간), 결혼·자동차·내 집 마련 등, 11/30 추가) | 내 정보 입력 | 내 정보 입력, 결과, 계획 비교(비교표의 큰 지출 줄) |

저장한 계획(plans)은 draft에 `id`, `name`, `savedAt`이 붙은 모양이고, 결과 페이지에서 저장하고 계획 비교 페이지에서 읽습니다.

## 5. 누가 어디를 수정하나

| 폴더·파일 | 수정하는 사람 | 다른 사람은 |
|---|---|---|
| `dist/common/` | 이도훈 | 읽기만. 필요한 기능은 팀장에게 요청 |
| `dist/home/`, `dist/result/` | 이도훈 | 수정 안 함 |
| `dist/activities/` | 이동연 | 수정 안 함 |
| `dist/plan/` | 이상민 | 수정 안 함 |
| `dist/compare/` | 이승훈 | 수정 안 함 |
| 루트 문서, `dist/index.html`, `tests/` | 이도훈 | 수정 안 함 |

각자 자기 폴더만 고치기 때문에, 네 명이 동시에 작업해도 Git 충돌이 거의 생기지 않습니다.

## 6. 페이지 폴더 하나의 구성

| 파일 | 역할 |
|---|---|
| `index.html` | 화면 구조. 공통 파일을 불러오고 `<body data-page="폴더이름">` 지정 |
| `<폴더이름>.css` | 이 페이지만의 모양 |
| `<폴더이름>.js` | 이 페이지의 동작 |

## 7. 앞으로 생기거나 바뀔 부분

| 항목 | 상태 | 구조 변화 |
|---|---|---|
| 결과 보기 페이지 | ✅ 완료 (10/6), '수익률이 낮아도 괜찮을까요?' 비교 추가 (11/13), 기본 생활비 슬라이더 추가 (11/17), 필요한 월 저축·인쇄/PDF 저장 추가, 바꿔보기를 그래프 아래로·결과 바로 아래 '○○세까지 유지하려면' 제안과 중간 점검표 (11/22), 큰 지출 효과(넣기 전 → 넣은 뒤) 추가 (11/30), 이 생활에 필요한 저축·소득·연봉 추가 (12/1) | — |
| 팀원 페이지 3개 | ✅ 기능 완료 (11/13 자동 점검 통과, 11/17 통합 테스트 통과), 코드 정리 완료. 활동 고르기에 '직접 추가' 추가 (11/20, 팀장), 내 정보 입력에 '큰 지출'(대출 포함)·계획 비교에 '큰 지출' 줄 추가 (11/30, 팀장) | 각자 폴더 안만 바뀜 |
| 품질 검사 (11/22) | ✅ W3C HTML·CSS 검사 오류 0개 (원본 5개 + JS 실행 후 화면 6개), Lighthouse 접근성·권장사항·검색 5개 페이지 모두 100 | 홈 카드 태그·글자 색 대비·모바일 헤더 자리 고침 |
| 백엔드(Flask·SQLite) | **보류** | 붙이게 되면 루트에 `backend/` 추가, `store.js` 안쪽만 교체 |

백엔드를 붙여도 페이지 코드는 바꾸지 않아도 되도록 저장을 `FireStore` 한 곳에 모아 두었습니다.

```mermaid
flowchart LR
  pages["각 페이지 JS"]
  store["FireStore 함수<br/>getDraft · updateDraft · savePlan …<br/>(이름은 그대로)"]
  ls[("브라우저<br/>localStorage")]
  api["backend/<br/>Flask API"]
  db[("SQLite")]

  pages --> store
  store -->|"지금"| ls
  store -.->|"나중에 · 보류"| api
  api -.-> db
```
