# Manual deployment

The project is prepared for Cloudflare Pages, Render, and Supabase. No account credentials are included here.

## 1. Supabase

1. Create a project and choose a region close to Render.
2. Open the project's connection settings and copy the **pooled** Postgres connection string. Use the pooler connection string, not the direct database host.
3. Keep the password private. The client never receives `DATABASE_URL`.
4. In a local copy, set `DATABASE_URL` in `server/.env` and run `npm run db:migrate`. The Render start command also applies pending migrations.
5. The migrations enable row-level security on every table. Only the backend connects to Postgres.

## 2. Render API

1. Connect the repository to Render and select the `render.yaml` blueprint.
2. Set these service environment variables in Render:
   - `DATABASE_URL`: Supabase pooled connection string.
   - `FRONTEND_ORIGIN`: exact production Cloudflare Pages origin, such as `https://your-project.pages.dev`.
   - `ADMIN_TOKEN`: a long random value for the protected stats endpoint.
   - `NODE_ENV`: `production`.
   - `NODE_VERSION`: `24`.
3. Deploy the web service. Its start command runs database migrations before starting Express. The health check is `/api/health`; it queries the database.
4. Copy the Render service URL for the client setup below.

## 3. Cloudflare Pages client

1. Create a Pages project from the same repository.
2. Use the repository root as the root directory.
3. Set the build command to `npm ci && npm run build` and the output directory to `client/dist`.
4. Set `VITE_API_URL` to the Render service origin, without a trailing slash.
5. Keep Preview deployments enabled for branches. Add each preview origin to `FRONTEND_ORIGIN` only when that preview needs to call the API; CORS accepts one exact origin.
6. The build prepares MediaPipe WASM and the hand model under the client public directory, so the deployed browser loads those files from the Pages site rather than a CDN.

## 4. Keep-alive and CI

1. In GitHub Actions secrets, add `HEALTH_URL` with the Render service origin, without `/api/health`.
2. The keep-alive workflow calls `/api/health` every three days to wake Render and query Supabase.
3. The CI workflow installs dependencies, checks syntax, runs tests, and builds the client on pushes and pull requests.

## Environment variable names

| Name | Where it goes | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | Cloudflare Pages build environment | Render API origin used by the browser |
| `DATABASE_URL` | Render service and local `server/.env` | Supabase pooled Postgres connection |
| `FRONTEND_ORIGIN` | Render service and local `server/.env` | Exact allowed browser origin |
| `ADMIN_TOKEN` | Render service and local `server/.env` | Protects `/api/admin/stats` |
| `PORT` | Local server only; supplied by Render in production | Express listen port |
| `NODE_ENV` | Render service | Enables production database TLS settings |
| `NODE_VERSION` | Render service | Selects Node.js 24 |
| `PG_POOL_SIZE` | Optional server setting | Maximum Postgres pool connections |
| `HEALTH_URL` | GitHub Actions secret | Render origin used by the keep-alive workflow |

Choice: daily readings use the UTC calendar date. Turning After Dark off disables mature selection while retaining the yes/no age confirmation until the player deletes their data.
