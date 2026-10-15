'use strict';

// 내 정보 입력 페이지 — 담당: 이상민
// 공통 기능은 FireData, FireCalc, FireStore를 사용한다.

const draft = FireStore.getDraft();
const form = document.getElementById('finance-form');

// 마지막 두 항목인 국민연금 입력칸은 선택 항목이다.
const FIELDS = [
  'age',
  'assets',
  'monthlySaving',
  'retireAge',
  'endAge',
  'returnRate',
  'pensionMonthly',
  'pensionStartAge'
];

// 각 입력칸의 허용 범위를 공통 데이터와 같게 맞춘다.
FIELDS.forEach((id) => {
  const input = document.getElementById(id);
  const limit = FireData.financeLimits[id];

  input.min = limit.min;
  input.max = limit.max;
});

// TODO 1: draft.finance의 값을 입력칸에 채우기.
// null이면 빈칸으로 표시한다.

// TODO 2: #budget-summary에 월평균·1년 생활비 표시하기.
// FireCalc.monthlyCost(), annualCost(), formatMoney()를 사용한다.

// TODO 3: 제출 시 새로고침을 막고 입력값을 숫자로 읽기.
// 빈칸은 null로 처리한다.

// TODO 4: FireCalc.validateFinance(finance)로 검사하기.
// 오류 문구와 aria-invalid를 표시하고 첫 오류 칸으로 이동한다.

// TODO 5: 오류가 없으면 저장하고 결과 페이지로 이동하기.
// FireStore.updateDraft({ finance })를 사용한다.

console.log('[plan] 지금 계획:', draft);
console.log('[plan] 입력 허용 범위:', FireData.financeLimits);
