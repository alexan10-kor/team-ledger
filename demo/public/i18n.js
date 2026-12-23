// Screen text in English and Korean. Keys are the same in both (test/parity.mjs checks it).
// A value is a string with {name} slots, or a function of the params when grammar depends on a number.

import { txt } from './ledger.js';

const s = n => (n === 1 ? '' : 's');

export const STR = {
  en: {
    langName: 'English', title: 'Team ledger demo',
    setDue: 'Set due', assign: 'Assign', linkedIssues: 'Linked issues', startsAfter: 'Tasks that start once this is confirmed', editDecision: 'Change decision', related: 'Linked specs · tasks', beta: 'beta', changeStage: 'Change stage', values: 'Weekly values',
    askHint: 'Question for {who}', received: 'for you', sentShort: 'asked', answerPh: 'Write an answer', addTask: 'Add a task', addIssue: 'Add an issue', addIssueMeet: 'New issue for the {date} meeting', msgPh: 'Message · @name to ask', taskPh: 'What is the task', issuePh: 'What needs deciding', taskTag: 'New task', issueTag: 'New issue',
    prevDecision: 'Earlier decision', candidate: 'Option', ownOptionPh: 'Another option', optionPh: 'Write an option', decidedText: 'Decided', decisionOptions: 'Options', addOption: 'Add an option',
    banner: 'Demo with invented data: a fictional app team. Your changes stay in your own private copy and are cleared after 3 days without use.',
    reset: 'Reset', resetConfirm: 'Put everything back to the starting data?', resetDone: 'Back to the starting data',
    viewingAs: 'Viewing as', product: 'Product', engineering: 'Engineering', design: 'Design',
    storeBuild: 'App Store', nextBuild: 'Next', meetingTop: 'Meeting', inProgress: 'In progress', none: 'None', notSet: 'Not set', build: 'Build {b}',
    searchPh: 'Search tasks, issues, specs', results: 'Search results', noResults: 'No results', empty: 'Nothing here',
    issues: 'Issues', tasks: 'Tasks', release: 'Release', analysis: 'Analysis',
    firstThings: 'First things', nothingNow: 'Nothing to handle right now',
    fQuestions: p => `Answer ${p.n} question${s(p.n)} from ${p.who}`, fMeeting: p => `Decide ${p.n} issue${s(p.n)} at the next meeting`, fToMe: p => `${p.n} task${s(p.n)} waiting for your reply`,
    fLate: p => `${p.n} past-due task${s(p.n)}`, fSoon: p => `Finish ${p.n} task${s(p.n)} before the meeting`, fNow: p => `${p.n} task${s(p.n)} ready to start`,
    aAnswer: 'Answer', seeAll: 'See all', askedOn: 'asked {date}', dueOn: 'due {date}',
    gMeetToday: "Today's meeting", gMeet: 'Meeting {date}', gMeetNone: 'Meeting issues', gSpecDraft: 'Specs not agreed yet', gShippedOpen: 'Shipped, not confirmed',
    gNoMeet: 'No meeting set', gHold: 'On hold', gToMe: 'Needs your reply', gLate: 'Past due', gSoon: 'Due before the meeting', gDue: 'Has a due date',
    gNow: 'Ready to start', gWait: 'Waiting', gBare: 'Specs without tasks', gNoOwner: 'No owner', gBuild: 'Build {b}', gServer: 'Not on the server yet', gNoBuild: 'No build',
    gCore: 'Core metrics', gMarketing: 'Marketing', gExpRun: 'Experiments running', gExpWait: 'Experiments not started', gHypRaw: 'Hypotheses not verified',
    gHypNoValue: 'Threshold not set', gHypTesting: 'Testing',
    pConfirmed: 'Confirmed', pTentative: 'Tentative', pHold: 'On hold', pUndecided: 'Undecided', pDue: 'Due {date} · {dday}', pYourReply: 'Needs your reply',
    today: 'today', inDays: p => `in ${p.n} day${s(p.n)}`, daysLate: p => `${p.n} day${s(p.n)} late`,
    needsLook: 'Needs a look', needsLookSub: 'Computed from the record each time it is shown. An item disappears when its cause is fixed; nobody closes it by hand.',
    autoTitle: 'Filled automatically', autoSub: 'One right answer, cheap to undo: the rule fills blank fields only, and every change goes to an undo log.',
    applyN: p => `Fill ${p.n} blank${s(p.n)}`, noFixes: 'Nothing to fill.', undoLog: 'Undo log', undo: 'Undo', undone: 'Undone', skipped: 'Changed since; left for a person',
    personTitle: 'For a person', personSub: 'Needs judgment, or is costly to undo: the rules only list it and say why. They never change these fields.',
    open: 'Open', leave: 'Leave as is…', reasonPh: 'Why it stays as it is (5+ characters)', save: 'Save', cancel: 'Cancel',
    acked: 'Left as is', ackedNote: 'Comes back if its value changes.', restore: 'Show again', allClear: 'Nothing needs a look.',
    cellHuman: 'Only a person sets this field', cellCostly: 'Already has a value: flagged, not overwritten', cellJudgment: 'Needs judgment',
    oneAnswer: 'One right answer', judgment: 'Needs judgment', cheap: 'Cheap to undo', costly: 'Costly to undo',
    m11: 'Rule fills blanks, logs for undo', m12: 'Rule fills only blanks; a different value is flagged', m21: 'AI proposes, kept apart from the record', m22: 'A person decides; rules list what needs a look',
    rulesFrom: 'Same rules as examples/rules.py and tools/recheck.py in this repository.',
    overdue: "{id} '{title}' was due {due}", shippedOpen: "{id} '{title}' is still {status} but {spec} has shipped: close it or move it",
    replaced: "{id} concludes '{conclusion}' from {d}, which {by} replaced", humanOnly: "{where} is for a person to set; suggested '{value}' ({why})",
    conflict: "{where} is '{now}', rule expects '{value}' ({why})", missing: '{where}: record not found',
    question: 'Question', deciders: 'Decided by', options: 'Options', history: 'Decision history', basedOn: 'Based on', replaces: 'Replaces', replacedBy: 'replaced by {id}',
    conclusionPh: 'Write a conclusion', whyPh: 'Why (optional)', markTentative: 'Save as tentative', confirm: 'Confirm', onlyProduct: 'Only Product confirms an issue or changes a confirmed one.',
    holdBtn: 'Put on hold', unhold: 'Resume', linkedSpecs: 'Specs', linkedTasks: 'Tasks', addIssuePh: 'Add an issue to the next meeting',
    owner: 'Owner', dueLabel: 'Due', status: 'Status', st_open: 'To do', st_done: 'Done', st_dropped: "Won't do", markDone: 'Mark done', drop: "Won't do", reopen: 'Reopen',
    waitsOn: 'Starts when', waitIssue: 'Issue {id} is confirmed', waitTask: 'Task {id} is done', waitRole: '{who}: {text}', markMet: 'Mark as done', met: 'Done',
    subtasks: 'Checklist', log: 'Log', logPh: 'Add what you did or checked', spec: 'Spec', noOwner: 'No owner', noSpec: 'No spec', clear: 'Clear',
    stage: 'Stage', 'sg_draft': 'Draft', 'sg_in progress': 'In progress', 'sg_ready to ship': 'Ready to ship', 'sg_beta': 'Beta', 'sg_shipped': 'Shipped',
    releaseIn: 'Release', kind_app: 'App', kind_server: 'Server', tasksDone: p => `${p.n} task${s(p.n)} done`, openTasks: p => `${p.n} open task${s(p.n)}`,
    humanOnlyHint: 'A person sets this. The rules never change it.', onlyProductStage: 'Only Product sets the stage and release.',
    latest: 'Latest', vsPrev: 'vs. previous week', definition: 'Definition', noChange: 'No change', last8: 'Last 8 weeks',
    compare: 'Compare', idea: 'Idea', guesses: 'Guesses', yourGuess: 'Your guess', started: 'Started {date}', notStarted: 'Not started', metric: 'Metric',
    ch_A: 'A', ch_B: 'B', ch_none: 'No difference', ch_home: 'Home', ch_profile: 'Profile', noGuess: 'No guess yet',
    statement: 'Statement', rejectIf: 'Rejected if', thresholdNotSet: 'threshold not set', hs_unverified: 'Not verified', hs_testing: 'Testing',
    ds_active: 'Active', ds_superseded: 'Replaced',
    close: 'Close', back: 'Back', copyLink: 'Link',
    teamChat: 'Team chat', tabChat: 'Chat', tabAI: 'AI posts', files: 'Files', folderPath: 'Folder path', back: 'Back', noFile: 'No file selected', noPreview: 'This file has no preview', openTab: 'Open in new tab', download: 'Download', qForYou: 'Questions for you', qYouAsked: 'Questions you asked', viaAI: 'via AI', reply: 'Reply', answered: 'Answered',
    composePh: 'Write to the team. Pick a person to make it a question.', to: 'To', everyone: 'Everyone', send: 'Send', asMessage: 'Message', asTask: 'Task', asIssue: 'Issue',
    replyingTo: 'Replying to: {t}', taskFor: 'Owner', hideChat: 'Hide chat', showChat: 'Team chat',
    e_onlyDecider: 'Only Product can do this.', e_notYours: 'Only the person it waits for can mark this.', e_empty: 'Write something first.', e_ackReason: 'Give a reason of 5 characters or more.',
    e_nothing: 'Nothing to do.', e_full: 'This demo space is full. Reset to start over.', e_bad: 'That change is not allowed.', e_network: 'Could not reach the demo server.', e_unknownAction: 'Unknown action.', e_unknownRole: 'Unknown role.',
    saved: 'Saved', appliedN: p => `Filled ${p.n}. The undo log has it.`, undoneN: 'Undid {done} of {of}', sent: 'Sent', added: 'Added {id}',
    why_release: 'release tag exists', why_alltasks: 'all tasks done',
    demoFoot: 'This page is a demo of team-ledger. Data is invented; no real team, product or customer is shown.',
  },
  ko: {
    langName: '한국어', title: '팀 장부 시연판',
    setDue: '마감 지정', assign: '담당 지정', linkedIssues: '연결된 안건', startsAfter: '확정하면 시작할 작업', editDecision: '결정 수정', related: '연결된 스펙 · 작업', beta: '베타', changeStage: '단계 변경', values: '주별 값',
    askHint: '{who}에게 질문', received: '받음', sentShort: '보냄', answerPh: '답변 입력', addTask: '작업 등록', addIssue: '안건 등록', addIssueMeet: '{date} 회의 안건 추가', msgPh: '메시지 입력 · @이름으로 질문', taskPh: '작업 내용 입력', issuePh: '안건 입력', taskTag: '작업 등록', issueTag: '안건 등록',
    prevDecision: '이전 결정', candidate: '후보', ownOptionPh: '다른 결정안 입력', optionPh: '결정안 입력', decidedText: '확정한 내용', decisionOptions: '결정안', addOption: '결정안 등록',
    banner: '지어낸 앱 팀의 자료로 만든 시연판입니다. 고친 내용은 이 브라우저 전용 공간에만 남고, 3일 동안 쓰지 않으면 지워집니다.',
    reset: '처음 상태로', resetConfirm: '모든 내용을 처음 자료로 되돌릴까요?', resetDone: '처음 자료로 돌아왔습니다',
    viewingAs: '보는 사람', product: '기획', engineering: '개발', design: '디자인',
    storeBuild: 'App Store', nextBuild: '다음', meetingTop: '회의', inProgress: '진행 중', none: '없음', notSet: '미정', build: '빌드 {b}',
    searchPh: '작업 · 안건 · 스펙 검색', results: '검색 결과', noResults: '검색 결과 없음', empty: '항목 없음',
    issues: '안건', tasks: '작업', release: '배포', analysis: '분석',
    firstThings: '먼저 할 일', nothingNow: '지금 처리할 일이 없습니다',
    fQuestions: p => `${p.who}의 질문 ${p.n}개에 답변`, fMeeting: p => `다음 회의에서 결정할 안건 ${p.n}개`, fToMe: p => `내 답변을 기다리는 작업 ${p.n}개`,
    fLate: p => `마감 지난 작업 ${p.n}개`, fSoon: p => `회의 전까지 끝낼 작업 ${p.n}개`, fNow: p => `바로 시작할 수 있는 작업 ${p.n}개`,
    aAnswer: '답변하기', seeAll: '전체 보기', askedOn: '{date} 질문', dueOn: '마감 {date}',
    gMeetToday: '오늘 회의 안건', gMeet: '{date} 회의 안건', gMeetNone: '회의 안건', gSpecDraft: '합의 전 스펙', gShippedOpen: '배포 후 미확정',
    gNoMeet: '회의 미지정', gHold: '보류', gToMe: '내 답변 필요', gLate: '마감 지남', gSoon: '회의 전 마감', gDue: '마감 지정됨',
    gNow: '시작 가능', gWait: '대기 중', gBare: '작업 미등록 스펙', gNoOwner: '담당 미지정', gBuild: '빌드 {b}', gServer: '서버 반영 전', gNoBuild: '빌드 미지정',
    gCore: '핵심 지표', gMarketing: '마케팅', gExpRun: '반응 수집 중인 실험', gExpWait: '시작 전 실험', gHypRaw: '검증 전 가설',
    gHypNoValue: '기준값 미정', gHypTesting: '검증 중',
    pConfirmed: '확정', pTentative: '잠정 결정', pHold: '보류', pUndecided: '미정', pDue: '마감 {date} · {dday}', pYourReply: '내 답변 필요',
    today: 'D-day', inDays: p => `D-${p.n}`, daysLate: p => `D+${p.n}`,
    needsLook: '다시 볼 것', needsLookSub: '볼 때마다 기록에서 새로 계산합니다. 까닭이 고쳐지면 저절로 사라지고, 사람이 닫지 않습니다.',
    autoTitle: '자동으로 채울 것', autoSub: '답이 하나이고 되돌리기 쉬운 것: 규칙은 빈 칸만 채우고, 바꾼 것은 모두 되돌리기 기록에 남깁니다.',
    applyN: p => `빈 칸 ${p.n}개 채우기`, noFixes: '채울 것이 없습니다.', undoLog: '되돌리기 기록', undo: '되돌리기', undone: '되돌림', skipped: '그 뒤 바뀌어 사람에게 남김',
    personTitle: '사람이 볼 것', personSub: '판단이 필요하거나 되돌리기 어려운 것: 규칙은 목록과 까닭만 보이고, 이 칸들은 바꾸지 않습니다.',
    open: '열기', leave: '그대로 두기…', reasonPh: '그대로 두는 까닭(5자 이상)', save: '저장', cancel: '취소',
    acked: '그대로 둔 것', ackedNote: '값이 바뀌면 다시 나타납니다.', restore: '다시 보이기', allClear: '다시 볼 것이 없습니다.',
    cellHuman: '사람만 정하는 칸', cellCostly: '이미 값이 있어 덮어쓰지 않고 알림', cellJudgment: '판단 필요',
    oneAnswer: '답이 하나', judgment: '판단 필요', cheap: '되돌리기 쉬움', costly: '되돌리기 어려움',
    m11: '규칙이 빈 칸을 채우고 되돌리기용으로 기록', m12: '규칙은 빈 칸만 채우고, 다른 값이 있으면 알림', m21: 'AI는 제안만 하고 기록과 떼어 둠', m22: '사람이 정하고, 규칙은 다시 볼 것만 계산',
    rulesFrom: '이 저장소의 examples/rules.py · tools/recheck.py와 같은 규칙입니다.',
    overdue: '{id} 「{title}」 마감 {due} 지남', shippedOpen: '{spec} 스펙은 배포됐는데 {id} 「{title}」 작업이 아직 열려 있습니다. 닫거나 옮기세요',
    replaced: '{id}의 결론 「{conclusion}」의 근거 {d}를 {by} 결정이 대신했습니다', humanOnly: '{where} 값은 사람이 정합니다. 제안 값 「{value}」({why})',
    conflict: '{where} 값이 「{now}」인데 규칙은 「{value}」를 기대합니다({why})', missing: '{where}: 기록을 찾을 수 없음',
    question: '질문', deciders: '정할 사람', options: '후보', history: '결정 이력', basedOn: '근거 결정', replaces: '대신한 결정', replacedBy: '{id}가 대신함',
    conclusionPh: '결론 입력', whyPh: '까닭(선택)', markTentative: '잠정 결정', confirm: '확정', onlyProduct: '안건 확정과 확정한 결론의 수정은 기획만 합니다.',
    holdBtn: '보류', unhold: '보류 풀기', linkedSpecs: '스펙', linkedTasks: '작업', addIssuePh: '다음 회의 안건 추가',
    owner: '담당', dueLabel: '마감', status: '상태', st_open: '할 일', st_done: '끝남', st_dropped: '안 함', markDone: '끝냄', drop: '안 함', reopen: '다시 열기',
    waitsOn: '시작 조건', waitIssue: '안건 {id} 확정', waitTask: '작업 {id} 끝남', waitRole: '{who}: {text}', markMet: '했다고 표시', met: '했음',
    subtasks: '세부 할 일', log: '기록', logPh: '한 일이나 확인한 값 입력', spec: '스펙', noOwner: '담당 없음', noSpec: '스펙 없음', clear: '지우기',
    stage: '단계', 'sg_draft': '스펙 정의', 'sg_in progress': '진행 중', 'sg_ready to ship': '배포 준비', 'sg_beta': '베타 배포', 'sg_shipped': '배포 완료',
    releaseIn: '빌드', kind_app: '앱', kind_server: '서버', tasksDone: p => `작업 ${p.n}개 끝남`, openTasks: p => `열린 작업 ${p.n}개`,
    humanOnlyHint: '사람이 정하는 칸입니다. 자동 규칙은 바꾸지 않습니다.', onlyProductStage: '단계와 빌드는 기획이 정합니다.',
    latest: '최근 값', vsPrev: '지난주 대비', definition: '정의', noChange: '변화 없음', last8: '최근 8주',
    compare: '비교', idea: '전할 생각', guesses: '예측', yourGuess: '내 예측', started: '{date} 시작', notStarted: '시작 전', metric: '지표',
    ch_A: 'A', ch_B: 'B', ch_none: '차이 없음', ch_home: '홈', ch_profile: '프로필', noGuess: '아직 예측 없음',
    statement: '가설', rejectIf: '기각 기준', thresholdNotSet: '기준값 미정', hs_unverified: '검증 전', hs_testing: '검증 중',
    ds_active: '유효', ds_superseded: '대체됨',
    close: '닫기', back: '뒤로', copyLink: '링크',
    teamChat: '팀 대화', tabChat: '대화', tabAI: 'AI 글', files: '파일', folderPath: '폴더 위치', back: '뒤로', noFile: '선택한 파일이 없습니다', noPreview: '미리 볼 수 없는 파일입니다', openTab: '새 탭에서 열기', download: '다운로드', qForYou: '받은 질문', qYouAsked: '보낸 질문', viaAI: 'AI가 씀', reply: '답변', answered: '답변함',
    composePh: '팀에 남길 말. 받는 사람을 고르면 질문이 됩니다.', to: '받는 사람', everyone: '모두', send: '보내기', asMessage: '말', asTask: '작업', asIssue: '안건',
    replyingTo: '답변 중: {t}', taskFor: '담당', hideChat: '대화 접기', showChat: '팀 대화',
    e_onlyDecider: '기획만 할 수 있습니다.', e_notYours: '기다리는 사람만 표시할 수 있습니다.', e_empty: '내용을 먼저 입력해 주세요.', e_ackReason: '까닭을 5자 이상 적어 주세요.',
    e_nothing: '할 것이 없습니다.', e_full: '시연 공간이 가득 찼습니다. 처음 상태로 되돌려 주세요.', e_bad: '그렇게 바꿀 수 없습니다.', e_network: '시연 서버에 연결하지 못했습니다.', e_unknownAction: '모르는 동작입니다.', e_unknownRole: '모르는 역할입니다.',
    saved: '저장했습니다', appliedN: p => `${p.n}개를 채웠습니다. 되돌리기 기록에 남겼습니다.`, undoneN: '{of}개 중 {done}개를 되돌렸습니다', sent: '보냈습니다', added: '{id}를 더했습니다',
    why_release: 'release 태그 있음', why_alltasks: '작업 모두 끝남',
    demoFoot: 'team-ledger의 시연 화면입니다. 자료는 지어냈고, 실제 팀 · 제품 · 고객은 나오지 않습니다.',
  },
};

/** t(lang, key, params): the text for a key; {name} slots filled from params. Unknown keys show as the key. */
export function t(lang, key, p = {}) {
  const v = STR[lang]?.[key] ?? STR.en[key] ?? key;
  return typeof v === 'function' ? v(p) : v.replace(/\{(\w+)\}/g, (m, k) => (p[k] ?? m));
}

const WHY = { 'release tag exists': 'why_release', 'all tasks done': 'why_alltasks' };
/** The text of a recheck item. In English it matches tools/recheck.py's output word for word. */
export function itemText(item, lang) {
  const [key, p] = item.msg, q = {};
  for (const [k, v] of Object.entries(p)) q[k] = txt(v, lang);
  if (lang !== 'en') {
    if (WHY[q.why]) q.why = t(lang, WHY[q.why]);
    if (STR[lang]['sg_' + q.value]) q.value = t(lang, 'sg_' + q.value);
  }
  return t(lang, key, q);
}
