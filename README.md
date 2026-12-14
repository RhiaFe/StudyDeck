# StudyDeck

**StudyDeck: A Web-Based AI-Powered Flashcard and Collaborative Learning Platform**

StudyDeck turns notes, PDFs, PowerPoint slides and YouTube transcripts into flashcards and
quizzes, schedules reviews with spaced repetition, keeps students coming back with XP,
streaks and lives, and lets a class play a live quiz together from their own devices.

The feature research behind it is in [docs/REVERSE_ENGINEERING.md](docs/REVERSE_ENGINEERING.md).

| Home | Social |
|---|---|
| ![Home](docs/screenshots/home.png) | ![Social](docs/screenshots/social.png) |

| Phone (Home · Social · My decks · Profile) |
|---|
| ![Phone screens](docs/screenshots/mobile.png) |

| Profile picture and Study dialogs |
|---|
| ![Dialogs](docs/screenshots/dialogs.png) |

The people in these screenshots are made-up demo data.

## Features

| Area | What it does |
|---|---|
| **Create from anything** | Notes, PDF (pdf.js), PowerPoint `.pptx` (JSZip), YouTube transcripts or `.vtt`/`.srt` captions, term lists imported from other flashcard apps, or manual entry. Files are read in the browser. |
| **AI generation** | Claude writes flashcards and 4-choice questions with explanations, from your material or from just a topic typed on Home ("I want to study…"). Without a key, an offline rule-based generator finds definitions and makes fill-in-the-blank cards from notes. |
| **Smart review** | SM-2 spaced repetition (Again / Hard / Good / Easy), keyboard shortcuts, failed cards return in the same session. |
| **Study modes** | Flip-card browsing, **Quiz challenge** with 3 lives and combos, **Speed match** against the clock. |
| **Gamification** | XP, levels, daily goal, daily streak, best streak, badges, weekly activity chart. |
| **StudyDeck Live** | Host opens a lobby with a 5-character code; players join from their phones; 20-second timed questions; faster correct answers score more; live leaderboard and podium. |
| **Collaboration** | Share any deck as a link (the deck is compressed into the URL), export as TSV, back up and restore everything as JSON. |
| **Social** | Profiles with school, program and year; follow classmates; activity feed; friends and school leaderboards; invite friends for coins. |
| **Study groups** | Create or join with a code, share decks into the group, group leaderboard. |
| **Public decks** | Publish a deck and browse or copy decks from other students. |
| **Profile pictures** | 35 animal avatars on 9 background colors, or upload your own photo (cropped and shrunk in the browser). |
| **Leagues and badges** | Weekly league from the XP you earn since Monday, level titles, streak and card badges. |
| **Responsive** | Sidebar on desktop; on phones and tablets a bottom tab bar with a raised Study button, swipeable rows and bottom-sheet dialogs. |

| Deck | Smart review | Quiz with lives |
|---|---|---|
| ![](docs/screenshots/04-deck.png) | ![](docs/screenshots/05-review.png) | ![](docs/screenshots/06-quiz.png) |

| Live: host lobby | Live: player phone | Live: final standings |
|---|---|---|
| ![](docs/screenshots/08-live-lobby.png) | ![](docs/screenshots/09-live-player.png) | ![](docs/screenshots/11-live-end.png) |

## Get it running on your computer

