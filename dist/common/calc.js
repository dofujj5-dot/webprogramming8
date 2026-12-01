'use strict';

/*
 * FIRE DAY 공통 계산 함수 — 담당: 이도훈(팀장). 팀원은 수정하지 마세요.
 *
 * 단위 규칙: 금액은 '만원', 수익률은 퍼센트 숫자(3 = 3%), 나이는 '세'.
 * 계산 가정(결과 화면에 함께 표시): ASSUMPTIONS 참고.
 * 함수 설명과 예시는 common/README.md에 있습니다.
 */
window.FireCalc = (function () {
  // 결과 화면에 보여줄 계산 가정. 국민연금·큰 지출 문장은 입력 여부에 따라 assumptionsFor()에서 바뀐다.
  const ASSUMPTIONS = [
    '모든 금액은 지금 돈 가치 기준입니다. 수익률도 물가 상승률을 뺀 실질 수익률을 씁니다. (예: 예금 이자 3% − 물가 2% = 실질 1%)',
    '입력한 실질 수익률이 매년 똑같다고 가정합니다. 실제 수익률은 해마다 오르내리고 손실이 나는 해도 있습니다.',
    '현재 자산은 바로 꺼내 쓸 수 있는 돈으로 봅니다. 지금 사는 집처럼 팔지 않을 자산은 넣지 않습니다.',
    '은퇴 전에는 매달 월 저축액을 더하고, 은퇴 후에는 매달 월평균 생활비를 뺍니다. 1년 여행비는 12로 나눠 매달 뺍니다.',
    '세금, 건강보험료, 나이가 들며 늘어나는 의료비는 반영하지 않았습니다.'
  ];

  // expenses: 계산에 넣은 큰 지출 목록 (bigExpensesIn의 결과)
  function assumptionsFor(finance, expenses) {
    const pension = Number(finance.pensionMonthly) || 0;
    const pensionLine = pension > 0
      ? '국민연금은 ' + pensionStartOf(finance) + '세부터 매달 ' + formatMoney(pension) + '을 더합니다. (지금 돈 가치 기준 예상액)'
      : '국민연금은 입력하지 않아 0원으로 계산했습니다. 실제로 받으면 결과가 더 좋아집니다.';
    const hasLoan = expenses.some((item) => item.loan);
    const expenseLine = expenses.length
      ? '큰 지출 ' + expenses.length + '건(총 ' + formatMoney(sumCost(expenses)) + ')은 정한 나이가 되는 해 첫 달에 자기 돈(금액 − 대출)을 한 번에 뺍니다.' +
        (hasLoan ? ' 대출은 원리금균등 방식으로 계산한 월 상환액을 상환 기간 동안 매달 빼며, 물가가 올라도 같은 금액으로 계산합니다.' : '') +
        ' 지금 갚고 있는 대출은 월 저축액에 이미 반영됐다고 봅니다.'
      : '결혼·자동차·내 집 마련 같은 큰 지출은 입력하지 않아 반영하지 않았습니다.';
    const list = ASSUMPTIONS.slice();
    list.splice(4, 0, pensionLine, expenseLine);
    if (toNumber(finance.monthlyIncome) > 0) {
      list.push('필요한 세후 월 소득은 지금 지출(세후 월 소득 − 월 저축액)이 은퇴 전까지 그대로라고 보고 계산합니다. 연봉 인상과 이직은 반영하지 않습니다.');
    }
    if (toNumber(finance.annualSalary) > 0) {
      list.push('세전 연봉을 입력하면 2026년 4대보험 요율과 소득세(본인 1명, 비과세 수당 없음)로 단순 계산한 예상 실수령액을 세후 월 소득 칸에 채웁니다. 실제 실수령액과 다를 수 있습니다.');
    }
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
      errors.count = '직접 추가한 활동은 ' + limits.maxCount + '개까지입니다. 안 쓰는 활동을 먼저 삭제해 주십시오.';
    }
    if (!name) errors.name = '활동 이름을 입력해 주십시오.';
    else if (name.length > limits.nameMaxLength) errors.name = '활동 이름은 ' + limits.nameMaxLength + '자까지입니다.';
    else if (FireData.activities.concat(existing).some((item) => item.name === name)) errors.name = '같은 이름의 활동이 이미 있습니다.';

    const range = limits.cost[activity.costType];
    const cost = toNumber(activity.cost);
    if (!range) errors.costType = '한 달 비용인지 1년 비용인지 선택해 주십시오.';
    else if (activity.cost === null || activity.cost === undefined || activity.cost === '') errors.cost = '비용을 입력해 주십시오. 돈이 들지 않으면 0을 입력합니다.';
    else if (!Number.isFinite(cost)) errors.cost = '비용은 숫자로 입력해 주십시오.';
    else if (cost < range.min || cost > range.max) {
      errors.cost = (activity.costType === 'monthly' ? '한 달' : '1년') + ' 비용은 ' + range.min.toLocaleString('ko-KR') + '~'
        + range.max.toLocaleString('ko-KR') + '만 원 사이로 입력해 주십시오.';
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
      if (empty) errors[field] = withJosa(rule.label, '을', '를') + ' 입력해 주십시오.';
      else if (!Number.isFinite(value)) errors[field] = withJosa(rule.label, '은', '는') + ' 숫자로 입력해 주십시오.';
      else if (rule.integer && !Number.isInteger(value)) {
        errors[field] = withJosa(rule.label, '은', '는') + ' 1' + rule.unit + ' 단위(정수)로 입력해 주십시오.';
      } else if (value < rule.min || value > rule.max) {
        errors[field] = withJosa(rule.label, '은', '는') + ' ' + rule.min.toLocaleString('ko-KR') + '~'
          + rule.max.toLocaleString('ko-KR') + rule.unit + ' 사이로 입력해 주십시오.';
      }
    });
    const age = toNumber(finance.age);
    const retireAge = toNumber(finance.retireAge);
    const endAge = toNumber(finance.endAge);
    if (!errors.retireAge && !errors.age && retireAge <= age) {
      errors.retireAge = '희망 은퇴 나이는 현재 나이보다 커야 합니다.';
    }
    if (!errors.endAge && !errors.retireAge && endAge <= retireAge) {
      errors.endAge = '계획 종료 나이는 희망 은퇴 나이보다 커야 합니다.';
    }
    return { ok: Object.keys(errors).length === 0, errors };
  }

  // ---------- 큰 지출 (결혼·자동차·내 집 마련처럼 한 번에 나가는 돈) ----------
  // 큰 지출 나이로 쓸 수 있는 범위: 현재 나이 ~ 계획 종료 나이 − 1세 (종료 나이에서 계산이 끝나므로)
  function bigExpenseAgeRange(finance) {
    return { min: Number(finance.age), max: Number(finance.endAge) - 1 };
  }

  // 금액 합계 (집값·차값 전체, 대출 포함)
  function sumCost(expenses) {
    return expenses.reduce((sum, item) => sum + item.cost, 0);
  }

  // 대출 월 상환액 (원리금균등: 매달 같은 금액으로 원금과 이자를 함께 갚음). amount 만원, rate 연 %, years 년.
  // 월 금리 = 연 금리 ÷ 12. 금리가 0이면 원금을 개월 수로 나눈 값.
  function loanMonthly(amount, rate, years) {
    const months = years * 12;
    const monthlyRate = rate / 100 / 12;
    if (monthlyRate === 0) return amount / months;
    return amount * monthlyRate / (1 - Math.pow(1 + monthlyRate, -months));
  }

  // 계산에 넣을 큰 지출: 나이가 범위 안이고 금액이 0보다 큰 것만, 나이 순서로.
  // (현재 나이나 계획 종료 나이를 나중에 바꿔 범위 밖이 된 항목은 계산에서 빠진다)
  // 반환 항목: { id, name, age, cost, own: 그 나이에 내는 자기 돈, loan: null 또는 { amount, rate, years, monthly } }
  function bigExpensesIn(plan) {
    const range = bigExpenseAgeRange(plan.finance);
    const list = Array.isArray(plan.bigExpenses) ? plan.bigExpenses : [];
    return list
      .map((item) => {
        const cost = Number(item.cost);
        const raw = item.loan;
        const amount = raw ? Number(raw.amount) : NaN;
        const rate = raw ? Number(raw.rate) : NaN;
        const years = raw ? Number(raw.years) : NaN;
        const loanOk = amount > 0 && amount <= cost && rate >= 0 && Number.isInteger(years) && years >= 1;
        const loan = loanOk ? { amount, rate, years, monthly: loanMonthly(amount, rate, years) } : null;
        return { id: item.id, name: String(item.name || '큰 지출').trim() || '큰 지출', age: Number(item.age), cost,
          own: loan ? cost - amount : cost, loan };
      })
      .filter((item) => Number.isInteger(item.age) && item.age >= range.min && item.age <= range.max &&
        Number.isFinite(item.cost) && item.cost > 0)
      .sort((x, y) => x.age - y.age);
  }

  // 큰 지출 입력 검사. expense: { name, age, cost, loan: null 또는 { amount, rate, years } }, finance: 나이 범위를 정하는 재정 정보
  // bigExpenses: 이미 추가한 큰 지출 목록 (개수 확인용. 고치는 중인 항목은 빼고 넘긴다)
  // 반환: { ok: true/false, errors: { count, name, age, cost, loanAmount, loanRate, loanYears 중 해당 칸: '오류 문구' } }
  function validateBigExpense(expense, finance, bigExpenses) {
    const errors = {};
    const limits = FireData.bigExpenseLimits;
    const empty = (value) => value === null || value === undefined || value === '';
    if ((bigExpenses || []).length >= limits.maxCount) {
      errors.count = '큰 지출은 ' + limits.maxCount + '개까지입니다. 안 쓰는 항목을 먼저 삭제해 주십시오.';
    }
    const name = String(expense.name || '').trim();
    if (!name) errors.name = '지출 이름을 입력해 주십시오.';
    else if (name.length > limits.nameMaxLength) errors.name = '지출 이름은 ' + limits.nameMaxLength + '자까지입니다.';

    const range = bigExpenseAgeRange(finance);
    const age = toNumber(expense.age);
    if (empty(expense.age)) errors.age = '지출 나이를 입력해 주십시오.';
    else if (!Number.isFinite(age)) errors.age = '지출 나이는 숫자로 입력해 주십시오.';
    else if (!Number.isInteger(age)) errors.age = '지출 나이는 1세 단위(정수)로 입력해 주십시오.';
    else if (age < range.min || age > range.max) errors.age = '지출 나이는 ' + range.min + '~' + range.max + '세 사이로 입력해 주십시오.';

    const cost = toNumber(expense.cost);
    if (empty(expense.cost)) errors.cost = '금액을 입력해 주십시오.';
    else if (!Number.isFinite(cost)) errors.cost = '금액은 숫자로 입력해 주십시오.';
    else if (cost < limits.cost.min || cost > limits.cost.max) {
      errors.cost = '금액은 ' + formatMoney(limits.cost.min) + '~' + formatMoney(limits.cost.max) + ' 사이로 입력해 주십시오.';
    }

    if (expense.loan) {
      const loan = expense.loan;
      const amount = toNumber(loan.amount);
      const maxAmount = errors.cost ? limits.cost.max : cost; // 대출은 그 지출의 금액까지
      if (empty(loan.amount)) errors.loanAmount = '대출 금액을 입력해 주십시오.';
      else if (!Number.isFinite(amount)) errors.loanAmount = '대출 금액은 숫자로 입력해 주십시오.';
      else if (amount < limits.cost.min || amount > maxAmount) {
        errors.loanAmount = '대출 금액은 ' + formatMoney(limits.cost.min) + '~' + formatMoney(maxAmount) + ' 사이로 입력해 주십시오.';
      }
      const rate = toNumber(loan.rate);
      if (empty(loan.rate)) errors.loanRate = '대출 금리를 입력해 주십시오.';
      else if (!Number.isFinite(rate)) errors.loanRate = '대출 금리는 숫자로 입력해 주십시오.';
      else if (rate < limits.loanRate.min || rate > limits.loanRate.max) {
        errors.loanRate = '대출 금리는 ' + limits.loanRate.min + '~' + limits.loanRate.max + '% 사이로 입력해 주십시오.';
      }
      const years = toNumber(loan.years);
      if (empty(loan.years)) errors.loanYears = '상환 기간을 입력해 주십시오.';
      else if (!Number.isFinite(years)) errors.loanYears = '상환 기간은 숫자로 입력해 주십시오.';
      else if (!Number.isInteger(years)) errors.loanYears = '상환 기간은 1년 단위(정수)로 입력해 주십시오.';
      else if (years < limits.loanYears.min || years > limits.loanYears.max) {
        errors.loanYears = '상환 기간은 ' + limits.loanYears.min + '~' + limits.loanYears.max + '년 사이로 입력해 주십시오.';
      }
    }
    return { ok: Object.keys(errors).length === 0, errors };
  }

  /*
   * 은퇴 자산 시뮬레이션 (월 단위 반복).
   * 매달: 자산 × (1 + 월 실질 수익률) + (은퇴 전: 월 저축액 / 은퇴 후: − 월평균 생활비) + (연금 나이부터: 국민연금)
   * 큰 지출: 정한 나이가 되는 해 첫 달에 자기 돈(금액 − 대출)을 한 번에 뺀다. 자산보다 크면 그 나이를 자산이 바닥난 나이로 본다.
   *          대출이 있으면 그 달부터 상환 기간 동안 매달 월 상환액을 뺀다 (은퇴 전후 모두).
   * plan: FireStore.getDraft()로 받은 계획 객체 (budget, finance, bigExpenses 포함. bigExpenses가 없으면 큰 지출 없음)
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
   *   bigExpenses     계산에 넣은 큰 지출 [{ id, name, age, cost, own, loan }] (나이 순서, bigExpensesIn 참고)
   *   bigExpenseTotal 계산에 넣은 큰 지출 금액 합계 (만원, 대출 포함)
   *   shortfall       큰 지출의 자기 돈을 낼 자산이 모자라 처음 바닥났으면 { age, name, cost: 낼 자기 돈, assets, lacking }, 아니면 null
   *                   (assets: 그때 있던 자산, lacking: 모자란 금액)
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
    const expenses = bigExpensesIn(plan);

    let assets = Number(f.assets);
    let assetsAtRetire = null;
    let depletedAge = null;
    let shortfall = null;
    const yearly = [];
    const totalMonths = (endAge - age) * 12;

    for (let month = 0; month <= totalMonths; month++) {
      const currentAge = age + Math.floor(month / 12);
      const retired = currentAge >= retireAge;
      if (month % 12 === 0) {
        // 큰 지출: 그 나이가 되는 해 첫 달에 한 번에 뺀다. 나이별 자산 기록은 뺀 뒤 금액이다.
        const due = expenses.filter((item) => item.age === currentAge);
        if (due.length > 0) {
          const cost = due.reduce((sum, item) => sum + item.own, 0); // 자기 돈만 (대출 부분은 아래에서 매달 갚음)
          if (assets < cost) {
            if (depletedAge === null) {
              depletedAge = currentAge;
              shortfall = { age: currentAge, name: due.map((item) => item.name).join('·'), cost,
                assets: Math.round(assets), lacking: Math.round(cost - assets) };
            }
            assets = 0;
          } else {
            assets -= cost;
          }
        }
        yearly.push({ age: currentAge, assets: Math.round(assets), phase: retired ? 'retired' : 'saving' });
        if (currentAge === retireAge) assetsAtRetire = Math.round(assets);
      }
      if (month === totalMonths) break;

      // 대출 월 상환액: 지출 나이의 첫 달부터 상환 기간(개월) 동안
      const loanPay = expenses.reduce((sum, item) => {
        const start = (item.age - age) * 12;
        return item.loan && month >= start && month < start + item.loan.years * 12 ? sum + item.loan.monthly : sum;
      }, 0);
      assets = assets * (1 + monthlyRate) + (retired ? -spend : saving) + (currentAge >= pensionStart ? pension : 0) - loanPay;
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
      bigExpenses: expenses,
      bigExpenseTotal: sumCost(expenses),
      shortfall,
      assumptions: assumptionsFor(f, expenses)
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

  // ---------- 소득 ----------
  // 근로소득공제 (총급여 → 공제액, 만원). 한도 2,000만 원
  function earnedIncomeDeduction(gross) {
    let deduction;
    if (gross <= 500) deduction = gross * 0.7;
    else if (gross <= 1500) deduction = 350 + (gross - 500) * 0.4;
    else if (gross <= 4500) deduction = 750 + (gross - 1500) * 0.15;
    else if (gross <= 10000) deduction = 1200 + (gross - 4500) * 0.05;
    else deduction = 1475 + (gross - 10000) * 0.02;
    return Math.min(deduction, 2000);
  }

  // 간이세액표 산식의 '특별소득공제 등' (총급여 구간별, 만원). 7,000만 원 초과는 같은 식으로 단순화
  function simpleSpecialDeduction(gross) {
    if (gross <= 3000) return 310 + gross * 0.04;
    if (gross <= 4500) return 310 + gross * 0.04 - (gross - 3000) * 0.05;
    if (gross <= 7000) return 310 + gross * 0.015;
    return 310 + gross * 0.005;
  }

  function taxOnBase(base) {
    const bracket = FireData.salaryRules.taxBrackets.find(([limit]) => base <= limit);
    return Math.max(0, base * bracket[1] - bracket[2]);
  }

  // 근로소득세액공제 (산출세액 → 공제액, 총급여에 따른 한도)
  function earnedIncomeTaxCredit(tax, gross) {
    const credit = tax <= 130 ? tax * 0.55 : 71.5 + (tax - 130) * 0.3;
    let limit;
    if (gross <= 3300) limit = 74;
    else if (gross <= 7000) limit = Math.max(66, 74 - (gross - 3300) * 0.008);
    else if (gross <= 12000) limit = Math.max(50, 66 - (gross - 7000) * 0.5);
    else limit = Math.max(20, 50 - (gross - 12000) * 0.5);
    return Math.min(credit, limit);
  }

  // 세전 연봉(만원)으로 세후 월 소득(예상 실수령액)을 계산한다. 2026년 근로자 부담 기준, 본인 1명·비과세 수당 없음.
  // 반환: { gross: 월 세전, insurance: 월 4대보험, incomeTax: 월 소득세+지방소득세, net: 월 세후 } (만원). 잘못된 값이면 null.
  function estimateNetMonthlyIncome(annualSalary) {
    const salary = toNumber(annualSalary);
    const range = FireData.financeLimits.annualSalary;
    if (!Number.isFinite(salary) || salary < range.min || salary > range.max) return null;
    if (salary === 0) return { gross: 0, insurance: 0, incomeTax: 0, net: 0 };
    const r = FireData.salaryRules;
    const gross = salary / 12;
    const pension = Math.min(Math.max(gross, r.pensionBase.min), r.pensionBase.max) * r.pensionRate;
    const health = gross * r.healthRate;
    const insurance = pension + health + health * r.longTermCareRate + gross * r.employmentRate;
    // 1년 소득세: 총급여 − 근로소득공제 − 기본공제 − 국민연금 − 특별소득공제 등 → 세율 → 근로소득세액공제
    const base = Math.max(0, salary - earnedIncomeDeduction(salary) - r.personalDeduction - pension * 12 - simpleSpecialDeduction(salary));
    const tax = taxOnBase(base);
    const incomeTax = Math.max(0, tax - earnedIncomeTaxCredit(tax, salary)) / 12 * (1 + r.localTaxRate);
    return { gross, insurance, incomeTax, net: Math.max(0, gross - insurance - incomeTax) };
  }

  // 저축률 = 월 저축액 ÷ 세후 월 소득. 소득을 입력하지 않았으면 null
  function savingRate(finance) {
    const income = toNumber(finance.monthlyIncome);
    return income > 0 ? Number(finance.monthlySaving) / income : null;
  }

  // 지금 지출(세후 월 소득 − 월 저축액)을 그대로 두고 매달 monthlySaving만큼 저축하려면 필요한 세후 월 소득 (만원).
  // 소득을 입력하지 않았으면 null
  function incomeForSaving(finance, monthlySaving) {
    const income = toNumber(finance.monthlyIncome);
    return income > 0 ? income - Number(finance.monthlySaving) + Number(monthlySaving) : null;
  }

  // 세후 월 소득(만원)을 받으려면 필요한 세전 연봉 (만원, 10만 원 단위로 올림). estimateNetMonthlyIncome을 거꾸로 찾는다.
  // 세전 연봉 입력 범위의 최댓값(10억 원)으로도 안 되면 null. 0 이하면 0.
  function salaryForNetIncome(netMonthly) {
    const target = Number(netMonthly);
    if (!Number.isFinite(target)) return null;
    if (target <= 0) return 0;
    const max = FireData.financeLimits.annualSalary.max;
    if (estimateNetMonthlyIncome(max).net < target) return null;
    let low = 0;
    let high = max;
    while (high - low > 10) { // low로는 부족하고 high로는 충분하다
      const middle = Math.floor((low + high) / 2);
      if (estimateNetMonthlyIncome(middle).net >= target) high = middle;
      else low = middle;
    }
    return Math.ceil(high / 10) * 10;
  }

  // 매달 monthlySaving만큼 저축하면서 지금처럼 생활하려면 필요한 소득.
  // 지금 지출 = 세후 월 소득 − 월 저축액 (은퇴 전까지 그대로라고 봄). 세후 월 소득을 입력하지 않았으면 지금도 이 계획의 월평균 생활비만큼 쓴다고 본다.
  // 반환: { income: 필요한 세후 월 소득, spending: 지금 지출, basis: 'income'(입력한 소득 기준) | 'budget'(생활비 기준), salary: 필요한 세전 연봉 또는 null }
  function neededIncome(plan, monthlySaving) {
    const entered = toNumber(plan.finance.monthlyIncome);
    const basis = entered > 0 ? 'income' : 'budget';
    const spending = basis === 'income' ? entered - Number(plan.finance.monthlySaving) : monthlyCost(plan.budget);
    const income = spending + Number(monthlySaving);
    return { income, spending, basis, salary: salaryForNetIncome(income) };
  }

  // 내 정보 입력에서만 쓰는 추가 검사: 지금 저축이 세후 월 소득보다 클 수 없다.
  // (결과 화면의 '저축을 늘리면' 계산은 소득보다 큰 저축도 다루므로 validateFinance에는 넣지 않는다)
  function checkIncome(finance) {
    const errors = {};
    const income = toNumber(finance.monthlyIncome);
    if (Number.isFinite(income) && toNumber(finance.monthlySaving) > income) {
      const labels = FireData.financeLimits;
      errors.monthlySaving = withJosa(labels.monthlySaving.label, '은', '는') + ' ' + labels.monthlyIncome.label + '보다 클 수 없습니다.';
    }
    return { ok: Object.keys(errors).length === 0, errors };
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
    bigExpenseAgeRange,
    loanMonthly,
    validateBigExpense,
    simulate,
    findEarliestRetireAge,
    findRequiredSaving,
    findAffordableEssential,
    estimateNetMonthlyIncome,
    salaryForNetIncome,
    neededIncome,
    savingRate,
    incomeForSaving,
    checkIncome,
    formatMoney
  };
})();
