'use strict';

// 홈 페이지 — 담당: 이도훈(팀장)
// 생활 유형 카드와 생활비 슬라이더. 고른 값은 FireStore에 저장되어 다음 페이지로 이어집니다.

const fields = ['essential', 'hobby', 'travel'];
const numberFormat = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 });

function readBudget() {
  const budget = {};
  fields.forEach((name) => { budget[name] = Number(document.getElementById(name).value); });
  return budget;
}

// budget을 화면에 표시한다. save가 true일 때만 저장한다.
// (활동 고르기에서 정한 금액이 슬라이더 눈금과 달라도, 페이지를 열기만 해서는 덮어쓰지 않도록)
function showBudget(budget, save) {
  fields.forEach((name) => {
    const input = document.getElementById(name);
    const text = numberFormat.format(budget[name]) + '만 원';
    document.getElementById(name + '-value').textContent = text;
    input.style.setProperty('--progress', ((Number(input.value) - Number(input.min)) / (Number(input.max) - Number(input.min)) * 100) + '%');
    input.setAttribute('aria-valuetext', text);
  });
  const annual = FireCalc.annualCost(budget);
  document.getElementById('monthly-total').textContent = numberFormat.format(annual / 12);
  document.getElementById('annual-total').textContent = numberFormat.format(annual) + '만 원';
  if (save) FireStore.updateDraft({ budget });
}

function onSliderInput() {
  showBudget(readBudget(), true);
}

function showLifestyle(key) {
  const selection = FireData.lifestyles[key];
  document.querySelectorAll('[data-life]').forEach((item) => {
    const selected = item.dataset.life === key;
    item.classList.toggle('selected', selected);
    item.setAttribute('aria-pressed', String(selected));
  });
  document.getElementById('selected-life-name').textContent = selection.name;
  document.getElementById('selection-hint').textContent = '‘' + selection.name + '’의 예시 예산을 선택했어요. 아래에서 내 생활에 맞게 바꿔보세요.';
}

document.querySelectorAll('[data-life]').forEach((card) => {
  card.addEventListener('click', () => {
    const key = card.dataset.life;
    const selection = FireData.lifestyles[key];
    fields.forEach((name) => { document.getElementById(name).value = selection[name]; });
    showLifestyle(key);
    FireStore.updateDraft({ lifestyle: key });
    onSliderInput();
  });
});
fields.forEach((name) => document.getElementById(name).addEventListener('input', onSliderInput));

// 처음 열 때: 전에 고른 생활과 생활비가 있으면 그대로 보여준다(저장은 하지 않음).
const draft = FireStore.getDraft();
fields.forEach((name) => { document.getElementById(name).value = draft.budget[name]; });
showLifestyle(draft.lifestyle);
showBudget(draft.budget, false);
