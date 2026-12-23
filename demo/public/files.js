// The demo's shared folder: invented files, served as they are from public/files/. The dashboard this page was
// taken from lists a real Drive folder through its server; the demo has no drive, so the list lives here.
// day: when the file last changed, counted from the visitor's today. src and size: one value, or one per language.
// test/parity.mjs checks that every file exists and that its size is right.

const L = (en, ko) => ({ en, ko });

export const FILES = {
  id: 'root', name: L('Fernway shared files', 'Fernway 공유 자료'), items: [
    {
      id: 'notes', name: L('Meeting notes', '회의록'), day: -5, items: [
        { id: 'w07', name: L('Meeting W-07.pdf', '회의 W-07.pdf'), type: 'PDF', view: 'pdf', day: -5, src: L('en/meeting-w-07.pdf', 'ko/meeting-w-07.pdf'), size: L(46915, 107375) },
      ],
    },
    {
      id: 'b14', name: L('Build 14', '빌드 14'), day: -1, items: [
        { id: 'editor', name: L('Club notes editor, second draft.svg', '모임 메모 편집 화면 두 번째 안.svg'), type: 'SVG', view: 'image', day: -1, src: L('en/notes-editor.svg', 'ko/notes-editor.svg'), size: L(4585, 4628) },
        { id: 'flameL', name: L('Streak flame, large.svg', '연속 기록 불꽃 큰 크기.svg'), type: 'SVG', view: 'image', day: -2, src: 'flame-large.svg', size: 352 },
        { id: 'flameM', name: L('Streak flame, medium.svg', '연속 기록 불꽃 중간 크기.svg'), type: 'SVG', view: 'image', day: -2, src: 'flame-medium.svg', size: 352 },
        { id: 'flameS', name: L('Streak flame, small.svg', '연속 기록 불꽃 작은 크기.svg'), type: 'SVG', view: 'image', day: -2, src: 'flame-small.svg', size: 350 },
      ],
    },
    { id: 'privacy', name: L('Club notes privacy wording.pdf', '모임 메모 공개 범위 안내 문구.pdf'), type: 'PDF', view: 'pdf', day: -3, src: L('en/notes-privacy.pdf', 'ko/notes-privacy.pdf'), size: L(44706, 97660) },
    { id: 'readers', name: L('Weekly active readers.csv', '주간 활성 독자.csv'), type: 'CSV', view: null, day: 0, src: L('en/weekly-readers.csv', 'ko/weekly-readers.csv'), size: L(100, 101) },
  ],
};

/** The folders from the top down to `id`, or null when there is no such folder. */
export function pathTo(id, at = FILES, up = []) {
  const here = [...up, at];
  if (at.id === id) return here;
  for (const f of at.items) if (f.items) { const r = pathTo(id, f, here); if (r) return r; }
  return null;
}
