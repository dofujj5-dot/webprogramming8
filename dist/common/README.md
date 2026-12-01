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
| 수익률 | **물가를 뺀 실질 수익률, 퍼센트 숫자** | `2` = 연 2% (예: 예금 이자 3% − 물가 2% = 1%) |
| 자산 | 바로 꺼내 쓸 수 있는 돈만 (지금 사는 집 등 제외) | |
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
FireData.defaultFinance
// { age: null, assets: null, monthlySaving: null, retireAge: null, endAge: 90,
//   returnRate: 2, pensionMonthly: null, pensionStartAge: 65, annualSalary: null, monthlyIncome: null }
// annualSalary(세전 연봉)·monthlyIncome(세후 월 소득)은 선택. 소득을 넣으면 결과에 필요한 세후 월 소득과 저축률이 나옴
FireData.sampleFinance   // 미리보기·테스트용 예시 값
// { age: 30, assets: 3000, monthlySaving: 100, retireAge: 55, endAge: 90,
//   returnRate: 2, pensionMonthly: 80, pensionStartAge: 65, monthlyIncome: 300 }
FireData.financeLimits.age             // { min: 15, max: 80, label: '현재 나이(만 나이)', unit: '세' }
FireData.financeLimits.pensionMonthly  // { min: 0, max: 500, label: '국민연금 예상 월 수령액', unit: '만원', optional: true }
// optional: true인 칸(국민연금 2개)은 비워도 됩니다. 비우면 연금 0원, 시작 나이 65세로 계산.
// integer: true인 칸(나이 4개)은 정수만 받습니다. 30.5처럼 입력하면 입력 검사에서 막습니다.
// label은 오류 문구에 들어가는 칸 이름입니다. 내 정보 입력 화면의 입력칸 이름과 같게 둡니다.
FireData.salaryRules  // 세전 연봉 → 세후 월 소득 계산 기준 (2026년 4대보험 근로자 부담 요율, 소득세 구간)
FireData.budgetLimits.essential  // 월 기본 생활비 슬라이더 범위 { min: 50, max: 400, step: 10 } (홈·결과 화면과 같음)
FireData.customActivityLimits  // 직접 추가하는 활동의 입력 범위
// { nameMaxLength: 20, maxCount: 10, cost: { monthly: { min: 0, max: 300 }, yearly: { min: 0, max: 3000 } } }
FireData.bigExpensePresets  // 내 정보 입력 '큰 지출'의 예시 항목 (금액은 예시, 만원)
// [{ id: 'wedding', name: '결혼', icon: '💍', cost: 3000, afterYears: 3 }, 자동차 3,000만(5년 뒤),
//  내 집 마련 5억(10년 뒤, loan: { amount: 30000, rate: 4, years: 30 })]
// afterYears: 현재 나이에서 몇 년 뒤를 처음 나이로 둘지. cost는 대출을 포함한 전체 금액
FireData.bigExpenseLimits   // 큰 지출 입력 범위
// { nameMaxLength: 20, maxCount: 10, cost: { min: 1, max: 1000000 }, loanRate: { min: 0, max: 20 }, loanYears: { min: 1, max: 50 } }
// 나이 범위는 현재 나이 ~ 계획 종료 나이 − 1세 (FireCalc.bigExpenseAgeRange), 대출 금액은 1만 원 ~ 그 지출의 금액
```

## 4. FireStore — 페이지 사이 데이터 전달

`localStorage`를 직접 쓰지 말고 이 함수만 씁니다. 나중에 백엔드를 붙여도 이 함수 이름은 그대로입니다.

작성 중인 계획(draft)의 모양:

```js
{
  lifestyle: 'slow',
  activities: ['walk', 'cafe', 'custom-…'],   // 직접 추가한 활동의 id도 들어감
  customActivities: [                          // 직접 추가한 활동 (고르지 않은 것도 보관). 기본값 []
    { id: 'custom-…', name: '캠핑', category: '직접 추가', icon: '✏️', costType: 'yearly', cost: 150, description: '내가 직접 추가한 활동' }
  ],
  budget: { essential: 160, hobby: 20, travel: 240 },
  finance: { age: 30, assets: 3000, monthlySaving: 100, retireAge: 55, endAge: 90,
             returnRate: 2, pensionMonthly: 80, pensionStartAge: 65 },
  bigExpenses: [                               // 큰 지출 (만원). 기본값 [], 내 정보 입력에서 씀
    { id: 'expense-…', name: '결혼', icon: '💍', age: 33, cost: 3000, loan: null },
    { id: 'expense-…', name: '내 집 마련', icon: '🏠', age: 40, cost: 50000,
      loan: { amount: 30000, rate: 4, years: 30 } }   // 대출 금액(만원), 연 금리(%), 상환 기간(년)
  ]
}
```

| 함수 | 하는 일 |
|---|---|
| `FireStore.getDraft()` | 작성 중인 계획 가져오기 (없으면 기본값) |
| `FireStore.updateDraft(바꿀부분)` | 일부만 바꿔 저장. `budget`·`finance`는 넘긴 칸만 바뀜. `activities`·`customActivities`·`bigExpenses`는 넘긴 목록으로 바뀜 |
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
| `FireCalc.findActivity(id, customActivities)` | id로 활동 하나 찾기 (없으면 `null`). 직접 추가한 활동도 찾으려면 `customActivities`를 넘김 |
| `FireCalc.activitiesCost(ids, customActivities)` | `{ monthly, yearly, monthlyAverage }` 고른 활동 비용 합계 |
| `FireCalc.budgetFromActivities(ids, essential, customActivities)` | 고른 활동으로 만든 budget `{ essential, hobby, travel }`. 월 비용은 hobby, 1년 비용은 travel에 더함 |
| `FireCalc.validateCustomActivity(활동, customActivities)` | `{ ok, errors }` 직접 추가 입력 검사. 활동 `{ name, costType, cost }`, errors 칸: `count`·`name`·`costType`·`cost` |
| `FireCalc.validateFinance(finance)` | `{ ok, errors }` 입력 검사. errors 예: `{ age: '현재 나이(만 나이)를 입력해 주십시오.' }` |
| `FireCalc.bigExpenseAgeRange(finance)` | 큰 지출 나이로 쓸 수 있는 범위 `{ min: 현재 나이, max: 계획 종료 나이 − 1 }` |
| `FireCalc.validateBigExpense(지출, finance, bigExpenses)` | `{ ok, errors }` 큰 지출 입력 검사. 지출 `{ name, age, cost, loan }`, errors 칸: `count`·`name`·`age`·`cost`·`loanAmount`·`loanRate`·`loanYears`. 고치는 중인 항목은 `bigExpenses`에서 빼고 넘김 |
| `FireCalc.loanMonthly(대출 금액, 연 금리, 상환 기간)` | 원리금균등 월 상환액(만원). 월 금리 = 연 금리 ÷ 12. `loanMonthly(30000, 4, 30)` → 약 143 |
| `FireCalc.simulate(plan)` | 은퇴 시뮬레이션 결과 (아래) |
| `FireCalc.findEarliestRetireAge(plan)` | 가장 빠른 은퇴 가능 나이, 없으면 `null` ('계산 범위 내 미충족') |
| `FireCalc.findRequiredSaving(plan)` | 희망 은퇴 나이에 은퇴해도 계획 종료 나이까지 유지되는 최소 월 저축액(만원, 1만 원 단위). 월 저축 입력 최댓값(1억 원)으로도 안 되면 `null` |
| `FireCalc.estimateNetMonthlyIncome(세전 연봉)` | 세후 월 소득(예상 실수령액). `{ gross, insurance, incomeTax, net }` 월 금액(만원). 2026년 4대보험·소득세, 본인 1명·비과세 수당 없음 기준 단순 계산. 잘못된 값이면 `null` |
| `FireCalc.salaryForNetIncome(세후 월 소득)` | 그 실수령액을 받으려면 필요한 세전 연봉(만원, 10만 원 단위로 올림). 연봉 10억 원으로도 안 되면 `null` |
| `FireCalc.neededIncome(plan, 월 저축)` | 그만큼 저축하며 지금처럼 생활하려면 필요한 소득 `{ income, spending, basis, salary }`. 지금 지출 = 세후 월 소득 − 월 저축액, 소득을 안 넣었으면 이 계획의 월평균 생활비(`basis: 'budget'`) |
| `FireCalc.savingRate(finance)` | 저축률 = 월 저축액 ÷ 세후 월 소득. 소득이 없으면 `null` |
| `FireCalc.incomeForSaving(finance, 월 저축)` | 지금 지출(세후 월 소득 − 월 저축액)을 그대로 두고 그만큼 저축하려면 필요한 세후 월 소득. 소득이 없으면 `null` |
| `FireCalc.checkIncome(finance)` | `{ ok, errors }` 내 정보 입력용 추가 검사: 월 저축액이 세후 월 소득보다 크면 `errors.monthlySaving` |
| `FireCalc.findAffordableEssential(plan)` | 희망 은퇴 나이·월 저축은 그대로 두고 계획 종료 나이까지 유지되는 가장 큰 월 기본 생활비(만원, 50~400만 원·10만 원 단위). 50만 원으로도 안 되면 `null` |
| `FireCalc.formatMoney(만원)` | `12345` → `'1억 2,345만 원'`, `0` → `'0원'` |

```js
FireCalc.activitiesCost(['cafe', 'domestic_trip'])
// { monthly: 8, yearly: 240, monthlyAverage: 28 }

