# team-ledger demo

[한국어](README.ko.md)

A one-page team dashboard with invented data, showing the record and the recheck list from this repository in use. The team is fictional: a small app team (Product, Engineering, Design) building a reading-club app. People appear only as roles; every number is made up.

The page has English and Korean screen text. Switch with the buttons at the top, or open `/?lang=ko` / `/?lang=en`.

Hosted copy: https://team-ledger-demo.alexandrite10.workers.dev

## What it shows

| Part | What to look at |
|---|---|
| First things | Up to three cards for the role you view as, each listing up to three things to do: questions waiting for you, meeting issues you decide, tasks past due or waiting on you. Press a row to open that one |
| Four stages | Issues → Tasks → Release → Analysis. Every record sits in the first group it matches; a spec moves between stages by its own state (open tasks, unconfirmed issues, done tasks) |
| Team chat | Messages, and questions to a role that stay listed until answered. What the AI assistants wrote is kept in its own tab, one line each. Record IDs and web addresses in the text are links. The composer also adds a task or an issue |
| Files | The team's shared folder: open folders, preview images and PDFs, open a file in a new tab, download it. The files are invented and come with the demo. In the team's dashboard this list is read from a Drive folder by the server; nothing here connects to a drive |
| Needs a look | The recheck list, computed with the same rules as `examples/rules.py` and `tools/recheck.py`. Blank fields with one right answer can be filled (and undone); everything else is listed for a person with the reason, and can be left as is with a reason |
| Viewing as | Switch between Product, Engineering and Design. Only Product confirms an issue or sets a spec's stage and release, as in [docs/delegation-matrix.md](../docs/delegation-matrix.md) |

Things to try: open **Needs a look** and fill the blank build commit, then undo it; confirm issue I-0014 as Product and watch task T-0151 become ready to start; view as Design and answer Product's question in chat.

## Run it locally

Requirements: Node.js 22+ (current wrangler needs it).

```bash
cd demo
npm install
npx wrangler dev
```

Open http://localhost:8787. Local data lives in `demo/.wrangler/` and is never sent anywhere.

## Deploy

```bash
cd demo
npx wrangler login
npx wrangler deploy
```

This needs a Cloudflare account; the free plan is enough (Durable Objects with SQLite storage). The Worker is named `team-ledger-demo` in `wrangler.jsonc`.

## How it is built

| Piece | File |
|---|---|
| Starting data (English and Korean text, dates set from the visitor's day) | `public/seed.js` |
| Grouping, counting, recheck rules and every action, as pure functions shared by the page, the Worker and the test | `public/ledger.js` |
| Shared folder: the list, the window, and the invented files (PDFs set in SUIT) | `public/files.js`, `public/filewindow.js`, `public/files/` |
| Screen text in two languages | `public/i18n.js` |
| Page: same layout and visual system as the team dashboard it was taken from | `public/index.html`, `public/app.js`, `public/app.css` |
| Icons: [Phosphor Icons](https://phosphoricons.com) 2.1.1, bold weight, MIT license (notice kept in the file) | `public/icons.js` |
| Font: the Apple system font where there is one, otherwise [SUIT](https://sun.fo/suit) 2.040, SIL Open Font License 1.1, split into two WOFF2 files | `public/fonts/` (license: `SUIT-OFL.txt`) |
| Worker: one Durable Object per visitor (cookie `space`), 3-day cleanup alarm, reset | `src/worker.js` |
| Check that the demo and the Python tools agree | `test/parity.mjs` |

- Each visitor gets a private space. Nobody sees another visitor's edits. A space not used for 3 days is emptied; **Reset** puts the starting data back at any time.
- Nothing connects to a real database, drive, login or team.
- The repository's MIT license covers the code. The font keeps its own license (SIL OFL 1.1) and the icon paths keep theirs (MIT, Phosphor Icons).
- `examples/store.json` is this data on a fixed day. `node demo/test/parity.mjs` checks that it still equals the seed and that the demo's recheck list matches `tools/recheck.py` word for word; `python3 tools/close_out.py --all` runs it. After changing `public/seed.js`, run `node demo/test/parity.mjs --write` and raise `SEED_VERSION` so open spaces are reseeded.
