// FIRE DAY 계산 대량 검증 — 담당: 이도훈(팀장)
// 실행: node tests/calc-cases.test.js   (설치할 것 없음)
//
// calc.test.js가 손계산 예시 몇 개를 확인한다면, 이 파일은 "다양한 경우"를 확인한다.
//  1. 기준 계산 비교: calc.js와 따로 작성한 계산(referenceSimulate)으로 무작위 계획 수천 개를 계산해 결과가 같은지
//  2. 논리 규칙: 저축을 늘리면 나빠지지 않는다, 생활비를 늘리면 좋아지지 않는다 등
//  3. 전수 검사: 활동 15개의 모든 조합(32,768개), 입력 경계값 조합
//  4. 입력 검사: 잘못된 값은 항상 막고, 올바른 값은 항상 통과
//  5. 저장: 무작위 저장·삭제·불러오기를 반복해도 규칙이 지켜지는지
// 무작위 값은 시드를 고정해서, 다시 실행해도 같은 경우를 검사한다.

'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const COMMON = path.join(__dirname, '..', 'dist', 'common');
const mem = {};
const ctx = { console, localStorage: { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); } } };
ctx.window = ctx;
vm.createContext(ctx);
['data.js', 'calc.js', 'store.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(COMMON, f), 'utf8'), ctx, { filename: f }));
const { FireData: D, FireCalc: C, FireStore: S } = ctx;

// ---------- 고정 시드 무작위 ----------
let seed = 20261106;
function rand() { // mulberry32
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const int = (a, b) => a + Math.floor(rand() * (b - a + 1));
const pick = (arr) => arr[int(0, arr.length - 1)];
const money = (max) => Math.min(max, pick([0, int(0, 100), int(0, 10000), Math.round(Math.exp(rand() * Math.log(max + 1)) - 1)])); // 0 ~ max (칸의 최대값)

function randomBudget() {
  if (rand() < 0.4) {
    const ids = D.activities.filter(() => rand() < 0.3).map((a) => a.id);
    return C.budgetFromActivities(ids, int(0, 40) * 10);
  }
  return { essential: int(5, 40) * 10, hobby: int(0, 20) * 5, travel: int(0, 20) * 60 };
}

function randomFinance() {
  const age = int(15, 80);
  const endAge = int(Math.max(50, age + 2), 110);
  const retireAge = int(age + 1, Math.min(100, endAge - 1));
  const f = { age, retireAge, endAge, assets: money(1000000), monthlySaving: money(10000), returnRate: int(-50, 100) / 10 };
  if (rand() < 0.5) { f.pensionMonthly = money(500); f.pensionStartAge = int(60, 70); } // 나머지는 국민연금 없음
  else if (rand() < 0.5) { f.pensionMonthly = ''; f.pensionStartAge = ''; }
  return f;
}
const randomPlan = () => ({ budget: randomBudget(), finance: randomFinance() });
const withFinance = (p, change) => ({ budget: p.budget, finance: Object.assign({}, p.finance, change) });
const withBudget = (p, change) => ({ budget: Object.assign({}, p.budget, change), finance: p.finance });

// ---------- 기준 계산 (calc.js와 별도로, 설명서의 규칙만 보고 다시 작성) ----------
// 매달: 자산 × (1 + 월 실질 수익률) → 은퇴 전이면 + 저축 / 은퇴 후면 − 월평균 생활비 → 연금 나이부터 + 연금
// 0 아래로 내려가면 0으로 두고 그 나이를 처음 바닥난 나이로 기록. 매년 첫 달 시작 시점의 자산을 기록.
function referenceSimulate(plan) {
  const f = plan.finance, b = plan.budget;
  const n = (v) => (v === '' || v === null || v === undefined ? null : Number(v));
  const monthlySpend = ((b.essential + b.hobby) * 12 + b.travel) / 12;
  const growth = Math.pow(1 + n(f.returnRate) / 100, 1 / 12) - 1;
  const pension = n(f.pensionMonthly) || 0;
  const pensionStart = n(f.pensionStartAge) === null ? 65 : n(f.pensionStartAge);
  let balance = n(f.assets);
  let depletedAge = null, assetsAtRetire = null;
  const yearly = [];
  for (let year = n(f.age); year <= n(f.endAge); year++) {
    yearly.push({ age: year, assets: Math.round(balance), phase: year >= n(f.retireAge) ? 'retired' : 'saving' });
    if (year === n(f.retireAge)) assetsAtRetire = Math.round(balance);
    if (year === n(f.endAge)) break;
    for (let month = 0; month < 12; month++) {
      balance = balance * (1 + growth);
      balance = year < n(f.retireAge) ? balance + n(f.monthlySaving) : balance - monthlySpend;
      if (year >= pensionStart) balance = balance + pension;
      if (balance < 0) { balance = 0; if (depletedAge === null) depletedAge = year; }
    }
  }
  return { assetsAtRetire, depletedAge, lastsUntilEnd: depletedAge === null, finalAssets: Math.round(balance), yearly, monthlyCost: monthlySpend };
}

// ---------- 결과 기록 ----------
const groups = [];
function group(name, count, fn) {
  const fails = [];
  const fail = (msg) => { if (fails.length < 5) fails.push(msg); else fails.push(null); };
  const t0 = Date.now();
  fn(fail);
  const failCount = fails.length;
  groups.push({ name, count, failCount });
  console.log((failCount ? 'FAIL' : 'ok  ') + ' - ' + name + ` (${count.toLocaleString('ko-KR')}건, ${Date.now() - t0}ms)`);
  fails.filter(Boolean).forEach((m) => console.log('       ', m));
  if (failCount) process.exitCode = 1;
}
const show = (p) => JSON.stringify(p);

// 1. 기준 계산과 비교 ------------------------------------------------------
const N = 3000;
group('기준 계산과 결과 일치 (무작위 계획)', N, (fail) => {
  for (let i = 0; i < N; i++) {
    const p = randomPlan();
    const got = C.simulate(p), exp = referenceSimulate(p);
    if (!got.ok) { fail('유효한 계획인데 계산 거부: ' + show(p) + ' ' + show(got.errors)); continue; }
    const same = got.assetsAtRetire === exp.assetsAtRetire && got.depletedAge === exp.depletedAge &&
      got.finalAssets === exp.finalAssets && got.lastsUntilEnd === exp.lastsUntilEnd &&
      got.yearly.length === exp.yearly.length &&
      got.yearly.every((y, k) => y.age === exp.yearly[k].age && y.assets === exp.yearly[k].assets && y.phase === exp.yearly[k].phase) &&
      Math.abs(got.monthlyCost - exp.monthlyCost) < 1e-9;
    if (!same) fail('불일치: ' + show(p));
  }
});

group('나이별 기록 형식 (시작·끝 나이, 개수, 음수 없음, 은퇴 구분)', N, (fail) => {
  for (let i = 0; i < N; i++) {
    const p = randomPlan(), r = C.simulate(p), f = p.finance;
    const ok = r.yearly[0].age === f.age && r.yearly.at(-1).age === f.endAge && r.yearly.length === f.endAge - f.age + 1 &&
      r.yearly.every((y) => y.assets >= 0 && Number.isFinite(y.assets) && (y.phase === 'retired') === (y.age >= f.retireAge)) &&
      r.assetsAtRetire === r.yearly.find((y) => y.age === f.retireAge).assets &&
      (r.depletedAge === null || (r.depletedAge >= f.retireAge && r.depletedAge < f.endAge));
    if (!ok) fail(show(p));
  }
});

// 2. 논리 규칙 ------------------------------------------------------------
// 결과가 "좋다"의 비교: 끝까지 유지 > 늦게 바닥 > 일찍 바닥
const score = (r) => (r.lastsUntilEnd ? Infinity : r.depletedAge);
function monotone(name, change, expectBetter) {
  group(name, N, (fail) => {
    for (let i = 0; i < N; i++) {
      const p = randomPlan(), q = change(p);
      if (!q) continue;
      const a = C.simulate(p), b = C.simulate(q);
      if (!a.ok || !b.ok) continue;
      const bad = expectBetter ? (score(b) < score(a) || b.assetsAtRetire < a.assetsAtRetire - 1)
        : (score(b) > score(a) || b.assetsAtRetire > a.assetsAtRetire + 1);
      if (bad) fail(show(p) + ' → ' + show(q.finance) + show(q.budget));
    }
  });
}
monotone('월 저축액을 늘리면 결과가 나빠지지 않음', (p) => withFinance(p, { monthlySaving: p.finance.monthlySaving + int(1, 500) }), true);
monotone('현재 자산이 많으면 결과가 나빠지지 않음', (p) => withFinance(p, { assets: p.finance.assets + int(1, 50000) }), true);
monotone('수익률이 높으면 결과가 나빠지지 않음', (p) => p.finance.returnRate >= 10 ? null : withFinance(p, { returnRate: Math.min(10, p.finance.returnRate + int(1, 30) / 10) }), true);
monotone('생활비를 늘리면 결과가 좋아지지 않음', (p) => withBudget(p, { essential: p.budget.essential + int(1, 100) }), false);
monotone('국민연금을 더 받으면 결과가 나빠지지 않음', (p) => withFinance(p, { pensionMonthly: (Number(p.finance.pensionMonthly) || 0) + int(1, 100), pensionStartAge: p.finance.pensionStartAge || 65 }), true);
monotone('국민연금을 더 일찍 받으면 결과가 나빠지지 않음', (p) => {
  const s = Number(p.finance.pensionStartAge) || 65;
  return Number(p.finance.pensionMonthly) > 0 && s > 60 ? withFinance(p, { pensionStartAge: s - 1 }) : null;
}, true);

group('은퇴를 늦추면 유지 가능 여부가 나빠지지 않음', N, (fail) => {
  for (let i = 0; i < N; i++) {
    const p = randomPlan(), f = p.finance;
    if (f.retireAge + 1 >= f.endAge || f.retireAge + 1 > 100) continue;
    if (C.simulate(p).lastsUntilEnd && !C.simulate(withFinance(p, { retireAge: f.retireAge + 1 })).lastsUntilEnd) fail(show(p));
  }
});

const NE = 600;
group('가장 빠른 은퇴 나이: 그 나이는 유지되고 한 살 앞은 안 됨, 없으면 어느 나이도 안 됨', NE, (fail) => {
  for (let i = 0; i < NE; i++) {
    const p = randomPlan(), f = p.finance, e = C.findEarliestRetireAge(p);
    if (e === null) {
      for (let a = f.age + 1; a < f.endAge && a <= 100; a++) if (C.simulate(withFinance(p, { retireAge: a })).lastsUntilEnd) { fail('null인데 ' + a + '세 가능: ' + show(p)); break; }
    } else {
      const ok = C.simulate(withFinance(p, { retireAge: e })).lastsUntilEnd &&
        (e - 1 <= f.age || !C.simulate(withFinance(p, { retireAge: e - 1 })).lastsUntilEnd);
      if (!ok) fail(e + '세: ' + show(p));
    }
  }
});

group('필요 월 저축액: 그 금액은 유지되고 1만 원 적으면 안 됨, 없으면 최댓값으로도 안 됨', NE, (fail) => {
  const max = D.financeLimits.monthlySaving.max;
  for (let i = 0; i < NE; i++) {
    const p = randomPlan(), r = C.findRequiredSaving(p);
    const lasts = (s) => C.simulate(withFinance(p, { monthlySaving: s })).lastsUntilEnd;
    if (r === null) {
      if (lasts(max)) fail('null인데 최댓값으로 유지: ' + show(p));
    } else if (!Number.isInteger(r) || !lasts(r) || (r > 0 && lasts(r - 1))) {
      fail(r + '만 원: ' + show(p));
    }
  }
});

group('유지되는 기본 생활비: 그 금액은 유지되고 10만 원 더 쓰면 안 됨, 없으면 50만 원으로도 안 됨', NE, (fail) => {
  const { min, max, step } = D.budgetLimits.essential;
  for (let i = 0; i < NE; i++) {
    const p = randomPlan(), r = C.findAffordableEssential(p);
    const lasts = (e) => C.simulate(withBudget(p, { essential: e })).lastsUntilEnd;
    if (r === null) {
      if (lasts(min)) fail('null인데 ' + min + '만 원으로 유지: ' + show(p));
    } else if (r < min || r > max || (r - min) % step !== 0 || !lasts(r) || (r < max && lasts(r + step))) {
      fail(r + '만 원: ' + show(p));
    }
  }
});

group('세전 연봉 → 세후 월 소득: 0 ≤ 세후 ≤ 세전, 연봉 100만 원 더 받으면 세후도 늘어남, 세전 − 공제 = 세후', 1000, (fail) => {
  for (let s = 0; s < 100000; s += 100) {
    const a = C.estimateNetMonthlyIncome(s), b = C.estimateNetMonthlyIncome(s + 100);
    if (!(a.net >= 0 && a.net <= a.gross && b.net > a.net && Math.abs(a.gross - a.insurance - a.incomeTax - a.net) < 1e-9)) fail(s + '만 원: ' + a.net + ' → ' + b.net);
  }
});

group('필요한 세후 월 소득: 지금 지출을 그대로 두면 저축이 늘어난 만큼 소득도 늘어남', N, (fail) => {
  for (let i = 0; i < N; i++) {
    const saving = int(0, 500), income = saving + int(0, 1000), target = int(0, 2000);
    const f = { monthlyIncome: income, monthlySaving: saving };
    const need = C.incomeForSaving(f, target);
    const overIncome = C.checkIncome({ monthlyIncome: saving - 1, monthlySaving: saving }); // 저축이 소득보다 크면 막음
    if (need - target !== income - saving || !C.checkIncome(f).ok || overIncome.ok) fail(JSON.stringify({ income, saving, target, need }));
  }
});

group('수익률 0%·연금 없음: 단순 더하기·빼기 공식과 같음', N, (fail) => {
  for (let i = 0; i < N; i++) {
    const p = withFinance(randomPlan(), { returnRate: 0, pensionMonthly: '', pensionStartAge: '' }), f = p.finance;
    const atRetire = f.assets + f.monthlySaving * 12 * (f.retireAge - f.age);
    const spendYear = C.annualCost(p.budget);
    const r = C.simulate(p);
    const expDepleted = spendYear <= 0 ? null : (atRetire - spendYear * (f.endAge - f.retireAge) >= 0 ? null : null);
    // 바닥나는 나이: 은퇴 후 몇 번째 달에 처음 음수가 되는지
    let months = null;
    if (spendYear > 0) { const m = Math.floor(atRetire / (spendYear / 12)) + 1; if (m <= (f.endAge - f.retireAge) * 12) months = m; }
    const depleted = months === null ? null : f.retireAge + Math.floor((months - 1) / 12);
    if (Math.abs(r.assetsAtRetire - atRetire) > 1 || r.depletedAge !== depleted) fail(show(p) + ' 기대 ' + atRetire + '/' + depleted + ' 실제 ' + r.assetsAtRetire + '/' + r.depletedAge);
    void expDepleted;
  }
});

// 3. 전수 검사 ------------------------------------------------------------
group('활동 15개의 모든 조합: 비용 합계와 생활비 반영', 1 << D.activities.length, (fail) => {
  const acts = D.activities;
  for (let mask = 0; mask < (1 << acts.length); mask++) {
    const ids = acts.filter((_, k) => mask & (1 << k)).map((a) => a.id);
    let monthly = 0, yearly = 0;
    ids.forEach((id) => { const a = acts.find((x) => x.id === id); if (a.costType === 'yearly') yearly += a.cost; else monthly += a.cost; });
    const c = C.activitiesCost(ids), b = C.budgetFromActivities(ids, 160);
    if (c.monthly !== monthly || c.yearly !== yearly || Math.abs(c.monthlyAverage - (monthly + yearly / 12)) > 1e-9 ||
      b.hobby !== monthly || b.travel !== yearly || b.essential !== 160 ||
      Math.abs(C.monthlyCost(b) - (160 + monthly + yearly / 12)) > 1e-9) fail('조합 ' + ids.join(','));
  }
});

let gridCount = 0;
group('입력 경계값 조합 (각 칸 최소·중간·최대): 오류 없이 유한한 결과', 3 ** 6 * 4 * 3, (fail) => {
  const L = D.financeLimits, mid = (r) => Math.round((r.min + r.max) / 2);
  const vals = (k) => [L[k].min, mid(L[k]), L[k].max];
  const budgets = [{ essential: 0, hobby: 0, travel: 0 }, { essential: 160, hobby: 20, travel: 240 }, { essential: 400, hobby: 100, travel: 1200 }];
  const pensions = [['', ''], [0, 60], [500, 70], [80, 65]];
  for (const age of vals('age')) for (const retireAge of vals('retireAge')) for (const endAge of vals('endAge'))
    for (const assets of vals('assets')) for (const monthlySaving of vals('monthlySaving')) for (const returnRate of vals('returnRate'))
      for (const [pensionMonthly, pensionStartAge] of pensions) for (const budget of budgets) {
        const p = { budget, finance: { age, retireAge, endAge, assets, monthlySaving, returnRate, pensionMonthly, pensionStartAge } };
        gridCount++;
        const shouldBeValid = retireAge > age && endAge > retireAge;
        let r;
        try { r = C.simulate(p); } catch (e) { fail('예외: ' + e.message + ' ' + show(p)); continue; }
        if (r.ok !== shouldBeValid) { fail('검사 결과가 다름: ' + show(p)); continue; }
        if (r.ok && !(r.yearly.every((y) => Number.isFinite(y.assets) && y.assets >= 0) && Number.isFinite(r.finalAssets))) fail('비정상 숫자: ' + show(p));
      }
});
if (gridCount !== groups.at(-1).count) throw new Error('경계값 조합 개수 계산이 다릅니다');

// 4. 입력 검사 ------------------------------------------------------------
group('잘못된 입력은 해당 칸 오류로 막고, 올바른 입력은 통과', N, (fail) => {
  const L = D.financeLimits, fields = Object.keys(L);
  for (let i = 0; i < N; i++) {
    const good = randomFinance();
    if (!C.validateFinance(good).ok) { fail('올바른데 거부: ' + show(good)); continue; }
    const field = pick(fields), rule = L[field];
    const bad = Object.assign({}, good);
    const kind = int(0, 4);
    if (kind === 0) bad[field] = rule.min - int(1, 10);
    else if (kind === 1) bad[field] = rule.max + int(1, 10);
    else if (kind === 2) bad[field] = 'abc';
    else if (kind === 3) bad[field] = rule.optional ? 'x' : '';
    else bad[field] = rule.integer ? rule.min + 0.5 : rule.min - 0.5;
    if (field === 'pensionStartAge' && (bad.pensionMonthly === '' || bad.pensionMonthly === undefined)) bad.pensionMonthly = 50;
    const r = C.validateFinance(bad);
    if (r.ok || !r.errors[field]) fail(field + '=' + JSON.stringify(bad[field]) + ' 통과됨: ' + show(bad));
  }
});

group('금액 표시: 글자로 바꾼 값을 다시 숫자로 읽으면 같음', N, (fail) => {
  for (let i = 0; i < N; i++) {
    const v = pick([1, -1]) * money(10000000);
    const t = C.formatMoney(v);
    if (v === 0) { if (t !== '0원') fail(v + ' → ' + t); continue; }
    const m = t.match(/^(-?)(?:([\d,]+)억)?\s?(?:([\d,]+)만)?\s?원$/);
    const back = m ? (m[1] ? -1 : 1) * ((Number((m[2] || '0').replace(/,/g, '')) * 10000) + Number((m[3] || '0').replace(/,/g, ''))) : NaN;
    if (back !== v) fail(v + ' → ' + t);
  }
});

// 5. 저장 ----------------------------------------------------------------
group('저장·삭제·불러오기를 무작위로 반복: 개수 ≤ 20, id 중복 없음, 불러온 값이 저장한 값과 같음', 2000, (fail) => {
  for (const k of Object.keys(mem)) delete mem[k];
  for (let i = 0; i < 2000; i++) {
    const op = rand();
    if (op < 0.5) {
      const f = randomFinance(); S.updateDraft({ finance: f });
      const saved = S.savePlan('계획 ' + i);
      if (S.getPlan(saved.id).finance.age !== f.age) fail('저장값 다름');
    } else if (op < 0.75) {
      const list = S.listPlans(); if (list.length) S.deletePlan(pick(list).id);
    } else {
      const list = S.listPlans(); if (!list.length) continue;
      const target = pick(list), d = S.loadPlanToDraft(target.id);
      if (JSON.stringify(d.finance) !== JSON.stringify(Object.assign({}, D.defaultFinance, target.finance))) fail('불러온 값 다름');
    }
    const list = S.listPlans();
    if (list.length > 20 || new Set(list.map((p) => p.id)).size !== list.length) fail('개수·id 규칙 위반');
  }
});

// 6. 큰 지출 (11/30 추가) ------------------------------------------------
// 위 묶음들의 무작위 순서가 바뀌지 않도록 맨 뒤에 둔다.
// 기준 계산: 매년 첫 달 기록 전에 그 나이의 큰 지출 합계를 뺀다. 자산보다 크면 0으로 두고 처음 바닥난 나이로 기록.
// 나이가 현재 나이 ~ 종료 나이 − 1 밖이거나 정수가 아니거나 금액이 0 이하면 넣지 않는다.
function referenceWithExpenses(plan) {
  const f = plan.finance, b = plan.budget;
  const n = (v) => (v === '' || v === null || v === undefined ? null : Number(v));
  const monthlySpend = ((b.essential + b.hobby) * 12 + b.travel) / 12;
  const growth = Math.pow(1 + n(f.returnRate) / 100, 1 / 12) - 1;
  const pension = n(f.pensionMonthly) || 0;
  const pensionStart = n(f.pensionStartAge) === null ? 65 : n(f.pensionStartAge);
  // 계산에 넣는 지출: 나이가 정수이고 범위 안, 금액 > 0. 대출은 0 < 대출 ≤ 금액, 금리 ≥ 0, 기간은 1년 이상 정수일 때만.
  const valid = plan.bigExpenses.filter((e) => Number.isInteger(Number(e.age)) && Number(e.age) >= n(f.age) && Number(e.age) < n(f.endAge) && Number(e.cost) > 0);
  const loanOf = (e) => (e.loan && Number(e.loan.amount) > 0 && Number(e.loan.amount) <= Number(e.cost) && Number(e.loan.rate) >= 0 &&
    Number.isInteger(Number(e.loan.years)) && Number(e.loan.years) >= 1 ? e.loan : null);
  const payment = (l) => { const k = l.rate / 1200, m = l.years * 12; return k === 0 ? l.amount / m : l.amount * k / (1 - Math.pow(1 + k, -m)); };
  const costAt = (year) => valid.filter((e) => Number(e.age) === year)
    .reduce((s, e) => s + Number(e.cost) - (loanOf(e) ? Number(e.loan.amount) : 0), 0);
  const loanAt = (year, month) => valid.reduce((s, e) => {
    const l = loanOf(e), k = (year - Number(e.age)) * 12 + month;
    return l && k >= 0 && k < l.years * 12 ? s + payment({ amount: Number(l.amount), rate: Number(l.rate), years: Number(l.years) }) : s;
  }, 0);
  let balance = n(f.assets);
  let depletedAge = null, assetsAtRetire = null;
  const yearly = [];
  for (let year = n(f.age); year <= n(f.endAge); year++) {
    const cost = costAt(year);
    if (cost > 0) {
      if (balance < cost) { balance = 0; if (depletedAge === null) depletedAge = year; }
      else balance -= cost;
    }
    yearly.push({ age: year, assets: Math.round(balance) });
    if (year === n(f.retireAge)) assetsAtRetire = Math.round(balance);
    if (year === n(f.endAge)) break;
    for (let month = 0; month < 12; month++) {
      balance = balance * (1 + growth);
      balance = year < n(f.retireAge) ? balance + n(f.monthlySaving) : balance - monthlySpend;
      if (year >= pensionStart) balance = balance + pension;
      balance = balance - loanAt(year, month);
      if (balance < 0) { balance = 0; if (depletedAge === null) depletedAge = year; }
    }
  }
  return { assetsAtRetire, depletedAge, finalAssets: Math.round(balance), yearly };
}

function randomExpenses(f) {
  return Array.from({ length: int(0, 4) }, (_, k) => ({
    id: 'e' + k, name: pick(['결혼', '자동차', '내 집 마련', '자녀 교육']),
    age: rand() < 0.9 ? int(f.age, f.endAge - 1) : pick([f.age - 1, f.endAge, f.age + 0.5]), // 가끔 범위 밖·소수 나이
    cost: rand() < 0.95 ? money(D.bigExpenseLimits.cost.max) : pick([0, -100, '']),
    loan: rand() < 0.4 ? { amount: int(0, 120000), rate: int(0, 200) / 10, years: rand() < 0.9 ? int(1, 50) : 2.5 } : null // 가끔 금액보다 큰 대출·소수 기간
  }));
}

group('큰 지출: 기준 계산과 결과 일치 (무작위 계획 + 큰 지출 0~4건, 대출 포함)', N, (fail) => {
  for (let i = 0; i < N; i++) {
    const p = randomPlan();
    p.bigExpenses = randomExpenses(p.finance);
    const got = C.simulate(p), exp = referenceWithExpenses(p);
    const same = got.ok && got.assetsAtRetire === exp.assetsAtRetire && got.depletedAge === exp.depletedAge &&
      got.finalAssets === exp.finalAssets && got.yearly.every((y, k) => y.age === exp.yearly[k].age && y.assets === exp.yearly[k].assets);
    const shortOk = got.shortfall === null || (got.shortfall.age === got.depletedAge && got.shortfall.lacking > 0);
    if (!same || !shortOk) fail('불일치: ' + show(p));
  }
});

group('큰 지출을 더하면 어느 나이의 자산도 늘지 않고 결과가 좋아지지 않음', N, (fail) => {
  for (let i = 0; i < N; i++) {
    const p = randomPlan();
    p.bigExpenses = randomExpenses(p.finance);
    const q = Object.assign({}, p, { bigExpenses: p.bigExpenses.concat({ id: 'more', name: '추가', age: int(p.finance.age, p.finance.endAge - 1), cost: int(1, 50000) }) });
    const a = C.simulate(p), b = C.simulate(q);
    if (score(b) > score(a) || b.yearly.some((y, k) => y.assets > a.yearly[k].assets)) fail(show(q));
  }
});

group('큰 지출이 있어도 필요 월 저축액: 그 금액은 유지되고 1만 원 적으면 안 됨', NE, (fail) => {
  for (let i = 0; i < NE; i++) {
    const p = randomPlan();
    p.bigExpenses = randomExpenses(p.finance);
    const r = C.findRequiredSaving(p);
    const lasts = (s) => C.simulate(Object.assign({}, p, { finance: Object.assign({}, p.finance, { monthlySaving: s }) })).lastsUntilEnd;
    if (r !== null && (!lasts(r) || (r > 0 && lasts(r - 1)))) fail(r + '만 원: ' + show(p));
  }
});

const total = groups.reduce((s, g) => s + g.count, 0);
const failed = groups.filter((g) => g.failCount);
console.log(`\n${groups.length}개 묶음, 총 ${total.toLocaleString('ko-KR')}건 검사 — ${failed.length ? '실패 ' + failed.length + '개 묶음' : '모두 통과'}`);
