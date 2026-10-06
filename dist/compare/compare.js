'use strict';

// 계획 비교 페이지 — 담당: 이승훈
// 할 일 목록: TODO.md / 공통 함수 설명: ../common/README.md
// FireData(예시 데이터), FireCalc(계산), FireStore(저장)는 common 폴더에서 이미 불러와져 있습니다.

let checkedIds = []; // 비교하려고 고른 계획 id (최대 2개)

// TODO 1: FireStore.listPlans()로 저장한 계획 목록을 가져와 #plan-list에 한 줄씩 표시한다.
//         각 줄: 체크박스, 계획 이름(name), 저장 날짜(savedAt), 월평균 생활비, [불러오기] [삭제] 버튼
//         계획이 하나도 없으면 <div class="empty-state">로 "저장한 계획이 없어요" 안내와 결과 페이지 링크를 보여준다.

// TODO 2: 체크박스는 최대 2개까지만 고를 수 있게 한다. (3개째를 누르면 막거나 안내 문구)

// TODO 3: 2개를 고르면 #compare-table에 비교표(<table class="table">)를 만든다.
//         각 계획마다 FireCalc.simulate(plan)을 부르면 결과 객체가 나온다. 표에 넣을 줄:
//           월평균 생활비(monthlyCost) / 1년 생활비(annualCost) / 희망 은퇴 나이(plan.finance.retireAge)
//           은퇴 시점 자산(assetsAtRetire) / 계획 종료 나이까지 유지(lastsUntilEnd, 아니면 depletedAge세에 소진)
//         금액은 FireCalc.formatMoney(숫자)로 표시한다.

// TODO 4: [삭제]는 confirm()으로 한 번 묻고 FireStore.deletePlan(id) 후 목록을 다시 그린다.
//         [불러오기]는 FireStore.loadPlanToDraft(id) 후 '../result/index.html'로 이동한다.

console.log('[compare] 저장한 계획:', FireStore.listPlans());
