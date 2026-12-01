# FIRE DAY — 나는 파이어족이 될 수 있는가?

숭실대학교 AI소프트웨어학부 웹프로그래밍 8팀 프로젝트입니다.
은퇴 후 원하는 생활과 활동을 고르면, 그 생활에 드는 비용과 은퇴 가능 시점을 계산해 보여 주는 웹서비스입니다.

**사이트: <https://dofujj5-dot.github.io/fire-day/>**

## 주요 기능

| 페이지 | 기능 |
|---|---|
| 홈 | 생활 유형 3가지 선택, 슬라이더로 한 달 생활비 미리보기 |
| 활동 고르기 | 활동 15개 선택·분류 필터, 목록에 없는 활동 직접 추가, 월평균 생활비 계산 |
| 내 정보 입력 | 나이·자산·소득(세전 연봉 또는 세후 월 소득)·월 저축액·은퇴 나이·계획 종료 나이·수익률·국민연금 입력과 입력 검사. 연봉을 넣으면 예상 실수령액 자동 계산. 결혼·자동차·내 집 마련 같은 큰 지출과 대출(월 상환액 계산) 입력 |
| 결과 보기 | 자산 유지 여부, 이 생활에 필요한 월 저축·세후 월 소득·세전 연봉, 나이별 자산 그래프, 유지하려면 바꿀 값(은퇴 나이·월 저축·생활비), 큰 지출을 넣기 전과 넣은 뒤 비교, 수익률이 낮을 때 비교, 중간 점검표, 인쇄·PDF 저장 |
| 계획 비교 | 저장한 계획 2개를 나란히 비교, 앞서는 항목 표시, 계획별 추천 |

## 팀원

| 이름 | 맡은 부분 |
|---|---|
| 이도훈 (팀장) | 홈, 결과 보기, 공통 기능(디자인·계산·저장) |
| 이동연 | 활동 고르기 |
| 이상민 | 내 정보 입력 |
| 이승훈 | 계획 비교 |

주제·기능 기획, 화면 설계, 전체 흐름 테스트는 네 명이 함께 했습니다.

## 폴더 구조

```
dist/                    ← 웹사이트 소스 (빌드 과정 없음)
├── index.html           시작 주소 → home으로 이동
├── common/              공통  base.css · layout.js · data.js · calc.js · store.js · fonts/
├── home/                홈
├── activities/          활동 고르기
├── plan/                내 정보 입력
├── result/              결과 보기
└── compare/             계획 비교
tests/                   계산 함수 테스트
```

페이지 폴더마다 `index.html` + `<폴더이름>.css` + `<폴더이름>.js`가 있습니다. 자세한 구조와 페이지 사이 데이터 흐름은 [STRUCTURE.md](STRUCTURE.md), 공통 함수 설명은 [dist/common/README.md](dist/common/README.md), 역할과 일정은 [TEAM.md](TEAM.md)에 있습니다.

## 실행하기

페이지 사이에 데이터가 전달되도록 **로컬 서버로 여는 것을 권장**합니다. 둘 중 하나를 쓰세요.

- **VS Code Live Server**: 확장 설치 → `dist/index.html` 우클릭 → "Open with Live Server"
- **Python**: 레포 폴더에서 아래 명령 실행 후 <http://127.0.0.1:5500> 접속, 종료는 `Ctrl+C`

  ```bash
  python3 -m http.server 5500 --bind 127.0.0.1 --directory dist     # Mac / Linux
  py -m http.server 5500 --bind 127.0.0.1 --directory dist          # Windows
  ```

`dist/index.html`을 더블클릭해도 화면은 보이지만, 브라우저에 따라 페이지 사이 저장이 동작하지 않을 수 있습니다.
저장 데이터는 브라우저(localStorage)에만 있습니다. 처음부터 다시 하려면 개발자 도구 Console에서 `FireStore.resetDraft()`.

## 테스트

계산 함수를 손계산 예시와 무작위 계획으로 검사합니다. Node.js만 있으면 됩니다.

```bash
node tests/calc.test.js
node tests/calc-cases.test.js
```

## 출처

사진: Quang Nguyen Vinh / Pexels — <https://www.pexels.com/photo/chairs-on-terrace-by-lake-19473921/> (<https://www.pexels.com/license/>)

글꼴: Pretendard / SIL Open Font License 1.1 — <https://github.com/orioncactus/pretendard>. 배포 시 `dist/common/fonts/Pretendard-LICENSE.txt`를 함께 유지합니다.

모든 금액은 체험용 예시이며 실제 생활비 조사 자료나 투자 조언이 아닙니다.
