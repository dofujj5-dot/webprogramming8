'use strict';

// 결과 보기 페이지 — 담당: 이도훈(팀장)
// 할 일 목록: TODO.md / 공통 함수 설명: ../common/README.md

const draft = FireStore.getDraft();
const result = FireCalc.simulate(draft);

// TODO 1: result.ok가 false면(정보 미입력) 안내와 plan 페이지 링크를 보여준다.
// TODO 2: 요약 카드 — 은퇴 가능 여부(lastsUntilEnd / depletedAge), 은퇴 시점 자산, 월평균 생활비
// TODO 3: 나이별 자산 그래프 — result.yearly (saving/retired 구간 색 구분)
// TODO 4: FireCalc.findEarliestRetireAge(draft) — 없으면 '계산 범위 내 미충족'
// TODO 5: 계산 가정 — result.assumptions 목록
// TODO 6: 계획 저장 — 이름 입력 후 FireStore.savePlan(name) → compare 페이지 안내

console.log('[result] 계획:', draft);
console.log('[result] 계산 결과:', result);
