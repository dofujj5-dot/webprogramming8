'use strict';

// 활동 고르기 페이지 — 담당: 이동연 (직접 추가 기능: 이도훈, 11/20)
// 할 일 목록: TODO.md / 공통 함수 설명: ../common/README.md
// FireData(예시 데이터), FireCalc(계산), FireStore(저장)는 common 폴더에서 이미 불러와져 있습니다.

const CUSTOM_CATEGORY = '직접 추가';

// 전에 고른 활동이 있으면 이어서 보여주기 위해 작성 중인 계획을 가져온다.
const draft = FireStore.getDraft();
let customActivities = draft.customActivities.slice(); // 직접 추가한 활동 (고르지 않은 것도 보관)
// 지워진 활동의 id가 남아 있으면 빼고 시작한다.
let selectedIds = draft.activities.filter((id) => FireCalc.findActivity(id, customActivities));
let currentCategory = '전체';

const activityList = document.querySelector('#activity-list');
const categoryFilters = document.querySelector('#category-filters');
const selectionSummary = document.querySelector('#selection-summary');
const activityError = document.querySelector('#activity-error');
const nextButton = document.querySelector('#next-button');
const customForm = document.querySelector('#custom-form');
const customName = document.querySelector('#custom-name');
const customCycle = document.querySelector('#custom-cycle');
const customCost = document.querySelector('#custom-cost');
const customStatus = document.querySelector('#custom-status');

// 고른 활동 수와 비용 합계를 공통 계산 함수로 구해 요약에 표시한다.
function renderSelectionSummary() {
  const costs = FireCalc.activitiesCost(selectedIds, customActivities);

  if (selectedIds.length === 0) {
    selectionSummary.textContent = '아직 고른 활동이 없어요.';
    return;
  }

  // (11/22, 이도훈) 다음 페이지에 이어질 월평균 생활비와, 전에 정한 취미·여행비 대신 이 값이 쓰인다는 안내를 함께 보여준다.
  const money = FireCalc.formatMoney;
  const budget = FireCalc.budgetFromActivities(selectedIds, draft.budget.essential, customActivities);
  const line = (className, text) => {
    const p = document.createElement('p');
    p.className = className;
    p.textContent = text;
    return p;
  };
  const lines = [
    line('summary-main', `${selectedIds.length}개 선택 · 월 취미비 ${money(costs.monthly)} · 1년 여행비 ${money(costs.yearly)}`),
    line('summary-total', `월평균 생활비 ${money(FireCalc.monthlyCost(budget))} (주거·식비·교통 월 ${money(budget.essential)} 포함)`)
  ];
  if (draft.budget.hobby !== costs.monthly || draft.budget.travel !== costs.yearly) {
    lines.push(line('summary-note', `전에 정한 취미·여가(월 ${money(draft.budget.hobby)})와 여행비(1년 ${money(draft.budget.travel)}) 대신 고른 활동의 비용으로 계산해요.`));
  }
  selectionSummary.replaceChildren(...lines);
}

// { item: 화면에 붙인 요소(직접 추가한 활동은 카드+삭제 버튼 묶음), activity }
const activityCards = [];

function showCategory(category) {
  currentCategory = category;
  activityCards.forEach(({ item, activity }) => {
    item.hidden = category !== '전체' && activity.category !== category;
  });

  categoryFilters.querySelectorAll('button').forEach((button) => {
    const isActive = button.dataset.category === category;
    button.classList.toggle('active', isActive);
    button.setAttribute('aria-pressed', String(isActive));
  });
}

// 분류 버튼. 직접 추가한 활동이 있을 때만 '직접 추가' 버튼이 붙는다.
function renderFilters() {
  const categories = ['전체', ...FireData.categories];
  if (customActivities.length > 0) categories.push(CUSTOM_CATEGORY);
  categoryFilters.replaceChildren();
  categories.forEach((category) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button button-outline button-small';
    button.textContent = category;
    button.dataset.category = category;
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => showCategory(category));
    categoryFilters.append(button);
  });
}

// 활동 카드 하나를 만든다. 직접 추가한 이름도 들어가므로 글자는 textContent로 넣는다.
function createCard(activity) {
  const isSelected = selectedIds.includes(activity.id);
  const card = document.createElement('button');
  card.type = 'button';
  card.className = `activity-card card${isSelected ? ' selected' : ''}`;
  card.dataset.activityId = activity.id;
  card.setAttribute('aria-pressed', String(isSelected));

  const costText = activity.cost === 0
    ? '비용 없음'
    : `${activity.costType === 'monthly' ? '월' : '1년'} ${FireCalc.formatMoney(activity.cost)}`;

  [
    ['span', 'activity-icon', activity.icon],
    ['span', 'activity-category', activity.category],
    ['strong', 'activity-name', activity.name],
    ['span', 'activity-description', activity.description],
    ['span', 'activity-cost', costText]
  ].forEach(([tag, className, text]) => {
    const part = document.createElement(tag);
    part.className = className;
    part.textContent = text;
    if (className === 'activity-icon') part.setAttribute('aria-hidden', 'true');
    card.append(part);
  });

  card.addEventListener('click', () => {
    const wasSelected = selectedIds.includes(activity.id);

    if (wasSelected) {
      selectedIds = selectedIds.filter((id) => id !== activity.id);
    } else {
      selectedIds.push(activity.id);
    }

    const nowSelected = !wasSelected;
    card.classList.toggle('selected', nowSelected);
    card.setAttribute('aria-pressed', String(nowSelected));
    activityError.hidden = true;
    renderSelectionSummary();
  });

  return card;
}

