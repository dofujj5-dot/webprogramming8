'use strict';

// 활동 고르기 페이지 — 담당: 이동연
// 할 일 목록: TODO.md / 공통 함수 설명: ../common/README.md
// FireData(예시 데이터), FireCalc(계산), FireStore(저장)는 common 폴더에서 이미 불러와져 있습니다.

// 전에 고른 활동이 있으면 이어서 보여주기 위해 작성 중인 계획을 가져온다.
const draft = FireStore.getDraft();
let selectedIds = draft.activities.slice();

const activityList = document.querySelector('#activity-list');
const categoryFilters = document.querySelector('#category-filters');
const selectionSummary = document.querySelector('#selection-summary');
const activityError = document.querySelector('#activity-error');
const nextButton = document.querySelector('#next-button');

// 고른 활동 수와 비용 합계를 공통 계산 함수로 구해 요약에 표시한다.
function renderSelectionSummary() {
  const costs = FireCalc.activitiesCost(selectedIds);
  selectionSummary.textContent = `${selectedIds.length}개 선택 · 월 취미비 ${FireCalc.formatMoney(costs.monthly)} · 1년 여행비 ${FireCalc.formatMoney(costs.yearly)}`;
}

const activityCards = [];

function showCategory(category) {
  activityCards.forEach(({ card, activity }) => {
    card.hidden = category !== '전체' && activity.category !== category;
  });

  categoryFilters.querySelectorAll('button').forEach((button) => {
    const isActive = button.dataset.category === category;
    button.classList.toggle('active', isActive);
    button.setAttribute('aria-pressed', String(isActive));
  });
}

['전체', ...FireData.categories].forEach((category) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'button button-outline button-small';
  button.textContent = category;
  button.dataset.category = category;
  button.setAttribute('aria-pressed', 'false');
  button.addEventListener('click', () => showCategory(category));
  categoryFilters.append(button);
});

FireData.activities.forEach((activity) => {
  const isSelected = selectedIds.includes(activity.id);
  const card = document.createElement('button');
  card.type = 'button';
  card.className = `activity-card card${isSelected ? ' selected' : ''}`;
  card.dataset.activityId = activity.id;
  card.setAttribute('aria-pressed', String(isSelected));

  const costText = activity.cost === 0
    ? '비용 없음'
    : `${activity.costType === 'monthly' ? '월' : '1년'} ${FireCalc.formatMoney(activity.cost)}`;

  card.innerHTML = `
    <span class="activity-icon" aria-hidden="true">${activity.icon}</span>
    <span class="activity-category">${activity.category}</span>
    <strong class="activity-name">${activity.name}</strong>
    <span class="activity-description">${activity.description}</span>
    <span class="activity-cost">${costText}</span>
  `;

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

  activityList.append(card);
  activityCards.push({ card, activity });
});

// 하나 이상 골랐으면 선택 내용과 계산된 예산을 저장하고 다음 페이지로 이동한다.
nextButton.addEventListener('click', () => {
  if (selectedIds.length === 0) {
    activityError.textContent = '활동을 1개 이상 골라주세요.';
    activityError.hidden = false;
    return;
  }

  FireStore.updateDraft({
    activities: selectedIds,
    budget: FireCalc.budgetFromActivities(selectedIds, draft.budget.essential)
  });
  window.location.href = '../plan/index.html';
});

renderSelectionSummary();
console.log('[activities] 활동 예시 데이터:', FireData.activities);
console.log('[activities] 지금 선택된 활동:', selectedIds);



showCategory('전체');
