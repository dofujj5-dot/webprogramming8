'use strict';

/*
 * FIRE DAY 공통 저장소 — 담당: 이도훈(팀장). 팀원은 수정하지 마세요.
 *
 * 페이지 사이에 데이터를 넘길 때는 반드시 이 함수들만 사용합니다. localStorage를 직접 쓰지 마세요.
 * 지금은 브라우저(localStorage)에 저장합니다. 나중에 백엔드를 붙이면 이 파일 안쪽만 바뀝니다.
 *
 * 작성 중인 계획(draft) 모양:
 * {
 *   lifestyle: 'slow',                                   // FireData.lifestyles의 키
 *   activities: ['walk', 'cafe'],                        // 고른 활동 id 목록 (직접 추가한 활동의 id도 들어감)
 *   customActivities: [{ id: 'custom-…', name: '캠핑', costType: 'yearly', cost: 150 }],  // 직접 추가한 활동 (고르지 않은 것도 보관)
 *   budget: { essential: 160, hobby: 20, travel: 240 },  // 만원. essential·hobby는 월, travel은 연
 *   finance: { age, assets, monthlySaving, retireAge, endAge, returnRate },  // FireData.defaultFinance 참고
 *   bigExpenses: [{ id: 'expense-…', name: '결혼', icon: '💍', age: 33, cost: 3000 }]  // 큰 지출 (만원, 그 나이에 한 번). 결과 보기에서 씀
 * }
 * 저장한 계획(plan)은 draft에 id, name, savedAt이 더해진 모양입니다.
 */
window.FireStore = (function () {
  const DRAFT_KEY = 'fireday.draft';
  const PLANS_KEY = 'fireday.plans';
  const MAX_PLANS = 20;

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  // 사생활 보호 모드 등에서 localStorage가 막혀도 페이지가 멈추지 않도록 try/catch로 감싼다.
  function read(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
      return fallback;
    }
  }

  function write(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      return false;
    }
  }

  function defaultDraft() {
    const slow = FireData.lifestyles.slow;
    return {
      lifestyle: 'slow',
      activities: [],
      customActivities: [],
      budget: { essential: slow.essential, hobby: slow.hobby, travel: slow.travel },
      finance: clone(FireData.defaultFinance),
      bigExpenses: []
    };
  }

  // 작성 중인 계획을 가져온다. 저장된 값이 없으면 기본값.
  function getDraft() {
    const base = defaultDraft();
    const saved = read(DRAFT_KEY, null);
    if (!saved) return base;
    return {
      lifestyle: saved.lifestyle || base.lifestyle,
      activities: Array.isArray(saved.activities) ? saved.activities : base.activities,
      customActivities: Array.isArray(saved.customActivities) ? saved.customActivities : base.customActivities,
      budget: Object.assign(base.budget, saved.budget),
      finance: Object.assign(base.finance, saved.finance),
      bigExpenses: Array.isArray(saved.bigExpenses) ? saved.bigExpenses : base.bigExpenses
    };
  }

  // 작성 중인 계획의 일부만 바꿔 저장한다. budget·finance는 넘긴 칸만 바뀐다.
  // 예: FireStore.updateDraft({ activities: ['walk'] })
  //     FireStore.updateDraft({ finance: { age: 30 } })
  function updateDraft(patch) {
    const draft = getDraft();
    if (patch.lifestyle !== undefined) draft.lifestyle = patch.lifestyle;
    if (patch.activities !== undefined) draft.activities = patch.activities.slice();
    if (patch.customActivities !== undefined) draft.customActivities = clone(patch.customActivities);
    if (patch.budget) Object.assign(draft.budget, patch.budget);
    if (patch.finance) Object.assign(draft.finance, patch.finance);
    if (patch.bigExpenses !== undefined) draft.bigExpenses = clone(patch.bigExpenses);
    write(DRAFT_KEY, draft);
    return clone(draft);
  }

  function resetDraft() {
    write(DRAFT_KEY, defaultDraft());
    return getDraft();
  }

  function listPlans() {
    const plans = read(PLANS_KEY, []);
    return Array.isArray(plans) ? plans : [];
  }

  // 겹치지 않는 계획 id를 만든다. 같은 1/1000초에 여러 개를 저장해도 순번과 무작위 글자로 구분되고,
  // 이미 있는 id와도 한 번 더 비교한다. (예전 형식 'plan-1791860202433'으로 저장된 계획도 그대로 쓸 수 있다)
  let idSequence = 0;
  function newPlanId(plans) {
    let id;
    do {
      idSequence += 1;
      id = 'plan-' + Date.now().toString(36) + '-' + idSequence.toString(36) + Math.random().toString(36).slice(2, 6);
    } while (plans.some((item) => item.id === id));
    return id;
  }

  // 작성 중인 계획을 이름을 붙여 저장한다. 저장된 계획을 반환. 최대 20개(오래된 것부터 삭제).
  // 연달아 여러 번 불러도 id가 겹치지 않는다.
  function savePlan(name) {
    const plans = listPlans();
    const plan = Object.assign(getDraft(), {
      id: newPlanId(plans),
      name: String(name || '').trim() || '이름 없는 계획',
      savedAt: new Date().toISOString()
    });
    plans.push(plan);
    write(PLANS_KEY, plans.slice(-MAX_PLANS));
    return clone(plan);
  }

  function getPlan(id) {
    const plan = listPlans().find((item) => item.id === id);
    return plan ? clone(plan) : null;
  }

  function deletePlan(id) {
    write(PLANS_KEY, listPlans().filter((item) => item.id !== id));
  }

  // 저장한 계획을 다시 작성 중인 계획으로 불러온다.
  function loadPlanToDraft(id) {
    const plan = getPlan(id);
    if (!plan) return null;
    write(DRAFT_KEY, {
      lifestyle: plan.lifestyle,
      activities: plan.activities,
      customActivities: plan.customActivities,
      budget: plan.budget,
      finance: plan.finance,
      bigExpenses: plan.bigExpenses || [] // 11/30 이전에 저장한 계획에는 큰 지출 칸이 없다
    });
    return getDraft();
  }

  return { getDraft, updateDraft, resetDraft, savePlan, listPlans, getPlan, deletePlan, loadPlanToDraft };
})();
