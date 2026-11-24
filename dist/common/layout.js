'use strict';

/*
 * FIRE DAY 공통 헤더·푸터 — 담당: 이도훈(팀장). 팀원은 수정하지 마세요.
 *
 * 사용법 (각 페이지 index.html):
 *   <body data-page="activities">            ← 아래 PAGES의 id. 현재 메뉴가 강조됨
 *     <div id="site-header"></div>            ← 헤더가 들어갈 자리
 *     <main id="main"> ... </main>
 *     <div id="site-footer"></div>            ← 푸터가 들어갈 자리
 *   푸터에 출처를 넣으려면: <div id="site-footer" data-credit-text="..." data-credit-href="..."></div>
 */
(function () {
  const PAGES = [
    { id: 'home', label: '홈', path: 'home/index.html' },
    { id: 'activities', label: '활동 고르기', path: 'activities/index.html' },
    { id: 'plan', label: '내 정보 입력', path: 'plan/index.html' },
    { id: 'result', label: '결과 보기', path: 'result/index.html' },
    { id: 'compare', label: '계획 비교', path: 'compare/index.html' }
  ];

  // 이 스크립트(dist/common/layout.js) 위치를 기준으로 dist/ 경로를 찾는다. file://에서도 동작.
  const siteRoot = new URL('../', document.currentScript.src);
  const urlOf = (path) => new URL(path, siteRoot).href;

  const BRAND_ICON = '<svg class="brand-icon" viewBox="0 0 36 36" fill="none" aria-hidden="true"><circle cx="18" cy="18" r="7" fill="currentColor"/><path d="M18 2v5m0 22v5M2 18h5m22 0h5M6.7 6.7l3.5 3.5m15.6 15.6 3.5 3.5M6.7 29.3l3.5-3.5m15.6-15.6 3.5-3.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';

  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  function renderHeader(target, currentPage) {
    const links = PAGES.map((page) => {
      const current = page.id === currentPage ? ' aria-current="page"' : '';
      return '<a href="' + urlOf(page.path) + '"' + current + '>' + page.label + '</a>';
    }).join('');
    target.outerHTML =
      '<a class="skip-link" href="#main">본문으로 이동</a>' +
      '<header class="site-header"><div class="container header-inner">' +
      '<a class="brand" href="' + urlOf('home/index.html') + '" aria-label="FIRE DAY 홈">' + BRAND_ICON +
      '<span>FIRE DAY<span class="brand-period">.</span></span></a>' +
      '<nav aria-label="주 메뉴">' + links + '</nav>' +
      '<a class="button button-small button-dark header-cta" href="' + urlOf('activities/index.html') + '">내 계획 만들기</a>' +
      '</div></header>';
  }

  function renderFooter(target) {
    const creditText = target.dataset.creditText;
    const creditHref = target.dataset.creditHref;
    const credit = creditText
      ? '<a class="footer-credit" href="' + escapeHtml(creditHref || '#') + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(creditText) + '</a>'
      : '';
    target.outerHTML =
      '<footer class="container footer">' +
      '<a class="brand footer-brand" href="' + urlOf('home/index.html') + '">FIRE DAY<span class="brand-period">.</span></a>' +
      '<p>나답게 사는 하루를 준비합니다. 모든 금액은 체험용 예시이며 실제 투자 조언이 아닙니다.</p>' +
      credit +
      '<span>© 2026 FIRE DAY · 숭실대학교 웹프로그래밍 팀 프로젝트</span>' +
      '</footer>';
  }

  // 페이지에 아이콘이 없으면 공통 아이콘을 넣는다 (브라우저 탭에 보이는 작은 그림).
  if (!document.querySelector('link[rel="icon"]')) {
    const icon = document.createElement('link');
    icon.rel = 'icon';
    icon.type = 'image/svg+xml';
    icon.href = "data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%2064%2064'%3E%3Crect%20width='64'%20height='64'%20rx='18'%20fill='%23173f35'/%3E%3Ccircle%20cx='32'%20cy='32'%20r='13'%20fill='%23d9ee75'/%3E%3Cpath%20d='M32%209v5m0%2036v5M9%2032h5m36%200h5M16%2016l4%204m24%2024%204%204M16%2048l4-4m24-24%204-4'%20stroke='%23d9ee75'%20stroke-width='4'%20stroke-linecap='round'/%3E%3C/svg%3E";
    document.head.appendChild(icon);
  }

  const header = document.getElementById('site-header');
  const footer = document.getElementById('site-footer');
  if (header) renderHeader(header, document.body.dataset.page);
  if (footer) renderFooter(footer);
})();
