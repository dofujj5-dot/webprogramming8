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
    '아직 입력하지 않았거나 다시 확인할 항목: ' + labels.join(', ');
  const s = FireData.sampleFinance;
  document.getElementById('sample-values').textContent = '예시 값: ' + s.age + '세 · 자산 ' + money(s.assets) +
    ' · 월 저축 ' + money(s.monthlySaving) + ' · ' + s.retireAge + '세 은퇴 · ' + s.endAge + '세까지 · 실질 수익률 ' + s.returnRate + '%' +
    ' · 국민연금 월 ' + money(s.pensionMonthly) + '(' + s.pensionStartAge + '세부터)';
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

// ---------- 결과 한 줄 요약 ----------
function renderVerdict(result, earliest) {
  const f = plan.finance;
  const section = document.querySelector('.verdict');
  section.classList.toggle('is-short', !result.lastsUntilEnd);
  document.getElementById('verdict-label').textContent =
    result.lastsUntilEnd ? '이 가정이라면 · 유지 가능' : '이 가정이라면 · 자산 부족';
  const pensionText = result.pensionMonthly > 0
    ? result.pensionStartAge + '세부터 국민연금 월 ' + money(result.pensionMonthly) + '을 더했어요. '
    : '국민연금은 넣지 않았어요. ';

  if (result.lastsUntilEnd) {
    document.getElementById('verdict-title').textContent =
      f.retireAge + '세에 은퇴해도 ' + f.endAge + '세까지 자산이 유지돼요.';
    document.getElementById('verdict-detail').textContent =
      '은퇴할 때 ' + money(result.assetsAtRetire) + '을 모아 매달 ' + money(result.monthlyCost) +
      '씩 쓰는 계산이에요. ' + pensionText + f.endAge + '세에는 ' + money(result.finalAssets) + '이 남아요.';
  } else {
    document.getElementById('verdict-title').textContent =
      f.retireAge + '세에 은퇴하면 ' + result.depletedAge + '세에 자산이 바닥나요.';
    const savingText = required !== null
      ? f.retireAge + '세에 은퇴하려면 월 저축을 ' + money(required) + ' 이상으로 늘려야 해요.'
      : null;
    document.getElementById('verdict-detail').textContent = pensionText + (earliest
      ? '지금 조건이라면 ' + earliest + '세에 은퇴해야 ' + f.endAge + '세까지 유지돼요. ' + (savingText || '생활비를 줄이면 더 앞당길 수 있어요.')
      : '계산 범위 안에서는 ' + f.endAge + '세까지 유지되는 은퇴 나이가 없어요. ' + (savingText || '생활비나 월 저축액을 조정해 보세요.'));
  }
}

// ---------- 핵심 숫자 4개 ----------
function renderStats(result, earliest) {
  const f = plan.finance;
  const stats = [
    { label: '은퇴 시점 자산 (' + f.retireAge + '세)', value: money(result.assetsAtRetire), note: '실질 수익률 ' + f.returnRate + '% 가정' },
    { label: '월평균 생활비', value: money(result.monthlyCost), note: '1년 ' + money(result.annualCost) },
    result.lastsUntilEnd
      ? { label: '자산 유지', value: f.endAge + '세까지 유지', note: f.endAge + '세 자산 ' + money(result.finalAssets) }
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
      (result.lastsUntilEnd ? ', 계획 종료 나이까지 유지' : ', ' + result.depletedAge + '세에 소진') });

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

  // 자산 소진 지점
  if (result.depletedAge !== null) {
    const cx = x(result.depletedAge);
    root.append(svg('circle', { cx, cy: y(0), r: 5, class: 'depleted-dot' }));
    // 소진 이후는 0으로 평평하므로 점 오른쪽 위가 비어 있다. 오른쪽 끝 근처면 왼쪽에 쓴다.
    const nearRight = cx > width - 90;
    const label = svg('text', { x: nearRight ? cx - 10 : cx + 10, y: y(0) - 10, 'text-anchor': nearRight ? 'end' : 'start', class: 'marker-text is-warn' });
    label.textContent = result.depletedAge + '세 소진';
    root.append(label);
  }

  // 마우스를 올린 나이 표시용 세로선과 점
  const guide = svg('line', { y1: pad.top, y2: y(0), class: 'hover-line', visibility: 'hidden' });
  const dot = svg('circle', { r: 4.5, class: 'hover-dot', visibility: 'hidden' });
  root.append(guide, dot);

  box.replaceChildren(root);
  chartState = { data, lowerData: lower ? lower.yearly : null, startAge, endAge, x, y, pad, width, guide, dot, root };
}

