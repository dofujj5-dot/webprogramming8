'use strict';

// 결과 보기 페이지 — 담당: 이도훈(팀장)
// 작성 중인 계획(FireStore)으로 은퇴 시뮬레이션(FireCalc.simulate)을 하고,
// 요약·그래프·표·계산 가정을 보여준 뒤 계획을 저장한다.

const plan = FireStore.getDraft();
const money = FireCalc.formatMoney;
let nameEdited = false; // 사용자가 계획 이름을 직접 고쳤으면 자동 이름으로 덮어쓰지 않는다

// 요소 만들기 도우미: el('li', { class: 'chip' }, '내용') — 글자는 textContent로 넣어 안전하다.
function el(tag, attrs, ...children) {
  const node = document.createElement(tag);
  Object.entries(attrs || {}).forEach(([key, value]) => {
    if (key === 'class') node.className = value;
    else node.setAttribute(key, value);
  });
  children.forEach((child) => node.append(child));
  return node;
}

// 그래프 축 글자: 58059 → '5.8억', 3000 → '3,000만'
function axisLabel(man) {
  if (man >= 10000) return (Math.round(man / 1000) / 10).toLocaleString('ko-KR') + '억';
  return Math.round(man).toLocaleString('ko-KR') + '만';
}

function lifestyleName() {
  const lifestyle = FireData.lifestyles[plan.lifestyle];
  return lifestyle ? lifestyle.name : '직접 정한 생활';
}

function defaultPlanName() {
  return lifestyleName() + ' · ' + plan.finance.retireAge + '세 은퇴';
}

// ---------- 수익률이 낮을 때 (보수적인 경우) 계산 도우미 ----------
const LOWER_BY = 1; // 입력한 실질 수익률보다 몇 %p 낮춰 볼지

// 입력한 수익률보다 LOWER_BY만큼 낮은 수익률. 입력 범위의 최솟값(-5%) 아래로는 내리지 않는다.
function lowerRate() {
  const min = FireData.financeLimits.returnRate.min;
  return Math.max(min, Math.round((Number(plan.finance.returnRate) - LOWER_BY) * 100) / 100);
}

// 실제로 낮춘 폭. 보통 LOWER_BY와 같고, 최솟값에 걸리면 그보다 작다 (예: -4.5% → -5%면 0.5).
function lowerBy() {
  return Math.round((Number(plan.finance.returnRate) - lowerRate()) * 100) / 100;
}

function canLower() {
  return lowerRate() < Number(plan.finance.returnRate);
}

// 같은 계획에서 실질 수익률만 바꾼 복사본 (계산은 FireCalc.simulate 그대로)
function lowerPlan() {
  return Object.assign({}, plan, { finance: Object.assign({}, plan.finance, { returnRate: lowerRate() }) });
}

function lowerResult() {
  return canLower() ? FireCalc.simulate(lowerPlan()) : null;
}

// ---------- 정보 부족 화면 ----------
function showEmpty(errors) {
  const labels = Object.keys(errors).map((field) => FireData.financeLimits[field].label);
  document.getElementById('result-empty-detail').textContent =
    '입력이 필요하거나 다시 확인할 항목: ' + labels.join(', ');
  const s = FireData.sampleFinance;
  document.getElementById('sample-values').textContent = '예시 값: ' + s.age + '세 · 자산 ' + money(s.assets) +
    ' · 월 저축 ' + money(s.monthlySaving) + ' · ' + s.retireAge + '세 은퇴 · ' + s.endAge + '세까지 · 실질 수익률 ' + s.returnRate + '%' +
    ' · 국민연금 월 ' + money(s.pensionMonthly) + '(' + s.pensionStartAge + '세부터)' + (s.monthlyIncome ? ' · 세후 월 소득 ' + money(s.monthlyIncome) : '');
  document.getElementById('result-empty').hidden = false;
}

// '예시 값으로 미리보기': 재정 정보를 예시 값으로 채우고 바로 결과를 보여준다. (생활비·활동은 그대로)
function useSample() {
  plan.finance = Object.assign({}, FireData.sampleFinance);
  FireStore.updateDraft({ finance: plan.finance });
  document.getElementById('sample-notice').hidden = false;
  start();
  document.getElementById('verdict-title').focus();
}

// ---------- 소득 (세후 월 소득을 입력했을 때만 보여준다) ----------
function incomeValue(value) {
  return value === null || value === undefined || value === '' ? null : Number(value);
}

function percent(rate) {
  return Math.round(rate * 100) + '%';
}

// 월 저축을 saving으로 할 때 필요한 세후 월 소득과 저축률 (지금 지출은 그대로). 소득을 입력하지 않았으면 null
function incomeLine(saving) {
  const need = FireCalc.incomeForSaving(plan.finance, saving);
  if (need === null) return null;
  return '필요한 세후 월 소득: ' + money(need) + ' · 저축률 ' + percent(need > 0 ? saving / need : 0);
}

// ---------- 결과 한 줄 요약 ----------
function renderVerdict(result) {
  const f = plan.finance;
  const section = document.querySelector('.verdict');
  section.classList.toggle('is-short', !result.lastsUntilEnd);
  document.getElementById('verdict-label').textContent =
    result.lastsUntilEnd ? '이 가정이라면 · 유지 가능' : '이 가정이라면 · 자산 부족';
  const basis = '은퇴 시점 자산 ' + money(result.assetsAtRetire) + ' · 월평균 생활비 ' + money(result.monthlyCost) + ' · ' +
    (result.pensionMonthly > 0 ? '국민연금 월 ' + money(result.pensionMonthly) + '(' + result.pensionStartAge + '세부터)' : '국민연금 미포함') +
    (result.bigExpenses.length ? ' · 큰 지출 총 ' + money(result.bigExpenseTotal) : '');
  const short = result.shortfall;

  if (shortBeforeRetire(result)) {
    // 은퇴 전 큰 지출을 낼 돈이 모자란 경우: 은퇴 나이와 상관없이 그 나이에 부족하다
    document.getElementById('verdict-title').textContent = short.age + '세 ' + short.name + ' 비용을 낼 자산이 부족합니다.';
    document.getElementById('verdict-detail').textContent =
      short.age + '세 자산 ' + money(short.assets) + ' · ' + short.name + ' ' + money(short.cost) + ' → ' + money(short.lacking) + ' 부족';
  } else if (result.lastsUntilEnd) {
    document.getElementById('verdict-title').textContent =
      f.retireAge + '세에 은퇴해도 ' + f.endAge + '세까지 자산이 유지됩니다.';
    document.getElementById('verdict-detail').textContent = basis + ' → ' + f.endAge + '세에 ' + money(result.finalAssets) + ' 남음';
  } else {
    document.getElementById('verdict-title').textContent =
      f.retireAge + '세에 은퇴하면 ' + result.depletedAge + '세에 자산이 바닥납니다.';
    // 무엇을 바꾸면 되는지는 바로 아래 제안 칸에서 숫자로 보여준다.
    document.getElementById('verdict-detail').textContent = basis + ' → ' +
      (short ? short.age + '세 ' + short.name + ' ' + money(short.cost) + ' 지출 때 ' + money(short.lacking) + ' 부족'
        : f.endAge + '세까지 ' + (f.endAge - result.depletedAge) + '년 부족');
  }
}

