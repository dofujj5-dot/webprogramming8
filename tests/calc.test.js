// FIRE DAY 공통 계산·저장 검증 — 담당: 이도훈(팀장)
// 실행: node tests/calc.test.js   (설치할 것 없음. Node.js만 있으면 됨)
// 계산 결과를 손계산·복리 공식과 비교하고, 잘못된 입력을 막는지 확인한다.

'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert/strict');

const COMMON = path.join(__dirname, '..', 'dist', 'common');
const mem = {};
const ctx = { console, localStorage: { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); } } };
ctx.window = ctx;
vm.createContext(ctx);
['data.js', 'calc.js', 'store.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(COMMON, f), 'utf8'), ctx, { filename: f }));
const { FireData: D, FireCalc: C, FireStore: S } = ctx;

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok   -', name); } catch (e) { console.log('FAIL -', name, '\n      ', e.message); process.exitCode = 1; }
}

const BUDGET = { essential: 160, hobby: 20, travel: 240 }; // 월평균 200만 원
const plan = (finance, budget = BUDGET) => ({
  budget, finance: Object.assign({ age: 30, assets: 5000, monthlySaving: 150, retireAge: 50, endAge: 90, returnRate: 0 }, finance)
});

test('생활비: 생활 유형 3가지 합계', () => {
  assert.equal(C.annualCost(D.lifestyles.slow), 2400);
  assert.equal(C.annualCost(D.lifestyles.explore), 2700);
  assert.equal(C.annualCost(D.lifestyles.create), 2640);
  assert.equal(C.monthlyCost(D.lifestyles.slow), 200);
});

test('활동 비용: 월·연 합계와 생활비 반영', () => {
  assert.deepEqual({ ...C.activitiesCost(['cafe', 'domestic_trip']) }, { monthly: 8, yearly: 240, monthlyAverage: 28 });
  assert.deepEqual({ ...C.budgetFromActivities(['cafe', 'domestic_trip'], 160) }, { essential: 160, hobby: 8, travel: 240 });
});

test('수익률 0%: 손계산과 같음 (은퇴 때 4억 1,000만, 67세 소진, 가장 빠른 은퇴 64세)', () => {
  const r = C.simulate(plan({}));
  assert.equal(r.assetsAtRetire, 5000 + 150 * 12 * 20);
  assert.equal(r.depletedAge, 50 + Math.floor(41000 / 2400));
  assert.equal(C.findEarliestRetireAge(plan({})), 64);
});

test('수익률 3%: 저축기 자산이 복리 공식과 같음', () => {
  const m = Math.pow(1.03, 1 / 12) - 1, n = 240;
  const formula = 5000 * Math.pow(1 + m, n) + 150 * (Math.pow(1 + m, n) - 1) / m;
  assert.equal(C.simulate(plan({ returnRate: 3 })).assetsAtRetire, Math.round(formula));
});

test('수익률 3%: 인출기 소진 나이가 공식으로 구한 값과 같음', () => {
  const m = Math.pow(1.03, 1 / 12) - 1;
  let balance = 5000 * Math.pow(1 + m, 240) + 150 * (Math.pow(1 + m, 240) - 1) / m, months = 0;
  while (balance > 0) { balance = balance * (1 + m) - 200; months++; }
  assert.equal(C.simulate(plan({ returnRate: 3, endAge: 110 })).depletedAge, 50 + Math.floor((months - 1) / 12));
});

test('국민연금: 65세부터 월 100만 → 69세 소진, 월 200만이면 끝까지 유지', () => {
  assert.equal(C.simulate(plan({ pensionMonthly: 100, pensionStartAge: 65 })).depletedAge, 69);
  const full = C.simulate(plan({ pensionMonthly: 200 }));
  assert.equal(full.lastsUntilEnd, true);
  assert.equal(full.finalAssets, 5000);
});

test('예시 값(미리보기 버튼): 88세 소진, 가장 빠른 은퇴 56세', () => {
  const p = { budget: { ...D.lifestyles.slow }, finance: { ...D.sampleFinance } };
  assert.equal(C.simulate(p).depletedAge, 88);
  assert.equal(C.findEarliestRetireAge(p), 56);
});

