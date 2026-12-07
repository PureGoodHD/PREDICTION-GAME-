namespace HandOfDoom.Api.Domain;

public sealed record RankInfo(int Level, string Name, string Sigil, string Blurb);
public sealed record LevelInfo(int Level, long Xp, int Into, int Needed, int Percent, long Spent);
public sealed record Reward(int Xp, int Shards, int Favor = 0);
public sealed record ReadingReward(int Xp, int Shards, int Streak, bool IsNew);
public sealed record StreakUpdate(int Streak, DateOnly LastDate, bool Advanced);
public sealed record FavorBand(string Id, string Label, string[] Lines);

public static class Progression
{
    public const int MaxLevel = 40;
    public const int LevelUpShards = 2;

    public static readonly RankInfo[] Ranks =
    [
        new(1, "Palm Curious", "✋", "You looked. That is most of the job."),
        new(3, "Rune Dabbler", "✦", "Small symbols, large confidence."),
        new(5, "Omen Apprentice", "☾", "The moon has your number now."),
        new(8, "Hand Whisperer", "✧", "You speak fluent knuckle."),
        new(12, "Doom Prophet", "◉", "Your predictions are legally ominous."),
        new(16, "Cosmic Menace", "☄", "The stars have filed a complaint."),
        new(21, "Certified Oracle", "♛", "The certificate is imaginary but framed."),
        new(27, "Fate Itself", "∞", "Please stop reading your own palm.")
    ];

    public static int XpToNext(int level)
    {
        var safeLevel = Math.Clamp(level <= 0 ? 1 : level, 1, MaxLevel);
        return 90 + (safeLevel - 1) * 60;
    }

    public static LevelInfo LevelFromXp(long xp)
    {
        var total = Math.Max(0, xp);
        var level = 1;
        var spent = 0L;
        while (level < MaxLevel)
        {
            var needed = XpToNext(level);
            if (total - spent < needed) break;
            spent += needed;
            level += 1;
        }

        var required = XpToNext(level);
        var into = level >= MaxLevel ? required : (int)Math.Min(required, total - spent);
        return new LevelInfo(
            level,
            total,
            into,
            required,
            level >= MaxLevel ? 100 : (int)Math.Round(into / (double)required * 100),
            spent
        );
    }

    public static RankInfo RankForLevel(int level)
    {
        var rank = Ranks[0];
        foreach (var candidate in Ranks)
        {
            if (level >= candidate.Level) rank = candidate;
        }
        return rank;
    }

    public static RankInfo? NextRank(int level) => Ranks.FirstOrDefault(candidate => candidate.Level > level);

    public static int LevelUpShardsAwarded(long beforeXp, long afterXp)
    {
        var before = LevelFromXp(Math.Max(0, beforeXp)).Level;
        var after = LevelFromXp(Math.Max(0, afterXp)).Level;
        return Math.Max(0, after - before) * LevelUpShards;
    }

    public static ReadingReward ReadingReward(int rarityXp, int rarityShards, bool isNew, int streak, string source)
    {
        var camera = string.Equals(source, "camera", StringComparison.OrdinalIgnoreCase);
        var xp = 18 + Math.Max(0, rarityXp) + (isNew ? 12 : 0) + Math.Min(15, Math.Max(0, streak) * 2) + (camera ? 8 : 0);
        var shards = 1 + Math.Max(0, rarityShards) + (isNew ? 1 : 0) + (camera ? 1 : 0);
        return new ReadingReward(xp, shards, streak, isNew);
    }

    public static Reward? ActionReward(string action) => action switch
    {
        "accept" => new Reward(6, 0, 6),
        "argue" => new Reward(5, 0, -5),
        "reroll" => new Reward(2, 0, -2),
        "golden" => new Reward(0, 0, -3),
        _ => null
    };

    public static Reward DailyReward(int streak)
    {
        var safeStreak = Math.Max(1, streak);
        return new Reward(
            20 + Math.Min(40, safeStreak * 4),
            2 + Math.Min(6, safeStreak / 2)
        );
    }

    public static StreakUpdate UpdateStreak(int streak, DateOnly? lastDate, DateOnly today)
    {
        if (lastDate == today)
        {
            return new StreakUpdate(Math.Max(1, streak), today, false);
        }

        var next = lastDate is not null && lastDate.Value.AddDays(1) == today ? Math.Max(0, streak) + 1 : 1;
        return new StreakUpdate(next, today, true);
    }

    public static int AdjustFavor(int favor, int delta)
    {
        return Math.Clamp((int)Math.Round((double)Math.Max(0, favor) + delta), 0, 100);
    }

    public static FavorBand FavorBandFor(int favor)
    {
        var value = Math.Clamp(favor, 0, 100);
        if (value >= 85)
        {
            return new FavorBand("radiant", "Radiant",
            [
                "You could palm-read a brick and it would thank you.",
                "The oracle has framed your last reading. It is being modest about the frame.",
                "The stars are behaving. This is suspicious, but enjoy it."
            ]);
        }
        if (value >= 65)
        {
            return new FavorBand("warm", "Warm",
            [
                "The oracle has decided you are one of its favorite little mortals.",
                "Your hand is giving main-character energy, and the oracle is taking notes.",
                "A pleasant omen is hovering nearby, pretending it was not waiting for you."
            ]);
        }
        if (value >= 40)
        {
            return new FavorBand("neutral", "Neutral",
            [
                "The oracle is watching with the enthusiasm of a cat near a closed door.",
                "Your destiny is technically in progress.",
                "The cosmos has reviewed your file and requested a snack."
            ]);
        }
        if (value >= 20)
        {
            return new FavorBand("sour", "Sour",
            [
                "The oracle has started taking your objections personally.",
                "Your palm is fine. Your attitude has been noted.",
                "The stars are still willing to help, but they want an apology."
            ]);
        }
        return new FavorBand("hostile", "Hostile",
        [
            "The oracle is composing a strongly worded omen about you.",
            "Your next prediction may arrive in an unmarked envelope.",
            "The cosmos has muted you, but is still reading the messages."
        ]);
    }

    public static string DayKey(DateOnly date) => date.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture);
}