function showTooltip(event) {
  if (!chartState) return;
  const { data, lowerData, startAge, endAge, x, y, pad, width, guide, dot, root } = chartState;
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
  tip.textContent = age + '세 · ' + money(point.assets) + (point.phase === 'retired' ? ' (은퇴 후)' : ' (저축 중)') +
    (lowerPoint ? ' · ' + lowerBy() + '%p 낮으면 ' + money(lowerPoint.assets) : '');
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
  const rows = result.yearly.filter((d) => d.age % 5 === 0 || d.age === retireAge || d.age === last || d === result.yearly[0]);
  const lowerAssets = (age) => money(lower.yearly.find((d) => d.age === age).assets);
  const table = document.getElementById('yearly-table');
  table.replaceChildren(
    el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, '나이'), el('th', { scope: 'col' }, '자산'),
      ...(lower ? [el('th', { scope: 'col' }, '수익률 ' + lowerBy() + '%p 낮을 때')] : []), el('th', { scope: 'col' }, '구간'))),
    el('tbody', {}, ...rows.map((d) => el('tr', d.age === retireAge ? { class: 'is-retire' } : {},
      el('td', {}, d.age + '세' + (d.age === retireAge ? ' (은퇴)' : '')),
      el('td', {}, money(d.assets)),
      ...(lower ? [el('td', {}, lowerAssets(d.age))] : []),
      el('td', {}, d.phase === 'retired' ? '은퇴 후' : '저축 중')))));
}