test('필요 월 저축액: 수익률 0% 손계산과 같음 (5,000만 + 240개월 × 380만 ≥ 40년 × 2,400만)', () => {
  assert.equal(C.findRequiredSaving(plan({})), 380);
  assert.equal(C.simulate(plan({ monthlySaving: 380 })).lastsUntilEnd, true);
  assert.equal(C.simulate(plan({ monthlySaving: 379 })).lastsUntilEnd, false);
  assert.equal(C.findRequiredSaving(plan({ assets: 100000 })), 0, '자산만으로 충분하면 0');
  assert.equal(C.findRequiredSaving(plan({ assets: 0, retireAge: 31, endAge: 110 })), null, '1년 저축으로 79년은 최댓값으로도 안 됨');
  assert.equal(C.findRequiredSaving(plan({ age: '' })), null, '계산할 수 없는 입력');
});

test('유지되는 기본 생활비: 수익률 0% 손계산과 같음 (5,000만 + 240개월 × 300만 = 7억 7,000만 ≥ 480개월 × (120 + 40)만)', () => {
  assert.equal(C.findAffordableEssential(plan({ monthlySaving: 300 })), 120);
  assert.equal(C.simulate(plan({ monthlySaving: 300 }, { ...BUDGET, essential: 130 })).lastsUntilEnd, false, '10만 원 더 쓰면 부족');
  assert.equal(C.findAffordableEssential(plan({})), null, '가장 작은 50만 원으로도 부족 (4억 1,000만 < 480개월 × 90만)');
  assert.equal(C.findAffordableEssential(plan({ assets: 1000000 })), 400, '슬라이더 끝까지 유지되면 400');
  assert.equal(C.findAffordableEssential(plan({ age: '' })), null, '계산할 수 없는 입력');
});

test('세전 연봉 → 세후 월 소득: 2026년 실수령액 표 범위 안 (4,000만 → 289~294만, 5,000만 → 352~358만)', () => {
  const at = (s) => C.estimateNetMonthlyIncome(s);
  const n4 = at(4000), n5 = at(5000);
  assert.ok(n4.net >= 289 && n4.net <= 294, '4,000만 → ' + n4.net.toFixed(1));
  assert.ok(n5.net >= 352 && n5.net <= 358, '5,000만 → ' + n5.net.toFixed(1));
  assert.ok(Math.abs(n4.gross - n4.insurance - n4.incomeTax - n4.net) < 1e-9, '세전 − 4대보험 − 소득세 = 세후');
  assert.ok(Math.abs(n4.insurance - 4000 / 12 * (0.0475 + 0.03595 * 1.1314 + 0.009)) < 1e-9, '4대보험 요율 그대로');
  assert.equal(at(0).net, 0, '연봉 0이면 0');
  assert.equal(at(''), null, '빈칸은 계산 안 함');
  assert.equal(at(-1), null, '범위 밖');
  assert.equal(at('abc'), null, '글자');
});

test('저축률·필요한 세후 월 소득: 지금 지출(소득 − 저축)은 그대로', () => {
  const f = { monthlyIncome: 300, monthlySaving: 100 };
  assert.equal(C.savingRate(f), 100 / 300);
  assert.equal(C.incomeForSaving(f, 197), 397, '지출 200 + 저축 197');
  assert.equal(C.incomeForSaving(f, 47), 247);
  assert.equal(C.savingRate({ monthlyIncome: '', monthlySaving: 100 }), null, '소득 없으면 null');
  assert.equal(C.incomeForSaving({ monthlyIncome: null, monthlySaving: 100 }, 197), null);
  assert.equal(C.checkIncome({ monthlyIncome: 300, monthlySaving: 100 }).ok, true);
  assert.equal(C.checkIncome({ monthlyIncome: '', monthlySaving: 100 }).ok, true, '소득을 비우면 검사 안 함');
  assert.equal(C.checkIncome({ monthlyIncome: 90, monthlySaving: 100 }).errors.monthlySaving, '매달 저축 가능한 금액은 세후 월 소득보다 클 수 없습니다.');
  const ok = { age: 30, assets: 0, monthlySaving: 0, retireAge: 50, endAge: 90, returnRate: 2 };
  assert.equal(C.validateFinance({ ...ok, annualSalary: '', monthlyIncome: '' }).ok, true, '소득은 비워도 됨');
  assert.equal(C.validateFinance({ ...ok, monthlyIncome: 'abc' }).errors.monthlyIncome, '세후 월 소득은 숫자로 입력해 주십시오.');
  assert.equal(C.validateFinance({ ...ok, annualSalary: 100001 }).errors.annualSalary, '세전 연봉은 0~100,000만원 사이로 입력해 주십시오.');
  assert.equal(C.simulate(plan({ monthlyIncome: 100, monthlySaving: 150 })).ok, true, '결과 계산은 소득보다 큰 저축도 다룸');
  assert.ok(C.simulate(plan({ monthlyIncome: 300 })).assumptions.some((t) => t.startsWith('필요한 세후 월 소득은')), '소득을 넣으면 계산 가정에 한 줄 추가');
});