// 은퇴 전에 큰 지출을 낼 돈이 모자라면 그 정보 ({ age, name, … }), 아니면 null
function shortBeforeRetire(result) {
  const short = result.shortfall;
  return short && short.age < Number(plan.finance.retireAge) ? short : null;
}

// ---------- 이렇게 바꾸면 돼요 / 여유가 이만큼 있어요 ----------
// 은퇴 나이·월 저축·기본 생활비 중 하나만 바꿨을 때 계획 종료 나이까지 유지되는 값.
// 자산이 부족하면 '필요한 값', 유지되면 '바꿔도 되는 범위'를 보여준다. apply가 있으면 '계산해 보기' 버튼이 붙고,
// tight는 그 값이 이미 한계(더 바꾸면 바닥남)라는 뜻이다.
function retireOption(lasts, short) {
  const f = plan.finance;
  const retireAge = Number(f.retireAge);
  const option = { label: '은퇴 나이' };
  if (!lasts && short) {
    return Object.assign(option, { value: '늦추는 것만으로는 어려움', note: short.age + '세 ' + short.name + ' 때 부족은 은퇴 전 일이라 은퇴 나이와 관계없음' });
  }
  if (!lasts && earliest === null) {
    const latest = Math.min(Number(f.endAge) - 1, FireData.financeLimits.retireAge.max);
    return Object.assign(option, { value: '늦추는 것만으로는 어려움', note: latest + '세까지 늦춰도 ' + f.endAge + '세 전에 소진' });
  }
  if (!lasts) {
    return Object.assign(option, { value: earliest + '세로 늦추기', note: '지금(' + retireAge + '세)보다 ' + (earliest - retireAge) + '년 늦게', apply: { retireAge: earliest } });
  }
  if (earliest < retireAge) {
    return Object.assign(option, { value: earliest + '세까지 앞당기기 가능', note: '지금(' + retireAge + '세)보다 ' + (retireAge - earliest) + '년 빨리', apply: { retireAge: earliest } });
  }
  return Object.assign(option, { value: '지금이 가장 빠른 나이', note: f.endAge + '세까지 유지되는 가장 빠른 은퇴 나이', tight: true });
}

function savingOption(lasts) {
  const f = plan.finance;
  const current = Number(f.monthlySaving);
  const option = { label: '월 저축' };
  if (!lasts && required === null) {
    return Object.assign(option, { value: '늘리는 것만으로는 어려움', note: '월 ' + money(FireData.financeLimits.monthlySaving.max) + '까지 늘려도 부족' });
  }
  if (!lasts) {
    return Object.assign(option, { value: '월 ' + money(required) + '으로 늘리기', note: '지금(월 ' + money(current) + ')보다 ' + money(Math.ceil(required - current)) + ' 더', apply: { monthlySaving: required } });
  }
  if (required === 0) {
    return Object.assign(option, current > 0
      ? { value: '저축 중단 가능', note: '지금 자산만으로 ' + f.endAge + '세까지 유지', apply: { monthlySaving: 0 } }
      : { value: '저축 없이도 유지', note: '지금 자산만으로 ' + f.endAge + '세까지 유지' });
  }
  // 1만 원 단위로 찾으므로, 월 저축을 소수로 입력했으면 필요한 금액이 지금과 1만 원 안쪽으로 차이 날 수 있다.
  if (current - required >= 1) {
    return Object.assign(option, { value: '월 ' + money(required) + '까지 줄이기 가능', note: '지금(월 ' + money(current) + ')보다 ' + money(Math.floor(current - required)) + ' 덜', apply: { monthlySaving: required } });
  }
  return Object.assign(option, { value: '지금 저축이 딱 맞음', note: '더 줄이면 ' + f.endAge + '세 전에 소진', tight: true });
}

function essentialOption(lasts, short) {
  const range = FireData.budgetLimits.essential;
  const current = Number(plan.budget.essential);
  const endAge = plan.finance.endAge;
  const option = { label: '기본 생활비 (주거·식비·교통)' };
  if (!lasts && short) {
    return Object.assign(option, { value: '줄이는 것만으로는 어려움', note: '은퇴 후 생활비라 ' + short.age + '세 ' + short.name + ' 때 부족과 관계없음' });
  }
  if (!lasts && affordable === null) {
    return Object.assign(option, { value: '줄이는 것만으로는 어려움', note: '월 ' + money(range.min) + '까지 줄여도 부족' });
  }
  if (!lasts) {
    return Object.assign(option, { value: '월 ' + money(affordable) + '으로 줄이기', note: '지금(월 ' + money(current) + ')보다 ' + money(current - affordable) + ' 덜', apply: { essential: affordable } });
  }
  if (current >= range.max) {
    return Object.assign(option, { value: '지금 생활비로 충분', note: '조정 가능한 최댓값(월 ' + money(range.max) + ')' });
  }
  if (affordable !== null && affordable > current) {
    return Object.assign(option, { value: '월 ' + money(affordable) + '까지 늘리기 가능',
      note: '지금(월 ' + money(current) + ')보다 ' + money(affordable - current) + ' 더' + (affordable === range.max ? ' · 조정 가능한 최댓값' : ''),
      apply: { essential: affordable } });
  }
  return Object.assign(option, { value: '지금 생활비가 딱 맞음', note: '더 늘리면 ' + endAge + '세 전에 소진', tight: true });
}

function applyLabel(values) {
  if (values.retireAge !== undefined) return values.retireAge + '세 은퇴로 계산';
  if (values.monthlySaving !== undefined) return '저축 월 ' + money(values.monthlySaving) + '으로 계산';
  return '생활비 월 ' + money(values.essential) + '으로 계산';
}