// ---------- 수익률이 낮아도 괜찮을까요? ----------
function lastsText(result) {
  return result.lastsUntilEnd ? plan.finance.endAge + '세까지 유지' : result.depletedAge + '세에 소진';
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
    desc.textContent = '입력한 실질 수익률이 이미 가장 낮은 값(' + FireData.financeLimits.returnRate.min + '%)이라 더 낮춰서 계산하지 않았어요.';
    return;
  }

  const rate = lowerRate();
  desc.textContent = '실제 수익률은 해마다 오르내리고 손실이 나는 해도 있어요. 입력한 실질 수익률 ' + f.returnRate + '%보다 ' +
    lowerBy() + '%p 낮은 ' + rate + '%로도 계산해 봤어요. 그래프의 점선이 이 경우예요.';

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
    text = '수익률이 ' + lowerBy() + '%p 낮아도 ' + f.endAge + '세까지 자산이 유지돼요.';
  } else if (result.lastsUntilEnd) {
    text = '수익률이 ' + lowerBy() + '%p 낮으면 ' + lower.depletedAge + '세에 자산이 바닥나요. ' + (lowerEarliest
      ? lowerEarliest + '세에 은퇴하면 수익률이 낮아도 ' + f.endAge + '세까지 유지돼요.'
      : '생활비를 줄이거나 월 저축액을 늘려 여유를 두면 좋아요.');
  } else {
    const sooner = result.depletedAge - lower.depletedAge;
    text = '수익률이 ' + lowerBy() + '%p 낮으면 자산이 ' + lower.depletedAge + '세에 바닥나요' +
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
    : [el('span', { class: 'chip is-empty' }, '고른 활동 없음')]));

  const rows = [
    ['기본 생활비', '월 ' + money(b.essential)],
    ['취미·여가', '월 ' + money(b.hobby)],
    ['여행', '1년 ' + money(b.travel)],
    ['현재 나이 · 자산', f.age + '세 · ' + money(f.assets)],
    ['월 저축액', money(f.monthlySaving)],
    ['실질 수익률 · 계획 종료', f.returnRate + '% · ' + f.endAge + '세'],
    ['국민연금', result.pensionMonthly > 0 ? '월 ' + money(result.pensionMonthly) + ' · ' + result.pensionStartAge + '세부터' : '입력 안 함']
  ];
  document.getElementById('summary-list').replaceChildren(...rows.flatMap(([term, value]) => [el('dt', {}, term), el('dd', {}, value)]));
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
  document.getElementById('retire-earliest').addEventListener('click', () => {
    slider.value = earliest;
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

function updateRetireOutput() {
  const slider = document.getElementById('retire-age');
  const value = Number(plan.finance.retireAge);
  document.getElementById('retire-age-value').textContent = value + '세';
  slider.style.setProperty('--progress', ((value - slider.min) / (slider.max - slider.min) * 100) + '%');
  slider.setAttribute('aria-valuetext', value + '세');

  // 가장 빠른 은퇴 나이 안내와 바로가기 버튼
  const hint = document.getElementById('retire-hint-text');
  const button = document.getElementById('retire-earliest');
  if (earliest === null) {
    hint.textContent = '지금 조건으로는 ' + plan.finance.endAge + '세까지 유지되는 은퇴 나이가 없어요. 생활비나 월 저축액을 바꿔 보세요.';
    button.hidden = true;
  } else {
    hint.textContent = '지금 조건에서 ' + plan.finance.endAge + '세까지 유지되는 가장 빠른 은퇴 나이는 ' + earliest + '세예요.';
    button.textContent = earliest + '세로 보기';
    button.hidden = value === earliest;
  }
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
  document.getElementById('essential-value').textContent = text;
  slider.style.setProperty('--progress', ((plan.budget.essential - slider.min) / (slider.max - slider.min) * 100) + '%');
  slider.setAttribute('aria-valuetext', text);
  document.getElementById('essential-note').textContent =
    '취미·여가와 여행비를 더한 월평균 생활비는 ' + money(result.monthlyCost) + '이에요.';
}

// ---------- 희망 은퇴 나이에 필요한 월 저축 ----------
function renderSavingNeed(result) {
  const f = plan.finance;
  const current = Number(f.monthlySaving);
  const value = document.getElementById('saving-need-value');
  const note = document.getElementById('saving-need-note');
  document.getElementById('saving-need-label').textContent = f.retireAge + '세 은퇴에 필요한 월 저축';
  document.getElementById('saving-need').classList.toggle('is-warn', !result.lastsUntilEnd);

  // '이 금액으로 계산해 보기'는 부족할 때만, '되돌리기'는 처음 입력한 값과 달라졌을 때만 보인다.
  const apply = document.getElementById('saving-apply');
  const reset = document.getElementById('saving-reset');
  apply.hidden = result.lastsUntilEnd || required === null;
  if (!apply.hidden) apply.textContent = '월 ' + money(required) + '으로 계산해 보기';
  reset.hidden = current === originalSaving;
  if (!reset.hidden) reset.textContent = '처음 입력한 월 ' + money(originalSaving) + '으로 되돌리기';
  apply.parentElement.hidden = apply.hidden && reset.hidden;

  if (required === null) {
    value.textContent = '입력 범위 내 미충족';
    note.textContent = '월 저축을 ' + money(FireData.financeLimits.monthlySaving.max) + '까지 늘려도 ' + f.endAge +
      '세까지 유지되지 않아요. 은퇴 나이를 늦추거나 생활비를 줄여 보세요.';
  } else if (!result.lastsUntilEnd) {
    value.textContent = '최소 월 ' + money(required);
    note.textContent = '지금(월 ' + money(current) + ')보다 ' + money(Math.ceil(required - current)) + ' 더 저축해야 ' + f.endAge + '세까지 유지돼요.';
  } else if (required === 0) {
    value.textContent = '0원';
    note.textContent = '더 저축하지 않아도 지금 자산만으로 ' + f.endAge + '세까지 유지돼요.';
  } else {
    // 1만 원 단위로 찾으므로, 월 저축을 소수로 입력했으면 필요한 금액이 지금보다 조금 크게 나올 수 있다.
    value.textContent = '최소 월 ' + money(Math.min(required, current));
    const spare = Math.floor(current - required);
    note.textContent = '지금 저축(월 ' + money(current) + ')으로 충분해요.' + (spare > 0 ? ' ' + money(spare) + ' 여유가 있어요.' : '');
  }
}

// 월 저축을 바꿔 다시 계산한다. 가장 빠른 은퇴 나이도 저축액에 따라 달라진다.
function setSaving(value) {
  plan.finance.monthlySaving = value;
  FireStore.updateDraft({ finance: { monthlySaving: value } });
  updateEarliest();
  render();
}

function setupSavingButtons() {
  const apply = document.getElementById('saving-apply');
  const reset = document.getElementById('saving-reset');
  apply.addEventListener('click', () => {
    setSaving(required);
    reset.focus(); // 누른 버튼이 사라지므로 키보드 위치를 '되돌리기'로 옮긴다
  });
  reset.addEventListener('click', () => {
    setSaving(originalSaving);
    (apply.hidden ? document.getElementById('retire-age') : apply).focus();
  });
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
      '‘' + saved.name + '’ 계획을 저장했어요. 저장한 계획 ' + count + '개 · ',
      el('a', { href: '../compare/index.html' }, '계획 비교에서 보기 →'));
    status.classList.add('is-done');
  });
}