test('입력 검사: 빈칸·범위·나이 순서·소수 나이를 막음', () => {
  const ok = { age: 30, assets: 0, monthlySaving: 0, retireAge: 50, endAge: 90, returnRate: 2 };
  assert.equal(C.validateFinance(ok).ok, true);
  assert.equal(C.validateFinance({ ...ok, age: '' }).errors.age, '현재 나이(만 나이)를 입력해 주십시오.');
  assert.equal(C.validateFinance({ ...ok, age: 10 }).errors.age, '현재 나이(만 나이)는 15~80세 사이로 입력해 주십시오.');
  assert.equal(C.validateFinance({ ...ok, retireAge: 30 }).errors.retireAge, '희망 은퇴 나이는 현재 나이보다 커야 합니다.');
  assert.equal(C.validateFinance({ ...ok, endAge: 50 }).errors.endAge, '계획 종료 나이는 희망 은퇴 나이보다 커야 합니다.');
  assert.equal(C.validateFinance({ ...ok, age: 30.5 }).errors.age, '현재 나이(만 나이)는 1세 단위(정수)로 입력해 주십시오.');
  assert.equal(C.validateFinance({ ...ok, pensionStartAge: 64.5 }).errors.pensionStartAge, '국민연금 수령 시작 나이는 1세 단위(정수)로 입력해 주십시오.');
  assert.equal(C.validateFinance({ ...ok, pensionMonthly: '', pensionStartAge: '' }).ok, true, '국민연금은 비워도 됨');
  assert.equal(C.validateFinance({ ...ok, pensionMonthly: 'abc' }).errors.pensionMonthly, '국민연금 예상 월 수령액은 숫자로 입력해 주십시오.', '선택 칸이라도 잘못 쓴 값은 막음');
  assert.equal(C.validateFinance({ ...ok, age: NaN }).errors.age, '현재 나이(만 나이)는 숫자로 입력해 주십시오.');
  assert.equal(C.simulate(plan({ age: 30.5 })).ok, false, '소수 나이는 계산하지 않음');
  // 칸 이름은 내 정보 입력 화면과 같고, 받침에 맞는 조사가 붙음
  const empty = C.validateFinance({ age: '', assets: '', monthlySaving: '', retireAge: '', endAge: '', returnRate: '' }).errors;
  assert.equal(empty.assets, '현재 보유한 금융자산을 입력해 주십시오.');
  assert.equal(empty.monthlySaving, '매달 저축 가능한 금액을 입력해 주십시오.');
  assert.equal(empty.retireAge, '희망 은퇴 나이를 입력해 주십시오.');
  assert.equal(empty.endAge, '계획 종료 나이를 입력해 주십시오.');
  assert.equal(empty.returnRate, '물가를 반영한 예상 연 수익률을 입력해 주십시오.');
  assert.equal(C.validateFinance({ ...ok, returnRate: 11 }).errors.returnRate, '물가를 반영한 예상 연 수익률은 -5~10% 사이로 입력해 주십시오.');
  assert.equal(C.validateFinance({ ...ok, pensionMonthly: 600 }).errors.pensionMonthly, '국민연금 예상 월 수령액은 0~500만원 사이로 입력해 주십시오.');
});

test('금액 표시', () => {
  assert.equal(C.formatMoney(12345), '1억 2,345만 원');
  assert.equal(C.formatMoney(0), '0원');
  assert.equal(C.formatMoney(-500), '-500만 원');
});

