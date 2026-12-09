# The Hand of Doom

A sarcastic palm-reading browser game. Camera hand tracking runs locally; the API receives rounded hand features only. The game includes a built-in all-ages fallback when the backend is offline.

## Features

- **Readings with or without a camera.** MediaPipe hand tracking runs entirely in the browser. The camera path finds palm landmarks on-device; the no-camera path casts a reading from a randomized hand.
- **Collectible fortune cards.** Every reading produces a parchment card with a deterministic rarity (Common, Uncommon, Rare, Mythic, and a secret tier), plus its own omen, advice, and absurd side effects.
- **Server-owned progression.** Earn XP, climb 8 ranks from Palm Curious to Fate Itself, build reading streaks, collect fate shards, and finish three rotating daily contracts.
- **The Oracle argues back.** Accept a fortune, argue with the oracle, reroll a reading, or spend shards on a golden reroll that guarantees a higher rarity.
- **Daily omen.** Claim a once-a-day fortune and streak bonus. The server keeps the UTC calendar and prevents double claims.
- **The Codex.** Every fortune you discover is saved to a filterable collection, including offline readings.
- **Achievements.** Unlock milestones for readings, camera use, rarity luck, streaks, arguments, shares, and golden rerolls.
- **Seasonal leaderboards.** Five boards (season XP, readings, discoveries, rarity, and best streak) reset with each server season.
- **Optional accounts.** Play immediately as a guest, then create an account to carry the same progress to other devices. Guest sessions and account sessions are separate opaque tokens.
- **Live oracle events.** New omens and leaderboard updates arrive over server-sent events. The game remains playable while the stream reconnects.
- **Share cards.** Export a fortune as a PNG share card (falls back to a download when native sharing is unavailable).
- **After Dark.** An optional 18+ fortune pack behind an explicit confirmation, with its own tone and content.
- **The Oracle's questions.** The main game now centers on predicting your future. Players answer oracle questions about themselves; the API stores the answer and the reading/reroll flow turns it into the future prediction.
- **Future predictions.** Each reading is paired with an oracle question about the player. The player answers; the prediction (fortune + answer) becomes real when rated **accept**, **argue**, or **reroll**.

Progress lives in the ASP.NET Core API and PostgreSQL. A local profile copy keeps the interface responsive and preserves device-only `seen` data for offline reveals.

## How the game works

The core loop is simple: **you read your fate, the oracle asks you about your future, and you rate the prediction.**

1. The player starts a reading (camera hand tracking or the all-ages fallback).
2. The oracle delivers a fortune/omen and asks an oracle question about the player (`GET /api/oracle/questions`, rotated per prediction).
3. The player answers the question in the reveal screen (`POST /api/oracle/answers`) and rates the prediction: **accept**, **argue**, or **reroll** (golden reroll spends 2 fate shards and guarantees a higher rarity). Rating actions are held until the answer is submitted, so every prediction is witnessed before it is judged.
4. The server owns XP, shards, favor, streaks, quests, achievements, seasons, and omens; the client merges server progression into the local profile and keeps device-only `seen` data local.

Quests, achievements, leaderboards, codex, feedback, analytics, and admin tooling are side content layered on top of the prediction loop.

## Privacy

- Webcam frames never leave the device and are not recorded.
- Only rounded hand measurements are sent to the reading API.
- The camera is optional, and the game states this before asking for permission.
- The server stores a random guest ID, readings, ratings, achievements, streaks, quests, analytics events, and an optional account email/password hash.
- Account passwords use salted PBKDF2 hashes. Session tokens are stored only as hashes and can be revoked by signing out.
- Offline mode uses locally generated all-ages fortunes; the game remains playable without the backend.
- Settings can delete the player's server data at any time.

## Run locally

Prerequisites: Node.js 24, .NET SDK 10, and Docker Compose.

1. Start PostgreSQL: `docker compose up -d`
2. Install client dependencies: `npm install`
3. Apply the SQL migrations: `npm run db:migrate`
4. Start the API in one terminal: `npm run dev:server`
5. Start the client in another terminal: `npm run dev:client`
6. Open the Vite URL shown in the client terminal (usually `http://localhost:5173`).

The default local database connection matches `docker-compose.yml`:

```text
Host=localhost;Port=5432;Database=hand_of_doom;Username=hand_of_doom;Password=local_dev_only
```

The API listens on `http://localhost:5241` by default. The client uses it in development; set `VITE_API_URL` to the API origin for a separate production host.

## Configuration

| Name | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL URL (`postgres://…`) or Npgsql connection string. Defaults to the local Compose database. |
| `FRONTEND_ORIGIN` | Exact allowed browser origin(s), comma-separated. Defaults to `http://localhost:5173`. |
| `ADMIN_TOKEN` | Bearer token for the `/api/admin/*` endpoints. Set a long random value in production. |
| `AUTO_MIGRATE` | Apply pending SQL migrations on startup. Defaults to `true`. |
| `RATE_LIMIT_ENABLED` | Enable the per-IP and per-player rate limiter. Defaults to `true`. |
| `PORT` | Container listen port for the Docker image. Defaults to `8080`. |

## Scripts

- `npm run lint` checks JavaScript syntax.
- `npm test` runs the client unit tests.
- `npm run test:server` runs the ASP.NET Core integration test suite.
- `npm run build` creates the Cloudflare-ready client in `client/dist`.
- `npm run build:server` publishes the API to `server/publish`.
- `npm run db:migrate` applies numbered SQL migrations from `server/HandOfDoom.Api/Migrations`.

The integration suite uses EF Core's in-memory provider so it can run without a database. Before deploying, run the API against PostgreSQL (for example with `docker compose up -d`) and smoke-test `/api/health`, guest auth, a reading, and the SSE stream; the numbered migrations are shared by both environments.

The first client build prepares the locally served MediaPipe WASM and hand model assets. Runtime requests use the local build files.

## API shape

All JSON routes are under `/api`. Authenticated player routes require the `Authorization: Bearer <token>` session returned by `/api/auth/guest`, `/api/auth/register`, or `/api/auth/login`. The `x-player-id` header can identify guest data, but it cannot authenticate an account.

- `POST /api/readings` and `POST /api/readings/{id}/rate`
- `POST /api/daily`
- `GET /api/codex`
- `GET /api/players` and `POST /api/players`
- `GET /api/players/me/progress`
- `POST /api/players/me/import`
- `POST /api/players/me/share`
- `POST /api/players/me/progress/quests/{questId}/claim`
- `GET /api/players/me/history`
- `POST /api/players/me/favorites/{fortuneId}`
- `DELETE /api/players/me`
- `GET /api/leaderboards?board=xp&limit=25`
- `GET /api/seasons/current`
- `GET /api/omens`
- `GET /api/oracle/questions?category=&limit=`
- `POST /api/oracle/answers`
- `GET /api/events/stream` (SSE)
- `POST /api/feedback`

OpenAPI is available in Development at `/openapi/v1.json`.