FireData.activities.forEach((activity) => {
  const card = createCard(activity);
  activityList.append(card);
  activityCards.push({ item: card, activity });
});

// ---------- 직접 추가한 활동 ----------
function addCustomCard(activity) {
  const item = document.createElement('div');
  item.className = 'custom-item';
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'button button-outline button-small custom-remove';
  remove.textContent = '삭제';
  remove.setAttribute('aria-label', `${activity.name} 삭제`);
  remove.addEventListener('click', () => removeCustom(activity, item));
  item.append(createCard(activity), remove);
  activityList.append(item);
  activityCards.push({ item, activity });
}

function newCustomId() {
  let id;
  do {
    id = 'custom-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  } while (customActivities.some((activity) => activity.id === id));
  return id;
}

function showFieldError(input, message) {
  const error = document.getElementById(input.id + '-error');
  error.textContent = message || '';
  error.hidden = !message;
  input.setAttribute('aria-invalid', String(Boolean(message)));
}

customForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const input = { name: customName.value.trim(), costType: customCycle.value, cost: customCost.value };
  const check = FireCalc.validateCustomActivity(input, customActivities);
  showFieldError(customName, check.errors.name);
  showFieldError(customCost, check.errors.cost);
  customStatus.textContent = check.errors.count || '';
  customStatus.classList.toggle('is-error', !check.ok);
  if (!check.ok) {
    if (check.errors.name) customName.focus();
    else if (check.errors.cost) customCost.focus();
    return;
  }

  const activity = {
    id: newCustomId(),
    name: input.name,
    category: CUSTOM_CATEGORY,
    icon: '✏️',
    costType: input.costType,
    cost: Number(input.cost),
    description: '내가 직접 추가한 활동'
  };
  customActivities.push(activity);
  selectedIds.push(activity.id);
  addCustomCard(activity);
  FireStore.updateDraft({ customActivities }); // 다음을 누르기 전에 페이지를 떠나도 만든 활동은 남긴다

  renderFilters();
  showCategory(currentCategory === '전체' ? '전체' : CUSTOM_CATEGORY); // 새 카드가 보이게
  activityError.hidden = true;
  renderSelectionSummary();
  customStatus.textContent = `‘${activity.name}’ 활동을 추가하고 선택했어요.`;
  customName.value = '';
  customCost.value = '';
  customName.focus();
});

function removeCustom(activity, item) {
  customActivities = customActivities.filter((custom) => custom.id !== activity.id);
  selectedIds = selectedIds.filter((id) => id !== activity.id);
  item.remove();
  activityCards.splice(activityCards.findIndex((entry) => entry.item === item), 1);

  // 이미 저장한 선택에 들어 있던 활동이면 저장한 선택과 생활비에서도 뺀다.
  const saved = FireStore.getDraft();
  const patch = { customActivities };
  if (saved.activities.includes(activity.id)) {
    patch.activities = saved.activities.filter((id) => id !== activity.id);
    patch.budget = FireCalc.budgetFromActivities(patch.activities, saved.budget.essential, customActivities);
  }
  FireStore.updateDraft(patch);

  renderFilters();
  showCategory(customActivities.length === 0 && currentCategory === CUSTOM_CATEGORY ? '전체' : currentCategory);
  renderSelectionSummary();
  customStatus.classList.remove('is-error');
  customStatus.textContent = `‘${activity.name}’ 활동을 지웠어요.`;
  customName.focus();
}

customActivities.forEach(addCustomCard);

// 하나 이상 골랐으면 선택 내용과 계산된 예산을 저장하고 다음 페이지로 이동한다.
nextButton.addEventListener('click', () => {
  if (selectedIds.length === 0) {
    activityError.textContent = '활동을 1개 이상 골라주세요.';
    activityError.hidden = false;
    return;
  }

  FireStore.updateDraft({
    activities: selectedIds,
    customActivities,
    budget: FireCalc.budgetFromActivities(selectedIds, draft.budget.essential, customActivities)
  });
  window.location.href = '../plan/index.html';
});

renderFilters();
renderSelectionSummary();
showCategory('전체');