test('저장: 연달아 저장해도 id가 겹치지 않고, 최대 20개', () => {
  S.updateDraft({ finance: { age: 30 } });
  const ids = [];
  for (let i = 0; i < 25; i++) ids.push(S.savePlan('계획 ' + i).id);
  assert.equal(new Set(ids).size, 25);
  assert.equal(S.listPlans().length, 20);
  assert.equal(S.loadPlanToDraft(ids[24]).finance.age, 30);
});

test('직접 추가한 활동: 비용 합계·생활비 반영, 입력 검사, 저장·불러오기', () => {
  const custom = [{ id: 'custom-a', name: '캠핑', category: '직접 추가', icon: '✏️', costType: 'yearly', cost: 150, description: '' },
    { id: 'custom-b', name: '수영', category: '직접 추가', icon: '✏️', costType: 'monthly', cost: 7, description: '' }];
  assert.equal(C.findActivity('custom-a'), null); // 목록을 넘기지 않으면 예시 활동에서만 찾는다
  assert.equal(C.findActivity('custom-a', custom).name, '캠핑');
  assert.deepEqual({ ...C.activitiesCost(['cafe', 'custom-a', 'custom-b'], custom) }, { monthly: 15, yearly: 150, monthlyAverage: 27.5 });
  assert.deepEqual({ ...C.budgetFromActivities(['cafe', 'custom-a'], 160, custom) }, { essential: 160, hobby: 8, travel: 150 });

  const ok = (a, list = custom) => C.validateCustomActivity(a, list);
  assert.equal(ok({ name: '서핑', costType: 'monthly', cost: '0' }).ok, true);
  assert.equal(ok({ name: '  ', costType: 'monthly', cost: 5 }).errors.name, '활동 이름을 입력해 주십시오.');
  assert.equal(ok({ name: '가'.repeat(21), costType: 'monthly', cost: 5 }).errors.name, '활동 이름은 20자까지입니다.');
  assert.equal(ok({ name: '동네 카페', costType: 'monthly', cost: 5 }).errors.name, '같은 이름의 활동이 이미 있습니다.');
  assert.equal(ok({ name: '캠핑', costType: 'monthly', cost: 5 }).errors.name, '같은 이름의 활동이 이미 있습니다.');
  assert.equal(ok({ name: '서핑', costType: 'monthly', cost: '' }).errors.cost, '비용을 입력해 주십시오. 돈이 들지 않으면 0을 입력합니다.');
  assert.equal(ok({ name: '서핑', costType: 'monthly', cost: 301 }).errors.cost, '한 달 비용은 0~300만 원 사이로 입력해 주십시오.');
  assert.equal(ok({ name: '서핑', costType: 'yearly', cost: 3000 }).ok, true);
  assert.equal(ok({ name: '서핑', costType: 'yearly', cost: -1 }).errors.cost, '1년 비용은 0~3,000만 원 사이로 입력해 주십시오.');
  assert.equal(ok({ name: '서핑', costType: 'daily', cost: 1 }).errors.costType, '한 달 비용인지 1년 비용인지 선택해 주십시오.');
  const ten = Array.from({ length: 10 }, (_, i) => ({ id: 'c' + i, name: '활동' + i }));
  assert.match(ok({ name: '서핑', costType: 'monthly', cost: 1 }, ten).errors.count, /10개까지/);

  S.resetDraft();
  assert.deepEqual([...S.getDraft().customActivities], []);
  S.updateDraft({ activities: ['custom-a'], customActivities: custom });
  const saved = S.savePlan('직접 추가 계획');
  S.resetDraft();
  assert.equal(S.loadPlanToDraft(saved.id).customActivities[1].name, '수영');
});

