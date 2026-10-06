'use strict';

/*
 * FIRE DAY 공통 계산 함수 — 담당: 이도훈(팀장). 팀원은 수정하지 마세요.
 *
 * 단위 규칙: 금액은 '만원', 수익률은 퍼센트 숫자(3 = 3%), 나이는 '세'.
 * 계산 가정(결과 화면에 함께 표시): ASSUMPTIONS 참고.
 * 함수 설명과 예시는 common/README.md에 있습니다.
 */
window.FireCalc = (function () {
  const ASSUMPTIONS = [
    '모든 금액은 현재 가치 기준이며 물가 상승은 따로 반영하지 않았어요.',
    '입력한 연 수익률이 매년 똑같이 유지된다고 가정했어요.',
    '은퇴 전에는 매달 월 저축액을 더하고, 은퇴 후에는 매달 월평균 생활비를 빼요.',
    '1년 여행비는 12로 나눠 매달 같은 금액을 쓰는 것으로 계산했어요.',
    '세금, 연금, 은퇴 후 소득은 반영하지 않았어요.'
  ];

  function toNumber(value) {
    if (value === null || value === undefined || value === '') return NaN;
    return Number(value);
  }

  // 받침 유무에 맞춰 조사를 붙인다. withJosa('현재 나이', '을', '를') → '현재 나이를'
  function withJosa(word, withBatchim, withoutBatchim) {
    const code = word.charCodeAt(word.length - 1) - 0xac00;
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

  function findActivity(id) {
    return FireData.activities.find((activity) => activity.id === id) || null;
  }

  // 고른 활동들의 비용 합계. monthly: 월 비용 합, yearly: 연 비용 합, monthlyAverage: 둘을 합친 월평균.
  function activitiesCost(activityIds) {
    let monthly = 0;
    let yearly = 0;
    activityIds.forEach((id) => {
      const activity = findActivity(id);
      if (!activity) return;
      if (activity.costType === 'yearly') yearly += activity.cost;
      else monthly += activity.cost;
    });
    return { monthly, yearly, monthlyAverage: monthly + yearly / 12 };
  }

  // 고른 활동으로 생활비를 다시 만든다. 기본 생활비는 그대로 두고,
  // 취미비 = 월 단위 활동 합계, 여행비 = 연 단위 활동 합계로 바꾼다.
  function budgetFromActivities(activityIds, essential) {
    const cost = activitiesCost(activityIds);
    return { essential, hobby: cost.monthly, travel: cost.yearly };
  }

  // 재정 정보 입력 검사. 반환: { ok: true/false, errors: { 필드이름: '오류 문구' } }
  function validateFinance(finance) {
    const errors = {};
    const limits = FireData.financeLimits;
    Object.keys(limits).forEach((field) => {
      const rule = limits[field];
      const value = toNumber(finance[field]);
      if (Number.isNaN(value)) errors[field] = withJosa(rule.label, '을', '를') + ' 입력해 주세요.';
      else if (value < rule.min || value > rule.max) {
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

      assets = assets * (1 + monthlyRate) + (retired ? -spend : saving);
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
      assumptions: ASSUMPTIONS.slice()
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
    validateFinance,
    simulate,
    findEarliestRetireAge,
    formatMoney
  };
})();
