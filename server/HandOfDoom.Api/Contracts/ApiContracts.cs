using System.Text.Json;
using System.Text.Json.Serialization;

namespace HandOfDoom.Api.Contracts;

public sealed record RarityDto(string Id, string Name, int Stars, int Xp, int Shards, string Color);

public sealed record RewardDto(int Xp, int Shards, int Favor = 0);

public sealed record FortuneDto(
    long Id,
    string Category,
    string Opening,
    Dictionary<string, string> FingerLines,
    string Closing,
    bool Mature,
    string[]? Tags = null,
    string? Pack = null,
    bool? Favorited = null
);

public sealed record RankDto(int Level, string Name, string Sigil, string Blurb);

public sealed record LevelDto(int Level, long Xp, int Into, int Needed, int Percent, long Spent);

public sealed record QuestDto(
    string Id,
    string Icon,
    string Title,
    string Blurb,
    int Target,
    string Event,
    int Xp,
    int Shards,
    int Progress,
    bool Claimed,
    bool Notified,
    string Date
);

public sealed record StatsDto(
    int Readings,
    int Argues,
    int Accepts,
    int Rerolls,
    int Camera,
    int Daily,
    int NewFortunes,
    int Collected,
    Dictionary<string, int> Categories,
    int GoldenRerolls,
    int Shares
);

public sealed record ProgressionDto(
    int Version,
    long Xp,
    int Shards,
    int Favor,
    int Streak,
    string? LastReadDate,
    int DailyStreak,
    string? DailyClaimedDate,
    string? QuestDate,
    IReadOnlyList<QuestDto> Quests,
    StatsDto Stats,
    IReadOnlyList<string> EarnedAchievements,
    bool AchievementsInitialized,
    LevelDto LevelInfo,
    RankDto Rank,
    RankDto? NextRank
);

public sealed record ReadingResponse(
    long ReadingId,
    FortuneDto Fortune,
    RarityDto Rarity,
    ReadingRewardDto Rewards,
    ProgressionDto Progression,
    string Source)
{
    public OracleAnswerDto? Answer { get; init; }
}

public sealed record ReadingRewardDto(int Xp, int Shards, int Streak, bool IsNew);

public sealed record DailyResponse(
    long ReadingId,
    FortuneDto Fortune,
    int Streak,
    string Date,
    RarityDto Rarity,
    ReadingRewardDto Rewards,
    ProgressionDto Progression,
    bool AlreadyClaimed
);

public sealed record AchievementDto(
    string Id,
    string Name,
    string Description,
    string Icon,
    [property: JsonPropertyName("earned_at")] DateTimeOffset? EarnedAt
);

public sealed record ProgressResponse(
    int Readings,
    int Collected,
    IReadOnlyList<AchievementDto> Achievements,
    ProgressionDto Progression
);

public sealed record SettingsResponse(bool MatureConfirmed, bool MatureEnabled);

public sealed record PlayerCreateRequest(Guid Id);

public sealed record PlayerDto(
    Guid Id,
    string DisplayName,
    string? Email,
    bool IsGuest
);

public sealed record AuthResponse(
    string Token,
    DateTimeOffset ExpiresAt,
    PlayerDto Player,
    ProgressionDto Progression
);

public sealed record RateResponse(
    bool Ok,
    ProgressionDto Progression,
    RewardDto? Reward,
    IReadOnlyList<string> AchievementsUnlocked
);

public sealed record SeasonDto(
    int Id,
    string Key,
    string Name,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt
);

public sealed record LeaderboardEntryDto(
    int Rank,
    string DisplayName,
    int Level,
    string RankName,
    long Score,
    bool IsMe
);

public sealed record LeaderboardResponse(
    SeasonDto Season,
    string Board,
    IReadOnlyList<LeaderboardEntryDto> Entries,
    DateTimeOffset GeneratedAt
);

public sealed record CodexResponse(IReadOnlyList<FortuneDto> Fortunes, int Total);

public sealed record ProfileStatsImport(
    int Readings,
    int Argues,
    int Accepts,
    int Rerolls,
    int Camera,
    int Daily,
    int NewFortunes,
    int GoldenRerolls = 0,
    int Shares = 0
);

public sealed record ProfileImportRequest(
    long Xp,
    int Shards,
    int Favor,
    int Streak,
    string? LastReadDate,
    int DailyStreak,
    string? DailyClaimedDate,
    ProfileStatsImport? Stats
);

public sealed record RatingResult(
    RewardDto? Reward,
    ProgressionDto Progression,
    IReadOnlyList<string> AchievementsUnlocked
);

public sealed record AnalyticsEventInput(
    string Name,
    DateTimeOffset? OccurredAt,
    JsonElement? Properties,
    string? SessionId
);

public sealed record AnalyticsBatchRequest(IReadOnlyList<AnalyticsEventInput> Events);

public sealed record AdminFortuneInput(
    string Category,
    string[]? Tags,
    string Pack,
    int Weight,
    bool Active,
    string Opening,
    Dictionary<string, string> FingerLines,
    string Closing,
    bool Mature
);

public sealed record AdminFortuneDto(
    long Id,
    string Category,
    string[] Tags,
    string Pack,
    int Weight,
    bool Active,
    string Opening,
    Dictionary<string, string> FingerLines,
    string Closing,
    bool Mature,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt
);

public sealed record AdminFeedbackDto(
    long Id,
    Guid? PlayerId,
    string Kind,
    string Message,
    string Status,
    string? AdminNote,
    DateTimeOffset CreatedAt,
    DateTimeOffset? UpdatedAt
);

public sealed record AdminPlayerDto(
    Guid Id,
    string DisplayName,
    string? Email,
    bool IsGuest,
    long Xp,
    int Level,
    int Shards,
    int Readings,
    int DailyStreak,
    DateTimeOffset CreatedAt
);

public sealed record AdminStatsResponse(
    int Players,
    int ActiveFortunes,
    int Readings,
    IReadOnlyList<object> FortunesByMature,
    int ActiveSeasons,
    int NewFeedback,
    int ReadingsToday
);

public sealed record GlobalOmenInput(
    string Title,
    string Message,
    string Kind,
    DateTimeOffset? StartsAt,
    DateTimeOffset? EndsAt
);

public sealed record OracleQuestionDto(
    long Id,
    string Text,
    string Category,
    bool Active
);

public sealed record OracleQuestionsResponse(
    IReadOnlyList<OracleQuestionDto> Items,
    int Total
);

public sealed record OracleAnswerRequest(
    long QuestionId,
    string Answer
);

public sealed record OracleAnswerResponse(
    long QuestionId,
    string Text,
    string Category,
    string Answer,
    DateTimeOffset AnsweredAt
);

public sealed record OracleAnswerDto(
    long QuestionId,
    string Text,
    string Category,
    string Answer,
    DateTimeOffset AnsweredAt
);
