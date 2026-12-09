using System.Text.Json;
using HandOfDoom.Api.Contracts;
using HandOfDoom.Api.Data;
using HandOfDoom.Api.Domain;
using HandOfDoom.Api.Infrastructure;
using HandOfDoom.Api.Realtime;
using Microsoft.EntityFrameworkCore;

namespace HandOfDoom.Api.Services;

public sealed class ReadingService(
    AppDbContext db,
    FortuneService fortunes,
    ProgressionService progression,
    SeasonService seasons,
    OracleEventHub events,
    TimeProvider time)
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private static readonly HashSet<string> AllowedSources = new(StringComparer.OrdinalIgnoreCase)
    {
        "scan", "fallback", "daily", "camera", "fate"
    };

    public async Task<ReadingResponse> CreateAsync(
        Player player,
        HandFeatures features,
        string? source,
        bool golden,
        CancellationToken cancellationToken = default)
    {
        var normalizedSource = AllowedSources.Contains(source ?? "") ? source! : "scan";
        var matureAllowed = player.MatureConfirmed && player.MatureEnabled;
        var category = Categories.Classify(features);
        var progress = await progression.EnsureProgressAsync(player, cancellationToken);

        if (golden)
        {
            var spent = await progression.SpendGoldenRerollAsync(player, cancellationToken);
            if (!spent) throw new ApiException(409, "Not enough fate shards for a golden reroll");
        }

        var predictionCategory = category;
        var answer = await db.PlayerOracleAnswers
            .AsNoTracking()
            .Include(item => item.OracleQuestion)
            .Where(item => item.PlayerId == player.Id)
            .OrderByDescending(item => item.AnsweredAt)
            .Take(1)
            .FirstOrDefaultAsync(cancellationToken);
        if (answer is not null && !string.IsNullOrWhiteSpace(answer.OracleQuestion.Category))
        {
            predictionCategory = answer.OracleQuestion.Category;
        }

        var fortune = await fortunes.PickAsync(player.Id, predictionCategory, matureAllowed, cancellationToken);
        if (fortune is null) throw new ApiException(503, "No fortunes are available");

        var isNew = !await db.Readings.AnyAsync(
            reading => reading.PlayerId == player.Id && reading.FortuneId == fortune.Id,
            cancellationToken);
        var season = await seasons.GetCurrentAsync(cancellationToken);
        var today = DateOnly.FromDateTime(time.GetUtcNow().UtcDateTime);
        var streak = Progression.UpdateStreak(progress.ReadingStreak, progress.LastReadDate, today).Streak;
        var rarity = Rarity.ForSeed($"fortune:{fortune.Id}", golden ? "rare" : null);
        var reward = Progression.ReadingReward(rarity.Xp, rarity.Shards, isNew, streak, normalizedSource);

        var reading = new Reading
        {
            PlayerId = player.Id,
            FortuneId = fortune.Id,
            FeaturesJson = JsonSerializer.Serialize(features, JsonOptions),
            Source = normalizedSource,
            CreatedAt = time.GetUtcNow()
        };
        db.Readings.Add(reading);

        var progressionDto = await progression.ApplyReadingAsync(
            player,
            reading,
            rarity,
            reward,
            isNew,
            fortune.Category,
            season,
            cancellationToken);

        events.Publish("reading", new
        {
            rarity = rarity.Id,
            stars = rarity.Stars,
            source = normalizedSource,
            at = time.GetUtcNow()
        });

        return new ReadingResponse(
            reading.Id,
            FortuneService.ToDto(fortune),
            ToDto(rarity),
            new ReadingRewardDto(reward.Xp, reward.Shards, reward.Streak, reward.IsNew),
            progressionDto,
            normalizedSource)
        {
            Answer = new OracleAnswerDto(
                answer?.OracleQuestion.Id ?? 0,
                answer?.OracleQuestion.Text ?? "",
                answer?.OracleQuestion.Category ?? "",
                answer?.Answer ?? "",
                answer?.AnsweredAt ?? DateTimeOffset.UtcNow)
        };
    }

    public async Task<RatingResult> RateAsync(
        Player player,
        long readingId,
        string action,
        CancellationToken cancellationToken = default)
    {
        if (action is not ("accept" or "argue" or "reroll"))
        {
            throw new ApiException(400, "Invalid rating action");
        }

        var reading = await db.Readings.FirstOrDefaultAsync(
            item => item.Id == readingId && item.PlayerId == player.Id,
            cancellationToken);
        if (reading is null) throw new ApiException(404, "Reading not found");
        if (reading.Rating is not null)
        {
            if (reading.Rating == action)
            {
                return new RatingResult(null, await progression.BuildAsync(player, cancellationToken), []);
            }
            throw new ApiException(409, "Reading already rated");
        }

        reading.Rating = action;
        var stat = await db.FortuneStats.FindAsync(new object[] { reading.FortuneId }, cancellationToken);
        if (stat is null)
        {
            stat = new FortuneStat { FortuneId = reading.FortuneId };
            db.FortuneStats.Add(stat);
        }

        switch (action)
        {
            case "accept":
                stat.AcceptCount += 1;
                break;
            case "argue":
                stat.ArgueCount += 1;
                break;
            case "reroll":
                stat.RerollCount += 1;
                break;
        }

        var result = await progression.ApplyRatingAsync(player, action, cancellationToken);
        events.Publish("leaderboard", new { board = "xp", at = time.GetUtcNow() });
        return result;
    }

    public static RarityDto ToDto(RarityTier tier) =>
        new(tier.Id, tier.Name, tier.Stars, tier.Xp, tier.Shards, tier.Color);
}
