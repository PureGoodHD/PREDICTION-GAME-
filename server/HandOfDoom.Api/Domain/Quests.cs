namespace HandOfDoom.Api.Domain;

public sealed record QuestDefinition(
    string Id,
    string Icon,
    string Title,
    string Blurb,
    int Target,
    string Event,
    int Xp,
    int Shards
);

public sealed record QuestState(
    QuestDefinition Definition,
    int Progress,
    bool Claimed,
    bool Notified,
    DateOnly Date
);

public sealed record QuestEventResult(IReadOnlyList<QuestState> Quests, IReadOnlyList<QuestState> Completed);

public static class Quests
{
    public static readonly QuestDefinition[] Pool =
    [
        new("reading", "✦", "Open the veil", "Receive one reading.", 1, "reading", 30, 3),
        new("camera", "◉", "Face the lens", "Get a reading with the camera.", 1, "camera", 45, 5),
        new("argue", "⚡", "Talk back", "Argue with the oracle once.", 1, "argue", 25, 2),
        new("accept", "♡", "Surrender", "Accept two fortunes.", 2, "accept", 35, 3),
        new("discover", "✧", "New to you", "Discover two new fortunes.", 2, "newFortune", 50, 5),
        new("reroll", "↻", "Not that one", "Reroll two readings.", 2, "reroll", 30, 3),
        new("daily", "☀", "Daily devotion", "Claim today's omen.", 1, "daily", 40, 4),
        new("share", "↗", "Spread the doom", "Make a share card.", 1, "share", 30, 3)
    ];

    private static readonly Dictionary<string, QuestDefinition> ByIdValue =
        Pool.ToDictionary(quest => quest.Id, StringComparer.Ordinal);

    public static QuestDefinition? ById(string id) => ByIdValue.GetValueOrDefault(id);

    public static IReadOnlyList<QuestDefinition> CreateDailyQuests(DateOnly date)
    {
        var remaining = Pool.ToList();
        var chosen = new List<QuestDefinition>();
        var seed = Rarity.HashString($"quests:{Progression.DayKey(date)}");
        while (chosen.Count < 3 && remaining.Count > 0)
        {
            seed = unchecked(seed * 1664525u + 1013904223u);
            var index = (int)(seed % (uint)remaining.Count);
            chosen.Add(remaining[index]);
            remaining.RemoveAt(index);
        }

        return chosen;
    }

    public static QuestEventResult ApplyEvent(IReadOnlyList<QuestState> quests, string eventName, int amount = 1)
    {
        var step = Math.Max(0, amount);
        var completed = new List<QuestState>();
        var next = new List<QuestState>(quests.Count);
        foreach (var quest in quests)
        {
            if (quest.Claimed || quest.Definition.Event != eventName || quest.Progress >= quest.Definition.Target)
            {
                next.Add(quest);
                continue;
            }

            var progress = Math.Min(quest.Definition.Target, Math.Max(0, quest.Progress) + step);
            var updated = quest with { Progress = progress };
            if (progress >= quest.Definition.Target && !quest.Claimed) completed.Add(updated);
            next.Add(updated);
        }

        return new QuestEventResult(next, completed);
    }

    public static (IReadOnlyList<QuestState> Quests, Reward? Reward) Claim(IReadOnlyList<QuestState> quests, string id)
    {
        Reward? reward = null;
        var next = new List<QuestState>(quests.Count);
        foreach (var quest in quests)
        {
            if (quest.Definition.Id == id && !quest.Claimed && quest.Progress >= quest.Definition.Target)
            {
                reward = new Reward(quest.Definition.Xp, quest.Definition.Shards);
                next.Add(quest with { Claimed = true });
            }
            else
            {
                next.Add(quest);
            }
        }

        return (next, reward);
    }
}
