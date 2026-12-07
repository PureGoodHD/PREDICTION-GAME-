using HandOfDoom.Api.Contracts;
using HandOfDoom.Api.Data;
using HandOfDoom.Api.Infrastructure;
using HandOfDoom.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace HandOfDoom.Api.Endpoints;

public static class LeaderboardEndpoints
{
    public static IEndpointRouteBuilder MapLeaderboardEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/leaderboards", async (
            HttpContext context,
            SeasonService seasons,
            string? board,
            int? limit,
            CancellationToken cancellationToken) =>
        {
            var viewer = context.RequestServices.GetRequiredService<PlayerContext>().Player?.Id;
            var result = await seasons.LeaderboardAsync(board ?? "xp", limit ?? 50, viewer, cancellationToken);
            return Results.Ok(result);
        });

        app.MapGet("/api/seasons/current", async (
            HttpContext context,
            SeasonService seasons,
            AppDbContext db,
            CancellationToken cancellationToken) =>
        {
            var season = await seasons.GetCurrentAsync(cancellationToken);
            var viewer = context.RequestServices.GetRequiredService<PlayerContext>().Player?.Id;
            PlayerSeasonStat? stat = null;
            int? position = null;
            if (viewer is not null)
            {
                stat = await db.PlayerSeasonStats
                    .AsNoTracking()
                    .FirstOrDefaultAsync(item => item.PlayerId == viewer && item.SeasonId == season.Id, cancellationToken);
                if (stat is not null)
                {
                    var ahead = await db.PlayerSeasonStats
                        .AsNoTracking()
                        .CountAsync(item => item.SeasonId == season.Id &&
                                            (item.Points > stat.Points ||
                                             (item.Points == stat.Points && item.Readings > stat.Readings)),
                            cancellationToken);
                    position = ahead + 1;
                }
            }

            return Results.Ok(new SeasonSummaryResponse(
                SeasonService.ToDto(season),
                stat?.Points ?? 0,
                stat?.Readings ?? 0,
                stat?.Discoveries ?? 0,
                stat?.BestStreak ?? 0,
                stat?.RarePlusCount ?? 0,
                stat?.MythicCount ?? 0,
                position));
        });

        return app;
    }
}
