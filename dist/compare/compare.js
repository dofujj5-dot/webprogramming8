'use strict';

// 계획 비교 페이지 — 담당: 이승훈
// 공통 함수 설명: ../common/README.md
// FireData(예시 데이터), FireCalc(계산), FireStore(저장)는 common 폴더에서 이미 불러와져 있습니다.

let checkedIds = []; // 비교하려고 고른 계획 id (최대 2개)

// 저장한 계획 목록을 #plan-list에 한 줄씩 표시한다.
const planList = document.getElementById('plan-list');

// 저장 날짜 '2026-10-10T09:27:22.799Z' → '2026. 10. 10.' 처럼 보기 좋게 바꾼다.
function formatDate(savedAt) {
  return new Date(savedAt).toLocaleDateString('ko-KR');
}

// 계획 하나로 목록의 한 줄(<li>)을 만든다.
// 계획 이름은 사용자가 직접 쓴 글자라서 innerHTML 대신 textContent로 넣는다(태그가 섞여도 글자로만 보이게).
function createPlanItem(plan) {
  const item = document.createElement('li');
  item.className = 'plan-item card';

  const checkboxId = 'check-' + plan.id;

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.id = checkboxId;
  checkbox.value = plan.id;
  checkbox.className = 'plan-check';
  checkbox.checked = checkedIds.includes(plan.id); // 다시 그려도 체크 상태 유지

  const label = document.createElement('label');
  label.htmlFor = checkboxId;
  label.className = 'plan-info';

  const name = document.createElement('strong');
  name.className = 'plan-name';
  name.textContent = plan.name;

  const meta = document.createElement('span');
  meta.className = 'plan-meta';
  meta.textContent = formatDate(plan.savedAt) + ' 저장 · 월평균 생활비 ' + FireCalc.formatMoney(FireCalc.monthlyCost(plan.budget));

  label.append(name, meta);

  // 버튼 동작(불러오기·삭제)은 아래 '[삭제]·[불러오기] 버튼'에서 붙인다. data-id로 어느 계획인지 구분한다.
  const actions = document.createElement('div');
  actions.className = 'plan-actions';

  const loadButton = document.createElement('button');
  loadButton.type = 'button';
  loadButton.className = 'button button-outline button-small';
  loadButton.dataset.action = 'load';
  loadButton.dataset.id = plan.id;
  loadButton.textContent = '불러오기';

  const deleteButton = document.createElement('button');
  deleteButton.type = 'button';
  deleteButton.className = 'button button-outline button-small';
  deleteButton.dataset.action = 'delete';
  deleteButton.dataset.id = plan.id;
  deleteButton.textContent = '삭제';

  actions.append(loadButton, deleteButton);
  item.append(checkbox, label, actions);
  return item;
}

// 목록 전체를 다시 그린다. 삭제한 뒤에도 이 함수를 다시 부르면 된다.
function renderPlanList() {
  const plans = FireStore.listPlans();

  // 삭제된 계획이 체크 목록에 남지 않도록, 지금 있는 계획만 남긴다.
  checkedIds = checkedIds.filter(function (id) {
    return plans.some(function (plan) { return plan.id === id; });
  });
  updateCheckStatus(false);
  renderCompareTable();

  if (plans.length === 0) {
    checkStatus.textContent = '';
    planList.innerHTML =
      '<div class="empty-state">' +
        '<p>저장한 계획 없음</p>' +
        '<p>결과 페이지에서 계획을 저장하면 여기에 표시됩니다.</p>' +
        '<div class="empty-actions">' +
          '<a class="button button-dark button-small" href="../result/index.html">결과 보기로 가기</a>' +
          '<button type="button" class="button button-lime button-small" data-action="sample">예시 계획 3개 넣기</button>' +
        '</div>' +
        '<p class="empty-hint">예시 계획은 이 브라우저에만 저장됩니다. 필요 없으면 [삭제]로 지우면 됩니다.</p>' +
      '</div>';
    return;
  }

  const list = document.createElement('ul');
  list.className = 'plan-items';
  plans.forEach(function (plan) {
    list.append(createPlanItem(plan));
  });
  planList.replaceChildren(list);
}

// 체크박스는 최대 2개까지만 고를 수 있게 한다.
const MAX_CHECKED = 2;
const checkStatus = document.getElementById('check-status');

