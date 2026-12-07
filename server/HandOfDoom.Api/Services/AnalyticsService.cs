using System.Text.Json;
using System.Text.RegularExpressions;
using HandOfDoom.Api.Contracts;
using HandOfDoom.Api.Data;
using HandOfDoom.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HandOfDoom.Api.Services;

public sealed partial class AnalyticsService(AppDbContext db, TimeProvider time, AppOptions options)
{
    [GeneratedRegex("^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,63}$")]
    private static partial Regex EventNamePattern();

    [GeneratedRegex("^[a-zA-Z0-9_-]{0,64}$")]
    private static partial Regex SessionIdPattern();

    public async Task<int> IngestAsync(Player? player, AnalyticsBatchRequest request, CancellationToken cancellationToken = default)
    {
        if (request.Events is null || request.Events.Count == 0) throw new ApiException(400, "No events were supplied");
        if (request.Events.Count > options.MaxAnalyticsBatch) throw new ApiException(400, "Too many events in one batch");

        var now = time.GetUtcNow();
        var accepted = 0;
        foreach (var input in request.Events)
        {
            if (!EventNamePattern().IsMatch(input.Name ?? "")) throw new ApiException(400, "Invalid event name");
            var occurredAt = input.OccurredAt ?? now;
            if (occurredAt < now.AddDays(-30) || occurredAt > now.AddMinutes(5)) occurredAt = now;
            var properties = "{}";
            if (input.Properties is { ValueKind: not JsonValueKind.Undefined and not JsonValueKind.Null })
            {
                properties = JsonSerializer.Serialize(input.Properties.Value, new JsonSerializerOptions(JsonSerializerDefaults.Web));
                if (properties.Length > 4096) throw new ApiException(400, "Event properties are too large");
            }

            var sessionId = string.IsNullOrWhiteSpace(input.SessionId) ? null : input.SessionId.Trim();
            if (sessionId is not null && !SessionIdPattern().IsMatch(sessionId)) throw new ApiException(400, "Invalid session id");

            db.AnalyticsEvents.Add(new AnalyticsEvent
            {
                PlayerId = player?.Id,
                Name = input.Name!,
                OccurredAt = occurredAt,
                ReceivedAt = now,
                PropertiesJson = properties,
                SessionId = sessionId
            });
            accepted += 1;
        }

        await db.SaveChangesAsync(cancellationToken);
        return accepted;
    }

    public async Task<object> OverviewAsync(int days, CancellationToken cancellationToken = default)
    {
        var safeDays = Math.Clamp(days, 1, 90);
        var now = time.GetUtcNow();
        var start = now.AddDays(-safeDays);

        var events = await db.AnalyticsEvents
            .AsNoTracking()
            .Where(item => item.OccurredAt >= start)
            .GroupBy(item => item.Name)
            .Select(group => new { name = group.Key, count = group.Count() })
            .OrderByDescending(item => item.count)
            .Take(50)
            .ToListAsync(cancellationToken);

        var readingRows = await db.Readings
            .AsNoTracking()
            .Where(item => item.CreatedAt >= start)
            .Select(item => new { item.CreatedAt, item.Rarity, item.FortuneId })
            .ToListAsync(cancellationToken);
        var readingsByDay = readingRows
            .GroupBy(item => item.CreatedAt.UtcDateTime.ToString("yyyy-MM-dd"))
            .OrderBy(group => group.Key)
            .Select(group => new { date = group.Key, count = group.Count() })
            .ToList();
        var rarity = readingRows
            .GroupBy(item => item.Rarity ?? "unknown")
            .Select(group => new { rarity = group.Key, count = group.Count() })
            .OrderByDescending(item => item.count)
            .ToList();

        var activeToday = await db.Readings.AsNoTracking()
            .Where(item => item.CreatedAt >= now.AddDays(-1))
            .Select(item => item.PlayerId)
            .Distinct()
            .CountAsync(cancellationToken);
        var activeWeek = await db.Readings.AsNoTracking()
            .Where(item => item.CreatedAt >= now.AddDays(-7))
            .Select(item => item.PlayerId)
            .Distinct()
            .CountAsync(cancellationToken);
        var activeMonth = await db.Readings.AsNoTracking()
            .Where(item => item.CreatedAt >= now.AddDays(-30))
            .Select(item => item.PlayerId)
            .Distinct()
            .CountAsync(cancellationToken);
        var newPlayers = await db.Players.AsNoTracking()
            .Where(item => item.CreatedAt >= start)
            .CountAsync(cancellationToken);

        var feedback = await db.Feedback
            .AsNoTracking()
            .GroupBy(item => item.Status)
            .Select(group => new { status = group.Key, count = group.Count() })
            .ToListAsync(cancellationToken);

        var topFortunes = await (
                from reading in db.Readings.AsNoTracking()
                join fortune in db.Fortunes.AsNoTracking() on reading.FortuneId equals fortune.Id
                where reading.CreatedAt >= start
                group reading by new { fortune.Id, fortune.Opening, fortune.Category } into grouped
                orderby grouped.Count() descending
                select new
                {
                    id = grouped.Key.Id,
                    opening = grouped.Key.Opening,
                    category = grouped.Key.Category,
                    count = grouped.Count()
                })
            .Take(10)
            .ToListAsync(cancellationToken);

        return new
        {
            rangeDays = safeDays,
            generatedAt = now,
            events,
            readingsByDay,
            rarity,
            activePlayers = new { today = activeToday, week = activeWeek, month = activeMonth },
            newPlayers,
            feedback,
            topFortunes
        };
    }
}
