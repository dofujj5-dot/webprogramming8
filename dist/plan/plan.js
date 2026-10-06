'use strict';

// 내 정보 입력 페이지 — 담당: 이상민
// 할 일 목록: TODO.md / 공통 함수 설명: ../common/README.md
// FireData(예시 데이터), FireCalc(계산), FireStore(저장)는 common 폴더에서 이미 불러와져 있습니다.

const draft = FireStore.getDraft();
const form = document.getElementById('finance-form');
// 입력칸 id 목록. 마지막 두 개(국민연금)는 선택 항목이라 비워도 된다.
const FIELDS = ['age', 'assets', 'monthlySaving', 'retireAge', 'endAge', 'returnRate', 'pensionMonthly', 'pensionStartAge'];

// TODO 1: 페이지를 열면 draft.finance의 값을 각 입력칸에 채운다. 값이 null이면 빈칸으로 둔다.
//         예) document.getElementById('age').value = draft.finance.age ?? '';

// TODO 2: #budget-summary에 지금 계획의 생활비를 표시한다.
//         월평균: FireCalc.monthlyCost(draft.budget), 1년: FireCalc.annualCost(draft.budget)
//         금액 글자는 FireCalc.formatMoney(숫자)를 쓰면 '200만 원'처럼 나온다.

// TODO 3: 폼을 제출하면(submit) event.preventDefault()로 새로고침을 막고,
//         FIELDS의 각 칸 값을 숫자로 읽어 finance 객체를 만든다. 빈칸은 null.

// TODO 4: FireCalc.validateFinance(finance)로 검사한다. 결과: { ok, errors: { age: '…', … } }
//         오류가 있는 칸은 아래 <p id="○○-error">에 문구를 보여주고, 입력칸에 aria-invalid="true"를 붙인다.

// TODO 5: 오류가 없으면 FireStore.updateDraft({ finance })로 저장하고 '../result/index.html'로 이동한다.

console.log('[plan] 지금 계획:', draft);
console.log('[plan] 입력 허용 범위:', FireData.financeLimits);