function renderOptions(result) {
  const lasts = result.lastsUntilEnd;
  const endAge = plan.finance.endAge;
  const short = shortBeforeRetire(result);
  const options = [retireOption(lasts, short), savingOption(lasts), essentialOption(lasts, short)];
  const tight = options.every((option) => option.tight); // 유지는 되지만 셋 다 한계인 경우
  let title = endAge + '세까지 유지하려면';
  let desc = '셋 중 하나만 바꿨을 때 필요한 값입니다. 나머지는 지금 입력 그대로입니다.';
  if (tight) {
    title = '여유 없이 딱 맞는 계획';
    desc = '셋 중 하나라도 더 불리하게 바꾸면 ' + endAge + '세 전에 자산이 바닥납니다. 수익률이 낮아질 수 있으므로 여유를 두는 편이 좋습니다.';
  } else if (lasts) {
    title = '이 가정에서 남는 여유';
    desc = '셋 중 하나만 바꿔도 ' + endAge + '세까지 유지되는 범위입니다. 수익률이 낮아질 수 있으므로 여유를 조금 남겨 두는 편이 좋습니다.';
  }
  document.getElementById('options-title').textContent = title;
  document.getElementById('options-desc').textContent = desc;
  document.getElementById('option-grid').replaceChildren(...options.map((option) => {
    const item = el('div', { class: 'option' },
      el('h3', { class: 'option-label' }, option.label),
      el('p', { class: 'option-value' }, option.value),
      el('p', { class: 'option-note' }, option.note));
    const income = option.apply && option.apply.monthlySaving !== undefined ? incomeLine(option.apply.monthlySaving) : null;
    if (income) item.append(el('p', { class: 'option-income' }, income));
    if (option.apply) {
      const button = el('button', { type: 'button', class: 'button button-small button-outline option-apply' }, applyLabel(option.apply));
      button.addEventListener('click', () => applyValues(option.apply));
      item.append(button);
    }
    return item;
  }));

  // 이 화면을 열 때와 달라진 값 (제안 버튼이나 슬라이더로 바꾼 것) + 되돌리기
  const f = plan.finance;
  const changes = [];
  if (Number(f.retireAge) !== original.retireAge) changes.push('은퇴 나이 ' + original.retireAge + '세 → ' + f.retireAge + '세');
  if (Number(f.monthlySaving) !== original.monthlySaving) changes.push('월 저축 ' + money(original.monthlySaving) + ' → ' + money(f.monthlySaving));
  if (Number(plan.budget.essential) !== original.essential) changes.push('기본 생활비 월 ' + money(original.essential) + ' → 월 ' + money(plan.budget.essential));
  if (incomeValue(f.monthlyIncome) !== original.monthlyIncome) changes.push('세후 월 소득 ' + money(original.monthlyIncome) + ' → ' + money(f.monthlyIncome));
  document.getElementById('options-changed').hidden = changes.length === 0;
  document.getElementById('options-changed-text').textContent = '처음 값에서 바뀐 항목: ' + changes.join(' · ');
}

// 제안 버튼·되돌리기: 값을 바꿔 다시 계산하고 작성 중인 계획에도 반영한다. 가장 빠른 은퇴 나이는 저축·생활비에 따라 달라진다.
function applyValues(values) {
  if (values.retireAge !== undefined) plan.finance.retireAge = values.retireAge;
  if (values.monthlySaving !== undefined) {
    // 저축을 바꾸면 지금 지출은 그대로 두고 세후 월 소득도 그만큼 바뀐다고 본다. 되돌리기는 처음 소득을 그대로 넣는다.
    if (values.monthlyIncome !== undefined) plan.finance.monthlyIncome = values.monthlyIncome;
    else if (FireCalc.incomeForSaving(plan.finance, values.monthlySaving) !== null) {
      plan.finance.monthlyIncome = FireCalc.incomeForSaving(plan.finance, values.monthlySaving);
    }
    plan.finance.monthlySaving = values.monthlySaving;
  }
  if (values.essential !== undefined) plan.budget.essential = values.essential;
  FireStore.updateDraft({
    finance: { retireAge: plan.finance.retireAge, monthlySaving: plan.finance.monthlySaving, monthlyIncome: plan.finance.monthlyIncome },
    budget: { essential: plan.budget.essential }
  });
  updateEarliest();
  render();
  // 누른 버튼이 사라지거나 바뀌므로 키보드 위치를 다시 계산된 결과 문장으로 옮긴다 (화면 읽기 프로그램도 새 결과를 읽음)
  document.getElementById('verdict-title').focus();
}

// ---------- 핵심 숫자 4개 ----------
function renderStats(result, earliest) {
  const f = plan.finance;
  const stats = [
    { label: '은퇴 시점 자산 (' + f.retireAge + '세)', value: money(result.assetsAtRetire), note: '실질 수익률 ' + f.returnRate + '% 가정' },
    { label: '월평균 생활비', value: money(result.monthlyCost), note: '1년 ' + money(result.annualCost) },
    result.lastsUntilEnd
      ? { label: '자산 유지', value: f.endAge + '세까지 유지', note: f.endAge + '세 자산 ' + money(result.finalAssets) }
      : result.shortfall
        ? { label: '자산 유지', value: result.shortfall.age + '세에 부족', note: result.shortfall.name + ' 때 ' + money(result.shortfall.lacking) + ' 부족', warn: true }
        : { label: '자산 유지', value: result.depletedAge + '세에 소진', note: f.endAge + '세까지 ' + (f.endAge - result.depletedAge) + '년 부족', warn: true },
    { label: '가장 빠른 은퇴 나이', value: earliest ? earliest + '세' : '계산 범위 내 미충족', note: f.endAge + '세까지 유지되는 기준' }
  ];
  const grid = document.getElementById('stat-grid');
  grid.replaceChildren(...stats.map((stat) =>
    el('div', { class: 'stat' + (stat.warn ? ' is-warn' : '') },
      el('span', { class: 'stat-label' }, stat.label),
      el('strong', { class: 'stat-value' }, stat.value),
      el('span', { class: 'stat-note' }, stat.note))));
}

// ---------- 나이별 자산 그래프 (SVG) ----------
const SVG_NS = 'http://www.w3.org/2000/svg';
function svg(tag, attrs) {
  const node = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
  return node;
}

