'use strict';

// All starting budgets are illustrative examples, in units of 10,000 KRW.
const lifestyles = {
  slow: { name: '느긋한 일상', essential: 160, hobby: 20, travel: 240 },
  explore: { name: '새로운 곳으로', essential: 160, hobby: 15, travel: 600 },
  create: { name: '좋아하는 일에 몰입', essential: 160, hobby: 50, travel: 120 }
};
const fields = ['essential', 'hobby', 'travel'];
const numberFormat = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 });

function updateBudget() {
  const values = {};
  fields.forEach((name) => {
    const input = document.getElementById(name);
    values[name] = Number(input.value);
    document.getElementById(name + '-value').textContent = numberFormat.format(values[name]) + '만 원';
    input.style.setProperty('--progress', ((values[name] - Number(input.min)) / (Number(input.max) - Number(input.min)) * 100) + '%');
    input.setAttribute('aria-valuetext', numberFormat.format(values[name]) + '만 원');
  });
  const annualBudget = (values.essential + values.hobby) * 12 + values.travel;
  document.getElementById('monthly-total').textContent = numberFormat.format(annualBudget / 12);
  document.getElementById('annual-total').textContent = numberFormat.format(annualBudget) + '만 원';
}

document.querySelectorAll('[data-life]').forEach((card) => {
  card.addEventListener('click', () => {
    const selection = lifestyles[card.dataset.life];
    document.querySelectorAll('[data-life]').forEach((item) => {
      const selected = item === card;
      item.classList.toggle('selected', selected);
      item.setAttribute('aria-pressed', String(selected));
    });
    fields.forEach((name) => { document.getElementById(name).value = selection[name]; });
    document.getElementById('selected-life-name').textContent = selection.name;
    document.getElementById('selection-hint').textContent = '‘' + selection.name + '’의 예시 예산을 선택했어요. 아래에서 내 생활에 맞게 바꿔보세요.';
    updateBudget();
  });
});
fields.forEach((name) => document.getElementById(name).addEventListener('input', updateBudget));
updateBudget();
