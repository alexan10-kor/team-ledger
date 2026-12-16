// The demo's starting data: a fictional four-person-sized app team (three roles) building a reading-club app.
// Everything is invented: product, people (roles only), numbers. Dates are set relative to the day a visitor
// first opens the demo, so "past due" and "next meeting" always mean the same thing.
// examples/store.json in the repository is this data on a fixed day (test/parity.mjs keeps them equal).

import { addDays } from './ledger.js';

export const SEED_VERSION = 1;
export const PRODUCT = { en: 'Fernway (fictional reading-club app)', ko: 'Fernway(지어낸 독서 모임 앱)' };
export const SNAPSHOT_DAY = '2026-03-02';    // the day examples/store.json was taken

const L = (en, ko) => ({ en, ko });

export function seed(today) {
  const d = n => addDays(today, n);
  const weeks = vals => vals.map((value, i) => ({ week: d(-7 * (vals.length - 1 - i)), value }));
  return {
    version: SEED_VERSION,
    today,
    tags: ['B-13-submitted', 'B-14-submitted'],
    decisions: [
      { id: 'D-0003', title: L('A reading streak resets after 2 missed days', '독서 연속 기록은 2일 빠지면 끊긴다'), status: 'superseded', superseded_by: 'D-0009', by: 'product', date: d(-30) },
      { id: 'D-0009', title: L('A reading streak resets after 3 missed days', '독서 연속 기록은 3일 빠지면 끊긴다'), status: 'active', by: 'product', date: d(-8), replaces: 'D-0003' },
      { id: 'D-0010', title: L('Club invites work by link only, no contact upload', '모임 초대는 링크로만 하고 연락처는 받지 않는다'), status: 'active', by: 'product', date: d(-15) },
    ],
    builds: [
      { id: 'B-12', commit: 'e41f09c', state: 'old', version: '1.2.0', beta: d(-40), store: d(-33) },
      { id: 'B-13', commit: 'tag:B-12-submitted', state: 'current', version: '1.3.0', beta: d(-19), store: d(-12) },
      { id: 'B-14', commit: '', state: 'next', version: '1.4.0', beta: d(-1), store: null },
    ],
    specs: [
      { id: 'S-0048', title: L('Club invite link', '모임 초대 링크'), kind: 'app', stage: 'shipped', build: 'B-13', order: 1 },
      { id: 'S-0050', title: L('Daily reading reminder', '매일 독서 알림'), kind: 'app', stage: 'shipped', build: 'B-13', order: 2 },
      { id: 'S-0051', title: L('Reading streak', '독서 연속 기록'), kind: 'app', stage: 'in progress', build: 'B-14', order: 1 },
      { id: 'S-0052', title: L('Progress display: pages or minutes', '진행 표시: 쪽수 또는 시간'), kind: 'app', stage: 'draft', build: null, order: 9 },
      { id: 'S-0053', title: L('Club notes', '모임 메모'), kind: 'app', stage: 'in progress', build: 'B-14', order: 2 },
      { id: 'S-0054', title: L('Nightly cleanup of expired push tokens', '만료된 푸시 토큰 매일 밤 정리'), kind: 'server', stage: 'in progress', build: null, order: 1 },
      { id: 'S-0055', title: L('Book search by ISBN', 'ISBN으로 책 찾기'), kind: 'app', stage: 'in progress', build: null, order: 5 },
      { id: 'S-0056', title: L('Store page refresh', '스토어 페이지 새 단장'), kind: 'app', stage: 'beta', build: 'B-14', order: 3 },
    ],
    issues: [
      {
        id: 'I-0011', title: L('Dark mode in the first version?', '첫 버전에 다크 모드를 넣을까?'), note: L('Every screen would need a second check before release.', '배포 전에 모든 화면을 한 번 더 확인해야 한다.'),
        deciders: ['product', 'design'], options: [], conclusion: L('Not in 1.x', '1.x에서는 안 함'), state: 'hold', based_on: null, specs: [], created: d(-26),
        history: [{ date: d(-20), state: 'tentative', text: L('Not in 1.x', '1.x에서는 안 함'), why: L('Two themes double the design review.', '테마가 둘이면 디자인 검토가 두 배다.'), by: 'design' }],
      },
      {
        id: 'I-0012', title: L('How many missed days before a streak resets?', '며칠 빠지면 연속 기록이 끊길까?'), note: L('Readers on holiday lose long streaks.', '휴가 간 사람은 긴 기록을 잃는다.'),
        deciders: ['product', 'engineering'], options: [], conclusion: L('Reset after 2 missed days', '2일 빠지면 끊김'), state: 'confirmed', based_on: 'D-0003', specs: ['S-0051'], created: d(-28),
        history: [
          { date: d(-25), state: 'tentative', text: L('Reset after 2 missed days', '2일 빠지면 끊김'), why: '', by: 'engineering' },
          { date: d(-21), state: 'confirmed', text: L('Reset after 2 missed days', '2일 빠지면 끊김'), why: L('Follows D-0003.', 'D-0003을 따른다.'), by: 'product' },
        ],
      },
      {
        id: 'I-0014', title: L('Who can see club notes?', '모임 메모는 누구에게 보일까?'), note: L('Some notes quote whole pages of a book.', '책 한 쪽을 통째로 옮겨 적은 메모가 있다.'),
        deciders: ['product', 'design'], options: [L('Club members only', '모임 회원만'), L('Anyone with the link', '링크가 있는 사람 누구나'), L('Only the writer', '쓴 사람만')],
        conclusion: L('Club members only', '모임 회원만'), state: 'tentative', based_on: null, specs: ['S-0053'], created: d(-6),
        history: [{ date: d(-3), state: 'tentative', text: L('Club members only', '모임 회원만'), why: L('Matches how invites work (D-0010).', '초대 방식(D-0010)과 맞는다.'), by: 'design' }],
      },
      {
        id: 'I-0015', title: L('Show progress as pages or minutes?', '진행을 쪽수로 보일까, 시간으로 보일까?'), note: L('E-books report a position, not a page number.', '전자책은 쪽 번호 대신 위치만 알려 준다.'),
        deciders: ['product', 'engineering'], options: [L('Pages', '쪽수'), L('Minutes', '시간'), L('Both', '둘 다')],
        conclusion: '', state: null, based_on: null, specs: ['S-0052'], created: d(-4), history: [],
      },
      {
        id: 'I-0016', title: L('Reminder time: fixed at 8 pm, or set by each reader?', '알림 시각: 저녁 8시로 고정할까, 사람마다 정하게 할까?'), note: '',
        deciders: ['product'], options: [], conclusion: L('Set by each reader', '사람마다 정함'), state: 'tentative', based_on: null, specs: ['S-0050'], created: d(-18),
        history: [{ date: d(-16), state: 'tentative', text: L('Set by each reader', '사람마다 정함'), why: L('Night-shift readers asked for it.', '야간 근무하는 사람들이 요청했다.'), by: 'engineering' }],
      },
      {
        id: 'I-0017', title: L('Free plan: how many clubs can one reader join?', '무료 요금제에서 한 사람이 들 수 있는 모임은 몇 개?'), note: L('No paid plan yet; the limit only sets expectations.', '아직 유료 요금제는 없다. 한도는 기대치만 정한다.'),
        deciders: ['product'], options: [L('1', '1개'), L('3', '3개'), L('No limit', '제한 없음')], conclusion: '', state: null, based_on: null, specs: [], created: d(-2), history: [],
      },
    ],
    tasks: [
      { id: 'T-0131', title: L('Invite link analytics event', '초대 링크 분석 이벤트'), owner: 'engineering', status: 'open', due: d(-3), spec: 'S-0048', waits: [], subtasks: [], created: d(-14), ended: null },
      { id: 'T-0140', title: L('Streak counter and reset logic', '연속 기록 계산과 초기화'), owner: 'engineering', status: 'done', due: d(-5), spec: 'S-0051', waits: [], subtasks: [{ text: L('Count days in the reader\'s time zone', '읽는 사람의 시간대로 날짜 세기'), done: true }, { text: L('Reset rule', '끊기는 규칙'), done: true }], created: d(-20), ended: d(-4) },
      { id: 'T-0141', title: L('Streak flame illustration', '연속 기록 불꽃 그림'), owner: 'design', status: 'done', due: d(-4), spec: 'S-0051', waits: [], subtasks: [], created: d(-20), ended: d(-2) },
      { id: 'T-0150', title: L('Club notes editor layout', '모임 메모 편집 화면'), owner: 'design', status: 'open', due: d(1), spec: 'S-0053', waits: [], subtasks: [{ text: L('Empty state', '빈 상태'), done: true }, { text: L('Long note', '긴 메모'), done: false }, { text: L('Keyboard open', '키보드가 열린 상태'), done: false }], created: d(-9), ended: null },
      { id: 'T-0151', title: L('Club notes sync API', '모임 메모 동기화 API'), owner: 'engineering', status: 'open', due: d(6), spec: 'S-0053', waits: [{ type: 'issue', ref: 'I-0014' }], subtasks: [], created: d(-9), ended: null },
      { id: 'T-0152', title: L('Club notes empty-state copy', '모임 메모 빈 화면 문구'), owner: 'product', status: 'open', due: d(2), spec: 'S-0053', waits: [{ type: 'role', ref: 'design', text: L('Send the final editor layout', '편집 화면 최종안 보내기'), met: null }], subtasks: [], created: d(-7), ended: null },
      { id: 'T-0153', title: L('Privacy wording for club notes', '모임 메모 공개 범위 안내 문구'), owner: 'product', status: 'open', due: d(-1), spec: 'S-0053', waits: [], subtasks: [], created: d(-7), ended: null },
      { id: 'T-0160', title: L('Delete expired push tokens every night', '만료된 푸시 토큰 매일 밤 지우기'), owner: 'engineering', status: 'done', due: d(-6), spec: 'S-0054', waits: [], subtasks: [], created: d(-12), ended: d(-6) },
      { id: 'T-0161', title: L('Beta release notes for build 14', '빌드 14 베타 배포 안내'), owner: 'product', status: 'open', due: d(0), spec: null, waits: [], subtasks: [], created: d(-1), ended: null },
      { id: 'T-0162', title: L('Onboarding screenshots for the store page', '스토어 페이지용 첫 화면 캡처'), owner: 'design', status: 'open', due: null, spec: null, waits: [], subtasks: [], created: d(-3), ended: null },
      { id: 'T-0163', title: L('Crash when a club has no members left', '회원이 모두 나간 모임에서 앱이 멈춤'), owner: 'engineering', status: 'open', due: d(4), spec: null, waits: [], subtasks: [], created: d(-1), ended: null },
      { id: 'T-0164', title: L('Check the reminder opt-out rate', '알림을 끈 비율 확인'), owner: null, status: 'open', due: null, spec: null, waits: [], subtasks: [], created: d(-2), ended: null },
    ],
    logs: [
      { id: 'L-0001', target: 'S-0051', date: d(-8), by: 'product', kind: 'note', text: L('D-0009 replaces D-0003: a streak now survives 2 missed days and resets on the 3rd.', 'D-0009가 D-0003을 대신한다. 이제 2일까지는 빠져도 이어지고 3일째에 끊긴다.') },
      { id: 'L-0002', target: 'T-0140', date: d(-4), by: 'engineering', kind: 'note', text: L('Resets after 2 missed days, as in I-0012.', 'I-0012대로 2일 빠지면 끊기게 했다.') },
      { id: 'L-0003', target: 'T-0150', date: d(-1), by: 'design', kind: 'note', text: L('Second draft shared for review.', '두 번째 안을 검토용으로 올렸다.') },
    ],
    metrics: [
      { id: 'M-01', name: L('Weekly active readers', '주간 활성 독자'), unit: '', group: 'core', def: L('Readers who logged at least one reading session that week.', '그 주에 한 번 이상 독서를 기록한 사람.'), values: weeks([1180, 1215, 1260, 1302, 1288, 1340, 1395, 1431]) },
      { id: 'M-02', name: L('Clubs with 3+ active members', '활성 회원 3명 이상인 모임'), unit: '', group: 'core', def: L('Clubs where three or more members read that week.', '그 주에 세 명 이상이 읽은 모임.'), values: weeks([212, 220, 231, 229, 240, 252, 259, 266]) },
      { id: 'M-03', name: L('Day-7 retention', '7일 차 유지율'), unit: '%', group: 'core', def: L('New readers who read again on day 7.', '새로 온 사람 가운데 7일째에 다시 읽은 비율.'), values: weeks([31.0, 30.4, 32.1, 33.0, 32.6, 34.2, 33.8, 35.1]) },
      { id: 'M-04', name: L('Store page views', '스토어 페이지 조회'), unit: '', group: 'marketing', def: L('Weekly views of the store page.', '주간 스토어 페이지 조회 수.'), values: weeks([5400, 5210, 5630, 5980, 6120, 5890, 6400, 6710]) },
      { id: 'M-05', name: L('Installs per store page view', '스토어 조회 대비 설치'), unit: '%', group: 'marketing', def: L('Installs divided by store page views.', '설치 수를 스토어 조회 수로 나눈 값.'), values: weeks([28.1, 27.4, 29.0, 28.8, 30.2, 29.7, 31.0, 30.6]) },
    ],
    experiments: [
      { id: 'X-03', name: L('Reminder wording: friendly or plain?', '알림 문구: 다정하게, 담백하게?'), idea: L('A friendly line that names the club brings more readers back.', '모임 이름을 넣은 다정한 문구가 더 많은 사람을 돌아오게 한다.'), compare: L('A "Your club is on page 120. Catching up?" vs B "Time to read."', 'A 「모임은 120쪽까지 갔어요. 따라가 볼까요?」 vs B 「읽을 시간이에요.」'), choices: ['A', 'B', 'none'], metric: 'M-03', guesses: { product: 'A', design: 'A' }, start: d(-5) },
      { id: 'X-04', name: L('Streak on the home screen or the profile?', '연속 기록을 홈에 둘까, 프로필에 둘까?'), idea: L('Seeing the streak every day keeps it alive.', '매일 보면 기록을 지키려 한다.'), compare: L('Home vs profile', '홈 vs 프로필'), choices: ['home', 'profile', 'none'], metric: 'M-01', guesses: {}, start: null },
    ],
    hypotheses: [
      { id: 'H-02', title: L('Joining a club in week 1 keeps readers', '첫 주에 모임에 들면 오래 남는다'), statement: L('Readers who join a club in their first week are still reading on day 7 more often than others.', '첫 주에 모임에 든 사람은 다른 사람보다 7일째에도 읽고 있을 때가 많다.'), status: 'testing', conditions: [{ metric: 'M-03', op: '<', value: null, mean: L('Club joiners retain no better than others', '모임에 든 사람의 유지율이 다른 사람과 같다') }] },
      { id: 'H-03', title: L('Pages motivate more than minutes', '시간보다 쪽수가 더 의욕을 준다'), statement: L('Showing pages read makes readers open the app more often than showing minutes.', '읽은 쪽수를 보이면 시간을 보일 때보다 앱을 더 자주 연다.'), status: 'unverified', conditions: [] },
      { id: 'H-04', title: L('Streak reminders bring lapsed readers back', '연속 기록 알림이 쉬던 사람을 돌아오게 한다'), statement: L('A reminder that a streak is about to end brings back readers who skipped a day.', '기록이 곧 끊긴다는 알림은 하루 쉰 사람을 돌아오게 한다.'), status: 'testing', conditions: [{ metric: 'M-01', op: '<', value: 1300, mean: L('Weekly readers fall below 1,300', '주간 독자가 1,300명 아래로 떨어진다') }] },
    ],
    messages: [
      { id: 'C-0001', who: 'design', ai: false, at: `${d(-2)}T09:40`, text: L('Flame illustration exported in three sizes, in the build 14 folder.', '불꽃 그림을 세 가지 크기로 빌드 14 폴더에 넣었습니다.'), to: null, title: null, answered_by: null, reply_to: null },
      { id: 'C-0002', who: 'engineering', ai: true, at: `${d(-1)}T18:05`, text: L('Build 14 is uploaded to beta. Its release notes are still empty (T-0161).', '빌드 14를 베타로 올렸습니다. 배포 안내(T-0161)는 아직 비어 있습니다.'), to: null, title: null, answered_by: null, reply_to: null },
      { id: 'C-0003', who: 'engineering', ai: false, at: `${d(-1)}T18:20`, text: L('How long can a club note be? Sync slows down past a few thousand characters.', '모임 메모는 몇 자까지 받을까요? 몇천 자를 넘으면 동기화가 느려집니다.'), to: 'product', title: L('Max length of a club note', '모임 메모 최대 길이'), answered_by: null, reply_to: null },
      { id: 'C-0004', who: 'product', ai: false, at: `${d(0)}T09:10`, text: L('On small phones a 3-digit streak covers the flame. Can you check the size?', '작은 휴대폰에서 세 자리 기록 숫자가 불꽃을 가립니다. 크기를 봐 주실 수 있을까요?'), to: 'design', title: L('Flame size on small phones', '작은 휴대폰의 불꽃 크기'), answered_by: null, reply_to: null },
      { id: 'C-0005', who: 'product', ai: false, at: `${d(0)}T09:12`, text: L('Who can see club notes (I-0014) is on the next meeting\'s agenda.', '모임 메모 공개 범위(I-0014)를 다음 회의 안건에 넣었습니다.'), to: null, title: null, answered_by: null, reply_to: null },
      { id: 'C-0006', who: 'design', ai: false, at: `${d(0)}T10:02`, text: L('Editor layout draft is in review. Empty state is next.', '편집 화면 초안은 검토 중이고, 다음은 빈 화면입니다.'), to: null, title: null, answered_by: null, reply_to: null },
    ],
    meetings: [
      { id: 'W-07', date: d(-5), time: '15:00', issues: ['I-0012'], ended: true },
      { id: 'W-08', date: d(2), time: '15:00', issues: ['I-0014', 'I-0015'], ended: false },
    ],
    undo: [],
    acks: {},
  };
}