// 세로축 눈금을 1·2·5 단위의 깔끔한 숫자로 정한다. 58059 → 눈금 간격 2억, 최대 6억
function niceScale(maxValue) {
  if (maxValue <= 0) return { max: 1000, step: 250 };
  const rough = maxValue / 4;
  const power = Math.pow(10, Math.floor(Math.log10(rough)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough);
  return { max: Math.ceil(maxValue / step) * step, step };
}

let chartState = null; // 마우스 위치 → 나이 계산에 필요한 값

function renderChart(result, lower) {
  const box = document.getElementById('result-chart');
  const width = Math.max(box.clientWidth, 280);
  const height = width < 560 ? 240 : 320;
  const pad = { top: 16, right: 16, bottom: 34, left: width < 560 ? 48 : 60 };
  const data = result.yearly;
  const startAge = data[0].age;
  const endAge = data[data.length - 1].age;
  const scale = niceScale(Math.max(...data.map((d) => d.assets)));
  const maxValue = scale.max;
  const x = (age) => pad.left + (age - startAge) / (endAge - startAge) * (width - pad.left - pad.right);
  const y = (value) => pad.top + (1 - value / maxValue) * (height - pad.top - pad.bottom);
  const retireAge = Number(plan.finance.retireAge);

  const root = svg('svg', { width, height, viewBox: '0 0 ' + width + ' ' + height, role: 'img',
    'aria-label': startAge + '세부터 ' + endAge + '세까지 나이별 자산 그래프. 은퇴 시점 자산 ' + money(result.assetsAtRetire) +
      (result.lastsUntilEnd ? ', 계획 종료 나이까지 유지' : ', ' + result.depletedAge + '세에 소진') +
      result.bigExpenses.map((e) => ', ' + e.age + '세 ' + e.name + ' ' + money(e.cost) + ' 지출').join('') });

  // 가로 눈금선과 금액 글자
  for (let value = 0; value <= maxValue; value += scale.step) {
    root.append(svg('line', { x1: pad.left, x2: width - pad.right, y1: y(value), y2: y(value), class: 'grid-line' }));
    const label = svg('text', { x: pad.left - 8, y: y(value) + 4, 'text-anchor': 'end', class: 'axis-text' });
    label.textContent = value === 0 ? '0' : axisLabel(value);
    root.append(label);
  }
  // 나이 글자 (10살 간격)
  for (let age = Math.ceil(startAge / 10) * 10; age <= endAge; age += 10) {
    const label = svg('text', { x: x(age), y: height - 10, 'text-anchor': 'middle', class: 'axis-text' });
    label.textContent = age + '세';
    root.append(label);
  }

  // 은퇴 전 / 은퇴 후 영역 (은퇴 나이에서 두 영역이 이어지도록 경계 점을 양쪽에 포함)
  const area = (points) => points.length < 2 ? '' :
    'M' + x(points[0].age) + ',' + y(0) + points.map((d) => 'L' + x(d.age) + ',' + y(d.assets)).join('') +
    'L' + x(points[points.length - 1].age) + ',' + y(0) + 'Z';
  const saving = data.filter((d) => d.age <= retireAge);
  const retired = data.filter((d) => d.age >= retireAge);
  root.append(svg('path', { d: area(saving), class: 'area-saving' }));
  root.append(svg('path', { d: area(retired), class: 'area-retired' }));
  root.append(svg('polyline', { points: data.map((d) => x(d.age) + ',' + y(d.assets)).join(' '), class: 'asset-line' }));
  // 수익률이 1%p 낮을 때의 자산 (점선). 수익률이 낮으면 자산이 더 많아지지 않으므로 같은 눈금 안에 들어간다.
  if (lower) {
    root.append(svg('polyline', { points: lower.yearly.map((d) => x(d.age) + ',' + y(d.assets)).join(' '), class: 'lower-line' }));
  }
  const legend = document.getElementById('legend-lower');
  legend.hidden = !lower;
  if (lower) legend.lastChild.textContent = '수익률 ' + lowerBy() + '%p 낮을 때';

  // 은퇴 나이 세로선
  root.append(svg('line', { x1: x(retireAge), x2: x(retireAge), y1: pad.top, y2: y(0), class: 'retire-line' }));
  const retireLabel = svg('text', { x: x(retireAge) + 6, y: pad.top + 12, class: 'marker-text' });
  retireLabel.textContent = '은퇴 ' + retireAge + '세';
  root.append(retireLabel);

  // 국민연금 시작 나이 세로선 (입력했을 때만). 은퇴 글자와 겹치지 않게 한 줄 아래에 쓴다.
  const pensionAge = result.pensionStartAge;
  if (result.pensionMonthly > 0 && pensionAge > startAge && pensionAge < endAge) {
    root.append(svg('line', { x1: x(pensionAge), x2: x(pensionAge), y1: pad.top + 18, y2: y(0), class: 'pension-line' }));
    const pensionLabel = svg('text', { x: x(pensionAge) + 6, y: pad.top + 30, class: 'marker-text is-pension' });
    pensionLabel.textContent = '연금 ' + pensionAge + '세';
    root.append(pensionLabel);
  }

  // 큰 지출: 그 나이의 자산(뺀 뒤 금액)에 점을 찍는다. 같은 나이의 여러 건은 점 하나.
  const expenseAges = [...new Set(result.bigExpenses.map((e) => e.age))];
  expenseAges.forEach((age) => {
    const point = data.find((d) => d.age === age);
    if (point) root.append(svg('circle', { cx: x(age), cy: y(point.assets), r: 5, class: 'expense-dot' }));
  });
  document.getElementById('legend-expense').hidden = expenseAges.length === 0;

  // 자산 소진 지점
  if (result.depletedAge !== null) {
    const cx = x(result.depletedAge);
    root.append(svg('circle', { cx, cy: y(0), r: 5, class: 'depleted-dot' }));
    // 소진 이후는 0으로 평평하므로 점 오른쪽 위가 비어 있다. 오른쪽 끝 근처이거나,
    // 은퇴 전 큰 지출로 바닥난 뒤 저축으로 다시 늘어 오른쪽에 선이 지나가면 왼쪽에 쓴다.
    const rising = data.some((d) => d.age > result.depletedAge && d.age <= result.depletedAge + 3 && d.assets > 0);
    const toLeft = cx > width - 90 || rising;
    const label = svg('text', { x: toLeft ? cx - 10 : cx + 10, y: y(0) - 10, 'text-anchor': toLeft ? 'end' : 'start', class: 'marker-text is-warn' });
    label.textContent = result.depletedAge + (result.shortfall ? '세 부족' : '세 소진');
    root.append(label);
  }

  // 마우스를 올린 나이 표시용 세로선과 점
  const guide = svg('line', { y1: pad.top, y2: y(0), class: 'hover-line', visibility: 'hidden' });
  const dot = svg('circle', { r: 4.5, class: 'hover-dot', visibility: 'hidden' });
  root.append(guide, dot);

  box.replaceChildren(root);
  chartState = { data, lowerData: lower ? lower.yearly : null, expenses: result.bigExpenses, startAge, endAge, x, y, pad, width, guide, dot, root };
}

function showTooltip(event) {
  if (!chartState) return;
  const { data, lowerData, expenses, startAge, endAge, x, y, pad, width, guide, dot, root } = chartState;
  const rect = root.getBoundingClientRect();
  const px = event.clientX - rect.left;
  const ratio = Math.min(Math.max((px - pad.left) / (width - pad.left - pad.right), 0), 1);
  const age = Math.round(startAge + ratio * (endAge - startAge));
  const point = data.find((d) => d.age === age);
  if (!point) return;
  guide.setAttribute('x1', x(age));
  guide.setAttribute('x2', x(age));
  dot.setAttribute('cx', x(age));
  dot.setAttribute('cy', y(point.assets));
  guide.setAttribute('visibility', 'visible');
  dot.setAttribute('visibility', 'visible');
  const tip = document.getElementById('chart-tooltip');
  const lowerPoint = lowerData && lowerData.find((d) => d.age === age);
  const due = expenses.filter((e) => e.age === age);
  tip.textContent = age + '세 · ' + money(point.assets) + (point.phase === 'retired' ? ' (은퇴 후)' : ' (저축 중)') +
    (lowerPoint ? ' · ' + lowerBy() + '%p 낮으면 ' + money(lowerPoint.assets) : '') +
    (due.length ? '\n' + expenseText(due) + ' 지출 뒤 금액' : ''); // 툴팁이 너무 길어지지 않게 둘째 줄에
  tip.hidden = false;
  const left = Math.min(Math.max(x(age), 70), width - 70);
  tip.style.left = left + 'px';
  tip.style.top = Math.max(y(point.assets) - 44, 0) + 'px';
}

function hideTooltip() {
  if (!chartState) return;
  chartState.guide.setAttribute('visibility', 'hidden');
  chartState.dot.setAttribute('visibility', 'hidden');
  document.getElementById('chart-tooltip').hidden = true;
}

// ---------- 표로 보기 (5살 간격 + 은퇴 나이 + 마지막 나이) ----------
function renderTable(result, lower) {
  const retireAge = Number(plan.finance.retireAge);
  const last = result.yearly[result.yearly.length - 1].age;
  const expenseAt = (age) => result.bigExpenses.filter((e) => e.age === age);
  const rows = result.yearly.filter((d) => d.age % 5 === 0 || d.age === retireAge || d.age === last || d === result.yearly[0] ||
    expenseAt(d.age).length > 0);
  const lowerAssets = (age) => money(lower.yearly.find((d) => d.age === age).assets);
  const table = document.getElementById('yearly-table');
  table.replaceChildren(
    el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, '나이'), el('th', { scope: 'col' }, '자산'),
      ...(lower ? [el('th', { scope: 'col' }, '수익률 ' + lowerBy() + '%p 낮을 때')] : []), el('th', { scope: 'col' }, '구간'))),
    el('tbody', {}, ...rows.map((d) => el('tr', d.age === retireAge ? { class: 'is-retire' } : {},
      el('td', {}, d.age + '세' + (d.age === retireAge ? ' (은퇴)' : '')),
      el('td', {}, money(d.assets)),
      ...(lower ? [el('td', {}, lowerAssets(d.age))] : []),
      el('td', {}, (d.phase === 'retired' ? '은퇴 후' : '저축 중') +
        (expenseAt(d.age).length ? ' · ' + expenseText(expenseAt(d.age)) + ' 지출' : ''))))));
}

