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

// ---------- 큰 지출 (선택, 11/30 이도훈) ----------
// 결혼·자동차·내 집 마련처럼 한 번에 나가는 돈. 줄마다 이름·나이·금액과, 대출이 있으면 대출 금액·연 금리·상환 기간.
// 결과 보기 버튼을 누를 때 재정 정보와 함께 검사(FireCalc.validateBigExpense)하고 저장한다.
const expenseList = document.getElementById('expense-list');
const expenseStatus = document.getElementById('expense-status');
const EXPENSE_KEYS = ['name', 'age', 'cost', 'loanAmount', 'loanRate', 'loanYears'];
let expenseSequence = 0;

// 요소 만들기 도우미: make('p', 'class', '글자'). 글자는 textContent로 넣는다.
function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// 라벨 + 입력칸 (+ 단위). key는 줄 안에서 입력칸을 찾는 이름 (data-key)
function expenseInput(row, key, labelText, unit, attrs) {
  const field = make('div', `expense-field expense-${key}`);
  const input = make('input', 'input');
  input.id = `${row.dataset.id}-${key}`;
  input.dataset.key = key;
  Object.entries(attrs).forEach(([name, value]) => input.setAttribute(name, value));
  const label = make('label', '', labelText);
  label.htmlFor = input.id;
  if (unit) {
    const box = make('div', 'input-with-unit');
    box.append(input, make('span', '', unit));
    field.append(label, box);
  } else {
    field.append(label, input);
  }
  return field;
}

// 숫자 칸 읽기. 빈칸은 null, 숫자가 아니면 NaN (readFinance와 같은 규칙)
function readNumber(input) {
  if (input.validity.badInput) return NaN;
  const value = input.value.trim();
  return value === '' ? null : Number(value);
}

function readExpenseRow(row) {
  const get = (key) => row.querySelector(`[data-key="${key}"]`);
  return {
    id: row.dataset.id,
    name: get('name').value.trim(),
    icon: row.dataset.icon,
    age: readNumber(get('age')),
    cost: readNumber(get('cost')),
    loan: get('hasLoan').checked
      ? { amount: readNumber(get('loanAmount')), rate: readNumber(get('loanRate')), years: readNumber(get('loanYears')) }
      : null
  };
}

// 줄 아래에 자기 돈과 대출 월 상환액을 바로 계산해 보여준다.
function updateExpenseCalc(row) {
  const item = readExpenseRow(row);
  const calc = row.querySelector('.expense-calc');
  const money = FireCalc.formatMoney;
  if (!(item.cost > 0)) {
    calc.textContent = '';
    return;
  }
  if (!item.loan) {
    calc.textContent = `자기 돈 ${money(item.cost)} (대출 없음)`;
    return;
  }
  const { amount, rate, years } = item.loan;
  if (!(amount > 0 && amount <= item.cost && rate >= 0 && Number.isInteger(years) && years >= 1)) {
    calc.textContent = '대출 금액·금리·기간을 모두 입력하면 월 상환액 계산';
    return;
  }
  const ages = Number.isInteger(item.age) ? ` (${item.age}~${item.age + years - 1}세)` : '';
  calc.textContent = `자기 돈 ${money(item.cost - amount)} · 대출 월 ${money(FireCalc.loanMonthly(amount, rate, years))} 상환${ages}`;
}

