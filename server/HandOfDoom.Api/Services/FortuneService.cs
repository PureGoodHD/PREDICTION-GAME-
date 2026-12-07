using System.Text.Json;
using HandOfDoom.Api.Contracts;
using HandOfDoom.Api.Data;
using HandOfDoom.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace HandOfDoom.Api.Services;

public sealed class FortuneService(AppDbContext db)
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<Fortune?> PickAsync(Guid playerId, string category, bool matureAllowed, CancellationToken cancellationToken = default)
    {
        var eligible = await AllowedQuery(playerId, category, matureAllowed)
            .OrderBy(fortune => fortune.Id)
            .Take(500)
            .ToListAsync(cancellationToken);
        if (eligible.Count > 0) return ChooseWeighted(eligible);

        var repeated = await db.Fortunes
            .AsNoTracking()
            .Where(fortune => fortune.Active && fortune.Category == category && (!fortune.Mature || matureAllowed))
            .OrderBy(fortune => fortune.Id)
            .Take(500)
            .ToListAsync(cancellationToken);
        if (repeated.Count > 0) return ChooseWeighted(repeated);

        var fallback = await db.Fortunes
            .AsNoTracking()
            .Where(fortune => fortune.Active && (!fortune.Mature || matureAllowed))
            .OrderBy(fortune => fortune.Id)
            .Take(500)
            .ToListAsync(cancellationToken);
        return fallback.Count == 0 ? null : ChooseWeighted(fallback);
    }

    public async Task<Fortune?> PickDailyAsync(Guid playerId, string category, bool matureAllowed, CancellationToken cancellationToken = default)
    {
        return await PickAsync(playerId, category, matureAllowed, cancellationToken);
    }

    public async Task<Fortune?> GetByIdAsync(long id, CancellationToken cancellationToken = default) =>
        await db.Fortunes.AsNoTracking().FirstOrDefaultAsync(fortune => fortune.Id == id, cancellationToken);

    public static Fortune ChooseWeighted(IReadOnlyList<Fortune> rows)
    {
        var total = rows.Sum(row => Math.Max(1, row.Weight));
        var point = Random.Shared.NextDouble() * total;
        foreach (var row in rows)
        {
            point -= Math.Max(1, row.Weight);
            if (point <= 0) return row;
        }
        return rows[^1];
    }

    public static FortuneDto ToDto(Fortune fortune, bool? favorited = null) => new(
        fortune.Id,
        fortune.Category,
        fortune.Opening,
        ParseFingerLines(fortune.FingerLinesJson),
        fortune.Closing,
        fortune.Mature,
        fortune.Tags,
        fortune.Pack,
        favorited
    );

    public static Dictionary<string, string> ParseFingerLines(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return [];
        try
        {
            return JsonSerializer.Deserialize<Dictionary<string, string>>(json, JsonOptions) ?? [];
        }
        catch (JsonException)
        {
            return [];
        }
    }

    public static string SerializeFingerLines(Dictionary<string, string> lines) =>
        JsonSerializer.Serialize(lines, JsonOptions);

    private IQueryable<Fortune> AllowedQuery(Guid playerId, string category, bool matureAllowed) =>
        db.Fortunes
            .AsNoTracking()
            .Where(fortune => fortune.Active && fortune.Category == category && (!fortune.Mature || matureAllowed))
            .Where(fortune => !db.Readings.Any(reading => reading.PlayerId == playerId && reading.FortuneId == fortune.Id));
}