// ---------- 수익률이 낮아도 괜찮을까요? ----------
function lastsText(result) {
  if (result.lastsUntilEnd) return plan.finance.endAge + '세까지 유지';
  return result.shortfall ? result.shortfall.age + '세 ' + result.shortfall.name + ' 때 부족' : result.depletedAge + '세에 소진';
}

function requiredText(saving) {
  return saving === null ? '입력 범위 내 미충족' : '월 ' + money(saving);
}

function renderLowerReturn(result, lower) {
  const f = plan.finance;
  const desc = document.getElementById('lower-desc');
  const table = document.getElementById('lower-table');
  const verdict = document.getElementById('lower-verdict');
  table.hidden = !lower;
  verdict.hidden = !lower;
  if (!lower) {
    desc.textContent = '입력한 실질 수익률이 이미 가장 낮은 값(' + FireData.financeLimits.returnRate.min + '%)이라 더 낮춰 계산하지 않았습니다.';
    return;
  }

  const rate = lowerRate();
  desc.textContent = '실제 수익률은 해마다 오르내리고 손실이 나는 해도 있습니다. 입력한 실질 수익률 ' + f.returnRate + '%보다 ' +
    lowerBy() + '%p 낮은 ' + rate + '%로도 계산했습니다(그래프의 점선).';

  const rows = [
    ['은퇴 시점 자산 (' + f.retireAge + '세)', money(result.assetsAtRetire), money(lower.assetsAtRetire)],
    ['자산 유지', lastsText(result), lastsText(lower), !result.lastsUntilEnd, !lower.lastsUntilEnd],
    [f.endAge + '세 자산', money(result.finalAssets), money(lower.finalAssets)],
    ['가장 빠른 은퇴 나이', earliest ? earliest + '세' : '계산 범위 내 미충족', lowerEarliest ? lowerEarliest + '세' : '계산 범위 내 미충족'],
    ['필요한 월 저축 (' + f.retireAge + '세 은퇴)', requiredText(required), requiredText(lowerRequired), !result.lastsUntilEnd, !lower.lastsUntilEnd]
  ];
  table.replaceChildren(
    el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, '항목'),
      el('th', { scope: 'col' }, '입력한 가정 (' + f.returnRate + '%)'),
      el('th', { scope: 'col' }, lowerBy() + '%p 낮게 (' + rate + '%)'))),
    el('tbody', {}, ...rows.map(([label, mine, low, mineWarn, lowWarn]) => el('tr', {},
      el('th', { scope: 'row' }, label),
      el('td', mineWarn ? { class: 'is-warn' } : {}, mine),
      el('td', lowWarn ? { class: 'is-warn' } : {}, low)))));

  // 한 줄 정리
  let text;
  if (lower.lastsUntilEnd) {
    text = '수익률이 ' + lowerBy() + '%p 낮아도 ' + f.endAge + '세까지 자산이 유지됩니다.';
  } else if (result.lastsUntilEnd) {
    text = '수익률이 ' + lowerBy() + '%p 낮으면 ' + lower.depletedAge + '세에 자산이 바닥납니다. ' + (lowerEarliest
      ? lowerEarliest + '세에 은퇴하면 수익률이 낮아도 ' + f.endAge + '세까지 유지됩니다.'
      : '생활비를 줄이거나 월 저축액을 늘려 여유를 두는 편이 좋습니다.');
  } else {
    const sooner = result.depletedAge - lower.depletedAge;
    text = '수익률이 ' + lowerBy() + '%p 낮으면 자산이 ' + lower.depletedAge + '세에 바닥납니다' +
      (sooner > 0 ? ' (' + sooner + '년 더 빨리).' : '.');
  }
  verdict.textContent = text;
  verdict.classList.toggle('is-warn', !lower.lastsUntilEnd);
}

// ---------- 내 계획 요약 ----------
function renderSummary(result) {
  const f = plan.finance;
  const b = plan.budget;
  document.getElementById('summary-lifestyle').textContent = lifestyleName();

  const chips = document.getElementById('summary-activities');
  const activities = plan.activities.map((id) => FireCalc.findActivity(id, plan.customActivities)).filter(Boolean);
  chips.replaceChildren(...(activities.length
    ? activities.map((a) => el('span', { class: 'chip' }, a.icon + ' ' + a.name))
    : [el('span', { class: 'chip is-empty' }, '선택한 활동 없음')]));

  const rows = [
    ['기본 생활비', '월 ' + money(b.essential)],
    ['취미·여가', '월 ' + money(b.hobby)],
    ['여행', '1년 ' + money(b.travel)],
    ['현재 나이 · 자산', f.age + '세 · ' + money(f.assets)],
    ['월 저축액', money(f.monthlySaving)],
    ['세후 월 소득 · 저축률', FireCalc.savingRate(f) === null ? '입력 안 함' : '월 ' + money(f.monthlyIncome) + ' · ' + percent(FireCalc.savingRate(f))],
    ['실질 수익률 · 계획 종료', f.returnRate + '% · ' + f.endAge + '세'],
    ['국민연금', result.pensionMonthly > 0 ? '월 ' + money(result.pensionMonthly) + ' · ' + result.pensionStartAge + '세부터' : '입력 안 함'],
    ['큰 지출', result.bigExpenses.length ? result.bigExpenses.length + '건 · 총 ' + money(result.bigExpenseTotal) : '입력 안 함']
  ];
  document.getElementById('summary-list').replaceChildren(...rows.flatMap(([term, value]) => [el('dt', {}, term), el('dd', {}, value)]));
}