// 큰 지출 한 줄. item: { id, name, icon, age, cost, loan }
function expenseRow(item) {
  const limits = FireData.bigExpenseLimits;
  const loan = item.loan || {};
  const row = make('fieldset', 'expense-item');
  row.dataset.id = item.id;
  row.dataset.icon = item.icon || '✏️';

  const head = make('div', 'expense-head');
  const icon = make('span', 'expense-icon', row.dataset.icon);
  icon.setAttribute('aria-hidden', 'true');
  const remove = make('button', 'button button-small button-outline expense-remove', '삭제');
  remove.type = 'button';
  head.append(icon, expenseInput(row, 'name', '지출 이름', '',
    { type: 'text', maxlength: limits.nameMaxLength, autocomplete: 'off', placeholder: '예: 자녀 교육', value: item.name || '' }), remove);

  const grid = make('div', 'expense-grid');
  grid.append(
    expenseInput(row, 'age', '나이', '세', { type: 'number', inputmode: 'numeric', step: 1, placeholder: '예: 40', value: item.age ?? '' }),
    expenseInput(row, 'cost', '금액 (대출 포함 전체)', '만원',
      { type: 'number', inputmode: 'decimal', step: 'any', min: limits.cost.min, max: limits.cost.max, placeholder: '예: 50000', value: item.cost ?? '' }));

  const toggle = make('label', 'expense-loan-toggle');
  const check = make('input');
  check.type = 'checkbox';
  check.dataset.key = 'hasLoan';
  check.checked = Boolean(item.loan);
  toggle.append(check, ' 대출 있음');

  const loanBox = make('div', 'expense-loan');
  loanBox.hidden = !item.loan;
  loanBox.append(
    expenseInput(row, 'loanAmount', '대출 금액', '만원',
      { type: 'number', inputmode: 'decimal', step: 'any', min: limits.cost.min, placeholder: '예: 30000', value: loan.amount ?? '' }),
    expenseInput(row, 'loanRate', '연 금리', '%',
      { type: 'number', inputmode: 'decimal', step: 'any', min: limits.loanRate.min, max: limits.loanRate.max, placeholder: '예: 4', value: loan.rate ?? '' }),
    expenseInput(row, 'loanYears', '상환 기간', '년',
      { type: 'number', inputmode: 'numeric', step: 1, min: limits.loanYears.min, max: limits.loanYears.max, placeholder: '예: 30', value: loan.years ?? '' }));

  const error = make('p', 'error-text');
  error.id = `${item.id}-error`;
  error.hidden = true;
  row.append(make('legend', 'visually-hidden'), head, grid, toggle, loanBox, make('p', 'expense-calc'), error);
  row.querySelectorAll('.input').forEach((input) => input.setAttribute('aria-describedby', error.id));

  check.addEventListener('change', () => {
    loanBox.hidden = !check.checked;
    updateExpenseCalc(row);
    if (check.checked) row.querySelector('[data-key="loanAmount"]').focus();
  });
  row.addEventListener('input', () => updateExpenseCalc(row));
  remove.addEventListener('click', () => removeExpense(row));
  updateExpenseCalc(row);
  return row;
}

// 줄 번호(화면 읽기 프로그램용 제목)를 다시 매긴다.
function numberExpenseRows() {
  expenseList.querySelectorAll('.expense-item').forEach((row, index) => {
    row.querySelector('legend').textContent = `큰 지출 ${index + 1}`;
  });
}

function renderExpenses(list) {
  expenseList.replaceChildren(...(list || []).map((item) => expenseRow(item)));
  numberExpenseRows();
  expenseStatus.textContent = '';
}

function addExpense(item) {
  const max = FireData.bigExpenseLimits.maxCount;
  if (expenseList.children.length >= max) {
    expenseStatus.textContent = `큰 지출은 ${max}개까지입니다. 안 쓰는 항목을 먼저 삭제해 주십시오.`;
    return null;
  }
  expenseSequence += 1;
  const row = expenseRow(Object.assign({ id: `expense-${Date.now().toString(36)}-${expenseSequence}` }, item));
  expenseList.append(row);
  numberExpenseRows();
  expenseStatus.textContent = item.name ? `${item.name} 추가 완료` : '빈 줄 추가 완료';
  return row;
}

function removeExpense(row) {
  const rows = [...expenseList.children];
  const index = rows.indexOf(row);
  const name = readExpenseRow(row).name || '큰 지출';
  row.remove();
  numberExpenseRows();
  expenseStatus.textContent = `${name} 삭제 완료`;
  // 지운 줄의 다음 줄(없으면 앞 줄)의 삭제 버튼, 줄이 없으면 직접 추가 버튼으로 키보드 위치를 옮긴다.
  const left = expenseList.querySelectorAll('.expense-remove');
  (left[Math.min(index, left.length - 1)] || document.getElementById('expense-add')).focus();
}