// 몇 개 골랐는지 안내한다. tooMany가 true면 3개째를 막았다는 경고를 보여준다.
function updateCheckStatus(tooMany) {
  checkStatus.classList.toggle('is-warning', tooMany);
  if (tooMany) {
    checkStatus.textContent = '비교는 ' + MAX_CHECKED + '개까지 가능합니다. 다른 계획의 체크를 먼저 해제해 주십시오.';
  } else if (checkedIds.length < MAX_CHECKED) {
    checkStatus.textContent = '비교할 계획 ' + MAX_CHECKED + '개 선택 (' + checkedIds.length + '/' + MAX_CHECKED + ')';
  } else {
    checkStatus.textContent = '2개 선택 완료 · 아래 비교표 참고 (' + checkedIds.length + '/' + MAX_CHECKED + ')';
  }
}

// 체크박스가 여러 개라서, 하나하나가 아니라 목록 전체(#plan-list)에서 변화를 듣는다.
planList.addEventListener('change', function (event) {
  const checkbox = event.target;
  if (!checkbox.classList.contains('plan-check')) return;

  if (checkbox.checked) {
    if (checkedIds.length >= MAX_CHECKED) {
      checkbox.checked = false; // 3개째는 체크를 바로 되돌린다
      updateCheckStatus(true);
      return;
    }
    checkedIds.push(checkbox.value);
  } else {
    checkedIds = checkedIds.filter(function (id) { return id !== checkbox.value; });
  }

  updateCheckStatus(false);
  renderCompareTable();
});

// 2개를 고르면 #compare-table에 비교표를 만든다.
const compareTable = document.getElementById('compare-table');

// 표의 줄 목록. 줄 이름(label)과, 계획 하나로 그 칸에 들어갈 글자를 만드는 함수(value)의 짝이다.
// plan은 저장한 계획, result는 FireCalc.simulate(plan)의 결과.
// (선택 기능) score와 prefer가 있는 줄은 두 계획 중 숫자가 앞서는 칸에 표시(badge)를 붙인다.
//   score: 비교에 쓸 숫자 / prefer: 'low'면 작은 쪽, 'high'면 큰 쪽에 표시
//   badge: 그 칸에 붙일 글자. '좋은 계획'이 아니라 무엇이 다른지만 알려주는 말로 쓴다.
// show가 있는 줄은 show(results)가 true일 때만 보여준다.
const COMPARE_ROWS = [
  {
    // 생활비가 많으면 하고 싶은 활동을 더 넣은 여유 있는 생활이라는 뜻이라, 큰 쪽에 '여유'를 붙인다.
    label: '월평균 생활비',
    value: function (plan, result) { return FireCalc.formatMoney(result.monthlyCost); },
    score: function (plan, result) { return result.monthlyCost; },
    prefer: 'high',
    badge: '여유'
  },
  {
    label: '희망 은퇴 나이',
    value: function (plan) { return plan.finance.retireAge + '세'; },
    score: function (plan) { return plan.finance.retireAge; },
    prefer: 'low',
    badge: '더 일찍'
  },
  {
    // 내 정보 입력에서 쓴 매달 저축액
    label: '월 저축액',
    value: function (plan) { return '월 ' + FireCalc.formatMoney(plan.finance.monthlySaving); },
    score: function (plan) { return plan.finance.monthlySaving; },
    prefer: 'high',
    badge: '더 많이 모음'
  },
  {
    // 큰 지출(결혼·자동차·내 집 마련 등, 내 정보 입력에서 입력). 두 계획 모두 없으면 줄을 숨긴다. (11/30 추가)
    // 첫 줄은 금액 합계(대출 포함), 둘째 줄은 무엇을 몇 세에 쓰는지. 대출이 있는 항목은 (대출)을 붙인다.
    label: '큰 지출',
    show: function (results) {
      return results.some(function (result) { return result.ok && result.bigExpenses.length > 0; });
    },
    value: function (plan, result) {
      if (result.bigExpenses.length === 0) return '없음';
      const names = result.bigExpenses.map(function (item) { return item.name + ' ' + item.age + '세' + (item.loan ? '(대출)' : ''); });
      return ['총 ' + FireCalc.formatMoney(result.bigExpenseTotal) + ' (' + result.bigExpenses.length + '건)', names.join(' · ')];
    },
    score: function (plan, result) { return result.bigExpenseTotal; },
    prefer: 'low',
    badge: '더 적음'
  },
  {
    label: '은퇴 시점 자산',
    value: function (plan, result) { return FireCalc.formatMoney(result.assetsAtRetire); },
    score: function (plan, result) { return result.assetsAtRetire; },
    prefer: 'high',
    badge: '더 많음'
  },
  {
    // 자산이 바닥나는 계획이면 결과 칸 안에 끝까지 버티는 방법을 작은 글씨로 덧붙인다.
    // 여러 줄이라 글자 대신 배열을 돌려준다: 첫 줄이 결과, 나머지가 설명.
    label: '결과',
    value: function (plan, result) {
      if (result.lastsUntilEnd) return plan.finance.endAge + '세까지 유지';
      return [depletedText(result)].concat(fixTips(plan));
    },
    // 끝까지 유지되면 아주 큰 점수(1000), 아니면 소진 나이. 둘 다 소진이면 더 늦게 소진되는 쪽에 표시.
    score: function (plan, result) { return result.lastsUntilEnd ? 1000 : result.depletedAge; },
    prefer: 'high',
    badge: '더 오래 감'
  }
];

