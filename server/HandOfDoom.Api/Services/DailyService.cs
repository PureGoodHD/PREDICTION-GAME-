using HandOfDoom.Api.Contracts;
using HandOfDoom.Api.Data;
using HandOfDoom.Api.Domain;
using HandOfDoom.Api.Infrastructure;
using HandOfDoom.Api.Realtime;
using Microsoft.EntityFrameworkCore;

namespace HandOfDoom.Api.Services;

public sealed class DailyService(
    AppDbContext db,
    FortuneService fortunes,
    ProgressionService progression,
    SeasonService seasons,
    OracleEventHub events,
    TimeProvider time)
{
    public async Task<DailyResponse> ClaimAsync(Player player, CancellationToken cancellationToken = default)
    {
        var today = DateOnly.FromDateTime(time.GetUtcNow().UtcDateTime);
        var dayKey = Progression.DayKey(today);
        var matureAllowed = player.MatureConfirmed && player.MatureEnabled;
        var existing = await db.DailyReadings
            .Include(item => item.Reading)
            .ThenInclude(reading => reading.Fortune)
            .FirstOrDefaultAsync(item => item.PlayerId == player.Id && item.ReadingDate == today, cancellationToken);

        if (existing is not null && (!existing.Reading.Fortune.Mature || matureAllowed))
        {
            var rarity = existing.Reading.Rarity is not null
                ? Rarity.ById(existing.Reading.Rarity)
                : Rarity.ForSeed($"daily:{existing.Reading.FortuneId}:{dayKey}");
            return new DailyResponse(
                existing.ReadingId,
                FortuneService.ToDto(existing.Reading.Fortune),
                player.DailyStreak,
                dayKey,
                ReadingService.ToDto(rarity),
                new ReadingRewardDto(0, 0, player.DailyStreak, false),
                await progression.BuildAsync(player, cancellationToken),
                true
            );
        }

        var category = existing?.Reading.Fortune.Category ?? Categories.ForDate(today);
        var fortune = await fortunes.PickDailyAsync(player.Id, category, matureAllowed, cancellationToken);
        if (fortune is null) throw new ApiException(503, "No fortunes are available");
        var season = await seasons.GetCurrentAsync(cancellationToken);
        var isNew = !await db.Readings.AnyAsync(
            reading => reading.PlayerId == player.Id && reading.FortuneId == fortune.Id,
            cancellationToken);
        var tier = Rarity.ForSeed($"daily:{fortune.Id}:{dayKey}");

        if (existing is not null)
        {
            var replacement = new Reading
            {
                PlayerId = player.Id,
                FortuneId = fortune.Id,
                FeaturesJson = "{}",
                Source = "daily",
                Rarity = tier.Id,
                IsNew = isNew,
                SeasonId = season.Id,
                CreatedAt = time.GetUtcNow()
            };
            db.Readings.Add(replacement);
            await db.SaveChangesAsync(cancellationToken);
            existing.ReadingId = replacement.Id;
            await db.SaveChangesAsync(cancellationToken);
            return new DailyResponse(
                replacement.Id,
                FortuneService.ToDto(fortune),
                player.DailyStreak,
                dayKey,
                ReadingService.ToDto(tier),
                new ReadingRewardDto(0, 0, player.DailyStreak, isNew),
                await progression.BuildAsync(player, cancellationToken),
                true
            );
        }

        var streakUpdate = Progression.UpdateStreak(player.DailyStreak, player.LastDailyDate, today);
        var reading = new Reading
        {
            PlayerId = player.Id,
            FortuneId = fortune.Id,
            FeaturesJson = "{}",
            Source = "daily",
            CreatedAt = time.GetUtcNow()
        };
        db.Readings.Add(reading);
        db.DailyReadings.Add(new DailyReading
        {
            PlayerId = player.Id,
            ReadingDate = today,
            Reading = reading
        });

        var progressionDto = await progression.ApplyDailyAsync(
            player,
            reading,
            tier,
            streakUpdate.Streak,
            isNew,
            fortune.Category,
            season,
            cancellationToken);
        var reward = Progression.DailyReward(streakUpdate.Streak);

        events.Publish("omen", new
        {
            title = "A daily omen has been claimed",
            streak = streakUpdate.Streak,
            at = time.GetUtcNow()
        });

        return new DailyResponse(
            reading.Id,
            FortuneService.ToDto(fortune),
            player.DailyStreak,
            dayKey,
            ReadingService.ToDto(tier),
            new ReadingRewardDto(reward.Xp, reward.Shards, streakUpdate.Streak, isNew),
            progressionDto,
            false
        );
    }
}