test('큰 지출: 그 나이 첫 달에 한 번에 뺌 (수익률 0% 손계산)', () => {
  const withExpenses = (list, finance = {}) => Object.assign(plan(finance), { bigExpenses: list });
  // 32세: 5,000만 + 24개월 × 150만 = 8,600만 → 결혼 3,000만을 빼면 5,600만
  const r = C.simulate(withExpenses([{ id: 'e1', name: '결혼', age: 32, cost: 3000 }]));
  assert.equal(r.yearly[2].assets, 5600);
  assert.equal(r.yearly[1].assets, 6800, '지출 전 나이는 그대로');
  assert.equal(r.assetsAtRetire, 41000 - 3000);
  assert.equal(r.bigExpenseTotal, 3000);
  assert.equal(r.shortfall, null);
  assert.ok(r.assumptions.some((t) => t.startsWith('큰 지출 1건(총 3,000만 원)은')), '계산 가정에 큰 지출 줄');
  assert.ok(C.simulate(plan({})).assumptions.some((t) => t.startsWith('결혼·자동차·내 집 마련 같은 큰 지출은 입력하지 않아')));

  // 같은 나이 두 건은 합쳐서 빼고, 자산보다 크면 그 나이에 바닥남
  const short = C.simulate(withExpenses([{ name: '내 집 마련', age: 31, cost: 6000 }, { name: '자동차', age: 31, cost: 4000 }]));
  assert.deepEqual({ ...short.shortfall }, { age: 31, name: '내 집 마련·자동차', cost: 10000, assets: 6800, lacking: 3200 });
  assert.equal(short.depletedAge, 31);
  assert.equal(short.lastsUntilEnd, false);
  assert.equal(short.yearly[1].assets, 0);
  assert.equal(short.yearly[2].assets, 1800, '바닥난 뒤에도 저축은 계속 쌓임');
  // 자산과 똑같으면 0원이 되지만 바닥난 것으로 보지 않음
  assert.equal(C.simulate(withExpenses([{ name: '딱 맞음', age: 31, cost: 6800 }])).shortfall, null);

  // 나이 범위(현재 나이 ~ 종료 나이 − 1) 밖이거나 금액이 잘못된 항목은 계산에서 빠짐
  const none = C.simulate(plan({}));
  const ignored = C.simulate(withExpenses([{ name: '지난 일', age: 29, cost: 1000 }, { name: '끝', age: 90, cost: 1000 },
    { name: '소수 나이', age: 40.5, cost: 1000 }, { name: '빈 금액', age: 40, cost: '' }]));
  assert.equal(ignored.finalAssets, none.finalAssets);
  assert.equal(ignored.bigExpenses.length, 0);
  assert.equal(C.simulate(withExpenses([{ name: '지금', age: 30, cost: 1000 }])).yearly[0].assets, 4000, '현재 나이 지출은 지금 자산에서 바로 뺌');

  // 저축·생활비·은퇴 나이 찾기도 큰 지출을 반영
  const big = withExpenses([{ name: '내 집 마련', age: 40, cost: 20000 }]);
  const need = C.findRequiredSaving(big);
  assert.equal(C.simulate(Object.assign({}, big, { finance: { ...big.finance, monthlySaving: need } })).lastsUntilEnd, true);
  assert.equal(C.simulate(Object.assign({}, big, { finance: { ...big.finance, monthlySaving: need - 1 } })).lastsUntilEnd, false);
  assert.ok(need > C.findRequiredSaving(plan({})));
});

