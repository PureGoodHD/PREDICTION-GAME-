using HandOfDoom.Api.Contracts;
using HandOfDoom.Api.Data;
using HandOfDoom.Api.Domain;
using HandOfDoom.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HandOfDoom.Api.Services;

public sealed class ProgressionService(AppDbContext db, SeasonService seasons, TimeProvider time)
{
    public async Task<PlayerProgress> EnsureProgressAsync(Player player, CancellationToken cancellationToken = default)
    {
        if (player.Progress is not null) return player.Progress;
        var progress = await db.PlayerProgress.FindAsync(new object[] { player.Id }, cancellationToken);
        if (progress is null)
        {
            progress = new PlayerProgress { PlayerId = player.Id, Favor = 50 };
            db.PlayerProgress.Add(progress);
            try
            {
                await db.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateException)
            {
                db.Entry(progress).State = EntityState.Detached;
                progress = await db.PlayerProgress.FindAsync(new object[] { player.Id }, cancellationToken)
                    ?? throw new InvalidOperationException("Could not create or reload player progress.");
            }
        }
        player.Progress = progress;
        return progress;
    }

    public async Task<IReadOnlyList<PlayerQuest>> EnsureQuestsAsync(Guid playerId, DateOnly date, CancellationToken cancellationToken = default)
    {
        var existing = await db.PlayerQuests
            .Where(quest => quest.PlayerId == playerId && quest.QuestDate == date)
            .ToListAsync(cancellationToken);
        var definitions = Quests.CreateDailyQuests(date);
        if (existing.Count < 3)
        {
            var keys = existing.Select(quest => quest.QuestKey).ToHashSet(StringComparer.Ordinal);
            foreach (var definition in definitions)
            {
                if (keys.Contains(definition.Id)) continue;
                db.PlayerQuests.Add(new PlayerQuest
                {
                    PlayerId = playerId,
                    QuestDate = date,
                    QuestKey = definition.Id,
                    Progress = 0,
                    Target = definition.Target,
                    Xp = definition.Xp,
                    Shards = definition.Shards
                });
            }

            try
            {
                await db.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateException)
            {
                foreach (var entry in db.ChangeTracker.Entries<PlayerQuest>()
                             .Where(entry => entry.State == EntityState.Added)
                             .ToList())
                {
                    entry.State = EntityState.Detached;
                }
            }

            existing = await db.PlayerQuests
                .Where(quest => quest.PlayerId == playerId && quest.QuestDate == date)
                .ToListAsync(cancellationToken);
        }

        var order = definitions
            .Select((definition, index) => new { definition.Id, Index = index })
            .ToDictionary(item => item.Id, item => item.Index, StringComparer.Ordinal);
        return existing
            .OrderBy(quest => order.GetValueOrDefault(quest.QuestKey, 99))
            .ThenBy(quest => quest.Id)
            .ToList();
    }