// 자산이 바닥나는 때. 큰 지출을 낼 돈이 모자라 바닥났으면 그 지출을 적는다. (예: 40세 내 집 마련 때 자산 부족)
function depletedText(result) {
  if (result.shortfall) return result.shortfall.age + '세 ' + result.shortfall.name + ' 때 자산 부족';
  return result.depletedAge + '세에 자산 소진';
}

// 자산이 바닥나는 계획을 끝까지 버티게 하는 방법 두 가지: 은퇴를 늦추거나, 매달 더 모으거나.
function fixTips(plan) {
  const tips = [];
  const earliestAge = FireCalc.findEarliestRetireAge(plan);
  if (earliestAge !== null) {
    tips.push(earliestAge + '세에 은퇴하면 ' + plan.finance.endAge + '세까지 유지');
  }
  const requiredSaving = FireCalc.findRequiredSaving(plan);
  if (requiredSaving !== null) {
    const more = requiredSaving - plan.finance.monthlySaving;
    tips.push((tips.length > 0 ? '또는 ' : '') + '매달 ' + FireCalc.formatMoney(more) + ' 더 모으면 ' +
      plan.finance.retireAge + '세 은퇴도 가능');
  }
  if (tips.length === 0) tips.push('생활비 축소 또는 계획 재검토 필요');
  return tips;
}

// 표 맨 아래 '추천' 줄: 계획마다 한 줄씩 "왼쪽 계획: ○○을 원할 때 적합"처럼 알려준다.
// 규칙마다 good(그 계획이 앞설 때 좋은 점), score(계획 하나의 숫자), prefer('low'면 작은 쪽, 'high'면 큰 쪽)를 쓴다.
// 어느 쪽이 앞서는지는 findBetterIndex를 그대로 다시 쓰고, 두 계획이 같은 규칙은 뺀다.
const RECOMMEND_RULES = [
  {
    good: '빠른 은퇴',
    score: function (plan) { return plan.finance.retireAge; },
    prefer: 'low'
  },
  {
    good: '여유로운 생활',
    score: function (plan, result) { return result.monthlyCost; },
    prefer: 'high'
  },
  {
    good: '적은 저축 부담',
    score: function (plan) { return plan.finance.monthlySaving; },
    prefer: 'low'
  },
  {
    good: '안정적인 노후',
    score: function (plan, result) { return result.lastsUntilEnd ? 1000 : result.depletedAge; },
    prefer: 'high'
  }
];

// 마지막 글자에 받침이 있으면 '을', 없으면 '를' (예: 생활을, 은퇴를)
function objectParticle(word) {
  const code = word.charCodeAt(word.length - 1) - 0xAC00;
  if (code < 0 || code > 11171) return '을';
  return code % 28 === 0 ? '를' : '을';
}

function recommendLines(plans, results) {
  if (!results[0].ok || !results[1].ok) return ['계산할 정보 부족'];

  // 계획마다 앞서는 점을 모은다.
  const goods = [[], []];
  RECOMMEND_RULES.forEach(function (rule) {
    const index = findBetterIndex(rule, plans, results);
    if (index !== -1) goods[index].push(rule.good);
  });

  // 둘 다 끝까지 유지되고 앞서는 점도 없으면 한 줄로 끝낸다.
  if (results[0].lastsUntilEnd && results[1].lastsUntilEnd && goods[0].length === 0 && goods[1].length === 0) {
    return ['두 계획의 차이 거의 없음'];
  }

  return plans.map(function (plan, index) {
    const side = index === 0 ? '왼쪽' : '오른쪽';
    const result = results[index];
    // 자산이 바닥나는 계획은 추천하지 않고, 결과 칸의 방법을 보라고 안내한다.
    if (!result.lastsUntilEnd) {
      return side + ' 계획: ' + depletedText(result) + ', 지금 그대로는 추천하기 어려움';
    }
    if (goods[index].length === 0) {
      return side + ' 계획: 다른 계획보다 앞서는 점 없음';
    }
    const list = goods[index].join(', ');
    return side + ' 계획: ' + list + objectParticle(list) + ' 원할 때 적합';
  });
}

