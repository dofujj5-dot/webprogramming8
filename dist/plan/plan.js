'use strict';

// 공통 기능은 FireData, FireCalc, FireStore를 사용한다.
const form = document.getElementById('finance-form');
const budgetSummary = document.getElementById('budget-summary');

const FIELDS = [
  'age',
  'assets',
  'annualSalary',
  'monthlyIncome',
  'monthlySaving',
  'retireAge',
  'endAge',
  'returnRate',
  'pensionMonthly',
  'pensionStartAge'
];

// 입력 범위를 정하고 저장된 값을 채운다.
function fillFinance(finance) {
  FIELDS.forEach((id) => {
    const input = document.getElementById(id);
    const limit = FireData.financeLimits[id];

    input.min = limit.min;
    input.max = limit.max;
    input.required = !limit.optional;

    // null인 값은 빈칸으로 표시한다. 0은 그대로 표시한다.
    input.value = finance[id] ?? '';
  });
}

// 현재 계획의 생활비를 표시한다.
function renderBudget(budget) {
  budgetSummary.innerHTML = `
    <span class="example-badge">예시 비용</span>
    <h2>은퇴 후 생활비</h2>

    <dl class="budget-totals">
      <div>
        <dt>월평균 생활비</dt>
        <dd id="budget-monthly"></dd>
      </div>
      <div>
        <dt>1년 생활비</dt>
        <dd id="budget-yearly"></dd>
      </div>
    </dl>

    <p class="budget-note">
      월평균 생활비에는 여행비를 12개월로 나눈 금액도 포함됩니다.
    </p>

    <a
      class="button button-outline button-small"
      href="../activities/index.html"
    >
      활동 다시 고르기 →
    </a>
  `;

  document.getElementById('budget-monthly').textContent =
    FireCalc.formatMoney(FireCalc.monthlyCost(budget));

  document.getElementById('budget-yearly').textContent =
    FireCalc.formatMoney(FireCalc.annualCost(budget));
}

// 입력값을 숫자로 읽는다. 빈칸은 null로 둔다.
function readFinance() {
  const finance = {};

  FIELDS.forEach((id) => {
    const input = document.getElementById(id);
    const value = input.value.trim();

    if (input.validity.badInput) {
      finance[id] = NaN;
    } else {
      finance[id] = value === '' ? null : Number(value);
    }
  });

  return finance;
}

// 오류 문구와 입력칸의 오류 상태를 갱신한다.
function showErrors(errors) {
  FIELDS.forEach((id) => {
    const input = document.getElementById(id);
    const error = document.getElementById(`${id}-error`);
    const message = errors[id] || '';

    error.textContent = message;
    error.hidden = !message;

    if (message) {
      input.setAttribute('aria-invalid', 'true');
    } else {
      input.removeAttribute('aria-invalid');
    }
  });
}

// (11/24, 이도훈) 세전 연봉을 입력하면 예상 실수령액을 안내하고 세후 월 소득 칸에 채운다.
// 실제 실수령액을 알면 세후 월 소득 칸을 직접 고쳐 쓰면 된다.
const salaryInput = document.getElementById('annualSalary');
const salaryHint = document.getElementById('annualSalary-hint');
const salaryHintDefault = salaryHint.textContent.trim();

function showSalaryEstimate(fill) {
  const estimate = salaryInput.value.trim() === '' ? null : FireCalc.estimateNetMonthlyIncome(salaryInput.value);
  if (!estimate || estimate.gross === 0) {
    salaryHint.textContent = salaryHintDefault;
    return;
  }
  const money = FireCalc.formatMoney;
  salaryHint.textContent = `예상 실수령액 월 ${money(estimate.net)} (월 세전 ${money(estimate.gross)} − 4대보험 ${money(estimate.insurance)} − 소득세 ${money(estimate.incomeTax)})`;
  if (fill) document.getElementById('monthlyIncome').value = Math.round(estimate.net);
}

salaryInput.addEventListener('input', () => showSalaryEstimate(true));

// 현재 저장된 계획을 화면에 불러온다.
function restoreDraft() {
  const draft = FireStore.getDraft();

  fillFinance(draft.finance);
  showSalaryEstimate(false); // 저장된 세후 월 소득은 그대로 두고 안내만 보여준다
  renderBudget(draft.budget);
  showErrors({});
}

// 결과 보기 버튼을 누르거나 Enter로 제출하면 실행한다.
form.addEventListener('submit', (event) => {
  event.preventDefault();

  const finance = readFinance();
  const validation = FireCalc.validateFinance(finance);
  const income = FireCalc.checkIncome(finance); // 저축이 세후 월 소득보다 크지 않은지
  const errors = Object.assign({}, income.errors, validation.errors);

  showErrors(errors);

  // 오류가 있으면 첫 번째 오류 입력칸으로 이동한다.
  if (!validation.ok || !income.ok) {
    const firstError = FIELDS.find((id) => errors[id]);

    if (firstError) {
      document.getElementById(firstError).focus();
    }

    return;
  }

  // 검사를 통과한 값만 저장한 뒤 결과 페이지로 이동한다.
  FireStore.updateDraft({ finance });
  window.location.href = '../result/index.html';
});

// 처음 페이지를 열 때 실행한다.
restoreDraft();

// 뒤로가기로 화면이 복원될 때도 최신 저장 내용을 표시한다.
window.addEventListener('pageshow', (event) => {
  if (event.persisted) {
    restoreDraft();
  }
});