const result = FireCalc.simulate(FireStore.getDraft());
// 입력이 덜 되어 있으면: { ok: false, errors: { … } }
// 입력이 올바르면 (예: 30세, 자산 5,000만, 월 저축 150만, 50세 은퇴, 90세까지, 실질 3%, 국민연금 없음, 월 생활비 200만):
// {
//   ok: true,
//   monthlyCost: 200,          // 월평균 생활비
//   annualCost: 2400,          // 1년 생활비
//   assetsAtRetire: 58059,     // 은퇴 나이의 자산
//   depletedAge: null,         // 자산이 바닥나는 나이 (끝까지 유지되면 null)
//   lastsUntilEnd: true,       // 계획 종료 나이까지 유지되는지
//   finalAssets: 5952,         // 계획 종료 나이의 자산
//   yearly: [{ age: 30, assets: 5000, phase: 'saving' }, …],  // 나이별 자산 (phase: 'saving' 저축기 / 'retired' 은퇴 후)
//   pensionMonthly: 0,         // 계산에 쓴 국민연금 월 수령액 (입력 안 했으면 0)
//   pensionStartAge: 65,       // 계산에 쓴 국민연금 시작 나이
//   bigExpenses: [],           // 계산에 넣은 큰 지출 [{ id, name, age, cost, own: 자기 돈, loan: null | { amount, rate, years, monthly } }]
//                              //   (나이 순서, 범위 밖 나이는 빠짐)
//   bigExpenseTotal: 0,        // 계산에 넣은 큰 지출 금액 합계 (대출 포함)
//   shortfall: null,           // 자기 돈을 낼 자산이 모자라 처음 바닥났으면 { age, name, cost: 낼 자기 돈, assets: 그때 자산, lacking: 모자란 금액 }
//   assumptions: ['모든 금액은 지금 돈의 가치 기준…', …]      // 결과 화면에 보여줄 계산 가정 7개
// }
```

계산 방식 (매달 반복):

```
자산 = 자산 × (1 + 월 실질 수익률)
     + (은퇴 전이면 월 저축액, 은퇴 후면 − 월평균 생활비)
     + (국민연금 시작 나이부터 국민연금 월 수령액)
     − (대출이 있으면 상환 기간 동안 대출 월 상환액)
