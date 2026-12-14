# Reverse-engineering study: Gizmo (app.gizmo.ai)

This is the reference study behind **StudyDeck: A Web-Based AI-Powered Flashcard and
Collaborative Learning Platform**. It records what was observed about Gizmo, how it was
observed, and how each feature maps to StudyDeck's own implementation.

StudyDeck is an original application. No Gizmo source code, assets, artwork, mascot, text,
colors or brand were copied. Only publicly visible product behavior was studied, and
StudyDeck implements the general feature ideas (AI flashcards, spaced review,
gamification, live quizzes) in its own way.

## 1. Method and scope

| Item | Detail |
|---|---|
| Date | 13 December 2026 |
| Tooling | Headless Chromium (Playwright): page text, links, network requests and screenshots |
| Pages observed | `gizmo.ai/`, `/flashcard-maker`, `/quizlet`, `/youtube`, `/pdf`, `/notes`, `/powerpoint`, `/live`, `app.gizmo.ai/` (sign-up), `app.gizmo.ai/onboarding` (first screen) |
| Not done | No account was created and no login was attempted, so nothing behind sign-in was observed. Shipped JavaScript bundles were not decompiled, and private APIs were not called or replayed. |
| Blocked | Analytics, Sentry and CDN hosts were outside this environment's network allowlist, so their payloads were not observed (and are not needed). |

Every finding below is labeled **Observed** (seen directly) or **Inferred** (a reasonable
conclusion from what was seen).

## 2. Technical architecture (observed from network traffic)

| Layer | Finding | Basis |
|---|---|---|
| Marketing site (`gizmo.ai`) | React Router / Remix-style app built with Vite (`/assets/entry.client-*.js`, `root-*.js`, `manifest-*.js`), behind Cloudflare | Observed |
| Web app (`app.gizmo.ai`) | **Expo (React Native for Web)**: bundles under `/_expo/static/js/web/…`, route chunks named `_layout`, `onboarding`, a `core-worker` script | Observed |
| Platform strategy | One React Native codebase serves iOS, Android and the web app | Inferred from Expo web output and the "Download app" call to action |
| Product analytics | PostHog, reverse-proxied through a first-party host (`coeus.gizmo.ai/ph/...`, feature flags at `/ph/flags/`) | Observed |
| Feature flags / A-B tests | GrowthBook SDK evaluated through the same proxy (`/gb/api/eval/sdk-…`); landing URLs carry experiment params (`features=landing-page:minimal,hero:video`) | Observed |
| Error monitoring | Sentry (`*.ingest.us.sentry.io`) | Observed |
| App endpoints seen pre-login | `/force-app-update` (version gate), `/user/location` (locale/region) | Observed |
| Media | Hero videos (`hero.mp4`, AV1 mobile variant), Lottie-style JSON animation (`rocket-tilt-crop.json`) | Observed |

## 3. Feature map

| Gizmo feature | Evidence | StudyDeck implementation |
|---|---|---|
| AI flashcards from notes | `/notes` "Convert notes into … AI flashcards" | **Create → Notes**: Claude (Supabase Edge Function) or offline rule-based generator |
| PDF to flashcards | `/pdf` | **Create → PDF**: text extracted in the browser with pdf.js, then generated |
| PowerPoint to flashcards | `/powerpoint` | **Create → PowerPoint**: `.pptx` slide text extracted in the browser with JSZip |
| YouTube to flashcards | `/youtube` | **Create → YouTube**: paste a transcript or upload `.vtt`/`.srt` captions (no server-side scraping) |
| Import from other flashcard apps | `/quizlet` "Turn … sets into … flashcards" | **Create → Import list**: tab, dash, colon or comma separated term lists from any app |
| AI quizzes | Hero: "AI quizzes that make studying easy" | Multiple-choice questions written by Claude, or built from cards with distractors |
| Lives / hearts | Heart icon asset on the landing page; game-style positioning | **Quiz challenge** with 3 lives and combo streaks |
| Gamified, habit-forming study | "Get addicted to learning", rocket animation | XP, levels, daily goal, daily streak, badges, weekly chart |
| Live multiplayer sessions | `/live`: "Join a Gizmo Live" / "Create your own" | **StudyDeck Live**: room code, lobby, timed questions, speed scoring, leaderboard |
| Explore | "Explore" nav item | **Explore**: starter decks + open a shared-deck link |
| Onboarding | Step 4 asks for age; then phone, email, Apple or Google sign-up | Lightweight name prompt; no account required (local-first) |
| Spaced repetition | Not visible pre-login | **Smart review** with SM-2 scheduling (Again / Hard / Good / Easy) |

## 4. Design decisions where StudyDeck differs

- **Local-first, account-optional.** All decks and progress live in the browser
  (localStorage) and can be exported as a backup, so the app works with no backend and no
  sign-up. Gizmo requires an account before use.
- **Sharing without a database.** A deck is gzipped and base64url-encoded into the URL
  fragment (`/import#…`), so sharing needs no server and the deck never reaches one.
- **Pluggable real-time layer.** Live uses Supabase Realtime broadcast when configured
  (cross-device) and falls back to `BroadcastChannel` (same browser) for offline demos.
  The host is authoritative: it times questions and scores answers on its own clock.
- **AI with a safe fallback.** Claude is called only from a server-side Edge Function (the
  API key never reaches the browser). It uses structured JSON output and falls back to the
  offline generator if the call fails.
- **Own visual identity.** Teal and amber palette and a stacked-cards logo, distinct from
  Gizmo's purple gradient and axolotl mascot.

## 5. Limitations of this study

Features behind login (deck editor, review algorithm, social and class features, pricing
and limits) could not be observed. Wherever StudyDeck has an equivalent, it is StudyDeck's
own design, not a reconstruction of Gizmo's internals.