// 예시 항목의 처음 나이: 입력한 현재 나이 + afterYears (계획 종료 나이 − 1을 넘지 않게). 현재 나이가 비었으면 빈칸.
function presetAge(preset) {
  const age = readNumber(document.getElementById('age'));
  const endAge = readNumber(document.getElementById('endAge'));
  if (!Number.isInteger(age)) return '';
  const target = age + preset.afterYears;
  return Number.isInteger(endAge) && endAge > age ? Math.min(target, endAge - 1) : target;
}

function setupExpenseButtons() {
  const money = FireCalc.formatMoney;
  const presets = document.getElementById('expense-presets');
  FireData.bigExpensePresets.forEach((preset) => {
    const button = make('button', 'button button-small button-outline expense-preset', `+ ${preset.icon} ${preset.name}`);
    button.type = 'button';
    // 화면 읽기 프로그램에는 '결혼 추가, 예시 3,000만 원'처럼 읽히게 숨은 글자를 넣는다
    button.append(make('span', 'visually-hidden', ' 추가, '),
      make('span', 'expense-preset-cost', `예시 ${money(preset.cost)}${preset.loan ? ` (대출 ${money(preset.loan.amount)})` : ''}`));
    button.addEventListener('click', () => addExpense({ name: preset.name, icon: preset.icon, cost: preset.cost,
      age: presetAge(preset), loan: preset.loan ? Object.assign({}, preset.loan) : null }));
    presets.append(button);
  });
  document.getElementById('expense-add').addEventListener('click', () => {
    const row = addExpense({ name: '', icon: '✏️', age: '', cost: '', loan: null });
    if (row) row.querySelector('[data-key="name"]').focus();
  });
}

// 결과 보기 전에 줄마다 검사한다. 잘못된 칸은 빨간 테두리와 줄 아래 문구로 표시.
// 반환: { ok, list: 저장할 목록, firstInvalid: 첫 번째 잘못된 입력칸 }
function checkBigExpenses(finance) {
  const list = [];
  let firstInvalid = null;
  expenseList.querySelectorAll('.expense-item').forEach((row) => {
    const item = readExpenseRow(row);
    const check = FireCalc.validateBigExpense(item, finance, list);
    EXPENSE_KEYS.forEach((key) => {
      const input = row.querySelector(`[data-key="${key}"]`);
      if (check.errors[key]) {
        input.setAttribute('aria-invalid', 'true');
        if (!firstInvalid) firstInvalid = input;
      } else {
        input.removeAttribute('aria-invalid');
      }
    });
    const messages = EXPENSE_KEYS.map((key) => check.errors[key]).filter(Boolean);
    const error = row.querySelector('.error-text');
    error.textContent = messages.join(' ');
    error.hidden = messages.length === 0;
    list.push(item);
  });
  return { ok: firstInvalid === null, list, firstInvalid };
}

setupExpenseButtons();

// 현재 저장된 계획을 화면에 불러온다.
function restoreDraft() {
  const draft = FireStore.getDraft();

  fillFinance(draft.finance);
  showSalaryEstimate(false); // 저장된 세후 월 소득은 그대로 두고 안내만 보여준다
  renderBudget(draft.budget);
  renderExpenses(draft.bigExpenses);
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

  // (11/30, 이도훈) 큰 지출도 검사 (나이 범위가 재정 정보로 정해짐)
  const expenses = checkBigExpenses(finance);
  if (!expenses.ok) {
    expenses.firstInvalid.focus();
    return;
  }

  // 검사를 통과한 값만 저장한 뒤 결과 페이지로 이동한다.
  FireStore.updateDraft({ finance, bigExpenses: expenses.list });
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
