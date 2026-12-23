# team-ledger 시연판

[English](README.md)

이 저장소의 기록과 「다시 볼 것」 목록을 실제 화면에서 보여 주는 한 화면 팀 대시보드입니다. 자료는 모두 지어냈습니다. 독서 모임 앱을 만드는 작은 앱 팀(기획 · 개발 · 디자인)이고, 사람은 역할로만 나오며 숫자도 모두 지어낸 값입니다.

화면 글은 영어와 한국어 두 가지입니다. 위쪽 버튼으로 바꾸거나 `/?lang=ko` · `/?lang=en`으로 엽니다.

올려 둔 사본: https://team-ledger-demo.alexandrite10.workers.dev

## 화면 구성

| 부분 | 볼 것 |
|---|---|
| 먼저 할 일 | 보는 사람 기준으로 최대 세 장, 한 장에 할 일을 최대 세 줄까지 보입니다: 나를 기다리는 질문, 내가 정할 회의 안건, 마감 지난 작업과 내 답을 기다리는 작업. 줄을 누르면 그 할 일이 열립니다 |
| 네 단계 | 안건 → 작업 → 배포 → 분석. 항목은 처음 맞는 묶음 하나에만 들어가고, 스펙은 열린 작업 · 미확정 안건 · 끝난 작업에 따라 단계를 옮겨 다닙니다 |
| 팀 대화 | 말과 질문. 역할을 골라 보낸 질문은 답이 올 때까지 목록에 남습니다. AI가 쓴 글은 따로 탭에 한 줄씩 보이고, 글 안의 항목 번호와 웹 주소는 누르면 열립니다. 같은 칸에서 작업이나 안건도 더합니다 |
| 파일 | 팀의 공유 폴더입니다. 폴더를 열고, 이미지와 PDF를 미리 보고, 새 탭에서 열거나 내려받습니다. 파일은 모두 지어낸 것이고 시연판에 함께 들어 있습니다. 실제 팀 대시보드는 서버가 드라이브 폴더에서 이 목록을 읽지만, 시연판은 드라이브에 연결하지 않습니다 |
| 다시 볼 것 | `examples/rules.py` · `tools/recheck.py`와 같은 규칙으로 계산한 목록입니다. 답이 하나인 빈 칸은 채우고 되돌릴 수 있고, 나머지는 까닭과 함께 사람에게 보이며 까닭을 적어 그대로 둘 수 있습니다 |
| 보는 사람 | 기획 · 개발 · 디자인을 바꿔 봅니다. 안건 확정과 스펙의 단계 · 빌드는 기획만 정합니다([docs/delegation-matrix.md](../docs/delegation-matrix.md)) |

해 볼 것: 「다시 볼 것」을 열어 빈 빌드 커밋을 채우고 되돌리기, 기획으로 안건 I-0014를 확정하고 작업 T-0151이 시작 가능으로 바뀌는 것 보기, 디자인으로 바꿔 기획의 질문에 답하기.

## 로컬에서 실행

Node.js 22 이상이 필요합니다(지금 wrangler가 요구합니다).

```bash
cd demo
npm install
npx wrangler dev
```

http://localhost:8787 을 엽니다. 로컬 자료는 `demo/.wrangler/`에만 남고 어디로도 보내지 않습니다.

## 배포

```bash
cd demo
npx wrangler login
npx wrangler deploy
```

Cloudflare 계정이 필요하고 무료 요금제로 됩니다(SQLite 저장소를 쓰는 Durable Object). Worker 이름은 `wrangler.jsonc`의 `team-ledger-demo`입니다.

## 만든 방식

| 부분 | 파일 |
|---|---|
| 처음 자료(영어 · 한국어 글, 방문한 날 기준 날짜) | `public/seed.js` |
| 묶음 · 개수 · 다시 볼 것 규칙 · 모든 동작. 화면 · Worker · 검사가 함께 쓰는 순수 함수 | `public/ledger.js` |
| 공유 폴더: 목록 · 창 · 지어낸 파일(PDF 글꼴은 SUIT) | `public/files.js`, `public/filewindow.js`, `public/files/` |
| 두 언어의 화면 글 | `public/i18n.js` |
| 화면: 원래 팀 대시보드와 같은 배치 · 시각 체계 | `public/index.html`, `public/app.js`, `public/app.css` |
| 아이콘: [Phosphor Icons](https://phosphoricons.com) 2.1.1 bold, MIT 라이선스(파일 안에 고지 유지) | `public/icons.js` |
| 글꼴: 애플 기기는 기본 글꼴, 그 밖에는 [SUIT](https://sun.fo/suit) 2.040, SIL Open Font License 1.1, WOFF2 두 파일로 나눔 | `public/fonts/`(라이선스: `SUIT-OFL.txt`) |
| Worker: 방문자마다 Durable Object 하나(쿠키 `space`), 3일 뒤 비우기, 처음 상태로 | `src/worker.js` |
| 시연판과 파이썬 도구가 같은 결과를 내는지 보는 검사 | `test/parity.mjs` |

- 방문자마다 따로 공간을 받아 서로 고친 내용이 보이지 않습니다. 3일 동안 쓰지 않은 공간은 비워지고, 「처음 상태로」를 누르면 언제든 처음 자료로 돌아갑니다.
- 실제 데이터베이스 · 드라이브 · 로그인 · 팀과 연결하지 않습니다.
- 코드는 저장소의 MIT 라이선스를 따릅니다. 글꼴은 SIL OFL 1.1, 아이콘 경로는 Phosphor Icons의 MIT 라이선스를 그대로 따릅니다.
- `examples/store.json`은 이 자료를 정해진 날에 찍은 것입니다. `node demo/test/parity.mjs`는 둘이 같은지, 시연판의 다시 볼 것 목록이 `tools/recheck.py`의 출력과 글자까지 같은지 확인하고, `python3 tools/close_out.py --all`이 이 검사를 함께 돌립니다. `public/seed.js`를 고치면 `node demo/test/parity.mjs --write`를 돌리고 `SEED_VERSION`을 올려 이미 열린 공간도 새 자료를 받게 합니다.