큰 지출: 정한 나이가 되는 해 첫 달에 − 자기 돈(금액 − 대출) (같은 나이 여러 건은 합계)
```

- 금액은 모두 지금 돈 가치 기준이라 물가 상승을 따로 계산하지 않고, 대신 수익률을 실질 수익률(물가를 뺀 값)로 받습니다.
- 자산이 0 아래로 내려가면 0으로 두고 그때 나이를 `depletedAge`로 기록합니다. 나중에 연금으로 다시 늘어나도 '중간에 바닥남'으로 봅니다.
- 큰 지출의 자기 돈이 그때 자산보다 크면 자산을 0으로 두고 그 나이를 `depletedAge`로 기록합니다(은퇴 전이어도 같음). 이때 `shortfall`에 무엇이 얼마나 모자랐는지 담깁니다. 나이별 자산(`yearly`)은 그 나이의 자기 돈을 뺀 뒤 금액입니다.
- 대출 월 상환액은 원리금균등 방식으로 계산해, 지출 나이의 첫 달부터 상환 기간 동안 매달 뺍니다(은퇴 전후 모두). 물가가 올라도 같은 금액으로 계산하므로 실제 부담보다 조금 크게 잡힙니다. 지금 갚고 있는 대출은 월 저축액에 이미 반영됐다고 봅니다.
- 반영하지 않은 것: 세금, 건강보험료, 나이에 따라 늘어나는 의료비, 해마다 달라지는 수익률. 결과 화면의 '계산 방법과 가정'에 그대로 안내합니다.
- 계산 가정 문장은 `FireCalc.ASSUMPTIONS`(공통 5개) + 국민연금 입력 여부에 따른 1개 + 큰 지출 입력 여부에 따른 1개입니다.
- 검증 (설치할 것 없음, Node.js만 있으면 됨):
  - `node tests/calc.test.js` — 손계산·복리 공식과 대표 예시 비교, 입력 검사
  - `node tests/calc-cases.test.js` — 약 9만 건: 따로 작성한 기준 계산과 무작위 계획 3,000개 비교, 논리 규칙(저축↑·수익률↑·연금↑이면 나빠지지 않음, 큰 지출을 더하면 좋아지지 않음 등), 활동 조합 32,768개 전부, 입력 경계값 조합 8,748개, 잘못된 입력 차단, 저장 반복, 큰 지출이 있는 계획 비교
  - 계산을 고친 뒤에는 두 파일 모두 "통과"가 나와야 합니다.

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
| `.empty-state` | "저장한 계획 없음" 같은 빈 상태 안내 |
| `input[type=range]` | 슬라이더 모양 (채워진 정도는 JS에서 `--progress` 지정) |
| `.visually-hidden` | 화면에는 안 보이고 화면낭독기만 읽는 글자 |

색 변수: `--ink`(짙은 초록), `--lime`(연두), `--muted`(회색 글자), `--line`(테두리), `--soft`(연한 배경), `--selected` / `--selected-line`(선택 상태), `--danger`(오류 빨강).