test('큰 지출 입력 검사', () => {
  const f = { age: 30, endAge: 90 };
  const ok = (e, list = []) => C.validateBigExpense(e, f, list);
  assert.equal(ok({ name: '결혼', age: 33, cost: 3000 }).ok, true);
  assert.equal(ok({ name: '지금', age: 30, cost: 1 }).ok, true, '현재 나이·최소 금액');
  assert.equal(ok({ name: '끝', age: 89, cost: 1000000 }).ok, true, '종료 나이 − 1·최대 금액(100억)');
  assert.equal(ok({ name: ' ', age: 33, cost: 3000 }).errors.name, '지출 이름을 입력해 주십시오.');
  assert.equal(ok({ name: '가'.repeat(21), age: 33, cost: 3000 }).errors.name, '지출 이름은 20자까지입니다.');
  assert.equal(ok({ name: '결혼', age: '', cost: 3000 }).errors.age, '지출 나이를 입력해 주십시오.');
  assert.equal(ok({ name: '결혼', age: 29, cost: 3000 }).errors.age, '지출 나이는 30~89세 사이로 입력해 주십시오.');
  assert.equal(ok({ name: '결혼', age: 90, cost: 3000 }).errors.age, '지출 나이는 30~89세 사이로 입력해 주십시오.');
  assert.equal(ok({ name: '결혼', age: 33.5, cost: 3000 }).errors.age, '지출 나이는 1세 단위(정수)로 입력해 주십시오.');
  assert.equal(ok({ name: '결혼', age: 'abc', cost: 3000 }).errors.age, '지출 나이는 숫자로 입력해 주십시오.');
  assert.equal(ok({ name: '결혼', age: 33, cost: '' }).errors.cost, '금액을 입력해 주십시오.');
  assert.equal(ok({ name: '결혼', age: 33, cost: 0 }).errors.cost, '금액은 1만 원~100억 원 사이로 입력해 주십시오.');
  assert.equal(ok({ name: '결혼', age: 33, cost: 1000001 }).errors.cost, '금액은 1만 원~100억 원 사이로 입력해 주십시오.');
  // 대출 칸
  const home = (loan) => ok({ name: '내 집 마련', age: 40, cost: 50000, loan });
  assert.equal(home({ amount: 30000, rate: 4, years: 30 }).ok, true);
  assert.equal(home({ amount: 50000, rate: 0, years: 1 }).ok, true, '금액 전부 대출·금리 0%·1년');
  assert.equal(home({ amount: '', rate: 4, years: 30 }).errors.loanAmount, '대출 금액을 입력해 주십시오.');
  assert.equal(home({ amount: 50001, rate: 4, years: 30 }).errors.loanAmount, '대출 금액은 1만 원~5억 원 사이로 입력해 주십시오.', '금액보다 큰 대출');
  assert.equal(home({ amount: 30000, rate: '', years: 30 }).errors.loanRate, '대출 금리를 입력해 주십시오.');
  assert.equal(home({ amount: 30000, rate: 21, years: 30 }).errors.loanRate, '대출 금리는 0~20% 사이로 입력해 주십시오.');
  assert.equal(home({ amount: 30000, rate: 4, years: 51 }).errors.loanYears, '상환 기간은 1~50년 사이로 입력해 주십시오.');
  assert.equal(home({ amount: 30000, rate: 4, years: 2.5 }).errors.loanYears, '상환 기간은 1년 단위(정수)로 입력해 주십시오.');
  assert.equal(home(null).ok, true, '대출 없음');
  const ten = Array.from({ length: 10 }, (_, i) => ({ id: 'e' + i, name: '지출' + i, age: 40, cost: 1 }));
  assert.match(ok({ name: '결혼', age: 33, cost: 1 }, ten).errors.count, /10개까지/);
  assert.equal(D.bigExpensePresets.every((p) => ok({ name: p.name, age: 30 + p.afterYears, cost: p.cost, loan: p.loan || null }).ok), true, '예시 항목은 그대로 통과');
});

test('대출: 월 상환액(원리금균등)을 상환 기간 동안 매달 뺌 (수익률 0% 손계산)', () => {
  // 3억, 연 4%, 30년 → 공식: P × i ÷ (1 − (1 + i)^−n), i = 0.04 / 12, n = 360
  const i = 0.04 / 12;
  assert.ok(Math.abs(C.loanMonthly(30000, 4, 30) - 30000 * i / (1 - Math.pow(1 + i, -360))) < 1e-9);
  assert.equal(Math.round(C.loanMonthly(30000, 4, 30)), 143, '월 약 143만 원');
  assert.equal(C.loanMonthly(6000, 0, 5), 100, '금리 0%면 원금 ÷ 개월 수');

  const withExpenses = (list, finance = {}) => Object.assign(plan(finance), { bigExpenses: list });
  // 32세: 8,600만 − 자기 돈 4,000만 = 4,600만. 5년(60개월) 동안 매달 +150 − 100 = +50 → 37세 7,600만
  const r = C.simulate(withExpenses([{ name: '자동차', age: 32, cost: 10000, loan: { amount: 6000, rate: 0, years: 5 } }]));
  assert.equal(r.yearly[2].assets, 4600);
  assert.equal(r.yearly[3].assets, 5200);
  assert.equal(r.yearly[7].assets, 7600);
  assert.equal(r.yearly[8].assets, 7600 + 150 * 12, '상환이 끝나면 저축만');
  assert.equal(r.bigExpenses[0].own, 4000);
  assert.equal(r.bigExpenses[0].loan.monthly, 100);
  assert.equal(r.bigExpenseTotal, 10000, '합계는 대출 포함 금액');
  assert.ok(r.assumptions.some((t) => t.includes('대출은 원리금균등 방식으로')), '계산 가정에 대출 문장');

  // 상환액이 저축보다 크면 은퇴 전에도 바닥남 (일시금 부족이 아니므로 shortfall은 없음)
  const heavy = C.simulate(withExpenses([{ name: '내 집 마련', age: 32, cost: 20000, loan: { amount: 20000, rate: 0, years: 1 } }]));
  assert.equal(heavy.depletedAge, 32);
  assert.equal(heavy.shortfall, null);
  // 자기 돈이 모자라면 shortfall의 cost는 자기 돈
  const short = C.simulate(withExpenses([{ name: '내 집 마련', age: 31, cost: 50000, loan: { amount: 40000, rate: 4, years: 30 } }]));
  assert.deepEqual({ ...short.shortfall }, { age: 31, name: '내 집 마련', cost: 10000, assets: 6800, lacking: 3200 });
  // 잘못된 대출(금액보다 큼)은 대출 없이 계산
  assert.equal(C.simulate(withExpenses([{ name: 'x', age: 32, cost: 1000, loan: { amount: 2000, rate: 4, years: 10 } }])).bigExpenses[0].loan, null);
});

