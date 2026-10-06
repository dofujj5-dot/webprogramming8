'use strict';

// 활동 고르기 페이지 — 담당: 이동연
// 할 일 목록: TODO.md / 공통 함수 설명: ../common/README.md
// FireData(예시 데이터), FireCalc(계산), FireStore(저장)는 common 폴더에서 이미 불러와져 있습니다.

// 전에 고른 활동이 있으면 이어서 보여주기 위해 작성 중인 계획을 가져온다.
const draft = FireStore.getDraft();
let selectedIds = draft.activities.slice();

// TODO 1: FireData.activities를 반복하며 #activity-list 안에 활동 카드(<button>)를 만든다.
//         카드에는 icon, name, description, 비용(costType이 'monthly'면 "월 ○만 원", 'yearly'면 "1년 ○만 원")을 표시한다.

// TODO 2: 카드를 누르면 선택/해제한다.
//         selectedIds에 id를 넣거나 빼고, 카드에 'selected' 클래스와 aria-pressed="true/false"를 바꾼다.

// TODO 3: 선택이 바뀔 때마다 #selection-summary에 선택 개수와 비용을 표시한다.
//         비용은 FireCalc.activitiesCost(selectedIds) → { monthly, yearly, monthlyAverage } (단위: 만원)

// TODO 4: #next-button을 누르면
//         - 하나도 안 골랐으면 #activity-error에 안내 문구를 보여주고 멈춘다.
//         - 골랐으면 아래처럼 저장한 뒤 '../plan/index.html'로 이동한다.
//           FireStore.updateDraft({
//             activities: selectedIds,
//             budget: FireCalc.budgetFromActivities(selectedIds, draft.budget.essential)
//           });

console.log('[activities] 활동 예시 데이터:', FireData.activities);
console.log('[activities] 지금 선택된 활동:', selectedIds);
