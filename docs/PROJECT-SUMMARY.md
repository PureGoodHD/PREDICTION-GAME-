# Project Summary — The Hand of Doom

This document is the orientation point for AI agents working in this repository. It summarizes what the project is, how the game works, what happened recently, what is coming next, and how the pieces fit together.

## What the game is

The Hand of Doom is a sarcastic palm-reading browser game. Camera hand tracking runs locally in the browser via MediaPipe; only rounded hand measurements are sent to the API. An all-ages fallback keeps the game playable offline.

The **core game loop** is simple and is now the product north star:

> You read your fate → the Oracle predicts your future → you accept, argue, or reroll.

Side systems (quests, achievements, leaderboards, codex, feedback, analytics, admin) are flavor/content layered around that loop.

## Current phase

- **Main game:** predicting your future through oracle readings, answers, and ratings.
- **Side features:** daily omen, codex, achievements, seasonal leaderboards, accounts, SSE omens, share cards, After Dark, admin tooling, analytics.
- **Recent feature landed:** the Oracle Q&A backend (`/api/oracle/questions`, `/api/oracle/answers`, migration `009_oracle_answers.sql`) and the client answer flow (reveal-screen question + answer submit + rating lock).

## What happened (recent history)

- Replaced the legacy Node/Express backend with an ASP.NET Core 10 API (`server/HandOfDoom.slnx`), EF Core + PostgreSQL, numbered SQL migrations `001`–`009`, seeding, OpenAPI, CORS, rate limiting, auth, readings, codex, daily, leaderboards/seasons, analytics, SSE, admin, feedback.
- Migrated client integration (`client/src`) to sessions, accounts, server-owned progression, rating chains, golden rerolls, daily claims, quests, shares, feedback, leaderboards, analytics, and SSE.
- Retired the Node backend (source/tests/migrations/seeds/package files removed).
- Fixed sync gaps: local-progress import on existing sessions, local-only achievement preservation, daily claim/streak fields, golden reroll/share stats exposure, level-up shard awards.
- Added C# integration tests (`server/HandOfDoom.Api.Tests`) — 26 passing — plus client unit tests.
- Added the Oracle question/answer feature (migration `009`, endpoints, tests, seeded pool).
- Wired the client oracle flow: `GET /api/oracle/questions` → rotated per-prediction question shown on the reveal screen; `POST /api/oracle/answers` submits the player's answer; rating actions (accept/argue/reroll/golden) stay locked until the answer lands. Offline readings skip the question and rate locally.
- Weaved the oracle answer into the prediction: `ReadingService.CreateAsync` now takes the player's latest answer category into the fortune pick, and the reading response carries the answer (`Answer` on `ReadingResponse` via new `OracleAnswerDto`). Client resyncs from `reading.Answer`.

## What will happen next (roadmap & futures)

1. Full browser smoke test against a real Postgres-backed API (local Docker/Postgres unavailable in dev environment).
2. Keep quests/achievements/etc. as side content rather than core progression.
3. Optional: let the player's rating (argue/accept) itself sharpen future answers (e.g., persist argued readings as suggested answers).

## How the game works (technical summary)

- Core loop: hand features → fortune + oracle question → player answers → player rates (accept/argue/reroll/golden) → server owns progression; client merges server progression into local profile (server-authoritative, local `seen` preserved).
- Client: `client/src/main.js` orchestrates reading → reveal → answer → rate; `client/src/api.js` wraps oracle endpoints; `client/src/server-progress.js` merges server progression into local profile (server-authoritative, local `seen` preserved).
- Server: `server/HandOfDoom.Api` — endpoints in `Endpoints/`, services in `Services/`, domain in `Domain/`, data in `Data/`, middleware in `Infrastructure/`.
- Realtime: SSE via `OracleEventHub` (`Realtime/`), events wrapped as `{ data, at }`.
- Auth: opaque hashed session tokens (`hod_…`), PBKDF2 passwords, guest sessions, `x-player-id` legacy compatibility.
- Progression: server-owned XP/shards/favor/streaks/quests/achievements; client local-first writes merged from server responses; rating requests serialized.

## Commands

- Build: `dotnet build server/HandOfDoom.slnx`
- Test: `dotnet test server/HandOfDoom.slnx` (ASP.NET integration tests use EF InMemory)
- Publish: `dotnet publish server/HandOfDoom.Api/HandOfDoom.Api.csproj -c Release -o server/publish /p:UseAppHost=false`
- Client lint/test/build: `npm run lint`, `npm test`, `npm run build`
- Migrate: `npm run db:migrate`

## Known limitations

- API tests use EF Core InMemory; the PostgreSQL/Npgsql path needs a live database for full verification.
- No local Docker/PostgreSQL or browser smoke test was run in this environment.
- Full browser-level E2E against the C# API remains open.

## Key files

- `client/src/main.js`, `client/src/api.js`, `client/src/server-progress.js`, `client/src/progression.js`, `client/src/rarity.js`, `client/src/fallback.js`, `client/src/template.js`
- `server/HandOfDoom.Api/Program.cs`, `Endpoints/`, `Services/`, `Domain/`, `Data/`, `Migrations/`, `Infrastructure/`
- `server/HandOfDoom.Api.Tests/`
