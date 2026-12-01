'use strict';

/*
 * FIRE DAY 공통 예시 데이터 — 담당: 이도훈(팀장). 팀원은 수정하지 마세요.
 *
 * 모든 금액 단위는 '만원'입니다. 실제 생활비 조사 자료가 아닌 체험용 예시입니다.
 * 사용법: 다른 JS 파일에서 FireData.lifestyles, FireData.activities 처럼 읽기만 합니다.
 */
window.FireData = Object.freeze({
  // 홈에서 고르는 생활 유형. essential·hobby는 월, travel은 연 금액.
  lifestyles: {
    slow: { name: '느긋한 일상', essential: 160, hobby: 20, travel: 240 },
    explore: { name: '새로운 곳으로', essential: 160, hobby: 15, travel: 600 },
    create: { name: '좋아하는 일에 몰입', essential: 160, hobby: 50, travel: 120 }
  },

  // 활동 분류. 활동 고르기 페이지의 필터·묶음 표시에 사용합니다.
  categories: ['일상', '운동', '배움', '창작', '여행'],

  // 활동 목록.
  // costType: 'monthly'면 cost가 한 달 비용, 'yearly'면 1년 비용입니다.
  activities: [
    { id: 'walk', name: '아침 산책', category: '일상', icon: '🚶', costType: 'monthly', cost: 0, description: '동네 공원을 걷는 하루의 시작' },
    { id: 'cafe', name: '동네 카페', category: '일상', icon: '☕', costType: 'monthly', cost: 8, description: '단골 카페에서 보내는 오후' },
    { id: 'garden', name: '텃밭 가꾸기', category: '일상', icon: '🌱', costType: 'monthly', cost: 5, description: '주말농장에서 채소 기르기' },
    { id: 'volunteer', name: '봉사활동', category: '일상', icon: '🤝', costType: 'monthly', cost: 2, description: '지역 단체에서 나누는 시간' },
    { id: 'fitness', name: '헬스·필라테스', category: '운동', icon: '🏋️', costType: 'monthly', cost: 15, description: '주 3회 꾸준한 운동' },
    { id: 'hiking', name: '등산', category: '운동', icon: '⛰️', costType: 'monthly', cost: 6, description: '한 달에 두 번 가까운 산으로' },
    { id: 'golf', name: '골프', category: '운동', icon: '⛳', costType: 'monthly', cost: 40, description: '연습장과 한 달 한 번 라운딩' },
    { id: 'reading', name: '독서 모임', category: '배움', icon: '📚', costType: 'monthly', cost: 3, description: '한 달에 두 권, 함께 읽는 책' },
    { id: 'music', name: '악기 배우기', category: '배움', icon: '🎸', costType: 'monthly', cost: 20, description: '주 1회 레슨' },
    { id: 'class', name: '원데이 클래스', category: '배움', icon: '🧑‍🍳', costType: 'monthly', cost: 10, description: '요리·공예 등 한 달 한 번' },
    { id: 'drawing', name: '그림 그리기', category: '창작', icon: '🎨', costType: 'monthly', cost: 7, description: '화방 재료와 작은 화실' },
    { id: 'photo', name: '사진 찍기', category: '창작', icon: '📷', costType: 'monthly', cost: 5, description: '출사와 사진 인화' },
    { id: 'domestic_trip', name: '국내 여행', category: '여행', icon: '🚗', costType: 'yearly', cost: 240, description: '계절마다 2박 3일 여행' },
    { id: 'overseas_trip', name: '해외 여행', category: '여행', icon: '✈️', costType: 'yearly', cost: 400, description: '1년에 한 번 해외로' },
    { id: 'month_stay', name: '한 달 살기', category: '여행', icon: '🏡', costType: 'yearly', cost: 300, description: '낯선 동네에서 한 달 지내기' }
  ],

  // 재정 정보 기본값. plan 페이지의 입력칸 초깃값으로 씁니다. null은 빈칸.
  // 금액은 모두 '지금 돈의 가치' 기준이므로, 수익률도 물가 상승률을 뺀 실질 수익률을 씁니다.
  defaultFinance: {
    age: null,            // 현재 나이 (세)
    assets: null,         // 현재 자산 (만원). 바로 쓸 수 있는 돈만. 지금 사는 집처럼 팔지 않을 자산은 제외
    annualSalary: null,   // 세전 연봉 (만원). 선택 — 입력하면 세후 월 소득 칸에 예상 실수령액을 채움
    monthlyIncome: null,  // 세후 월 소득 (만원, 실수령액). 선택 — 입력하면 결과에 필요한 월 소득과 저축률을 보여줌
    monthlySaving: null,  // 월 저축액 (만원). 생활비·대출 납입 등을 빼고 저축할 수 있는 금액
    retireAge: null,      // 희망 은퇴 나이 (세)
    endAge: 90,           // 계획 종료 나이 (세). 이 나이까지 돈이 유지되는지 확인
    returnRate: 2,        // 예상 실질 수익률 (%, 물가 상승률을 뺀 값). 2는 2%. 예: 예금 이자 3% − 물가 2% = 1%
    pensionMonthly: null, // 국민연금 예상 월 수령액 (만원, 지금 돈 가치). 선택 — 비우면 0으로 계산
    pensionStartAge: 65   // 국민연금 받기 시작하는 나이 (세). 1969년 이후 출생자는 보통 65세
  },

  // 미리보기·테스트·시연용 예시 재정 정보. 결과 페이지의 '예시 값으로 미리보기' 버튼이 사용합니다.
  sampleFinance: { age: 30, assets: 3000, monthlyIncome: 300, monthlySaving: 100, retireAge: 55, endAge: 90, returnRate: 2, pensionMonthly: 80, pensionStartAge: 65 },

  // 입력 허용 범위. 화면의 min/max와 입력 검사에 같이 씁니다. optional: true면 비워도 됨, integer: true면 정수만.
  // label은 오류 문구에 들어가는 칸 이름으로, 내 정보 입력 화면의 입력칸 이름과 같게 둡니다.
  financeLimits: {
    age: { min: 15, max: 80, label: '현재 나이(만 나이)', unit: '세', integer: true },
    assets: { min: 0, max: 1000000, label: '현재 보유한 금융자산', unit: '만원' },
    annualSalary: { min: 0, max: 100000, label: '세전 연봉', unit: '만원', optional: true },
    monthlyIncome: { min: 0, max: 10000, label: '세후 월 소득', unit: '만원', optional: true },
    monthlySaving: { min: 0, max: 10000, label: '매달 저축 가능한 금액', unit: '만원' },
    retireAge: { min: 16, max: 100, label: '희망 은퇴 나이', unit: '세', integer: true },
    endAge: { min: 50, max: 110, label: '계획 종료 나이', unit: '세', integer: true },
    returnRate: { min: -5, max: 10, label: '물가를 반영한 예상 연 수익률', unit: '%' },
    pensionMonthly: { min: 0, max: 500, label: '국민연금 예상 월 수령액', unit: '만원', optional: true },
    pensionStartAge: { min: 60, max: 70, label: '국민연금 수령 시작 나이', unit: '세', optional: true, integer: true }
  },

  // 세전 연봉 → 세후 월 소득(예상 실수령액) 계산에 쓰는 2026년 근로자 부담 기준. 금액은 만원, 요율은 비율(0.0475 = 4.75%).
  // 본인 1명·비과세 수당 없음으로 단순 계산하는 체험용 기준이라 실제 급여명세서와 다를 수 있습니다.
  salaryRules: {
    pensionRate: 0.0475,                 // 국민연금
    pensionBase: { min: 41, max: 659 },  // 국민연금 기준소득월액 하한·상한 (2026년 7월부터)
    healthRate: 0.03595,                 // 건강보험
    longTermCareRate: 0.1314,            // 장기요양보험 = 건강보험료 × 13.14%
    employmentRate: 0.009,               // 고용보험 (실업급여)
    localTaxRate: 0.1,                   // 지방소득세 = 소득세 × 10%
    personalDeduction: 150,              // 기본공제 (본인 1명)
    // 종합소득세 세율: [과세표준 상한, 세율, 누진공제]
    taxBrackets: [[1400, 0.06, 0], [5000, 0.15, 126], [8800, 0.24, 576], [15000, 0.35, 1544],
      [30000, 0.38, 1994], [50000, 0.40, 2594], [100000, 0.42, 3594], [Infinity, 0.45, 6594]]
  },

  // 월 기본 생활비(주거·식비·교통) 슬라이더의 범위와 단위 (만원). 홈·결과 화면 input의 min/max/step과 같게 둡니다.
  budgetLimits: {
    essential: { min: 50, max: 400, step: 10 }
  },

  // 활동 고르기에서 사용자가 직접 추가하는 활동의 입력 허용 범위. 금액은 만원(월 또는 1년).
  customActivityLimits: {
    nameMaxLength: 20,
    maxCount: 10,
    cost: { monthly: { min: 0, max: 300 }, yearly: { min: 0, max: 3000 } }
  },

  // 내 정보 입력의 '큰 지출'에서 한 번에 추가하는 예시 항목. cost는 만원(지금 돈 가치, 집값·차값 전체)이며 체험용 예시 금액입니다.
  // afterYears: 현재 나이에서 몇 년 뒤를 처음 나이로 둘지. loan: 대출 { amount: 대출 금액(만원), rate: 연 금리(%), years: 상환 기간(년) }
  bigExpensePresets: [
    { id: 'wedding', name: '결혼', icon: '💍', cost: 3000, afterYears: 3 },
    { id: 'car', name: '자동차', icon: '🚙', cost: 3000, afterYears: 5 },
    { id: 'home', name: '내 집 마련', icon: '🏠', cost: 50000, afterYears: 10, loan: { amount: 30000, rate: 4, years: 30 } }
  ],

  // 큰 지출 입력 허용 범위. 나이는 현재 나이 ~ 계획 종료 나이 − 1세 (계산 중에 정함). 금액은 만원.
  // 대출 금액은 1만 원 ~ 그 지출의 금액, 금리는 연 %, 상환 기간은 년.
  bigExpenseLimits: {
    nameMaxLength: 20,
    maxCount: 10,
    cost: { min: 1, max: 1000000 },
    loanRate: { min: 0, max: 20 },
    loanYears: { min: 1, max: 50 }
  }
});