    public async Task<ProgressionDto> BuildAsync(Player player, CancellationToken cancellationToken = default)
    {
        var today = Today();
        var progress = await EnsureProgressAsync(player, cancellationToken);
        var quests = await EnsureQuestsAsync(player.Id, today, cancellationToken);
        var earned = await db.PlayerAchievements
            .AsNoTracking()
            .Where(item => item.PlayerId == player.Id)
            .Select(item => item.AchievementId)
            .ToListAsync(cancellationToken);
        var categories = await db.Readings
            .AsNoTracking()
            .Where(reading => reading.PlayerId == player.Id)
            .Join(db.Fortunes.AsNoTracking(), reading => reading.FortuneId, fortune => fortune.Id, (reading, fortune) => fortune.Category)
            .GroupBy(category => category)
            .Select(group => new { Category = group.Key, Count = group.Count() })
            .ToListAsync(cancellationToken);
        var collected = await db.Readings
            .AsNoTracking()
            .Where(reading => reading.PlayerId == player.Id)
            .Select(reading => reading.FortuneId)
            .Distinct()
            .CountAsync(cancellationToken);

        var level = Progression.LevelFromXp(progress.Xp);
        var rank = Progression.RankForLevel(level.Level);
        var nextRank = Progression.NextRank(level.Level);
        var questDtos = quests.Select(ToDto).ToList();
        var categoryCounts = categories.ToDictionary(item => item.Category, item => item.Count, StringComparer.Ordinal);

        return new ProgressionDto(
            2,
            progress.Xp,
            progress.Shards,
            progress.Favor,
            progress.ReadingStreak,
            progress.LastReadDate is null ? null : Progression.DayKey(progress.LastReadDate.Value),
            player.DailyStreak,
            player.LastDailyDate is null ? null : Progression.DayKey(player.LastDailyDate.Value),
            Progression.DayKey(today),
            questDtos,
            new StatsDto(
                progress.ReadingCount,
                progress.ArgueCount,
                progress.AcceptCount,
                progress.RerollCount,
                progress.CameraCount,
                progress.DailyCount,
                progress.NewFortuneCount,
                collected,
                categoryCounts,
                progress.GoldenRerollCount,
                progress.ShareCount
            ),
            earned.OrderBy(id => id, StringComparer.Ordinal).ToList(),
            true,
            new LevelDto(level.Level, level.Xp, level.Into, level.Needed, level.Percent, level.Spent),
            new RankDto(rank.Level, rank.Name, rank.Sigil, rank.Blurb),
            nextRank is null ? null : new RankDto(nextRank.Level, nextRank.Name, nextRank.Sigil, nextRank.Blurb)
        );
    }

    public async Task<IReadOnlyList<QuestState>> ApplyQuestEventAsync(
        Guid playerId,
        DateOnly date,
        string eventName,
        int amount = 1,
        CancellationToken cancellationToken = default)
    {
        var rows = await EnsureQuestsAsync(playerId, date, cancellationToken);
        var states = rows.Select(ToState).ToList();
        var result = Quests.ApplyEvent(states, eventName, amount);
        var byKey = result.Quests.ToDictionary(quest => quest.Definition.Id, StringComparer.Ordinal);
        foreach (var row in rows)
        {
            if (byKey.TryGetValue(row.QuestKey, out var state)) row.Progress = state.Progress;
        }
        return result.Completed;
    }

    public async Task<RatingResult> ApplyRatingAsync(Player player, string action, CancellationToken cancellationToken = default)
    {
        var reward = Progression.ActionReward(action) ?? throw new ApiException(400, "Invalid rating action");
        var progress = await EnsureProgressAsync(player, cancellationToken);
        var today = Today();
        var xpBefore = progress.Xp;
        progress.Xp += reward.Xp;
        progress.Shards += reward.Shards + Progression.LevelUpShardsAwarded(xpBefore, progress.Xp);
        progress.Favor = Progression.AdjustFavor(progress.Favor, reward.Favor);
        switch (action)
        {
            case "accept":
                progress.AcceptCount += 1;
                break;
            case "argue":
                progress.ArgueCount += 1;
                break;
            case "reroll":
                progress.RerollCount += 1;
                break;
        }

        await ApplyQuestEventAsync(player.Id, today, action, 1, cancellationToken);
        var unlocked = await GrantAchievementsAsync(player, cancellationToken: cancellationToken);
        await seasons.ApplyPointsAsync(player.Id, reward.Xp, cancellationToken);
        await db.SaveChangesAsync(cancellationToken);
        var progression = await BuildAsync(player, cancellationToken);
        return new RatingResult(
            new RewardDto(reward.Xp, reward.Shards, reward.Favor),
            progression,
            unlocked
        );
    }

    public async Task<ProgressionDto> ApplyShareAsync(Player player, CancellationToken cancellationToken = default)
    {
        var progress = await EnsureProgressAsync(player, cancellationToken);
        progress.ShareCount += 1;
        await ApplyQuestEventAsync(player.Id, Today(), "share", 1, cancellationToken);
        await GrantAchievementsAsync(player, cancellationToken: cancellationToken);
        await db.SaveChangesAsync(cancellationToken);
        return await BuildAsync(player, cancellationToken);
    }

