'use strict';

/*
 * FIRE DAY 공통 계산 함수 — 담당: 이도훈(팀장). 팀원은 수정하지 마세요.
 *
 * 단위 규칙: 금액은 '만원', 수익률은 퍼센트 숫자(3 = 3%), 나이는 '세'.
 * 계산 가정(결과 화면에 함께 표시): ASSUMPTIONS 참고.
 * 함수 설명과 예시는 common/README.md에 있습니다.
 */
window.FireCalc = (function () {
  // 결과 화면에 보여줄 계산 가정. 국민연금 문장은 입력 여부에 따라 assumptionsFor()에서 바뀐다.
  const ASSUMPTIONS = [
    '모든 금액은 지금 돈의 가치 기준이에요. 그래서 수익률도 물가 상승률을 뺀 실질 수익률로 계산해요. (예: 예금 이자 3% − 물가 2% = 실질 1%)',
    '입력한 실질 수익률이 매년 똑같이 유지된다고 가정했어요. 실제로는 해마다 오르내리고, 손실이 나는 해도 있어요.',
    '현재 자산은 바로 꺼내 쓸 수 있는 돈으로 보고 계산했어요. 지금 사는 집처럼 팔지 않을 자산은 넣지 않아야 해요.',
    '은퇴 전에는 매달 월 저축액을 더하고, 은퇴 후에는 매달 월평균 생활비를 빼요. 1년 여행비는 12로 나눠 매달 빼요.',
    '세금, 건강보험료, 나이가 들며 늘어나는 의료비, 집 구입 같은 큰 지출은 반영하지 않았어요.'
  ];

  function assumptionsFor(finance) {
    const pension = Number(finance.pensionMonthly) || 0;
    const pensionLine = pension > 0
      ? '국민연금은 ' + pensionStartOf(finance) + '세부터 매달 ' + formatMoney(pension) + '을 더해요. (지금 돈 가치 기준 예상액)'
      : '국민연금을 입력하지 않아 0원으로 계산했어요. 실제로 받게 되면 결과가 더 좋아져요.';
    const list = ASSUMPTIONS.slice();
    list.splice(4, 0, pensionLine);
    return list;
  }

  function pensionStartOf(finance) {
    const start = toNumber(finance.pensionStartAge);
    return Number.isNaN(start) ? FireData.defaultFinance.pensionStartAge : start;
  }

  function toNumber(value) {
    if (value === null || value === undefined || value === '') return NaN;
    return Number(value);
  }

  // 받침 유무에 맞춰 조사를 붙인다. withJosa('현재 나이', '을', '를') → '현재 나이를'
  // 끝에 괄호 설명이 있으면 괄호 앞 글자로 정한다. withJosa('현재 나이(만 나이)', '을', '를') → '현재 나이(만 나이)를'
  function withJosa(word, withBatchim, withoutBatchim) {
    const base = word.replace(/\s*\([^)]*\)$/, '');
    const code = base.charCodeAt(base.length - 1) - 0xac00;
    const hasBatchim = code >= 0 && code <= 11171 && code % 28 !== 0;
    return word + (hasBatchim ? withBatchim : withoutBatchim);
  }

  // 1년 생활비 = (월 기본 생활비 + 월 취미비) × 12 + 1년 여행비
  function annualCost(budget) {
    return (budget.essential + budget.hobby) * 12 + budget.travel;
  }

  // 월평균 생활비 = 1년 생활비 ÷ 12
  function monthlyCost(budget) {
    return annualCost(budget) / 12;
  }

  // 직접 추가한 활동은 FireData.activities에 없으므로, 그 목록(draft.customActivities)을 함께 넘기면 거기서도 찾는다.
  function findActivity(id, customActivities) {
    return FireData.activities.find((activity) => activity.id === id) ||
      (customActivities || []).find((activity) => activity.id === id) || null;
  }

  // 고른 활동들의 비용 합계. monthly: 월 비용 합, yearly: 연 비용 합, monthlyAverage: 둘을 합친 월평균.
  // customActivities: 직접 추가한 활동 목록 (선택)
  function activitiesCost(activityIds, customActivities) {
    let monthly = 0;
    let yearly = 0;
    activityIds.forEach((id) => {
      const activity = findActivity(id, customActivities);
      if (!activity) return;
      if (activity.costType === 'yearly') yearly += activity.cost;
      else monthly += activity.cost;
    });
    return { monthly, yearly, monthlyAverage: monthly + yearly / 12 };
  }

  // 고른 활동으로 생활비를 다시 만든다. 기본 생활비는 그대로 두고,
  // 취미비 = 월 단위 활동 합계, 여행비 = 연 단위 활동 합계로 바꾼다.
  function budgetFromActivities(activityIds, essential, customActivities) {
    const cost = activitiesCost(activityIds, customActivities);
    return { essential, hobby: cost.monthly, travel: cost.yearly };
  }

  // 직접 추가하는 활동 입력 검사. activity: { name, costType: 'monthly' | 'yearly', cost }
  // customActivities: 이미 추가한 활동 목록 (개수·이름 겹침 확인용)
  // 반환: { ok: true/false, errors: { count, name, costType, cost 중 해당 칸: '오류 문구' } }
  function validateCustomActivity(activity, customActivities) {
    const errors = {};
    const limits = FireData.customActivityLimits;
    const existing = customActivities || [];
    const name = String(activity.name || '').trim();
    if (existing.length >= limits.maxCount) {
      errors.count = '직접 추가한 활동은 ' + limits.maxCount + '개까지 만들 수 있어요. 안 쓰는 활동을 먼저 지워 주세요.';
    }
    if (!name) errors.name = '활동 이름을 입력해 주세요.';
    else if (name.length > limits.nameMaxLength) errors.name = '활동 이름은 ' + limits.nameMaxLength + '자까지 쓸 수 있어요.';
    else if (FireData.activities.concat(existing).some((item) => item.name === name)) errors.name = '같은 이름의 활동이 이미 있어요.';

    const range = limits.cost[activity.costType];
    const cost = toNumber(activity.cost);
    if (!range) errors.costType = '한 달 비용인지 1년 비용인지 골라 주세요.';
    else if (activity.cost === null || activity.cost === undefined || activity.cost === '') errors.cost = '비용을 입력해 주세요. 돈이 들지 않으면 0을 입력해요.';
    else if (!Number.isFinite(cost)) errors.cost = '비용은 숫자로 입력해 주세요.';
    else if (cost < range.min || cost > range.max) {
      errors.cost = (activity.costType === 'monthly' ? '한 달' : '1년') + ' 비용은 ' + range.min.toLocaleString('ko-KR') + '~'
        + range.max.toLocaleString('ko-KR') + '만 원 사이로 입력해 주세요.';
    }
    return { ok: Object.keys(errors).length === 0, errors };
  }

  // 재정 정보 입력 검사. 반환: { ok: true/false, errors: { 필드이름: '오류 문구' } }
  function validateFinance(finance) {
    const errors = {};
    const limits = FireData.financeLimits;
    Object.keys(limits).forEach((field) => {
      const rule = limits[field];
      const raw = finance[field];
      const empty = raw === null || raw === undefined || raw === '';
      const value = toNumber(raw);
      if (empty && rule.optional) return; // 선택 항목은 비워도 된다 (단, 글자 등 잘못 쓴 값은 아래에서 막는다)
      if (empty) errors[field] = withJosa(rule.label, '을', '를') + ' 입력해 주세요.';
      else if (!Number.isFinite(value)) errors[field] = withJosa(rule.label, '은', '는') + ' 숫자로 입력해 주세요.';
      else if (rule.integer && !Number.isInteger(value)) {
        errors[field] = withJosa(rule.label, '은', '는') + ' 1' + rule.unit + ' 단위(정수)로 입력해 주세요.';
      } else if (value < rule.min || value > rule.max) {
        errors[field] = withJosa(rule.label, '은', '는') + ' ' + rule.min.toLocaleString('ko-KR') + '~'
          + rule.max.toLocaleString('ko-KR') + rule.unit + ' 사이로 입력해 주세요.';
      }
    });
    const age = toNumber(finance.age);
    const retireAge = toNumber(finance.retireAge);
    const endAge = toNumber(finance.endAge);
    if (!errors.retireAge && !errors.age && retireAge <= age) {
      errors.retireAge = '희망 은퇴 나이는 현재 나이보다 커야 해요.';
    }
    if (!errors.endAge && !errors.retireAge && endAge <= retireAge) {
      errors.endAge = '계획 종료 나이는 희망 은퇴 나이보다 커야 해요.';
    }
    return { ok: Object.keys(errors).length === 0, errors };
  }

  /*
   * 은퇴 자산 시뮬레이션 (월 단위 반복).
   * 매달: 자산 × (1 + 월 실질 수익률) + (은퇴 전: 월 저축액 / 은퇴 후: − 월평균 생활비) + (연금 나이부터: 국민연금)
   * plan: FireStore.getDraft()로 받은 계획 객체 (budget, finance 포함)
   * 반환:
   *   ok              입력이 올바르면 true. false면 errors에 이유가 있음
   *   monthlyCost     월평균 생활비 (만원)
   *   annualCost      1년 생활비 (만원)
   *   assetsAtRetire  은퇴 나이가 됐을 때 자산 (만원)
   *   depletedAge     자산이 바닥나는 나이. 끝까지 유지되면 null
   *   lastsUntilEnd   계획 종료 나이까지 자산이 유지되면 true
   *   finalAssets     계획 종료 나이의 자산 (만원)
   *   yearly          [{ age, assets, phase: 'saving' | 'retired' }] 나이별 자산 (차트·표용)
   *   pensionMonthly  계산에 쓴 국민연금 월 수령액 (만원, 입력 안 했으면 0)
   *   pensionStartAge 계산에 쓴 국민연금 시작 나이
   *   assumptions     결과 화면에 보여줄 계산 가정 문장들
   */
  function simulate(plan) {
    const check = validateFinance(plan.finance);
    if (!check.ok) return { ok: false, errors: check.errors };

    const f = plan.finance;
    const age = Number(f.age);
    const retireAge = Number(f.retireAge);
    const endAge = Number(f.endAge);
    const saving = Number(f.monthlySaving);
    const spend = monthlyCost(plan.budget);
    const monthlyRate = Math.pow(1 + Number(f.returnRate) / 100, 1 / 12) - 1;
    const pension = Number(f.pensionMonthly) || 0;
    const pensionStart = pensionStartOf(f);

    let assets = Number(f.assets);
    let assetsAtRetire = null;
    let depletedAge = null;
    const yearly = [];
    const totalMonths = (endAge - age) * 12;

    for (let month = 0; month <= totalMonths; month++) {
      const currentAge = age + Math.floor(month / 12);
      const retired = currentAge >= retireAge;
      if (month % 12 === 0) {
        yearly.push({ age: currentAge, assets: Math.round(assets), phase: retired ? 'retired' : 'saving' });
        if (currentAge === retireAge) assetsAtRetire = Math.round(assets);
      }
      if (month === totalMonths) break;

      assets = assets * (1 + monthlyRate) + (retired ? -spend : saving) + (currentAge >= pensionStart ? pension : 0);
      if (assets < 0) {
        assets = 0;
        if (depletedAge === null) depletedAge = currentAge;
      }
    }

    return {
      ok: true,
      monthlyCost: spend,
      annualCost: annualCost(plan.budget),
      assetsAtRetire,
      depletedAge,
      lastsUntilEnd: depletedAge === null,
      finalAssets: Math.round(assets),
      yearly,
      pensionMonthly: pension,
      pensionStartAge: pensionStart,
      assumptions: assumptionsFor(f)
    };
  }

  // 지금 조건에서 가장 빨리 은퇴할 수 있는 나이. 범위 안에 없으면 null('계산 범위 내 미충족').
  function findEarliestRetireAge(plan) {
    const f = plan.finance;
    for (let retireAge = Number(f.age) + 1; retireAge < Number(f.endAge); retireAge++) {
      const trial = Object.assign({}, plan, { finance: Object.assign({}, f, { retireAge }) });
      const result = simulate(trial);
      if (result.ok && result.lastsUntilEnd) return retireAge;
    }
    return null;
  }

  // 희망 은퇴 나이에 은퇴해 계획 종료 나이까지 자산이 유지되려면 매달 최소 얼마를 저축해야 하는지 (만원, 1만 원 단위).
  // 월 저축액 입력 범위의 최댓값으로도 안 되거나 계산할 수 없는 입력이면 null.
  // 저축을 늘리면 자산이 줄지 않으므로 반씩 좁혀 가며(이분 탐색) 찾는다.
  function findRequiredSaving(plan) {
    const lasts = (monthlySaving) => {
      const trial = Object.assign({}, plan, { finance: Object.assign({}, plan.finance, { monthlySaving }) });
      const result = simulate(trial);
      return result.ok && result.lastsUntilEnd;
    };
    let low = 0;
    let high = FireData.financeLimits.monthlySaving.max;
    if (!lasts(high)) return null;
    if (lasts(low)) return 0;
    while (high - low > 1) { // low로는 부족하고 high로는 유지된다
      const middle = Math.floor((low + high) / 2);
      if (lasts(middle)) high = middle;
      else low = middle;
    }
    return high;
  }

  // 희망 은퇴 나이·월 저축은 그대로 두고, 계획 종료 나이까지 자산이 유지되는 가장 큰 월 기본 생활비 (만원).
  // 슬라이더와 같은 범위·단위(FireData.budgetLimits.essential, 50~400만 원·10만 원 단위)에서 찾는다.
  // 가장 작은 값으로도 안 되거나 계산할 수 없는 입력이면 null. 생활비를 늘리면 자산이 늘지 않으므로 이분 탐색으로 찾는다.
  function findAffordableEssential(plan) {
    const range = FireData.budgetLimits.essential;
    const essentialAt = (index) => range.min + index * range.step; // 슬라이더 눈금 번호 → 금액
    const lasts = (index) => {
      const trial = Object.assign({}, plan, { budget: Object.assign({}, plan.budget, { essential: essentialAt(index) }) });
      const result = simulate(trial);
      return result.ok && result.lastsUntilEnd;
    };
    let low = 0;
    let high = (range.max - range.min) / range.step;
    if (!lasts(low)) return null;
    if (lasts(high)) return essentialAt(high);
    while (high - low > 1) { // low로는 유지되고 high로는 부족하다
      const middle = Math.floor((low + high) / 2);
      if (lasts(middle)) low = middle;
      else high = middle;
    }
    return essentialAt(low);
  }

  // 만원 단위 숫자를 읽기 좋은 글자로. 12345 → '1억 2,345만 원', 0 → '0원'
  function formatMoney(man) {
    const value = Math.round(Number(man));
    if (!Number.isFinite(value)) return '-';
    if (value === 0) return '0원';
    const sign = value < 0 ? '-' : '';
    const abs = Math.abs(value);
    const eok = Math.floor(abs / 10000);
    const rest = abs % 10000;
    const parts = [];
    if (eok > 0) parts.push(eok.toLocaleString('ko-KR') + '억');
    if (rest > 0) parts.push(rest.toLocaleString('ko-KR') + '만');
    return sign + parts.join(' ') + ' 원';
  }

  return {
    ASSUMPTIONS,
    annualCost,
    monthlyCost,
    findActivity,
    activitiesCost,
    budgetFromActivities,
    validateCustomActivity,
    validateFinance,
    simulate,
    findEarliestRetireAge,
    findRequiredSaving,
    findAffordableEssential,
    formatMoney
  };
})();
