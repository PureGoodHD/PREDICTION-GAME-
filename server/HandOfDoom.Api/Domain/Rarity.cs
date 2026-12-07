namespace HandOfDoom.Api.Domain;

public sealed record RarityTier(string Id, string Name, int Stars, int Weight, int Xp, int Shards, string Color);

public static class Rarity
{
    public static readonly RarityTier[] Tiers =
    [
        new("common", "Common", 1, 46, 0, 0, "#b9b2a7"),
        new("uncommon", "Uncommon", 2, 27, 12, 0, "#7fd6a4"),
        new("rare", "Rare", 3, 16, 30, 1, "#6cc4ff"),
        new("epic", "Epic", 4, 8, 65, 2, "#c39bff"),
        new("mythic", "Mythic", 5, 3, 120, 4, "#ffd166")
    ];

    private static readonly Dictionary<string, RarityTier> ByIdValue =
        Tiers.ToDictionary(tier => tier.Id, StringComparer.OrdinalIgnoreCase);

    public static RarityTier ById(string? id)
    {
        return id is not null && ByIdValue.TryGetValue(id, out var tier) ? tier : Tiers[0];
    }

    public static uint HashString(string? value)
    {
        var hash = 2166136261u;
        foreach (var character in value ?? "")
        {
            hash ^= character;
            hash = unchecked(hash * 16777619u);
        }
        return hash;
    }

    public static RarityTier ForSeed(string seed, string? minTier = null)
    {
        var roll = (int)(HashString(seed) % 100);
        var tier = Tiers[^1];
        var cumulative = 0;
        foreach (var candidate in Tiers)
        {
            cumulative += candidate.Weight;
            if (roll < cumulative)
            {
                tier = candidate;
                break;
            }
        }

        if (minTier is not null)
        {
            var floor = Array.FindIndex(Tiers, candidate => string.Equals(candidate.Id, minTier, StringComparison.OrdinalIgnoreCase));
            var current = Array.IndexOf(Tiers, tier);
            if (floor >= 0 && current < floor) tier = Tiers[floor];
        }

        return tier;
    }

    public static RarityTier ForFortune(long fortuneId) => ForSeed($"fortune:{fortuneId}");

    public static RarityTier ForReading(long readingId, string opening, string closing) =>
        ForSeed($"{readingId}:{opening}:{closing}");

    public static bool IsRareOrBetter(RarityTier tier) => tier.Stars >= 3;
}