You need **Node.js 20 or later** ([nodejs.org](https://nodejs.org)) and **Git**.
The only file you edit is `.env`.

### 1. Clone and install

```bash
git clone https://github.com/DaceraJerick/studydeck.git
```

```bash
cd studydeck
```

```bash
npm install
```

### 2. Create your `.env`

macOS / Linux:

```bash
cp .env.example .env
```

Windows (PowerShell):

```powershell
Copy-Item .env.example .env
```

At this point you can already run `npm run dev` and use StudyDeck offline. Steps 3 and 4
turn on the online features and AI.

### 3. Database: one SQL file, one paste (optional)

1. Create a project at [supabase.com](https://supabase.com) (the free plan is enough).
2. In the dashboard open **SQL Editor → New query**.
3. Open [`supabase/setup.sql`](supabase/setup.sql), copy **all** of it, paste it in, and click **Run**.
   If the editor warns about "destructive operations", confirm: the only drops are
   `drop policy if exists` / `drop trigger if exists`, which let the script be re-run safely.
   It never deletes tables or data.
4. Open **Project Settings → API** (or the **Connect** button) and put two values in `.env`:

   ```env
   VITE_SUPABASE_URL=https://abcdefghijkl.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOi...        # the anon / publishable key
   ```

5. Turn off **Confirm email** in **Authentication → Sign In / Providers → Email**.
   Accounts then work with just an email and a password; the email doesn't need to be real.

With Supabase connected, StudyDeck requires an account: anyone who isn't signed in only sees
the **Sign up / Sign in** screen. Without Supabase keys the app runs in offline mode with no login.

The anon key is meant to be public: row-level security in `setup.sql` decides what each
user can read and change. **Never** put the `service_role` / secret key in `.env`.

### 4. AI card generation (optional)

Get an API key from the [Claude Console](https://console.anthropic.com) (**API Keys**) and
add it to `.env`:

```env
ANTHROPIC_API_KEY=sk-ant-...
```

That's it: `npm run dev` serves a small `/api/generate-cards` endpoint that calls Claude
with this key. The key stays in the Node process on your computer and is never sent to the
browser. Do not rename it to `VITE_ANTHROPIC_API_KEY` — anything starting with `VITE_` is
published inside the app. Without a key, the offline generator makes the cards.

### 5. Run

```bash
npm run dev
```

Open http://localhost:5173. Restart `npm run dev` whenever you change `.env`.
**Settings** shows what is connected (AI: Claude / Offline generator, and your account).

Other commands:

```bash
npm test
```

```bash
npm run build
```

```bash
npm run preview
```

### What works with which setting

| `.env` | You get |
|---|---|
| nothing | Everything in the browser: create decks (offline generator), review, quiz, match, share links, Live between tabs of one browser |
| + `VITE_SUPABASE_*` | Login required (email + password), cloud sync, profiles, follows, feed, leaderboards, public decks, study groups, Live across devices |
| + `ANTHROPIC_API_KEY` | Claude writes the flashcards and quiz questions |

### Updating

After `git pull`, run `npm install`, then paste `supabase/setup.sql` into the SQL Editor
again: it adds anything new (for example the profile photo column) and keeps your data.

### Troubleshooting

- **"relation … does not exist" / nothing syncs:** `setup.sql` was not run on this project, or `.env` points to another project. Run it again; it is safe to repeat.
- **Changed `.env` but nothing happened:** stop `npm run dev` (Ctrl+C) and start it again.
- **Settings still says "Offline generator":** `ANTHROPIC_API_KEY` is empty or misspelled; when the key is rejected, Create shows "ANTHROPIC_API_KEY was rejected".
- **"email rate limit exceeded":** turn off **Confirm email** (step 3.5).

## Tech stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router
- **Documents:** pdfjs-dist (PDF text), JSZip (PowerPoint text), both loaded on demand
- **Backend (optional):** Supabase: Postgres with row-level security, Auth, Realtime broadcast for Live
- **AI:** Claude (`claude-opus-5-5`) through the Anthropic TypeScript SDK, with structured JSON output
- **Testing:** Vitest unit tests; Playwright end-to-end run

```
src/
  lib/         srs.ts (SM-2) · gamify.ts · generate.ts (offline generator) · ai.ts
               extract.ts (PDF/PPTX/captions) · importers.ts · share.ts · live.ts · store.ts · cloud.ts
  pages/       Home · Social · MyDecks · PublicDecks · Groups · Profile · Create · DeckView · Study · Live
  components/  Layout · DeckCard · ui · study/ (Review, Flashcards, Quiz, Match)
server/ai-plugin.ts                 local /api/generate-cards (used by npm run dev / preview)
supabase/setup.sql                  the whole database: paste once into the SQL Editor
supabase/functions/generate-cards/  the same AI endpoint as a Supabase Edge Function (for deployed sites)
supabase/functions/_shared/         prompt and schema shared by both AI endpoints
```

## Database

| Table | Holds |
|---|---|
| `profiles` | username, name, avatar, school, program, year level, XP, coins, streaks (created automatically on sign-up) |
| `decks` | each user's decks (cards and quiz as JSON), public/private flag, copy count |
| `follows` | who follows whom (friends leaderboard, feed, "People you may know") |
| `activities` | the Social feed: decks published, level-ups, groups created |
| `study_groups`, `group_members`, `group_decks` | groups with a 6-character join code, members, and decks shared into the group |

Every table uses row-level security: anyone can read profiles and public decks; private
decks are visible only to their owner and to members of groups they're shared with; users
can change only their own rows. Inviting a friend (`/auth?ref=username`) gives both users
100 coins.

Known limitation: XP, coins and streaks are computed in the browser and synced to the
user's own profile row, so a determined user could edit their own numbers. Moving scoring
into database functions would close that gap.

## Deploy (optional)

### GitHub Pages

`.github/workflows/deploy.yml` builds the app and publishes it at
`https://<your-username>.github.io/<repo-name>/` on every push to `main`. One-time setup
(the repository must be public on a free GitHub account):

1. **Settings → Secrets and variables → Actions → New repository secret**: add
   `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` with the same values as your `.env`.
   Never commit `.env` itself.
2. **Settings → Pages → Build and deployment → Source**: choose **GitHub Actions**.
3. **Actions → Deploy to GitHub Pages → Run workflow** (or push any commit).

### Other hosts

`npm run build` outputs a static site in `dist/`; `vercel.json` rewrites every route to
`index.html` for Vercel (on Netlify, add a `/* /index.html 200` redirect). Set the two
`VITE_SUPABASE_*` variables in the host's settings.

A static host has no `/api/generate-cards`, so for AI on a deployed site use the Supabase
Edge Function instead (the app tries it automatically when the local endpoint is missing):

```bash
npx supabase functions deploy generate-cards --project-ref YOUR-PROJECT-REF
```

```bash
npx supabase secrets set ANTHROPIC_API_KEY=sk-ant-... --project-ref YOUR-PROJECT-REF
```

Optionally set `ALLOWED_ORIGIN` to your site's URL to restrict CORS. Also add your site's
URL under **Authentication → URL Configuration**.

## Data and privacy

Decks, progress and profile are kept in the browser's localStorage, and also in your
Supabase project when signed in. Share links carry the deck in the URL fragment, which
browsers do not send to servers. With AI on, the study text is sent to Anthropic to
generate cards.