// ---------- 중간 점검표 ----------
// 저축하는 동안 나이별 자산: 지금, 5살 간격(저축 기간이 30년보다 길면 10살 간격), 은퇴 나이
function renderCheckpoints(result) {
  const f = plan.finance;
  const age = Number(f.age);
  const retireAge = Number(f.retireAge);
  const gap = retireAge - age > 30 ? 10 : 5;
  const points = result.yearly.filter((d) => d.age === age || d.age === retireAge || (d.age < retireAge && d.age % gap === 0));
  document.getElementById('checkpoint-desc').textContent =
    '지금 자산 ' + money(f.assets) + '에 매달 ' + money(f.monthlySaving) + '씩 저축하고 실질 수익률 ' + f.returnRate +
    '%로 불어날 때의 나이별 자산입니다.' + (result.bigExpenses.length ? ' 큰 지출은 정한 나이에 뺀 금액입니다.' : '') +
    ' 해마다 실제 자산이 이 금액 이상인지 확인하는 기준으로 씁니다.';
  document.getElementById('checkpoints').replaceChildren(...points.map((d) => el('li', d.age === retireAge ? { class: 'is-retire' } : {},
    el('span', { class: 'checkpoint-age' }, d.age + '세' + (d.age === age ? ' · 지금' : d.age === retireAge ? ' · 은퇴' : '')),
    el('strong', { class: 'checkpoint-value' }, money(d.assets)))));
  const warn = document.getElementById('checkpoint-warn');
  warn.hidden = result.lastsUntilEnd;
  const short = result.shortfall;
  warn.textContent = result.lastsUntilEnd ? '' : '지금 계획대로면 ' +
    (short ? short.age + '세 ' + short.name + ' 때 ' + money(short.lacking) + '이 부족합니다.' : result.depletedAge + '세에 자산이 바닥납니다.') +
    ' 맨 위 제안을 적용하면 점검표도 함께 바뀝니다.';
}

// ---------- 계산 가정 ----------
function renderAssumptions(result) {
  document.getElementById('result-assumptions').replaceChildren(...result.assumptions.map((text) => el('li', {}, text)));
}

// ---------- 은퇴 나이 슬라이더 ----------
function setupRetireSlider() {
  const f = plan.finance;
  const slider = document.getElementById('retire-age');
  slider.min = Number(f.age) + 1;
  slider.max = Number(f.endAge) - 1;
  slider.value = f.retireAge;
  document.getElementById('retire-min').textContent = slider.min + '세';
  document.getElementById('retire-max').textContent = slider.max + '세';
  slider.addEventListener('input', () => {
    plan.finance.retireAge = Number(slider.value);
    FireStore.updateDraft({ finance: { retireAge: plan.finance.retireAge } });
    render();
  });
}

function updateRetireOutput() {
  const slider = document.getElementById('retire-age');
  const value = Number(plan.finance.retireAge);
  slider.value = value; // 맨 위 제안 버튼·되돌리기로 바뀐 값도 슬라이더에 맞춘다
  document.getElementById('retire-age-value').textContent = value + '세';
  slider.style.setProperty('--progress', ((value - slider.min) / (slider.max - slider.min) * 100) + '%');
  slider.setAttribute('aria-valuetext', value + '세');
}

// ---------- 기본 생활비 슬라이더 (홈의 '주거 · 식비 · 교통'과 같은 값) ----------
function setupEssentialSlider() {
  const slider = document.getElementById('essential');
  slider.value = plan.budget.essential;
  slider.addEventListener('input', () => {
    plan.budget.essential = Number(slider.value);
    FireStore.updateDraft({ budget: { essential: plan.budget.essential } });
    updateEarliest(); // 생활비가 바뀌면 가장 빠른 은퇴 나이도 달라진다
    render();
  });
}

function updateEssentialOutput(result) {
  const slider = document.getElementById('essential');
  const text = '월 ' + money(plan.budget.essential);
  slider.value = plan.budget.essential;
  document.getElementById('essential-value').textContent = text;
  slider.style.setProperty('--progress', ((plan.budget.essential - slider.min) / (slider.max - slider.min) * 100) + '%');
  slider.setAttribute('aria-valuetext', text);
  document.getElementById('essential-note').textContent =
    '취미·여가와 여행비를 더한 월평균 생활비: ' + money(result.monthlyCost);
}

// ---------- 희망 은퇴 나이에 필요한 월 저축 ----------
function renderSavingNeed(result) {
  const f = plan.finance;
  const current = Number(f.monthlySaving);
  const value = document.getElementById('saving-need-value');
  const note = document.getElementById('saving-need-note');
  document.getElementById('saving-need-label').textContent = f.retireAge + '세 은퇴에 필요한 월 저축';
  document.getElementById('saving-need').classList.toggle('is-warn', !result.lastsUntilEnd);

  if (required === null) {
    value.textContent = '입력 범위 내 미충족';
    note.textContent = '월 ' + money(FireData.financeLimits.monthlySaving.max) + '까지 늘려도 ' + f.endAge +
      '세 전에 소진 · 은퇴 나이나 생활비 조정 필요';
  } else if (!result.lastsUntilEnd) {
    value.textContent = '최소 월 ' + money(required);
    note.textContent = '지금(월 ' + money(current) + ')보다 월 ' + money(Math.ceil(required - current)) + ' 추가 필요';
  } else if (required === 0) {
    value.textContent = '0원';
    note.textContent = '더 저축하지 않아도 지금 자산만으로 ' + f.endAge + '세까지 유지';
  } else {
    // 1만 원 단위로 찾으므로, 월 저축을 소수로 입력했으면 필요한 금액이 지금보다 조금 크게 나올 수 있다.
    value.textContent = '최소 월 ' + money(Math.min(required, current));
    const spare = Math.floor(current - required);
    note.textContent = '지금 저축(월 ' + money(current) + ')으로 충분' + (spare > 0 ? ' · 월 ' + money(spare) + ' 여유' : '');
  }

  // 세후 월 소득을 입력했으면 그 저축에 필요한 소득과 저축률도 보여준다.
  const incomeText = required === null ? null : incomeLine(result.lastsUntilEnd ? Math.min(required, current) : required);
  const incomeEl = document.getElementById('saving-need-income');
  incomeEl.hidden = !incomeText;
  incomeEl.textContent = incomeText || '';
}

// ---------- 큰 지출 (결혼·자동차·내 집 마련) ----------
// 목록은 plan.bigExpenses에 두고 FireStore로 저장한다. 계산은 FireCalc.simulate가 한다.
let expenseSequence = 0;

// [{ name: '결혼', cost: 3000 }, …] → '결혼 3,000만 원 · 자동차 3,000만 원'
function expenseText(list) {
  return list.map((e) => e.name + ' ' + money(e.cost)).join(' · ');
}

