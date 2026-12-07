namespace HandOfDoom.Api.Domain;

public sealed record AchievementDefinition(
    string Id,
    string Name,
    string Description,
    string Icon,
    string Metric,
    int Target,
    int SortOrder
);

public sealed record AchievementSnapshot(
    int Readings,
    int Argues,
    int Accepts,
    int Rerolls,
    int Camera,
    int Daily,
    int NewFortunes,
    int Collected,
    int DailyStreak,
    int BestStreak,
    int GoldenRerolls,
    int Shares,
    int Level,
    IReadOnlySet<string> Categories
);

public static class Achievements
{
    public static readonly AchievementDefinition[] Definitions =
    [
        new("first_reading", "Palm Pilot", "Receive your first reading.", "✋", "readings", 1, 10),
        new("argue_five", "Appeals Department", "Argue with five fortunes.", "⚡", "argues", 5, 20),
        new("accept_five", "Fine, I Accept", "Accept five fortunes.", "♡", "accepts", 5, 30),
        new("collect_wide", "Open Spaces", "Collect a wide-hand fortune.", "↔", "category:wide", 1, 40),
        new("collect_thumb", "Thumbs Up-ish", "Collect a thumb fortune.", "☝", "category:thumb", 1, 50),
        new("collect_fist", "Steady Resolve", "Collect a fist fortune.", "✊", "category:fist", 1, 60),
        new("collect_small", "Small Wonders", "Collect a small-hand fortune.", "·", "category:small", 1, 70),
        new("collect_balanced", "Even Keel", "Collect a balanced-hand fortune.", "⚖", "category:balanced", 1, 80),
        new("first_daily", "Daily Omen", "Claim your first daily reading.", "☀", "daily", 1, 90),
        new("streak_seven", "Calendar Menace", "Keep a seven-day reading streak.", "🔥", "dailyStreak", 7, 100),
        new("reroll_five", "Again, But Worse", "Reroll five readings.", "↻", "rerolls", 5, 110),
        new("golden_first", "Gilded Grip", "Spend fate shards on a golden reroll.", "✦", "goldenRerolls", 1, 120),
        new("collector_ten", "Cabinet of Curiosities", "Collect ten distinct fortunes.", "▣", "collected", 10, 130),
        new("collector_twentyfive", "Archivist of Doom", "Collect twenty-five distinct fortunes.", "▤", "collected", 25, 140),
        new("share_first", "Bad News Travels", "Make your first share card.", "↗", "shares", 1, 150),
        new("level_ten", "Double Digits", "Reach level ten.", "✧", "level", 10, 160)
    ];

    public static IReadOnlyList<string> Evaluate(AchievementSnapshot snapshot)
    {
        var earned = new List<string>();
        foreach (var definition in Definitions)
        {
            var current = definition.Metric switch
            {
                "readings" => snapshot.Readings,
                "argues" => snapshot.Argues,
                "accepts" => snapshot.Accepts,
                "rerolls" => snapshot.Rerolls,
                "camera" => snapshot.Camera,
                "daily" => snapshot.Daily,
                "newFortunes" => snapshot.NewFortunes,
                "collected" => snapshot.Collected,
                "dailyStreak" => snapshot.DailyStreak,
                "bestStreak" => snapshot.BestStreak,
                "goldenRerolls" => snapshot.GoldenRerolls,
                "shares" => snapshot.Shares,
                "level" => snapshot.Level,
                _ when definition.Metric.StartsWith("category:", StringComparison.Ordinal) =>
                    snapshot.Categories.Contains(definition.Metric["category:".Length..]) ? 1 : 0,
                _ => 0
            };

            if (current >= definition.Target) earned.Add(definition.Id);
        }

        return earned;
    }
}
