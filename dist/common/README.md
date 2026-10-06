# common — 공통 파일 설명서

담당: 이도훈(팀장). **팀원은 이 폴더를 수정하지 않습니다.** 필요한 기능이 없으면 팀장에게 요청하세요.
모든 페이지가 이 파일들을 불러와 같은 디자인, 같은 데이터, 같은 계산을 씁니다.

| 파일 | 하는 일 |
|---|---|
| `base.css` | 색·글꼴·버튼·헤더·푸터·카드·입력칸 등 공통 모양 |
| `layout.js` | 모든 페이지에 같은 헤더(메뉴)와 푸터를 넣음 |
| `data.js` | 예시 데이터 `FireData` (생활 유형, 활동 목록, 입력 기본값) |
| `calc.js` | 계산 함수 `FireCalc` (생활비, 입력 검사, 은퇴 시뮬레이션, 금액 표시) |
| `store.js` | 저장 함수 `FireStore` (페이지 사이 데이터 전달, 계획 저장) |
| `fonts/` | Pretendard 글꼴과 라이선스 |

## 1. 단위 규칙 (모든 페이지 공통)

| 값 | 단위 | 예 |
|---|---|---|
| 금액 | **만원** (숫자) | `160` = 160만 원 |
| 수익률 | **퍼센트 숫자** | `3` = 연 3% |
| 나이 | 세 | `30` |
| `budget.essential`, `budget.hobby` | 한 달 금액 | |
| `budget.travel` | **1년** 금액 | |

화면에 금액을 보여줄 때는 `FireCalc.formatMoney(숫자)`를 쓰면 `'1억 2,345만 원'`처럼 나옵니다.

## 2. 페이지 기본 틀

새 페이지나 내 페이지의 `index.html`은 이 순서를 지킵니다.

```html
<head>
  <link rel="stylesheet" href="../common/base.css">
  <link rel="stylesheet" href="내페이지.css">
  <script src="../common/data.js" defer></script>
  <script src="../common/calc.js" defer></script>
  <script src="../common/store.js" defer></script>
  <script src="../common/layout.js" defer></script>
  <script src="내페이지.js" defer></script>
</head>
<body data-page="activities">       <!-- home / activities / plan / result / compare -->
  <div id="site-header"></div>       <!-- 헤더 자리 -->
  <main id="main"> … </main>
  <div id="site-footer"></div>       <!-- 푸터 자리 -->
</body>
```

- `<script type="module">`은 쓰지 않습니다 (파일을 직접 열면 동작하지 않음).
- 다른 페이지로 가는 링크는 `../plan/index.html`처럼 **`index.html`까지** 씁니다.

## 3. FireData — 예시 데이터 (읽기만)

```js
FireData.lifestyles.slow
// { name: '느긋한 일상', essential: 160, hobby: 20, travel: 240 }

FireData.activities[0]
// { id: 'walk', name: '아침 산책', category: '일상', icon: '🚶',
//   costType: 'monthly', cost: 0, description: '동네 공원을 걷는 하루의 시작' }
// costType: 'monthly'면 cost는 한 달 비용, 'yearly'면 1년 비용

FireData.categories      // ['일상', '운동', '배움', '창작', '여행']
FireData.defaultFinance  // { age: null, assets: null, monthlySaving: null, retireAge: null, endAge: 90, returnRate: 3 }
FireData.sampleFinance   // { age: 30, assets: 5000, monthlySaving: 150, retireAge: 50, endAge: 90, returnRate: 3 } 미리보기·테스트용
FireData.financeLimits.age  // { min: 15, max: 80, label: '현재 나이', unit: '세' }
```

## 4. FireStore — 페이지 사이 데이터 전달

`localStorage`를 직접 쓰지 말고 이 함수만 씁니다. 나중에 백엔드를 붙여도 이 함수 이름은 그대로입니다.

작성 중인 계획(draft)의 모양:

```js
{
  lifestyle: 'slow',
  activities: ['walk', 'cafe'],
  budget: { essential: 160, hobby: 20, travel: 240 },
  finance: { age: 30, assets: 5000, monthlySaving: 150, retireAge: 50, endAge: 90, returnRate: 3 }
}
```

| 함수 | 하는 일 |
|---|---|
| `FireStore.getDraft()` | 작성 중인 계획 가져오기 (없으면 기본값) |
| `FireStore.updateDraft(바꿀부분)` | 일부만 바꿔 저장. `budget`·`finance`는 넘긴 칸만 바뀜 |
| `FireStore.resetDraft()` | 작성 중인 계획 초기화 |
| `FireStore.savePlan(이름)` | 작성 중인 계획을 이름 붙여 저장 → 저장된 계획 반환 (`id`, `name`, `savedAt` 추가) |
| `FireStore.listPlans()` | 저장한 계획 목록 (배열) |
| `FireStore.getPlan(id)` | 저장한 계획 하나 |
| `FireStore.deletePlan(id)` | 저장한 계획 삭제 |
| `FireStore.loadPlanToDraft(id)` | 저장한 계획을 다시 작성 중인 계획으로 불러오기 |