function newExpenseId() {
  expenseSequence += 1;
  return 'expense-' + Date.now().toString(36) + '-' + expenseSequence;
}

function expenseAgeRange() {
  return FireCalc.bigExpenseAgeRange(plan.finance);
}

// 목록을 바꾼 뒤 저장하고 다시 계산한다. 가장 빠른 은퇴 나이도 큰 지출에 따라 달라진다.
function saveExpenses(list) {
  plan.bigExpenses = list;
  FireStore.updateDraft({ bigExpenses: list });
  updateEarliest();
  render();
}

function expenseStatus(text, isError) {
  const status = document.getElementById('expense-status');
  status.textContent = text;
  status.classList.toggle('is-error', Boolean(isError));
}

function addExpense(expense) {
  const check = FireCalc.validateBigExpense(expense, plan.finance, plan.bigExpenses);
  if (!check.ok) return check;
  const item = { id: newExpenseId(), name: String(expense.name).trim(), icon: expense.icon || '✏️', age: Number(expense.age), cost: Number(expense.cost) };
  saveExpenses(plan.bigExpenses.concat(item));
  renderExpenseList();
  expenseStatus(item.name + ' 추가 완료 · ' + item.age + '세 ' + money(item.cost));
  return check;
}

function addPreset(preset) {
  const range = expenseAgeRange();
  const check = addExpense({ name: preset.name, icon: preset.icon, cost: preset.cost, age: Math.min(range.min + preset.afterYears, range.max) });
  if (!check.ok) expenseStatus(check.errors.count || Object.values(check.errors)[0], true);
}

function removeExpense(id) {
  const index = plan.bigExpenses.findIndex((e) => e.id === id);
  const removed = plan.bigExpenses[index];
  saveExpenses(plan.bigExpenses.filter((e) => e.id !== id));
  renderExpenseList();
  expenseStatus(removed.name + ' 삭제 완료');
  // 지운 줄의 다음 줄(없으면 앞 줄, 그것도 없으면 예시 버튼)로 키보드 위치를 옮긴다
  const buttons = document.querySelectorAll('.expense-remove');
  const next = buttons[Math.min(index, buttons.length - 1)] || document.querySelector('.expense-preset');
  next.focus();
}

// 줄 안의 나이·금액을 고쳤을 때 (입력을 마치면: change). 올바른 값이면 저장하고 다시 계산한다.
function editExpense(id, field, input, row) {
  const current = plan.bigExpenses.find((e) => e.id === id);
  const others = plan.bigExpenses.filter((e) => e.id !== id);
  const changed = Object.assign({}, current, { [field]: input.value });
  const check = FireCalc.validateBigExpense(changed, plan.finance, others);
  const error = row.querySelector('.error-text');
  const message = check.errors[field];
  input.setAttribute('aria-invalid', message ? 'true' : 'false');
  if (message) {
    error.hidden = false;
    error.textContent = message;
    return;
  }
  // 같은 줄의 다른 칸이 아직 잘못돼 있으면 그 칸의 오류 문구는 그대로 둔다
  if (!row.querySelector('input[aria-invalid="true"]')) {
    error.hidden = true;
    error.textContent = '';
    row.classList.remove('is-out');
  }
  saveExpenses(plan.bigExpenses.map((e) => (e.id === id ? Object.assign({}, e, { [field]: Number(input.value) }) : e)));
  row.querySelector('.expense-money').textContent = money(Number(changed.cost));
  expenseStatus(current.name + ' 변경 완료 · ' + changed.age + '세 ' + money(Number(changed.cost)));
}

function expenseRow(expense) {
  const range = expenseAgeRange();
  const inRange = Number.isInteger(Number(expense.age)) && expense.age >= range.min && expense.age <= range.max;
  const errorId = expense.id + '-error';
  const field = (key, labelText, unit, attrs) => {
    const input = el('input', Object.assign({ class: 'input', type: 'number', id: expense.id + '-' + key, value: expense[key], 'aria-describedby': errorId }, attrs));
    return el('div', { class: 'expense-field' },
      el('label', { for: input.id }, el('span', { class: 'visually-hidden' }, expense.name + ' '), labelText),
      el('div', { class: 'input-with-unit' }, input, el('span', {}, unit)));
  };
  const row = el('li', { class: 'expense-item' + (inRange ? '' : ' is-out') },
    el('p', { class: 'expense-name' }, (expense.icon ? expense.icon + ' ' : '') + expense.name),
    field('age', '나이', '세', { min: range.min, max: range.max, step: 1, inputmode: 'numeric' }),
    field('cost', '금액', '만원', { min: FireData.bigExpenseLimits.cost.min, max: FireData.bigExpenseLimits.cost.max, step: 'any', inputmode: 'decimal' }),
    el('p', { class: 'expense-money' }, money(expense.cost)),
    el('button', { type: 'button', class: 'button button-small button-outline expense-remove', 'aria-label': expense.name + ' 삭제' }, '삭제'),
    el('p', { class: 'error-text', id: errorId, hidden: '' },
      inRange ? '' : '지금 나이·계획 종료 나이 범위(' + range.min + '~' + range.max + '세) 밖이라 계산에서 제외'));
  if (!inRange) row.lastChild.hidden = false;
  row.querySelectorAll('input').forEach((input) => {
    const key = input.id.endsWith('-age') ? 'age' : 'cost';
    input.addEventListener('change', () => editExpense(expense.id, key, input, row));
  });
  row.querySelector('.expense-remove').addEventListener('click', () => removeExpense(expense.id));
  return row;
}

// 줄 목록은 추가·삭제할 때만 다시 만든다 (입력 중인 칸이 사라지지 않도록)
function renderExpenseList() {
  document.getElementById('expense-list').replaceChildren(...plan.bigExpenses.map(expenseRow));
  document.getElementById('expense-empty').hidden = plan.bigExpenses.length > 0;
}

// 큰 지출을 넣기 전과 넣은 뒤 비교 (가장 빠른 은퇴 나이, 자산 유지, 필요한 월 저축)
function renderExpenseEffect(result) {
  const box = document.getElementById('expense-effect');
  box.hidden = result.bigExpenses.length === 0;
  if (box.hidden) return;
  const f = plan.finance;
  const without = FireCalc.simulate(withoutExpenses());
  const ageText = (age) => (age ? age + '세' : '계산 범위 내 미충족');
  document.getElementById('expense-effect-title').textContent =
    '큰 지출 ' + result.bigExpenses.length + '건 · 총 ' + money(result.bigExpenseTotal) + ' · 넣기 전 → 넣은 뒤';
  const rows = [
    ['가장 빠른 은퇴 나이', ageText(earliestWithout), ageText(earliest)],
    [f.retireAge + '세 은퇴 시 자산', lastsText(without), lastsText(result)],
    [f.retireAge + '세 은퇴에 필요한 월 저축', requiredText(requiredWithout), requiredText(required)]
  ];
  document.getElementById('expense-effect-list').replaceChildren(...rows.flatMap(([term, before, after]) => [
    el('dt', {}, term),
    el('dd', {}, before + ' → ', el('strong', {}, after))]));
}

