# Manual deployment

The project is prepared for Cloudflare Pages, Render, and Supabase. No account credentials are included here. The API is an ASP.NET Core 10 service; the client is still a static Vite build.

## 1. Supabase

1. Create a project and choose a region close to Render.
2. Open the project's connection settings and copy the **pooled** Postgres connection string. Use the pooler connection string, not the direct database host.
3. Keep the password private. The client never receives `DATABASE_URL`.
4. Run migrations from a local copy with `DATABASE_URL` set:
   - PowerShell: `$env:DATABASE_URL="postgres://…"; npm run db:migrate`
   - Bash: `DATABASE_URL="postgres://…" npm run db:migrate`
5. The Render service also applies pending migrations on startup because `AUTO_MIGRATE=true`.
6. The migrations enable row-level security on every table. Only the API connects to Postgres.

The migration set lives in `server/HandOfDoom.Api/Migrations` and is applied in filename order (legacy runner keys on the file name including the `.sql` suffix): `001_initial.sql`, `002_default_content.sql`, `003_after_dark_pack.sql` (+ down), `004_accounts_progression.sql`, `005_seasons.sql`, `006_analytics_admin.sql`, `007_fortune_timestamps.sql`, `008_legacy_progress_import.sql`, `009_oracle_answers.sql`.

See `docs/PROJECT-SUMMARY.md` for the project-wide orientation, game loop, and roadmap.

## 2. Render API

1. Connect the repository to Render and select the `render.yaml` blueprint.
2. The blueprint builds `server/Dockerfile` with the repository root as the Docker context.
3. Set these service environment variables in Render:
   - `DATABASE_URL`: Supabase pooled connection string.
   - `FRONTEND_ORIGIN`: exact production Cloudflare Pages origin, such as `https://your-project.pages.dev`.
   - `ADMIN_TOKEN`: a long random value for `/api/admin/*`.
   - `AUTO_MIGRATE`: `true`.
4. Deploy the web service. The container listens on Render's `PORT` and applies database migrations before serving requests. The health check is `/api/health`; it queries the database.
5. Copy the Render service URL for the client setup below.

## 3. Cloudflare Pages client

1. Create a Pages project from the same repository.
2. Use the repository root as the root directory.
3. Set the build command to `npm ci && npm run build` and the output directory to `client/dist`.
4. Set `VITE_API_URL` to the Render service origin, without a trailing slash.
5. Keep Preview deployments enabled for branches. Add each preview origin to `FRONTEND_ORIGIN` only when that preview needs to call the API. Multiple origins can be comma-separated.
6. The build prepares MediaPipe WASM and the hand model under the client public directory, so the deployed browser loads those files from the Pages site rather than a CDN.

## 4. Keep-alive and CI

1. In GitHub Actions secrets, add `HEALTH_URL` with the Render service origin, without `/api/health`.
2. The keep-alive workflow calls `/api/health` every three days to wake Render and query Supabase.
3. The CI workflow installs Node and .NET 10, runs JavaScript checks and unit tests, runs the ASP.NET Core integration tests, and builds the client on pushes and pull requests.

## Environment variable names

| Name | Where it goes | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | Cloudflare Pages build environment | Render API origin used by the browser |
| `DATABASE_URL` | Render service and local shell | Supabase pooled Postgres connection |
| `FRONTEND_ORIGIN` | Render service and local shell | Allowed browser origin(s), comma-separated |
| `ADMIN_TOKEN` | Render service and local shell | Protects `/api/admin/*` |
| `AUTO_MIGRATE` | Render service | Applies pending SQL migrations on startup |
| `RATE_LIMIT_ENABLED` | Optional API setting | Enables per-IP and per-player limits |
| `PORT` | Supplied by Render to the container | Listen port for the Docker image |
| `HEALTH_URL` | GitHub Actions secret | Render origin used by the keep-alive workflow |

Choice: daily readings use the UTC calendar date. Turning After Dark off disables mature selection while retaining the yes/no age confirmation until the player deletes their data.
