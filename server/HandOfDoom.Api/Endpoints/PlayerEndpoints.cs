using HandOfDoom.Api.Contracts;
using HandOfDoom.Api.Data;
using HandOfDoom.Api.Infrastructure;
using HandOfDoom.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace HandOfDoom.Api.Endpoints;

public static class PlayerEndpoints
{
    public static IEndpointRouteBuilder MapPlayerEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/players", async (
            PlayerCreateRequest? body,
            AppDbContext db,
            ProgressionService progression,
            TimeProvider time,
            CancellationToken cancellationToken) =>
        {
            if (body is null) throw new ApiException(400, "Invalid request");
            Validation.RequirePlayerId(body.Id);

            var player = await db.Players
                .Include(item => item.Account)
                .Include(item => item.Progress)
                .FirstOrDefaultAsync(item => item.Id == body.Id, cancellationToken);
            if (player is null)
            {
                player = new Player
                {
                    Id = body.Id,
                    CreatedAt = time.GetUtcNow(),
                    UpdatedAt = time.GetUtcNow()
                };
                db.Players.Add(player);
            }

            await progression.EnsureProgressAsync(player, cancellationToken);
            return Results.Ok(new { id = player.Id });
        });

        app.MapGet("/api/players/me/settings", (HttpContext context) =>
        {
            var player = ApiResults.RequirePlayer(context);
            return Results.Ok(new SettingsResponse(player.MatureConfirmed, player.MatureEnabled));
        });

        app.MapPost("/api/players/me/mature", async (
            MatureRequest? body,
            HttpContext context,
            AppDbContext db,
            TimeProvider time,
            CancellationToken cancellationToken) =>
        {
            Validation.ValidateMature(body);
            var player = ApiResults.RequirePlayer(context);
            if (Validation.MatureEnables(body!))
            {
                player.MatureConfirmed = true;
                player.MatureConfirmedAt = time.GetUtcNow();
                player.MatureEnabled = true;
            }
            else
            {
                player.MatureEnabled = false;
            }

            player.UpdatedAt = time.GetUtcNow();
            await db.SaveChangesAsync(cancellationToken);
            return Results.Ok(new SettingsResponse(player.MatureConfirmed, player.MatureEnabled));
        });

        app.MapGet("/api/players/me/progress", async (
            HttpContext context,
            AppDbContext db,
            ProgressionService progression,
            CancellationToken cancellationToken) =>
        {
            var player = ApiResults.RequirePlayer(context);
            var progress = await progression.BuildAsync(player, cancellationToken);
            var readings = await db.Readings
                .AsNoTracking()
                .CountAsync(reading => reading.PlayerId == player.Id, cancellationToken);
            var collected = await db.Readings
                .AsNoTracking()
                .Where(reading => reading.PlayerId == player.Id)
                .Select(reading => reading.FortuneId)
                .Distinct()
                .CountAsync(cancellationToken);
            var achievements = await (
                    from achievement in db.Achievements.AsNoTracking()
                    join earned in db.PlayerAchievements.AsNoTracking().Where(item => item.PlayerId == player.Id)
                        on achievement.Id equals earned.AchievementId into matches
                    from earned in matches.DefaultIfEmpty()
                    orderby achievement.SortOrder, achievement.Id
                    select new AchievementDto(
                        achievement.Id,
                        achievement.Name,
                        achievement.Description,
                        achievement.Icon,
                        earned == null ? null : (DateTimeOffset?)earned.EarnedAt))
                .ToListAsync(cancellationToken);

            return Results.Ok(new ProgressResponse(readings, collected, achievements, progress));
        });

        app.MapPost("/api/players/me/import", async (
            ProfileImportRequest? body,
            HttpContext context,
            ProgressionService progression,
            CancellationToken cancellationToken) =>
        {
            if (body is null) throw new ApiException(400, "Invalid request");
            var player = ApiResults.RequirePlayer(context);
            var progress = await progression.ImportAsync(player, body, cancellationToken);
            return Results.Ok(progress);
        });

        app.MapPost("/api/players/me/share", async (
            HttpContext context,
            ProgressionService progression,
            CancellationToken cancellationToken) =>
        {
            var player = ApiResults.RequirePlayer(context);
            var progress = await progression.ApplyShareAsync(player, cancellationToken);
            return Results.Ok(progress);
        });

        app.MapPost("/api/players/me/progress/quests/{questId}/claim", async (
            string questId,
            HttpContext context,
            ProgressionService progression,
            CancellationToken cancellationToken) =>
        {
            var player = ApiResults.RequirePlayer(context);
            var (reward, progress) = await progression.ClaimQuestAsync(player, questId, cancellationToken);
            return Results.Ok(new { reward, progression = progress });
        });

        app.MapPost("/api/players/me/favorites/{fortuneId:long}", async (
            long fortuneId,
            HttpContext context,
            CodexService codex,
            CancellationToken cancellationToken) =>
        {
            var player = ApiResults.RequirePlayer(context);
            var favorited = await codex.ToggleFavoriteAsync(player, fortuneId, cancellationToken);
            return Results.Ok(new { favorited });
        });

        app.MapDelete("/api/players/me", async (
            HttpContext context,
            AppDbContext db,
            CancellationToken cancellationToken) =>
        {
            var player = ApiResults.RequirePlayer(context);
            db.Players.Remove(player);
            await db.SaveChangesAsync(cancellationToken);
            return Results.Ok(new { deleted = true });
        });

        return app;
    }
}