// 두 계획 중 표시를 붙일 쪽의 번호(0 또는 1)를 돌려준다. 값이 같거나 비교할 수 없으면 -1.
function findBetterIndex(row, plans, results) {
  if (!results[0].ok || !results[1].ok) return -1;

  const a = row.score(plans[0], results[0]);
  const b = row.score(plans[1], results[1]);
  if (a === b) return -1;

  if (row.prefer === 'low') return a < b ? 0 : 1;
  return a > b ? 0 : 1;
}

// 칸 끝에 작은 표시(예: '더 일찍')를 붙인다. 여러 줄 칸이면 첫 줄 뒤에 붙인다.
function addBadge(td, text) {
  const badge = document.createElement('span');
  badge.className = 'better-badge';
  badge.textContent = text;
  const target = td.querySelector('.main-line') || td;
  target.append(' ', badge);
}

// 여러 줄 칸을 만든다. firstClass는 첫 줄, restClass는 나머지 줄에 붙일 class.
function createLinesCell(lines, firstClass, restClass) {
  const td = document.createElement('td');
  lines.forEach(function (line, index) {
    const span = createCell('span', line);
    span.className = index === 0 ? firstClass : restClass;
    td.append(span);
  });
  return td;
}

// 칸 하나(<th> 또는 <td>)를 만든다. 계획 이름처럼 사용자가 쓴 글자도 있어서 textContent로 넣는다.
function createCell(tagName, text) {
  const cell = document.createElement(tagName);
  cell.textContent = text;
  return cell;
}

function renderCompareTable() {
  // 2개를 다 고르지 않았으면 표를 지운다.
  if (checkedIds.length < MAX_CHECKED) {
    compareTable.replaceChildren();
    return;
  }

  // 목록에 보이는 순서대로 두 계획을 꺼낸다(체크한 순서와 상관없이 위쪽 계획이 왼쪽).
  const plans = FireStore.listPlans().filter(function (plan) {
    return checkedIds.includes(plan.id);
  });
  const results = plans.map(function (plan) { return FireCalc.simulate(plan); });

  const table = document.createElement('table');
  table.className = 'table compare';

  const caption = document.createElement('caption');
  caption.className = 'visually-hidden';
  caption.textContent = '고른 두 계획 비교';
  table.append(caption);

  // 맨 윗줄: 빈 칸 + 계획 이름 2개
  const headRow = document.createElement('tr');
  headRow.append(createCell('th', '항목'));
  plans.forEach(function (plan) {
    const th = createCell('th', plan.name);
    th.scope = 'col';
    headRow.append(th);
  });
  const thead = document.createElement('thead');
  thead.append(headRow);

  // 나머지 줄: COMPARE_ROWS를 한 줄씩
  const tbody = document.createElement('tbody');
  COMPARE_ROWS.forEach(function (row) {
    if (row.show && !row.show(results)) return;
    const tr = document.createElement('tr');
    const th = createCell('th', row.label);
    th.scope = 'row';
    tr.append(th);

    const betterIndex = findBetterIndex(row, plans, results);

    plans.forEach(function (plan, index) {
      const result = results[index];
      // 저장된 계획인데 입력이 빠져 계산이 안 되면(드문 경우) 칸에 안내만 쓴다.
      const text = result.ok ? row.value(plan, result) : '계산할 정보 부족';
      // 여러 줄(자산이 바닥난 '결과' 칸): 첫 줄은 결과, 나머지는 작은 글씨 설명.
      const td = Array.isArray(text) ? createLinesCell(text, 'main-line', 'sub-line') : createCell('td', text);
      if (row.label === '결과' && result.ok) {
        td.classList.add(result.lastsUntilEnd ? 'result-ok' : 'result-short');
      }
      // 숫자가 앞서는 칸: 배경색 + 줄마다 정한 글자(예: '여유', '더 일찍'). 색만으로 구분하지 않도록 글자도 붙인다.
      if (index === betterIndex) {
        td.classList.add('is-better');
        addBadge(td, row.badge);
      }
      tr.append(td);
    });

    tbody.append(tr);
  });

  // 맨 아래 '추천' 줄: 두 칸을 합쳐(colSpan) 두 계획을 함께 보고 쓴 문장을 한 줄씩 넣는다.
  const recommendRow = document.createElement('tr');
  const recommendTh = createCell('th', '추천');
  recommendTh.scope = 'row';
  const lines = recommendLines(plans, results);
  const recommendTd = createLinesCell(lines, 'rec-line', 'rec-line');
  recommendTd.colSpan = 2;
  recommendTd.className = 'recommend';
  recommendRow.append(recommendTh, recommendTd);
  tbody.append(recommendRow);

  table.append(thead, tbody);

  // 휴대폰에서 표가 넓으면 표만 가로로 스크롤되도록 한 번 감싼다.
  const wrapper = document.createElement('div');
  wrapper.className = 'table-scroll';
  wrapper.append(table);

  const title = document.createElement('h2');
  title.className = 'compare-title';
  title.textContent = '두 계획 비교';

  const note = document.createElement('p');
  note.className = 'compare-note';
  note.textContent = '‘여유’, ‘더 일찍’ 같은 표시는 숫자만 비교한 것이며, 어느 계획이 더 좋다는 뜻은 아닙니다. ' +
    '입력한 가정으로 계산한 참고용 결과로, 확정된 은퇴 날짜나 투자 성공 확률이 아닙니다.';

  compareTable.replaceChildren(title, wrapper, note);
}

