using HandOfDoom.Api.Data;
using HandOfDoom.Api.Domain;
using HandOfDoom.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace HandOfDoom.Api.Tests;

public sealed class DomainTests
{
    [Fact]
    public void Rarity_is_deterministic_and_respects_floors()
    {
        var first = Rarity.ForFortune(42);
        var second = Rarity.ForFortune(42);
        Assert.Equal(first.Id, second.Id);
        Assert.InRange(first.Stars, 1, 5);
        Assert.True(Rarity.ForSeed("anything", "rare").Stars >= 3);
        Assert.Equal("mythic", Rarity.ForSeed("anything", "mythic").Id);
    }

    [Fact]
    public void Level_curve_matches_client_rules()
    {
        var level1 = Progression.LevelFromXp(0);
        Assert.Equal(1, level1.Level);
        Assert.Equal(90, level1.Needed);
        Assert.Equal(0, level1.Into);

        var level2 = Progression.LevelFromXp(90);
        Assert.Equal(2, level2.Level);
        Assert.Equal(150, level2.Needed);

        var maximum = Progression.LevelFromXp(1_000_000);
        Assert.Equal(Progression.MaxLevel, maximum.Level);
        Assert.Equal(100, maximum.Percent);
        Assert.Equal("Palm Curious", Progression.RankForLevel(1).Name);
        Assert.Equal("Fate Itself", Progression.RankForLevel(40).Name);
    }

    [Fact]
    public void Streak_advances_once_per_day()
    {
        var today = new DateOnly(2026, 12, 6);
        var advanced = Progression.UpdateStreak(3, today.AddDays(-1), today);
        Assert.Equal(4, advanced.Streak);
        Assert.True(advanced.Advanced);

        var sameDay = Progression.UpdateStreak(3, today, today);
        Assert.Equal(3, sameDay.Streak);
        Assert.False(sameDay.Advanced);

        var reset = Progression.UpdateStreak(9, today.AddDays(-3), today);
        Assert.Equal(1, reset.Streak);
        Assert.True(reset.Advanced);
    }

    [Fact]
    public void Daily_quests_are_deterministic_and_claimable()
    {
        var date = new DateOnly(2026, 12, 6);
        var quests = Quests.CreateDailyQuests(date);
        Assert.Equal(3, quests.Count);
        Assert.Equal(3, quests.Select(quest => quest.Id).Distinct().Count());
        Assert.Equal(quests.Select(quest => quest.Id), Quests.CreateDailyQuests(date).Select(quest => quest.Id));

        var target = quests[0];
        var states = quests.Select(quest => new QuestState(quest, 0, false, false, date)).ToList();
        var result = Quests.ApplyEvent(states, target.Event, target.Target);
        Assert.Contains(result.Completed, quest => quest.Definition.Id == target.Id);

        var (claimed, reward) = Quests.Claim(result.Quests, target.Id);
        Assert.NotNull(reward);
        Assert.Equal(target.Xp, reward!.Xp);
        Assert.True(claimed.Single(quest => quest.Definition.Id == target.Id).Claimed);
    }

    [Fact]
    public void Achievements_unlock_from_snapshot()
    {
        var snapshot = new AchievementSnapshot(
            Readings: 1,
            Argues: 5,
            Accepts: 5,
            Rerolls: 5,
            Camera: 1,
            Daily: 1,
            NewFortunes: 1,
            Collected: 10,
            DailyStreak: 7,
            BestStreak: 7,
            GoldenRerolls: 1,
            Shares: 1,
            Level: 10,
            Categories: new HashSet<string>(["wide", "thumb", "fist", "small", "balanced"])
        );

        var earned = Achievements.Evaluate(snapshot);
        Assert.Contains("first_reading", earned);
        Assert.Contains("argue_five", earned);
        Assert.Contains("accept_five", earned);
        Assert.Contains("reroll_five", earned);
        Assert.Contains("streak_seven", earned);
        Assert.Contains("collect_wide", earned);
        Assert.Contains("collector_ten", earned);
        Assert.Contains("level_ten", earned);
        Assert.DoesNotContain("collector_twentyfive", earned);
    }

    [Fact]
    public void Categories_classify_hand_features()
    {
        var fingers = new HandFingers(0.4, 0.5, 0.5, 0.5, 0.5);
        Assert.Equal("small", Categories.Classify(new HandFeatures(0.1, 0.5, 0.4, 0.2, fingers)));
        Assert.Equal("fist", Categories.Classify(new HandFeatures(0.4, 0.5, 0.3, 0.8, fingers)));
        Assert.Equal("wide", Categories.Classify(new HandFeatures(0.4, 1.2, 0.4, 0.2, fingers)));
        Assert.Equal("thumb", Categories.Classify(new HandFeatures(0.4, 0.5, 0.8, 0.2, fingers)));
        Assert.Equal("balanced", Categories.Classify(new HandFeatures(0.4, 0.5, 0.4, 0.2, fingers)));
    }

    [Fact]
    public async Task Fortune_picker_respects_mature_setting()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase($"fortune-picker-{Guid.NewGuid():N}")
            .Options;
        await using var db = new AppDbContext(options);
        var playerId = Guid.NewGuid();
        db.Players.Add(new Player { Id = playerId });

        const string lines = "{\"thumb\":\"t\",\"index\":\"i\",\"middle\":\"m\",\"ring\":\"r\",\"pinky\":\"p\"}";
        var allAges = new Fortune
        {
            Category = "balanced",
            Pack = "default",
            Opening = "All ages",
            FingerLinesJson = lines,
            Closing = "Closing",
            Mature = false,
            Active = true,
            Weight = 1
        };
        var mature = new Fortune
        {
            Category = "balanced",
            Pack = "after_dark",
            Opening = "Mature",
            FingerLinesJson = lines,
            Closing = "Closing",
            Mature = true,
            Active = true,
            Weight = 1
        };
        db.Fortunes.AddRange(allAges, mature);
        await db.SaveChangesAsync();
        db.Readings.Add(new Reading
        {
            PlayerId = playerId,
            FortuneId = allAges.Id,
            FeaturesJson = "{}",
            Source = "scan"
        });
        await db.SaveChangesAsync();

        var service = new FortuneService(db);
        var forbidden = await service.PickAsync(playerId, "balanced", false);
        Assert.NotNull(forbidden);
        Assert.False(forbidden!.Mature);

        var allowed = await service.PickAsync(playerId, "balanced", true);
        Assert.NotNull(allowed);
        Assert.True(allowed!.Mature);
    }
}