    public async Task<ProgressionDto> ApplyReadingAsync(
        Player player,
        Reading reading,
        RarityTier rarity,
        ReadingReward reward,
        bool isNew,
        string category,
        Season season,
        CancellationToken cancellationToken = default)
    {
        var progress = await EnsureProgressAsync(player, cancellationToken);
        var today = Today();
        var xpBefore = progress.Xp;
        progress.Xp += reward.Xp;
        progress.Shards += reward.Shards + Progression.LevelUpShardsAwarded(xpBefore, progress.Xp);
        progress.ReadingCount += 1;
        progress.ReadingStreak = reward.Streak;
        progress.LastReadDate = today;
        progress.BestStreak = Math.Max(progress.BestStreak, reward.Streak);
        if (string.Equals(reading.Source, "camera", StringComparison.OrdinalIgnoreCase)) progress.CameraCount += 1;
        if (isNew) progress.NewFortuneCount += 1;

        reading.Rarity = rarity.Id;
        reading.XpAwarded = reward.Xp;
        reading.ShardsAwarded = reward.Shards;
        reading.IsNew = isNew;
        reading.SeasonId = season.Id;

        await ApplyQuestEventAsync(player.Id, today, "reading", 1, cancellationToken);
        if (string.Equals(reading.Source, "camera", StringComparison.OrdinalIgnoreCase))
        {
            await ApplyQuestEventAsync(player.Id, today, "camera", 1, cancellationToken);
        }
        if (isNew) await ApplyQuestEventAsync(player.Id, today, "newFortune", 1, cancellationToken);

        await GrantAchievementsAsync(player, category, isNew, cancellationToken);
        await seasons.ApplyReadingAsync(player.Id, season, reward.Xp, isNew, rarity, progress.BestStreak, cancellationToken);
        await db.SaveChangesAsync(cancellationToken);
        return await BuildAsync(player, cancellationToken);
    }

    public async Task<ProgressionDto> ApplyDailyAsync(
        Player player,
        Reading reading,
        RarityTier rarity,
        int nextStreak,
        bool isNew,
        string category,
        Season season,
        CancellationToken cancellationToken = default)
    {
        var progress = await EnsureProgressAsync(player, cancellationToken);
        var today = Today();
        var reward = Progression.DailyReward(nextStreak);
        var xpBefore = progress.Xp;
        progress.Xp += reward.Xp;
        progress.Shards += reward.Shards + Progression.LevelUpShardsAwarded(xpBefore, progress.Xp);
        progress.DailyCount += 1;
        progress.BestStreak = Math.Max(progress.BestStreak, nextStreak);
        player.DailyStreak = nextStreak;
        player.LastDailyDate = today;

        reading.Rarity = rarity.Id;
        reading.XpAwarded = reward.Xp;
        reading.ShardsAwarded = reward.Shards;
        reading.IsNew = isNew;
        reading.SeasonId = season.Id;

        await ApplyQuestEventAsync(player.Id, today, "daily", 1, cancellationToken);
        await GrantAchievementsAsync(player, category, isNew, cancellationToken);
        await seasons.ApplyReadingAsync(player.Id, season, reward.Xp, isNew, rarity, progress.BestStreak, cancellationToken);
        await db.SaveChangesAsync(cancellationToken);
        return await BuildAsync(player, cancellationToken);
    }

    public async Task<bool> SpendGoldenRerollAsync(Player player, CancellationToken cancellationToken = default)
    {
        var progress = await EnsureProgressAsync(player, cancellationToken);
        if (progress.Shards < 2) return false;
        progress.Shards -= 2;
        progress.GoldenRerollCount += 1;
        progress.Favor = Progression.AdjustFavor(progress.Favor, -3);
        await GrantAchievementsAsync(player, cancellationToken: cancellationToken);
        return true;
    }

