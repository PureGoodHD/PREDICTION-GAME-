using HandOfDoom.Api.Contracts;
using HandOfDoom.Api.Data;
using HandOfDoom.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace HandOfDoom.Api.Services;

public sealed class SeasonService(AppDbContext db)
{
    private static readonly string[] SeasonNames =
    [
        "Season of the Long Night",
        "Season of Salt and Starlight",
        "Season of the Paper Moon",
        "Season of Small Prophecies"
    ];

    public async Task<Season> GetCurrentAsync(CancellationToken cancellationToken = default)
    {
        var now = DateTimeOffset.UtcNow;
        var season = await db.Seasons
            .Where(item => item.IsActive && item.StartsAt <= now && item.EndsAt > now)
            .OrderByDescending(item => item.StartsAt)
            .FirstOrDefaultAsync(cancellationToken);
        if (season is not null) return season;

        var quarter = (now.Month - 1) / 3 + 1;
        var start = new DateTimeOffset(now.Year, (quarter - 1) * 3 + 1, 1, 0, 0, 0, TimeSpan.Zero);
        var end = start.AddMonths(3);
        var key = $"{now.Year}-q{quarter}";
        season = await db.Seasons.FirstOrDefaultAsync(item => item.Key == key, cancellationToken);
        if (season is null)
        {
            season = new Season
            {
                Key = key,
                Name = SeasonNames[(quarter - 1) % SeasonNames.Length],
                StartsAt = start,
                EndsAt = end,
                IsActive = true
            };
            db.Seasons.Add(season);
            await db.SaveChangesAsync(cancellationToken);
        }

        return season;
    }

    public async Task ApplyReadingAsync(
        Guid playerId,
        Season season,
        int xp,
        bool isNew,
        RarityTier rarity,
        int bestStreak,
        CancellationToken cancellationToken = default)
    {
        var stat = await db.PlayerSeasonStats.FindAsync(new object[] { playerId, season.Id }, cancellationToken);
        if (stat is null)
        {
            stat = new PlayerSeasonStat { PlayerId = playerId, SeasonId = season.Id };
            db.PlayerSeasonStats.Add(stat);
        }

        stat.Points += Math.Max(0, xp);
        stat.Readings += 1;
        if (isNew) stat.Discoveries += 1;
        stat.BestStreak = Math.Max(stat.BestStreak, bestStreak);
        if (rarity.Stars >= 3) stat.RarePlusCount += 1;
        if (rarity.Id == "mythic") stat.MythicCount += 1;
        stat.UpdatedAt = DateTimeOffset.UtcNow;
    }

    public async Task ApplyPointsAsync(Guid playerId, int points, CancellationToken cancellationToken = default)
    {
        var season = await GetCurrentAsync(cancellationToken);
        var stat = await db.PlayerSeasonStats.FindAsync(new object[] { playerId, season.Id }, cancellationToken);
        if (stat is null)
        {
            stat = new PlayerSeasonStat { PlayerId = playerId, SeasonId = season.Id };
            db.PlayerSeasonStats.Add(stat);
        }
        stat.Points += Math.Max(0, points);
        stat.UpdatedAt = DateTimeOffset.UtcNow;
    }

    public async Task<LeaderboardResponse> LeaderboardAsync(
        string board,
        int limit,
        Guid? viewerId,
        CancellationToken cancellationToken = default)
    {
        var season = await GetCurrentAsync(cancellationToken);
        var safeLimit = Math.Clamp(limit, 1, 100);
        var normalizedBoard = board switch
        {
            "readings" => "readings",
            "streak" => "streak",
            "rarity" => "rarity",
            "discoveries" => "discoveries",
            _ => "xp"
        };

        IQueryable<PlayerSeasonStat> query = db.PlayerSeasonStats
            .AsNoTracking()
            .Where(stat => stat.SeasonId == season.Id)
            .Include(stat => stat.Player)
            .ThenInclude(player => player.Account)
            .Include(stat => stat.Player)
            .ThenInclude(player => player.Progress);

        query = normalizedBoard switch
        {
            "readings" => query.OrderByDescending(stat => stat.Readings).ThenByDescending(stat => stat.Points),
            "streak" => query.OrderByDescending(stat => stat.BestStreak).ThenByDescending(stat => stat.Points),
            "rarity" => query.OrderByDescending(stat => stat.MythicCount).ThenByDescending(stat => stat.RarePlusCount).ThenByDescending(stat => stat.Points),
            "discoveries" => query.OrderByDescending(stat => stat.Discoveries).ThenByDescending(stat => stat.Points),
            _ => query.OrderByDescending(stat => stat.Points).ThenByDescending(stat => stat.Readings)
        };

        var rows = await query.Take(safeLimit).ToListAsync(cancellationToken);
        var entries = rows.Select((stat, index) =>
        {
            var xp = stat.Player.Progress?.Xp ?? 0;
            var level = Progression.LevelFromXp(xp);
            var rank = Progression.RankForLevel(level.Level);
            var score = normalizedBoard switch
            {
                "readings" => stat.Readings,
                "streak" => stat.BestStreak,
                "rarity" => stat.MythicCount * 1000L + stat.RarePlusCount,
                "discoveries" => stat.Discoveries,
                _ => stat.Points
            };
            return new LeaderboardEntryDto(
                index + 1,
                DisplayNameFor(stat.Player),
                level.Level,
                rank.Name,
                score,
                viewerId is not null && viewerId == stat.PlayerId
            );
        }).ToList();

        return new LeaderboardResponse(ToDto(season), normalizedBoard, entries, DateTimeOffset.UtcNow);
    }

    public static SeasonDto ToDto(Season season) =>
        new(season.Id, season.Key, season.Name, season.StartsAt, season.EndsAt);

    public static string DisplayNameFor(Player player)
    {
        if (!string.IsNullOrWhiteSpace(player.Account?.DisplayName)) return player.Account.DisplayName;
        if (!string.IsNullOrWhiteSpace(player.DisplayName)) return player.DisplayName;
        return $"Palm {player.Id.ToString("N")[..6].ToUpperInvariant()}";
    }
}