// ---------- 화면 전체 그리기 ----------
let earliest = null;
let lowerEarliest = null; // 수익률이 낮을 때의 가장 빠른 은퇴 나이

let required = null;      // 희망 은퇴 나이에 필요한 최소 월 저축 (만원)
let lowerRequired = null; // 수익률이 낮을 때의 필요한 월 저축
let originalSaving = null; // 이 페이지를 열 때(또는 예시 값을 넣을 때) 월 저축액. '되돌리기'에 쓴다

// 가장 빠른 은퇴 나이는 은퇴 나이와 상관없으므로 처음과 생활비를 바꿀 때만 계산한다.
function updateEarliest() {
  earliest = FireCalc.findEarliestRetireAge(plan);
  lowerEarliest = canLower() ? FireCalc.findEarliestRetireAge(lowerPlan()) : null;
}

// 필요한 월 저축은 은퇴 나이와 생활비에 따라 달라지므로 그릴 때마다 계산한다.
function updateRequired() {
  required = FireCalc.findRequiredSaving(plan);
  lowerRequired = canLower() ? FireCalc.findRequiredSaving(lowerPlan()) : null;
}

function render() {
  const result = FireCalc.simulate(plan);
  const lower = lowerResult();
  updateRequired();
  renderVerdict(result, earliest);
  renderStats(result, earliest);
  renderChart(result, lower);
  renderTable(result, lower);
  renderLowerReturn(result, lower);
  renderSummary(result);
  renderAssumptions(result);
  updateRetireOutput();
  updateEssentialOutput(result);
  renderSavingNeed(result);
  if (!nameEdited) document.getElementById('plan-name').value = defaultPlanName();
}

// 결과 화면 시작: 입력이 올바를 때 한 번만 부른다.
function start() {
  document.getElementById('result-empty').hidden = true;
  document.getElementById('result-content').hidden = false;
  originalSaving = Number(plan.finance.monthlySaving);
  updateEarliest();
  setupRetireSlider();
  setupEssentialSlider();
  setupSavingButtons();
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
