'use strict';

// 계획 비교 페이지 — 담당: 이승훈
// 할 일 목록: TODO.md / 공통 함수 설명: ../common/README.md
// FireData(예시 데이터), FireCalc(계산), FireStore(저장)는 common 폴더에서 이미 불러와져 있습니다.

let checkedIds = []; // 비교하려고 고른 계획 id (최대 2개)

// TODO 1 (완료): 저장한 계획 목록을 #plan-list에 한 줄씩 표시한다.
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

  // 버튼 동작(불러오기·삭제)은 TODO 4에서 붙인다. data-id로 어느 계획인지 구분한다.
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
        '<p>저장한 계획이 없어요.</p>' +
        '<p>결과 페이지에서 계획을 저장해 보세요.</p>' +
        '<div class="empty-actions">' +
          '<a class="button button-dark button-small" href="../result/index.html">결과 보기로 가기</a>' +
          '<button type="button" class="button button-lime button-small" data-action="sample">예시 계획 3개 넣어 보기</button>' +
        '</div>' +
        '<p class="empty-hint">예시 계획은 이 브라우저에만 저장돼요. 필요 없으면 [삭제]로 지우면 돼요.</p>' +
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

// TODO 2 (완료): 체크박스는 최대 2개까지만 고를 수 있게 한다.
const MAX_CHECKED = 2;
const checkStatus = document.getElementById('check-status');

// 몇 개 골랐는지 안내한다. tooMany가 true면 3개째를 막았다는 경고를 보여준다.
function updateCheckStatus(tooMany) {
  checkStatus.classList.toggle('is-warning', tooMany);
  if (tooMany) {
    checkStatus.textContent = '비교는 ' + MAX_CHECKED + '개까지 고를 수 있어요. 다른 계획의 체크를 먼저 풀어 주세요.';
  } else if (checkedIds.length < MAX_CHECKED) {
    checkStatus.textContent = '비교할 계획을 ' + MAX_CHECKED + '개 골라 주세요. (' + checkedIds.length + '/' + MAX_CHECKED + ')';
  } else {
    checkStatus.textContent = '2개를 골랐어요. 아래에서 비교해 보세요. (' + checkedIds.length + '/' + MAX_CHECKED + ')';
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

// TODO 3 (완료): 2개를 고르면 #compare-table에 비교표를 만든다.
const compareTable = document.getElementById('compare-table');

// 표의 줄 목록. 줄 이름(label)과, 계획 하나로 그 칸에 들어갈 글자를 만드는 함수(value)의 짝이다.
// plan은 저장한 계획, result는 FireCalc.simulate(plan)의 결과.
// (선택 기능) score와 prefer가 있는 줄은 두 계획 중 더 유리한 칸을 강조한다.
//   score: 비교에 쓸 숫자 / prefer: 'low'면 작은 쪽이, 'high'면 큰 쪽이 유리
const COMPARE_ROWS = [
  {
    label: '월평균 생활비',
    value: function (plan, result) { return FireCalc.formatMoney(result.monthlyCost); },
    score: function (plan, result) { return result.monthlyCost; },
    prefer: 'low'
  },
  {
    label: '1년 생활비',
    value: function (plan, result) { return FireCalc.formatMoney(result.annualCost); },
    score: function (plan, result) { return result.annualCost; },
    prefer: 'low'
  },
  {
    label: '희망 은퇴 나이',
    value: function (plan) { return plan.finance.retireAge + '세'; },
    score: function (plan) { return plan.finance.retireAge; },
    prefer: 'low'
  },
  {
    label: '은퇴 시점 자산',
    value: function (plan, result) { return FireCalc.formatMoney(result.assetsAtRetire); },
    score: function (plan, result) { return result.assetsAtRetire; },
    prefer: 'high'
  },
  {
    label: '국민연금',
    value: function (plan, result) {
      if (result.pensionMonthly > 0) {
        return '월 ' + FireCalc.formatMoney(result.pensionMonthly) + ' · ' + result.pensionStartAge + '세부터';
      }
      return '입력 안 함';
    }
  },
  {
    label: '결과',
    value: function (plan, result) {
      if (result.lastsUntilEnd) return plan.finance.endAge + '세까지 유지';
      return result.depletedAge + '세에 자산 소진';
    },
    // 끝까지 유지되면 아주 큰 점수(1000), 아니면 소진 나이. 둘 다 소진이면 더 늦게 소진되는 쪽이 유리.
    score: function (plan, result) { return result.lastsUntilEnd ? 1000 : result.depletedAge; },
    prefer: 'high'
  }
];

// 두 계획 중 더 유리한 쪽의 번호(0 또는 1)를 돌려준다. 값이 같거나 비교할 수 없으면 -1.
function findBetterIndex(row, plans, results) {
  if (!row.score) return -1;
  if (!results[0].ok || !results[1].ok) return -1;

  const a = row.score(plans[0], results[0]);
  const b = row.score(plans[1], results[1]);
  if (a === b) return -1;

  if (row.prefer === 'low') return a < b ? 0 : 1;
  return a > b ? 0 : 1;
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
    const tr = document.createElement('tr');
    const th = createCell('th', row.label);
    th.scope = 'row';
    tr.append(th);

    const betterIndex = findBetterIndex(row, plans, results);

    plans.forEach(function (plan, index) {
      const result = results[index];
      // 저장된 계획인데 입력이 빠져 계산이 안 되면(드문 경우) 칸에 안내만 쓴다.
      const text = result.ok ? row.value(plan, result) : '계산할 정보가 부족해요';
      const td = createCell('td', text);
      if (row.label === '결과' && result.ok) {
        td.className = result.lastsUntilEnd ? 'result-ok' : 'result-short';
      }
      // 더 유리한 칸: 배경색 + '유리' 표시. 색만으로 구분하지 않도록 글자도 붙인다.
      if (index === betterIndex) {
        td.classList.add('is-better');
        const badge = document.createElement('span');
        badge.className = 'better-badge';
        badge.textContent = '유리';
        td.append(' ', badge);
      }
      tr.append(td);
    });

    tbody.append(tr);
  });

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
  note.textContent = '‘유리’는 숫자만 비교한 표시예요(생활비는 적을수록, 은퇴 나이는 빠를수록, 자산은 많을수록). ' +
    '입력한 가정으로 계산한 참고용 결과이며, 확정된 은퇴 날짜나 투자 성공 확률이 아니에요.';

  compareTable.replaceChildren(title, wrapper, note);
}