// 추가 기능: 저장한 계획이 없을 때 [예시 계획 3개 넣기]
// 파이어족답게 월 저축 300만 원으로, 은퇴 나이·생활 유형만 다르게 한 예시. 나머지는 FireData.sampleFinance 그대로.
const SAMPLE_PLANS = [
  { name: '(예시) 느긋한 일상 · 39세 은퇴', lifestyle: 'slow', retireAge: 39 },
  { name: '(예시) 새로운 곳으로 · 45세 은퇴', lifestyle: 'explore', retireAge: 45 },
  { name: '(예시) 좋아하는 일에 몰입 · 50세 은퇴', lifestyle: 'create', retireAge: 50 }
];

// FireStore.savePlan()은 '지금 작성 중인 계획(draft)'을 저장하므로,
// 예시마다 draft를 잠깐 바꿔 저장하고 끝나면 원래 draft로 되돌린다.
// (공통 저장 함수가 계획 id를 겹치지 않게 만들어 주므로 연달아 바로 저장해도 된다.)
function addSamplePlans() {
  const originalDraft = FireStore.getDraft();

  SAMPLE_PLANS.forEach(function (sample) {
    const lifestyle = FireData.lifestyles[sample.lifestyle];
    FireStore.updateDraft({
      lifestyle: sample.lifestyle,
      activities: [],
      budget: { essential: lifestyle.essential, hobby: lifestyle.hobby, travel: lifestyle.travel },
      // 세후 월 소득은 예시 값의 지출(소득 − 저축)을 그대로 두고 저축 300만 원에 맞춘다 (11/24, 이도훈)
      finance: Object.assign({}, FireData.sampleFinance, {
        monthlySaving: 300,
        monthlyIncome: FireCalc.incomeForSaving(FireData.sampleFinance, 300),
        retireAge: sample.retireAge
      })
    });
    FireStore.savePlan(sample.name);
  });

  FireStore.updateDraft(originalDraft);
  renderPlanList();
}

// [삭제]·[불러오기] 버튼
// 버튼도 여러 개라서 체크박스처럼 목록 전체(#plan-list)에서 클릭을 듣고, data-action으로 어떤 버튼인지 구분한다.
planList.addEventListener('click', function (event) {
  const button = event.target.closest('button[data-action]');
  if (!button) return;

  if (button.dataset.action === 'sample') {
    addSamplePlans(); // 저장 후 목록을 다시 그리면 이 버튼은 사라지므로 두 번 눌릴 일이 없다
    return;
  }

  const plan = FireStore.getPlan(button.dataset.id);
  if (!plan) return;

  if (button.dataset.action === 'delete') {
    // 실수로 지우지 않도록 한 번 묻는다. '취소'를 누르면 아무것도 하지 않는다.
    const ok = confirm('"' + plan.name + '" 계획을 삭제하시겠습니까?\n삭제하면 되돌릴 수 없습니다.');
    if (!ok) return;
    FireStore.deletePlan(plan.id);
    renderPlanList(); // 목록·체크 안내·비교표를 모두 새로 그린다
  }

  if (button.dataset.action === 'load') {
    // 저장한 계획을 '작성 중인 계획'으로 되돌려 놓고 결과 페이지에서 다시 본다.
    FireStore.loadPlanToDraft(plan.id);
    location.href = '../result/index.html';
  }
});

renderPlanList();
