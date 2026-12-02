# The Hand of Doom

A sarcastic palm-reading browser game. Camera hand tracking runs locally; the API receives rounded hand features only. The game includes a built-in all-ages fallback when the backend is offline.

## Run locally

1. Install Node.js 24 and Docker Compose.
2. Run `npm install` and `docker compose up -d`.
3. Copy `server/.env.example` to `server/.env` and set `DATABASE_URL=postgres://hand_of_doom:local_dev_only@localhost:5432/hand_of_doom`, `FRONTEND_ORIGIN=http://localhost:5173`, and a local `ADMIN_TOKEN`.
4. Run `npm run db:migrate`.
5. In separate terminals, run `npm run dev:server` and `npm run dev:client`.
6. Open the Vite URL shown in the client terminal.

The first client build prepares the locally served MediaPipe WASM and hand model assets. Runtime requests use the local build files.

## Scripts

- `npm run lint` checks JavaScript syntax.
- `npm test` runs unit and API integration tests.
- `npm run build` creates the Cloudflare-ready client in `client/dist`.
- `npm run db:migrate` applies numbered SQL migrations.
- `npm run db:migrate -- rollback 003_after_dark_pack` removes only the After Dark fortunes.