    public async Task<(RewardDto Reward, ProgressionDto Progression)> ClaimQuestAsync(
        Player player,
        string questId,
        CancellationToken cancellationToken = default)
    {
        var today = Today();
        var rows = await EnsureQuestsAsync(player.Id, today, cancellationToken);
        var row = rows.FirstOrDefault(item => item.QuestKey == questId);
        if (row is null) throw new ApiException(404, "Quest not found");
        if (row.ClaimedAt is not null) throw new ApiException(409, "Quest already claimed");
        if (row.Progress < row.Target) throw new ApiException(409, "Quest is not complete");

        row.ClaimedAt = time.GetUtcNow();
        var progress = await EnsureProgressAsync(player, cancellationToken);
        var xpBefore = progress.Xp;
        progress.Xp += row.Xp;
        progress.Shards += row.Shards + Progression.LevelUpShardsAwarded(xpBefore, progress.Xp);
        await GrantAchievementsAsync(player, cancellationToken: cancellationToken);
        await seasons.ApplyPointsAsync(player.Id, row.Xp, cancellationToken);
        await db.SaveChangesAsync(cancellationToken);
        return (new RewardDto(row.Xp, row.Shards), await BuildAsync(player, cancellationToken));
    }

    public async Task<ProgressionDto> ImportAsync(Player player, ProfileImportRequest request, CancellationToken cancellationToken = default)
    {
        var progress = await EnsureProgressAsync(player, cancellationToken);
        if (player.LegacyProgressImported) return await BuildAsync(player, cancellationToken);

        var hasServerProgress =
            progress.Xp > 0 ||
            progress.Shards > 0 ||
            progress.ReadingCount > 0 ||
            progress.CameraCount > 0 ||
            progress.AcceptCount > 0 ||
            progress.ArgueCount > 0 ||
            progress.RerollCount > 0 ||
            progress.DailyCount > 0 ||
            await db.Readings.AnyAsync(reading => reading.PlayerId == player.Id, cancellationToken);
        if (hasServerProgress)
        {
            player.LegacyProgressImported = true;
            try
            {
                await db.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateConcurrencyException)
            {
            }
            return await BuildAsync(player, cancellationToken);
        }

        progress.Xp = Math.Max(progress.Xp, Math.Clamp(request.Xp, 0, 10_000));
        progress.Shards = Math.Max(progress.Shards, Math.Clamp(request.Shards, 0, 2_000));
        progress.Favor = Math.Max(progress.Favor, Math.Clamp(request.Favor, 0, 100));
        progress.ReadingStreak = Math.Max(progress.ReadingStreak, Math.Clamp(request.Streak, 0, 3_650));
        player.DailyStreak = Math.Max(player.DailyStreak, Math.Clamp(request.DailyStreak, 0, 3_650));
        progress.BestStreak = Math.Max(progress.BestStreak, Math.Max(progress.ReadingStreak, player.DailyStreak));
        var today = Today();
        if (DateOnly.TryParseExact(request.LastReadDate, "yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.None, out var lastRead) &&
            lastRead <= today &&
            lastRead >= today.AddYears(-10) &&
            (progress.LastReadDate is null || lastRead > progress.LastReadDate))
        {
            progress.LastReadDate = lastRead;
        }
        if (DateOnly.TryParseExact(request.DailyClaimedDate, "yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.None, out var lastDaily) &&
            lastDaily <= today &&
            lastDaily >= today.AddYears(-10) &&
            (player.LastDailyDate is null || lastDaily > player.LastDailyDate))
        {
            player.LastDailyDate = lastDaily;
        }

        var stats = request.Stats;
        if (stats is not null)
        {
            progress.ReadingCount = Math.Max(progress.ReadingCount, Math.Clamp(stats.Readings, 0, 10_000));
            progress.ArgueCount = Math.Max(progress.ArgueCount, Math.Clamp(stats.Argues, 0, 10_000));
            progress.AcceptCount = Math.Max(progress.AcceptCount, Math.Clamp(stats.Accepts, 0, 10_000));
            progress.RerollCount = Math.Max(progress.RerollCount, Math.Clamp(stats.Rerolls, 0, 10_000));
            progress.CameraCount = Math.Max(progress.CameraCount, Math.Clamp(stats.Camera, 0, 10_000));
            progress.DailyCount = Math.Max(progress.DailyCount, Math.Clamp(stats.Daily, 0, 10_000));
            progress.NewFortuneCount = Math.Max(progress.NewFortuneCount, Math.Clamp(stats.NewFortunes, 0, 10_000));
            progress.GoldenRerollCount = Math.Max(progress.GoldenRerollCount, Math.Clamp(stats.GoldenRerolls, 0, 10_000));
            progress.ShareCount = Math.Max(progress.ShareCount, Math.Clamp(stats.Shares, 0, 10_000));
        }

        player.LegacyProgressImported = true;
        await GrantAchievementsAsync(player, cancellationToken: cancellationToken);
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            throw new ApiException(409, "Legacy progress has already been imported");
        }
        return await BuildAsync(player, cancellationToken);
    }

    public async Task<IReadOnlyList<string>> GrantAchievementsAsync(
        Player player,
        string? pendingCategory = null,
        bool pendingNewFortune = false,
        CancellationToken cancellationToken = default)
    {
        var progress = await EnsureProgressAsync(player, cancellationToken);
        var categories = await db.Readings
            .AsNoTracking()
            .Where(reading => reading.PlayerId == player.Id)
            .Join(db.Fortunes.AsNoTracking(), reading => reading.FortuneId, fortune => fortune.Id, (reading, fortune) => fortune.Category)
            .Distinct()
            .ToListAsync(cancellationToken);
        var categorySet = categories.ToHashSet(StringComparer.Ordinal);
        if (pendingCategory is not null) categorySet.Add(pendingCategory);
        var collected = await db.Readings
            .AsNoTracking()
            .Where(reading => reading.PlayerId == player.Id)
            .Select(reading => reading.FortuneId)
            .Distinct()
            .CountAsync(cancellationToken);
        if (pendingNewFortune) collected += 1;
        var level = Progression.LevelFromXp(progress.Xp);
        var snapshot = new AchievementSnapshot(
            progress.ReadingCount,
            progress.ArgueCount,
            progress.AcceptCount,
            progress.RerollCount,
            progress.CameraCount,
            progress.DailyCount,
            progress.NewFortuneCount,
            collected,
            player.DailyStreak,
            progress.BestStreak,
            progress.GoldenRerollCount,
            progress.ShareCount,
            level.Level,
            categorySet
        );
        var earned = Achievements.Evaluate(snapshot);
        var known = await db.Achievements.AsNoTracking().Select(item => item.Id).ToListAsync(cancellationToken);
        var knownSet = known.ToHashSet(StringComparer.Ordinal);
        var owned = await db.PlayerAchievements
            .Where(item => item.PlayerId == player.Id)
            .Select(item => item.AchievementId)
            .ToListAsync(cancellationToken);
        var ownedSet = owned.ToHashSet(StringComparer.Ordinal);
        ownedSet.UnionWith(db.PlayerAchievements.Local
            .Where(item => item.PlayerId == player.Id)
            .Select(item => item.AchievementId));
        var unlocked = new List<string>();
        foreach (var id in earned.Where(id => knownSet.Contains(id) && !ownedSet.Contains(id)))
        {
            db.PlayerAchievements.Add(new PlayerAchievement { PlayerId = player.Id, AchievementId = id });
            unlocked.Add(id);
        }
        return unlocked;
    }

    private DateOnly Today() => DateOnly.FromDateTime(time.GetUtcNow().UtcDateTime);

    private static QuestDto ToDto(PlayerQuest row)
    {
        var definition = Quests.ById(row.QuestKey);
        return new QuestDto(
            row.QuestKey,
            definition?.Icon ?? "✦",
            definition?.Title ?? row.QuestKey,
            definition?.Blurb ?? "",
            row.Target,
            definition?.Event ?? "",
            row.Xp,
            row.Shards,
            row.Progress,
            row.ClaimedAt is not null,
            false,
            Progression.DayKey(row.QuestDate)
        );
    }

    private static QuestState ToState(PlayerQuest row)
    {
        var definition = Quests.ById(row.QuestKey) ?? new QuestDefinition(
            row.QuestKey, "✦", row.QuestKey, "", row.Target, "", row.Xp, row.Shards);
        return new QuestState(definition, row.Progress, row.ClaimedAt is not null, false, row.QuestDate);
    }
}