```js
FireStore.updateDraft({ activities: ['walk', 'cafe'] });   // 활동만 바뀜
FireStore.updateDraft({ finance: { age: 30 } });           // 나이만 바뀜, 나머지 finance는 그대로
```

## 5. FireCalc — 계산

| 함수 | 결과 |
|---|---|
| `FireCalc.annualCost(budget)` | 1년 생활비 = (essential + hobby) × 12 + travel |
| `FireCalc.monthlyCost(budget)` | 월평균 생활비 = 1년 생활비 ÷ 12 |
| `FireCalc.findActivity(id)` | id로 활동 하나 찾기 (없으면 `null`) |
| `FireCalc.activitiesCost(ids)` | `{ monthly, yearly, monthlyAverage }` 고른 활동 비용 합계 |
| `FireCalc.budgetFromActivities(ids, essential)` | 고른 활동으로 만든 budget `{ essential, hobby, travel }` |
| `FireCalc.validateFinance(finance)` | `{ ok, errors }` 입력 검사. errors 예: `{ age: '현재 나이를 입력해 주세요.' }` |
| `FireCalc.simulate(plan)` | 은퇴 시뮬레이션 결과 (아래) |
| `FireCalc.findEarliestRetireAge(plan)` | 가장 빠른 은퇴 가능 나이, 없으면 `null` ('계산 범위 내 미충족') |
| `FireCalc.formatMoney(만원)` | `12345` → `'1억 2,345만 원'`, `0` → `'0원'` |

```js
FireCalc.activitiesCost(['cafe', 'domestic_trip'])
// { monthly: 8, yearly: 240, monthlyAverage: 28 }

const result = FireCalc.simulate(FireStore.getDraft());
// 입력이 덜 되어 있으면: { ok: false, errors: { … } }
// 입력이 올바르면 (예: 30세, 자산 5,000만, 월 저축 150만, 50세 은퇴, 90세까지, 연 3%, 월 생활비 200만):
// {
//   ok: true,
//   monthlyCost: 200,          // 월평균 생활비
//   annualCost: 2400,          // 1년 생활비
//   assetsAtRetire: 58059,     // 은퇴 나이의 자산
//   depletedAge: null,         // 자산이 바닥나는 나이 (끝까지 유지되면 null)
//   lastsUntilEnd: true,       // 계획 종료 나이까지 유지되는지
//   finalAssets: 5952,         // 계획 종료 나이의 자산
//   yearly: [{ age: 30, assets: 5000, phase: 'saving' }, …],  // 나이별 자산 (phase: 'saving' 저축기 / 'retired' 은퇴 후)
//   assumptions: ['모든 금액은 현재 가치 기준…', …]           // 결과 화면에 보여줄 계산 가정
// }
```

계산 방식: 매달 `자산 × (1 + 월 수익률)`에 은퇴 전에는 월 저축액을 더하고, 은퇴 후에는 월평균 생활비를 뺍니다. 자산이 0 아래로 내려가면 0으로 두고 그때 나이를 `depletedAge`로 기록합니다. 가정은 `FireCalc.ASSUMPTIONS`에 있습니다.

## 6. 공통 CSS 클래스 (base.css)

| 클래스 | 용도 |
|---|---|
| `.container` | 가운데 정렬된 본문 폭 |
| `.page-hero` + `.eyebrow` + `h1` + `p` | 하위 페이지 제목 영역 |
| `.page-body` | 제목 아래 본문 영역 |
| `.page-actions` | 이전/다음 버튼 줄 |
| `.button` + `.button-dark` / `.button-lime` / `.button-outline` / `.button-small` | 버튼 |
| `.card`, `.card.selected` | 카드, 선택된 카드 |
| `.notice`, `.example-badge` | 안내 문구, '예시' 표시 |
| `.field` + `label` + `.input` + `.hint` + `.error-text` | 입력칸 한 묶음 |
| `.input-with-unit` | 입력칸 옆에 단위(세, 만원) 붙이기 |
| `.table` | 표 |
| `.empty-state` | "아직 없어요" 빈 상태 안내 |
| `input[type=range]` | 슬라이더 모양 (채워진 정도는 JS에서 `--progress` 지정) |
| `.visually-hidden` | 화면에는 안 보이고 화면낭독기만 읽는 글자 |

색 변수: `--ink`(짙은 초록), `--lime`(연두), `--muted`(회색 글자), `--line`(테두리), `--soft`(연한 배경), `--selected` / `--selected-line`(선택 상태), `--danger`(오류 빨강).