// 추가 기능: 저장한 계획이 없을 때 [예시 계획 3개 넣어 보기]
// 파이어족답게 월 저축 300만 원으로, 은퇴 나이·생활 유형만 다르게 한 예시. 나머지는 FireData.sampleFinance 그대로.
const SAMPLE_PLANS = [
  { name: '(예시) 느긋한 일상 · 39세 은퇴', lifestyle: 'slow', retireAge: 39 },
  { name: '(예시) 새로운 곳으로 · 45세 은퇴', lifestyle: 'explore', retireAge: 45 },
  { name: '(예시) 좋아하는 일에 몰입 · 50세 은퇴', lifestyle: 'create', retireAge: 50 }
];

// FireStore.savePlan()은 '지금 작성 중인 계획(draft)'을 저장하므로,
// 예시마다 draft를 잠깐 바꿔 저장하고 끝나면 원래 draft로 되돌린다.
function addSamplePlans() {
  const originalDraft = FireStore.getDraft();
  let index = 0;

  function saveNext() {
    if (index >= SAMPLE_PLANS.length) {
      FireStore.updateDraft(originalDraft);
      renderPlanList();
      return;
    }

    const sample = SAMPLE_PLANS[index];
    const lifestyle = FireData.lifestyles[sample.lifestyle];
    FireStore.updateDraft({
      lifestyle: sample.lifestyle,
      activities: [],
      budget: { essential: lifestyle.essential, hobby: lifestyle.hobby, travel: lifestyle.travel },
      finance: Object.assign({}, FireData.sampleFinance, { monthlySaving: 300, retireAge: sample.retireAge })
    });
    FireStore.savePlan(sample.name);
    index += 1;

    // 계획 id가 저장한 시각(1/1000초)으로 만들어져서, 한꺼번에 저장하면 id가 겹칠 수 있다.
    // 그래서 하나 저장할 때마다 아주 잠깐(10ms) 쉬었다가 다음 것을 저장한다.
    setTimeout(saveNext, 10);
  }

  saveNext();
}

// TODO 4 (완료): [삭제]·[불러오기] 버튼
// 버튼도 여러 개라서 체크박스처럼 목록 전체(#plan-list)에서 클릭을 듣고, data-action으로 어떤 버튼인지 구분한다.
planList.addEventListener('click', function (event) {
  const button = event.target.closest('button[data-action]');
  if (!button) return;

  if (button.dataset.action === 'sample') {
    button.disabled = true; // 두 번 눌러 6개가 생기지 않게
    addSamplePlans();
    return;
  }

  const plan = FireStore.getPlan(button.dataset.id);
  if (!plan) return;

  if (button.dataset.action === 'delete') {
    // 실수로 지우지 않도록 한 번 묻는다. '취소'를 누르면 아무것도 하지 않는다.
    const ok = confirm('"' + plan.name + '" 계획을 삭제할까요?\n삭제하면 되돌릴 수 없어요.');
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