function setupExpenses() {
  document.getElementById('expense-presets').replaceChildren(...FireData.bigExpensePresets.map((preset) => {
    // 화면 읽기 프로그램에는 '결혼 추가, 예시 3,000만 원'처럼 읽히게 숨은 글자를 넣는다
    const button = el('button', { type: 'button', class: 'button button-small button-outline expense-preset' },
      '+ ' + preset.icon + ' ' + preset.name, el('span', { class: 'visually-hidden' }, ' 추가, '),
      el('span', { class: 'expense-preset-cost' }, '예시 ' + money(preset.cost)));
    button.addEventListener('click', () => addPreset(preset));
    return button;
  }));

  const range = expenseAgeRange();
  const ageInput = document.getElementById('expense-age');
  ageInput.min = range.min;
  ageInput.max = range.max;
  document.getElementById('expense-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const fields = { name: document.getElementById('expense-name'), age: ageInput, cost: document.getElementById('expense-cost') };
    const check = addExpense({ name: fields.name.value, age: fields.age.value, cost: fields.cost.value });
    Object.entries(fields).forEach(([key, input]) => {
      const error = document.getElementById('expense-' + key + '-error');
      error.hidden = !check.errors[key];
      error.textContent = check.errors[key] || '';
      input.setAttribute('aria-invalid', check.errors[key] ? 'true' : 'false');
    });
    if (check.ok) {
      Object.values(fields).forEach((input) => { input.value = ''; });
      fields.name.focus();
    } else if (check.errors.count) {
      expenseStatus(check.errors.count, true);
    } else {
      const first = Object.keys(fields).find((key) => check.errors[key]);
      fields[first].focus();
    }
  });
  renderExpenseList();
}

// ---------- 인쇄·PDF 저장 ----------
function setupPrint() {
  const yearlyTable = document.querySelector('.chart-table');
  let tableWasOpen = false;
  const printMeta = document.getElementById('print-meta');
  window.addEventListener('beforeprint', () => {
    tableWasOpen = yearlyTable.open;
    yearlyTable.open = true; // 인쇄할 때는 '표로 보기'도 펼쳐서 넣는다
    printMeta.textContent = 'FIRE DAY · ' + new Date().toLocaleDateString('ko-KR') + ' 출력';
  });
  window.addEventListener('afterprint', () => { yearlyTable.open = tableWasOpen; });
  document.getElementById('print-result').addEventListener('click', () => window.print());
}

// ---------- 계획 저장 ----------
function setupSaveForm() {
  const input = document.getElementById('plan-name');
  const status = document.getElementById('save-status');
  input.value = defaultPlanName();
  input.addEventListener('input', () => { nameEdited = true; });

  document.getElementById('save-plan-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const saved = FireStore.savePlan(input.value);
    const count = FireStore.listPlans().length;
    status.replaceChildren(
      '‘' + saved.name + '’ 저장 완료 · 저장한 계획 ' + count + '개 · ',
      el('a', { href: '../compare/index.html' }, '계획 비교에서 보기 →'));
    status.classList.add('is-done');
  });
}

// ---------- 화면 전체 그리기 ----------
let earliest = null;
let lowerEarliest = null; // 수익률이 낮을 때의 가장 빠른 은퇴 나이

let required = null;      // 희망 은퇴 나이에 필요한 최소 월 저축 (만원)
let lowerRequired = null; // 수익률이 낮을 때의 필요한 월 저축
let affordable = null;    // 희망 은퇴 나이·월 저축 그대로 유지되는 가장 큰 기본 생활비 (만원)
let earliestWithout = null; // 큰 지출을 넣기 전 가장 빠른 은퇴 나이 (큰 지출 비교용)
let requiredWithout = null; // 큰 지출을 넣기 전 필요한 월 저축
let original = null;      // 이 페이지를 열 때(또는 예시 값을 넣을 때) 은퇴 나이·월 저축·기본 생활비. '되돌리기'에 쓴다

// 가장 빠른 은퇴 나이는 은퇴 나이와 상관없으므로 처음과 생활비·저축을 바꿀 때만 계산한다.
function updateEarliest() {
  earliest = FireCalc.findEarliestRetireAge(plan);
  lowerEarliest = canLower() ? FireCalc.findEarliestRetireAge(lowerPlan()) : null;
  earliestWithout = plan.bigExpenses.length ? FireCalc.findEarliestRetireAge(withoutExpenses()) : earliest;
}

// 같은 계획에서 큰 지출만 뺀 복사본
function withoutExpenses() {
  return Object.assign({}, plan, { bigExpenses: [] });
}

// 필요한 월 저축·유지되는 기본 생활비는 은퇴 나이·생활비·저축에 따라 달라지므로 그릴 때마다 계산한다.
function updateRequired() {
  required = FireCalc.findRequiredSaving(plan);
  lowerRequired = canLower() ? FireCalc.findRequiredSaving(lowerPlan()) : null;
  affordable = FireCalc.findAffordableEssential(plan);
  requiredWithout = plan.bigExpenses.length ? FireCalc.findRequiredSaving(withoutExpenses()) : required;
}

function render() {
  const result = FireCalc.simulate(plan);
  const lower = lowerResult();
  updateRequired();
  renderVerdict(result);
  renderOptions(result);
  renderStats(result, earliest);
  renderChart(result, lower);
  renderTable(result, lower);
  renderLowerReturn(result, lower);
  renderSummary(result);
  renderCheckpoints(result);
  renderAssumptions(result);
  renderExpenseEffect(result);
  updateRetireOutput();
  updateEssentialOutput(result);
  renderSavingNeed(result);
  if (!nameEdited) document.getElementById('plan-name').value = defaultPlanName();
}

// 결과 화면 시작: 입력이 올바를 때 한 번만 부른다.
function start() {
  document.getElementById('result-empty').hidden = true;
  document.getElementById('result-content').hidden = false;
  original = {
    retireAge: Number(plan.finance.retireAge),
    monthlySaving: Number(plan.finance.monthlySaving),
    essential: Number(plan.budget.essential),
    monthlyIncome: incomeValue(plan.finance.monthlyIncome)
  };
  updateEarliest();
  setupRetireSlider();
  setupEssentialSlider();
  setupExpenses();
  document.getElementById('options-reset').addEventListener('click', () => applyValues(original));
  setupSaveForm();
  setupPrint();
  render();

  const chartBox = document.getElementById('result-chart');
  chartBox.addEventListener('pointermove', showTooltip);
  chartBox.addEventListener('pointerleave', hideTooltip);
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => renderChart(FireCalc.simulate(plan), lowerResult()), 150);
  });
}

const firstResult = FireCalc.simulate(plan);
if (firstResult.ok) {
  start();
} else {
  showEmpty(firstResult.errors);
  document.getElementById('use-sample').addEventListener('click', useSample, { once: true });
}
