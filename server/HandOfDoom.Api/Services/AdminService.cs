using System.Text.Json;
using HandOfDoom.Api.Contracts;
using HandOfDoom.Api.Data;
using HandOfDoom.Api.Domain;
using HandOfDoom.Api.Infrastructure;
using HandOfDoom.Api.Realtime;
using Microsoft.EntityFrameworkCore;

namespace HandOfDoom.Api.Services;

public sealed class AdminService(AppDbContext db, AppOptions options, TimeProvider time, OracleEventHub events)
{
    private static readonly string[] RequiredFingers = ["thumb", "index", "middle", "ring", "pinky"];

    public bool IsAuthorized(HttpContext context)
    {
        if (string.IsNullOrWhiteSpace(options.AdminToken)) return false;
        var header = context.Request.Headers.Authorization.ToString();
        if (!header.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase)) return false;
        return TokenService.FixedTimeEquals(header["Bearer ".Length..].Trim(), options.AdminToken);
    }

    public async Task<AdminStatsResponse> StatsAsync(CancellationToken cancellationToken = default)
    {
        var today = DateOnly.FromDateTime(time.GetUtcNow().UtcDateTime);
        var players = await db.Players.CountAsync(cancellationToken);
        var activeFortunes = await db.Fortunes.CountAsync(fortune => fortune.Active, cancellationToken);
        var readings = await db.Readings.CountAsync(cancellationToken);
        var mature = await db.Fortunes
            .GroupBy(fortune => fortune.Mature)
            .Select(group => new { mature = group.Key, count = group.Count() })
            .OrderBy(item => item.mature)
            .ToListAsync(cancellationToken);
        var activeSeasons = await db.Seasons.CountAsync(season => season.IsActive, cancellationToken);
        var newFeedback = await db.Feedback.CountAsync(item => item.Status == "new", cancellationToken);
        var readingsToday = await db.Readings.CountAsync(
            item => item.CreatedAt >= new DateTimeOffset(today.ToDateTime(TimeOnly.MinValue), TimeSpan.Zero),
            cancellationToken);
        return new AdminStatsResponse(
            players,
            activeFortunes,
            readings,
            mature.Cast<object>().ToList(),
            activeSeasons,
            newFeedback,
            readingsToday
        );
    }

    public async Task<object> ListFortunesAsync(
        string? query,
        string? category,
        string? pack,
        bool? active,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var safePage = Math.Max(1, page);
        var safeSize = Math.Clamp(pageSize, 1, 100);
        var fortunes = db.Fortunes.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(query))
        {
            var value = query.Trim().ToLowerInvariant();
            fortunes = fortunes.Where(fortune =>
                fortune.Opening.ToLower().Contains(value) ||
                fortune.Closing.ToLower().Contains(value) ||
                fortune.Category.ToLower().Contains(value));
        }
        if (!string.IsNullOrWhiteSpace(category)) fortunes = fortunes.Where(fortune => fortune.Category == category);
        if (!string.IsNullOrWhiteSpace(pack)) fortunes = fortunes.Where(fortune => fortune.Pack == pack);
        if (active is not null) fortunes = fortunes.Where(fortune => fortune.Active == active);

        var total = await fortunes.CountAsync(cancellationToken);
        var rows = await fortunes
            .OrderByDescending(fortune => fortune.Id)
            .Skip((safePage - 1) * safeSize)
            .Take(safeSize)
            .ToListAsync(cancellationToken);
        return new
        {
            page = safePage,
            pageSize = safeSize,
            total,
            items = rows.Select(ToDto).ToList()
        };
    }

    public async Task<AdminFortuneDto> CreateFortuneAsync(AdminFortuneInput input, CancellationToken cancellationToken = default)
    {
        ValidateFortune(input);
        var fortune = new Fortune
        {
            Category = input.Category,
            Tags = CleanTags(input.Tags),
            Pack = input.Pack,
            Weight = input.Weight,
            Active = input.Active,
            Opening = input.Opening.Trim(),
            FingerLinesJson = FortuneService.SerializeFingerLines(input.FingerLines),
            Closing = input.Closing.Trim(),
            Mature = input.Mature,
            CreatedAt = time.GetUtcNow(),
            UpdatedAt = time.GetUtcNow()
        };
        db.Fortunes.Add(fortune);
        await db.SaveChangesAsync(cancellationToken);
        await AuditAsync("create", "fortune", fortune.Id.ToString(), new { fortune.Category, fortune.Pack }, cancellationToken);
        return ToDto(fortune);
    }

    public async Task<AdminFortuneDto> UpdateFortuneAsync(long id, AdminFortuneInput input, CancellationToken cancellationToken = default)
    {
        ValidateFortune(input);
        var fortune = await db.Fortunes.FirstOrDefaultAsync(item => item.Id == id, cancellationToken)
            ?? throw new ApiException(404, "Fortune not found");
        fortune.Category = input.Category;
        fortune.Tags = CleanTags(input.Tags);
        fortune.Pack = input.Pack;
        fortune.Weight = input.Weight;
        fortune.Active = input.Active;
        fortune.Opening = input.Opening.Trim();
        fortune.FingerLinesJson = FortuneService.SerializeFingerLines(input.FingerLines);
        fortune.Closing = input.Closing.Trim();
        fortune.Mature = input.Mature;
        fortune.UpdatedAt = time.GetUtcNow();
        await db.SaveChangesAsync(cancellationToken);
        await AuditAsync("update", "fortune", id.ToString(), new { fortune.Category, fortune.Pack }, cancellationToken);
        return ToDto(fortune);
    }

    public async Task<AdminFortuneDto> SetActiveAsync(long id, bool active, CancellationToken cancellationToken = default)
    {
        var fortune = await db.Fortunes.FirstOrDefaultAsync(item => item.Id == id, cancellationToken)
            ?? throw new ApiException(404, "Fortune not found");
        fortune.Active = active;
        fortune.UpdatedAt = time.GetUtcNow();
        await db.SaveChangesAsync(cancellationToken);
        await AuditAsync(active ? "activate" : "deactivate", "fortune", id.ToString(), new { active }, cancellationToken);
        return ToDto(fortune);
    }

    public async Task DeleteFortuneAsync(long id, CancellationToken cancellationToken = default)
    {
        var fortune = await db.Fortunes.FirstOrDefaultAsync(item => item.Id == id, cancellationToken)
            ?? throw new ApiException(404, "Fortune not found");
        fortune.Active = false;
        fortune.UpdatedAt = time.GetUtcNow();
        await db.SaveChangesAsync(cancellationToken);
        await AuditAsync("soft_delete", "fortune", id.ToString(), new { }, cancellationToken);
    }

    public async Task<object> ListFeedbackAsync(string? status, int page, int pageSize, CancellationToken cancellationToken = default)
    {
        var safePage = Math.Max(1, page);
        var safeSize = Math.Clamp(pageSize, 1, 100);
        var query = db.Feedback.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(status)) query = query.Where(item => item.Status == status);
        var total = await query.CountAsync(cancellationToken);
        var rows = await query
            .OrderByDescending(item => item.CreatedAt)
            .Skip((safePage - 1) * safeSize)
            .Take(safeSize)
            .Select(item => new AdminFeedbackDto(
                item.Id,
                item.PlayerId,
                item.Kind,
                item.Message,
                item.Status,
                item.AdminNote,
                item.CreatedAt,
                item.UpdatedAt))
            .ToListAsync(cancellationToken);
        return new { page = safePage, pageSize = safeSize, total, items = rows };
    }

    public async Task<AdminFeedbackDto> UpdateFeedbackAsync(
        long id,
        string status,
        string? note,
        CancellationToken cancellationToken = default)
    {
        if (status is not ("new" or "reviewing" or "resolved" or "spam")) throw new ApiException(400, "Invalid feedback status");
        var feedback = await db.Feedback.FirstOrDefaultAsync(item => item.Id == id, cancellationToken)
            ?? throw new ApiException(404, "Feedback not found");
        feedback.Status = status;
        feedback.AdminNote = string.IsNullOrWhiteSpace(note) ? null : note.Trim()[..Math.Min(note.Trim().Length, 2000)];
        feedback.UpdatedAt = time.GetUtcNow();
        await db.SaveChangesAsync(cancellationToken);
        await AuditAsync("update", "feedback", id.ToString(), new { status }, cancellationToken);
        return new AdminFeedbackDto(
            feedback.Id,
            feedback.PlayerId,
            feedback.Kind,
            feedback.Message,
            feedback.Status,
            feedback.AdminNote,
            feedback.CreatedAt,
            feedback.UpdatedAt
        );
    }

    public async Task<object> ListPlayersAsync(string? query, int page, int pageSize, CancellationToken cancellationToken = default)
    {
        var safePage = Math.Max(1, page);
        var safeSize = Math.Clamp(pageSize, 1, 100);
        var players = db.Players.AsNoTracking()
            .Include(player => player.Account)
            .Include(player => player.Progress)
            .AsQueryable();
        if (!string.IsNullOrWhiteSpace(query))
        {
            var value = query.Trim().ToLowerInvariant();
            players = players.Where(player =>
                (player.DisplayName != null && player.DisplayName.ToLower().Contains(value)) ||
                (player.Account != null && player.Account.Email.ToLower().Contains(value)));
        }

        var total = await players.CountAsync(cancellationToken);
        var rows = await players
            .OrderByDescending(player => player.CreatedAt)
            .Skip((safePage - 1) * safeSize)
            .Take(safeSize)
            .ToListAsync(cancellationToken);
        var items = rows.Select(player =>
        {
            var progress = player.Progress;
            var level = Progression.LevelFromXp(progress?.Xp ?? 0);
            return new AdminPlayerDto(
                player.Id,
                SeasonService.DisplayNameFor(player),
                player.Account?.Email,
                player.Account is null,
                progress?.Xp ?? 0,
                level.Level,
                progress?.Shards ?? 0,
                progress?.ReadingCount ?? 0,
                player.DailyStreak,
                player.CreatedAt
            );
        }).ToList();
        return new { page = safePage, pageSize = safeSize, total, items };
    }

    public async Task<object> CreateOmenAsync(GlobalOmenInput input, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(input.Title) || input.Title.Length > 80) throw new ApiException(400, "Omen title is required");
        if (string.IsNullOrWhiteSpace(input.Message) || input.Message.Length > 300) throw new ApiException(400, "Omen message is required");
        if (input.Kind is not ("omen" or "season" or "event" or "maintenance")) throw new ApiException(400, "Invalid omen kind");
        var omen = new GlobalOmen
        {
            Title = input.Title.Trim(),
            Message = input.Message.Trim(),
            Kind = input.Kind,
            StartsAt = input.StartsAt ?? time.GetUtcNow(),
            EndsAt = input.EndsAt,
            Active = true,
            CreatedAt = time.GetUtcNow()
        };
        db.GlobalOmens.Add(omen);
        await db.SaveChangesAsync(cancellationToken);
        await AuditAsync("create", "omen", omen.Id.ToString(), new { omen.Kind }, cancellationToken);
        events.Publish("omen", new { title = omen.Title, message = omen.Message, kind = omen.Kind, at = time.GetUtcNow() });
        return new { omen.Id, omen.Title, omen.Message, omen.Kind, omen.StartsAt, omen.EndsAt };
    }

    public async Task<object> ListSeasonsAsync(CancellationToken cancellationToken = default)
    {
        var seasons = await db.Seasons
            .AsNoTracking()
            .OrderByDescending(season => season.StartsAt)
            .ToListAsync(cancellationToken);
        return new { items = seasons };
    }

    public async Task<object> CreateSeasonAsync(AdminSeasonInput input, CancellationToken cancellationToken = default)
    {
        var key = (input.Key ?? "").Trim().ToLowerInvariant();
        if (key.Length is < 3 or > 32 || key.Any(character => !char.IsAsciiLetterOrDigit(character) && character != '-'))
        {
            throw new ApiException(400, "Season key must be 3-32 lowercase letters, digits, or dashes");
        }
        var name = (input.Name ?? "").Trim();
        if (name.Length is < 2 or > 80) throw new ApiException(400, "Season name must be between 2 and 80 characters");
        var startsAt = input.StartsAt ?? time.GetUtcNow();
        var endsAt = input.EndsAt ?? startsAt.AddMonths(3);
        if (endsAt <= startsAt) throw new ApiException(400, "Season end must be after its start");
        if (await db.Seasons.AnyAsync(season => season.Key == key, cancellationToken))
        {
            throw new ApiException(409, "A season with that key already exists");
        }

        var created = new Season
        {
            Key = key,
            Name = name,
            StartsAt = startsAt,
            EndsAt = endsAt,
            IsActive = input.IsActive ?? true,
            CreatedAt = time.GetUtcNow()
        };
        db.Seasons.Add(created);
        await db.SaveChangesAsync(cancellationToken);
        await AuditAsync("create", "season", created.Id.ToString(), new { created.Key }, cancellationToken);
        return new { created.Id, created.Key, created.Name, created.StartsAt, created.EndsAt, created.IsActive };
    }

    public async Task<object> SetSeasonActiveAsync(int id, bool active, CancellationToken cancellationToken = default)
    {
        var season = await db.Seasons.FirstOrDefaultAsync(item => item.Id == id, cancellationToken)
            ?? throw new ApiException(404, "Season not found");
        season.IsActive = active;
        await db.SaveChangesAsync(cancellationToken);
        await AuditAsync(active ? "activate" : "deactivate", "season", id.ToString(), new { active }, cancellationToken);
        return new { season.Id, season.Key, season.Name, season.StartsAt, season.EndsAt, season.IsActive };
    }

    public async Task<object> ListAuditAsync(int limit, CancellationToken cancellationToken = default)
    {
        var rows = await db.AdminAuditLogs.AsNoTracking()
            .OrderByDescending(item => item.CreatedAt)
            .Take(Math.Clamp(limit, 1, 200))
            .ToListAsync(cancellationToken);
        return new { items = rows };
    }

    private async Task AuditAsync(string action, string entity, string entityId, object details, CancellationToken cancellationToken)
    {
        db.AdminAuditLogs.Add(new AdminAuditLog
        {
            Action = action,
            Entity = entity,
            EntityId = entityId,
            DetailsJson = JsonSerializer.Serialize(details),
            CreatedAt = time.GetUtcNow()
        });
        await db.SaveChangesAsync(cancellationToken);
    }

    private static void ValidateFortune(AdminFortuneInput input)
    {
        if (!Categories.IsValid(input.Category)) throw new ApiException(400, "Invalid fortune category");
        if (input.Pack is not ("default" or "after_dark")) throw new ApiException(400, "Invalid fortune pack");
        if (input.Mature != (input.Pack == "after_dark")) throw new ApiException(400, "Mature fortunes must use the after_dark pack");
        if (input.Weight is < 1 or > 1000) throw new ApiException(400, "Weight must be between 1 and 1000");
        if (string.IsNullOrWhiteSpace(input.Opening) || input.Opening.Length > 500) throw new ApiException(400, "Opening must be between 1 and 500 characters");
        if (string.IsNullOrWhiteSpace(input.Closing) || input.Closing.Length > 500) throw new ApiException(400, "Closing must be between 1 and 500 characters");
        if (input.FingerLines is null || RequiredFingers.Any(finger => !input.FingerLines.ContainsKey(finger) || string.IsNullOrWhiteSpace(input.FingerLines[finger])))
        {
            throw new ApiException(400, "All five finger lines are required");
        }
        if (input.FingerLines.Values.Any(value => value.Length > 300)) throw new ApiException(400, "Finger lines are too long");
        var tags = CleanTags(input.Tags);
        if (tags.Length > 12 || tags.Any(tag => tag.Length > 32)) throw new ApiException(400, "Too many tags");
    }

    private static string[] CleanTags(string[]? tags) =>
        (tags ?? [])
            .Select(tag => (tag ?? "").Trim())
            .Where(tag => tag.Length > 0)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(12)
            .ToArray();

    private static AdminFortuneDto ToDto(Fortune fortune) => new(
        fortune.Id,
        fortune.Category,
        fortune.Tags,
        fortune.Pack,
        fortune.Weight,
        fortune.Active,
        fortune.Opening,
        FortuneService.ParseFingerLines(fortune.FingerLinesJson),
        fortune.Closing,
        fortune.Mature,
        fortune.CreatedAt,
        fortune.UpdatedAt
    );
}