test('필요한 소득: 세후 월 소득 → 세전 연봉 역산, 지금 지출 + 저축', () => {
  const s = C.salaryForNetIncome(300);
  assert.ok(C.estimateNetMonthlyIncome(s).net >= 300, '찾은 연봉의 실수령액은 목표 이상');
  assert.ok(C.estimateNetMonthlyIncome(s - 10).net < 300, '10만 원 적으면 목표 미만');
  assert.equal(s % 10, 0, '10만 원 단위');
  assert.equal(C.salaryForNetIncome(0), 0);
  assert.equal(C.salaryForNetIncome(100000), null, '연봉 10억 원으로도 안 되는 실수령액');
  // 세후 월 소득을 넣었으면: 지금 지출 = 소득 − 저축 (300 − 100 = 200) + 필요한 저축
  const withIncome = C.neededIncome(plan({ monthlyIncome: 300, monthlySaving: 100 }), 150);
  assert.equal(withIncome.basis, 'income');
  assert.equal(withIncome.spending, 200);
  assert.equal(withIncome.income, 350);
  assert.equal(withIncome.salary, C.salaryForNetIncome(350));
  // 안 넣었으면: 지금도 이 계획의 월평균 생활비(200)만큼 쓴다고 봄
  const noIncome = C.neededIncome(plan({}), 150);
  assert.equal(noIncome.basis, 'budget');
  assert.equal(noIncome.spending, 200);
  assert.equal(noIncome.income, 350);
});

test('큰 지출 저장·불러오기 (예전에 저장한 계획은 큰 지출 없음)', () => {
  S.resetDraft();
  assert.deepEqual([...S.getDraft().bigExpenses], []);
  const list = [{ id: 'expense-a', name: '결혼', icon: '💍', age: 33, cost: 3000, loan: null },
    { id: 'expense-b', name: '내 집 마련', icon: '🏠', age: 40, cost: 50000, loan: { amount: 30000, rate: 4, years: 30 } }];
  S.updateDraft({ bigExpenses: list });
  S.updateDraft({ finance: { age: 30 } }); // 다른 칸을 바꿔도 큰 지출은 그대로
  assert.equal(S.getDraft().bigExpenses[0].name, '결혼');
  const saved = S.savePlan('큰 지출 계획');
  assert.equal(saved.bigExpenses[0].cost, 3000);
  S.resetDraft();
  assert.equal(S.loadPlanToDraft(saved.id).bigExpenses[0].age, 33);
  assert.equal(S.getDraft().bigExpenses[1].loan.years, 30, '대출 정보도 저장');
  // 11/30 이전 형식: bigExpenses 칸이 없는 저장 계획
  const plans = S.listPlans();
  const old = { ...plans.at(-1), id: 'plan-old' };
  delete old.bigExpenses;
  ctx.localStorage.setItem('fireday.plans', JSON.stringify(plans.concat(old)));
  assert.deepEqual([...S.loadPlanToDraft('plan-old').bigExpenses], []);
  S.resetDraft();
});

console.log(`\n${passed}개 통과${process.exitCode ? ' (실패 있음)' : ''}`);
