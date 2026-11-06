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

test('생활비: 생활 유형 3가지 합계 (HANDOFF 표와 같음)', () => {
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

test('입력 검사: 빈칸·범위·나이 순서·소수 나이를 막음', () => {
  const ok = { age: 30, assets: 0, monthlySaving: 0, retireAge: 50, endAge: 90, returnRate: 2 };
  assert.equal(C.validateFinance(ok).ok, true);
  assert.equal(C.validateFinance({ ...ok, age: '' }).errors.age, '현재 나이를 입력해 주세요.');
  assert.equal(C.validateFinance({ ...ok, age: 10 }).errors.age, '현재 나이는 15~80세 사이로 입력해 주세요.');
  assert.equal(C.validateFinance({ ...ok, retireAge: 30 }).errors.retireAge, '희망 은퇴 나이는 현재 나이보다 커야 해요.');
  assert.equal(C.validateFinance({ ...ok, endAge: 50 }).errors.endAge, '계획 종료 나이는 희망 은퇴 나이보다 커야 해요.');
  assert.equal(C.validateFinance({ ...ok, age: 30.5 }).errors.age, '현재 나이는 1세 단위(정수)로 입력해 주세요.');
  assert.equal(C.validateFinance({ ...ok, pensionStartAge: 64.5 }).errors.pensionStartAge, '국민연금 받기 시작하는 나이는 1세 단위(정수)로 입력해 주세요.');
  assert.equal(C.validateFinance({ ...ok, pensionMonthly: '', pensionStartAge: '' }).ok, true, '국민연금은 비워도 됨');
  assert.equal(C.validateFinance({ ...ok, pensionMonthly: 'abc' }).errors.pensionMonthly, '국민연금 예상 월 수령액은 숫자로 입력해 주세요.', '선택 칸이라도 잘못 쓴 값은 막음');
  assert.equal(C.validateFinance({ ...ok, age: NaN }).errors.age, '현재 나이는 숫자로 입력해 주세요.');
  assert.equal(C.simulate(plan({ age: 30.5 })).ok, false, '소수 나이는 계산하지 않음');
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

console.log(`\n${passed}개 통과${process.exitCode ? ' (실패 있음)' : ''}`);
