namespace HandOfDoom.Api.Data;

public sealed class Player
{
    public Guid Id { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
    public bool MatureConfirmed { get; set; }
    public DateTimeOffset? MatureConfirmedAt { get; set; }
    public bool MatureEnabled { get; set; }
    public int DailyStreak { get; set; }
    public DateOnly? LastDailyDate { get; set; }
    public string? DisplayName { get; set; }
    public bool LegacyProgressImported { get; set; }

    public PlayerAccount? Account { get; set; }
    public PlayerProgress? Progress { get; set; }
    public List<PlayerSession> Sessions { get; set; } = [];
    public List<Reading> Readings { get; set; } = [];
    public List<PlayerQuest> Quests { get; set; } = [];
    public List<PlayerAchievement> Achievements { get; set; } = [];
    public List<PlayerFavorite> Favorites { get; set; } = [];
    public List<PlayerSeasonStat> SeasonStats { get; set; } = [];
}

public sealed class PlayerAccount
{
    public Guid PlayerId { get; set; }
    public string Email { get; set; } = "";
    public string NormalizedEmail { get; set; } = "";
    public string DisplayName { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? LastLoginAt { get; set; }

    public Player Player { get; set; } = null!;
}

public sealed class PlayerSession
{
    public Guid Id { get; set; }
    public Guid PlayerId { get; set; }
    public string TokenHash { get; set; } = "";
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset ExpiresAt { get; set; }
    public DateTimeOffset LastSeenAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? RevokedAt { get; set; }
    public string? UserAgent { get; set; }

    public Player Player { get; set; } = null!;
}

public sealed class PlayerProgress
{
    public Guid PlayerId { get; set; }
    public long Xp { get; set; }
    public int Shards { get; set; }
    public int Favor { get; set; } = 50;
    public int ReadingStreak { get; set; }
    public DateOnly? LastReadDate { get; set; }
    public int ReadingCount { get; set; }
    public int CameraCount { get; set; }
    public int AcceptCount { get; set; }
    public int ArgueCount { get; set; }
    public int RerollCount { get; set; }
    public int GoldenRerollCount { get; set; }
    public int NewFortuneCount { get; set; }
    public int DailyCount { get; set; }
    public int ShareCount { get; set; }
    public int BestStreak { get; set; }
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;

    public Player Player { get; set; } = null!;
}

public sealed class Fortune
{
    public long Id { get; set; }
    public string Category { get; set; } = "";
    public string[] Tags { get; set; } = [];
    public string Pack { get; set; } = "default";
    public int Weight { get; set; } = 1;
    public bool Active { get; set; } = true;
    public string Opening { get; set; } = "";
    public string FingerLinesJson { get; set; } = "{}";
    public string Closing { get; set; } = "";
    public bool Mature { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed class Reading
{
    public long Id { get; set; }
    public Guid PlayerId { get; set; }
    public long FortuneId { get; set; }
    public string FeaturesJson { get; set; } = "{}";
    public string Source { get; set; } = "scan";
    public string? Rating { get; set; }
    public string? Rarity { get; set; }
    public int XpAwarded { get; set; }
    public int ShardsAwarded { get; set; }
    public bool IsNew { get; set; }
    public int? SeasonId { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

    public Player Player { get; set; } = null!;
    public Fortune Fortune { get; set; } = null!;
    public Season? Season { get; set; }
}

public sealed class FortuneStat
{
    public long FortuneId { get; set; }
    public long AcceptCount { get; set; }
    public long ArgueCount { get; set; }
    public long RerollCount { get; set; }

    public Fortune Fortune { get; set; } = null!;
}

public sealed class Achievement
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public string Icon { get; set; } = "✦";
    public string Metric { get; set; } = "";
    public int Target { get; set; } = 1;
    public int SortOrder { get; set; }
}

public sealed class PlayerAchievement
{
    public Guid PlayerId { get; set; }
    public string AchievementId { get; set; } = "";
    public DateTimeOffset EarnedAt { get; set; } = DateTimeOffset.UtcNow;

    public Player Player { get; set; } = null!;
    public Achievement Achievement { get; set; } = null!;
}

public sealed class DailyReading
{
    public Guid PlayerId { get; set; }
    public DateOnly ReadingDate { get; set; }
    public long ReadingId { get; set; }

    public Player Player { get; set; } = null!;
    public Reading Reading { get; set; } = null!;
}

public sealed class PlayerQuest
{
    public long Id { get; set; }
    public Guid PlayerId { get; set; }
    public DateOnly QuestDate { get; set; }
    public string QuestKey { get; set; } = "";
    public int Progress { get; set; }
    public int Target { get; set; }
    public int Xp { get; set; }
    public int Shards { get; set; }
    public DateTimeOffset? ClaimedAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

    public Player Player { get; set; } = null!;
}

public sealed class PlayerFavorite
{
    public Guid PlayerId { get; set; }
    public long FortuneId { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

    public Player Player { get; set; } = null!;
    public Fortune Fortune { get; set; } = null!;
}

public sealed class Feedback
{
    public long Id { get; set; }
    public Guid? PlayerId { get; set; }
    public string Kind { get; set; } = "other";
    public string Message { get; set; } = "";
    public string Status { get; set; } = "new";
    public string? AdminNote { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? UpdatedAt { get; set; }

    public Player? Player { get; set; }
}

public sealed class Season
{
    public int Id { get; set; }
    public string Key { get; set; } = "";
    public string Name { get; set; } = "";
    public DateTimeOffset StartsAt { get; set; }
    public DateTimeOffset EndsAt { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

    public List<PlayerSeasonStat> PlayerStats { get; set; } = [];
    public List<Reading> Readings { get; set; } = [];
}

public sealed class PlayerSeasonStat
{
    public Guid PlayerId { get; set; }
    public int SeasonId { get; set; }
    public long Points { get; set; }
    public int Readings { get; set; }
    public int Discoveries { get; set; }
    public int BestStreak { get; set; }
    public int RarePlusCount { get; set; }
    public int MythicCount { get; set; }
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;

    public Player Player { get; set; } = null!;
    public Season Season { get; set; } = null!;
}

public sealed class AnalyticsEvent
{
    public long Id { get; set; }
    public Guid? PlayerId { get; set; }
    public string Name { get; set; } = "";
    public DateTimeOffset OccurredAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset ReceivedAt { get; set; } = DateTimeOffset.UtcNow;
    public string PropertiesJson { get; set; } = "{}";
    public string? SessionId { get; set; }

    public Player? Player { get; set; }
}

public sealed class GlobalOmen
{
    public long Id { get; set; }
    public string Title { get; set; } = "";
    public string Message { get; set; } = "";
    public string Kind { get; set; } = "omen";
    public DateTimeOffset StartsAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? EndsAt { get; set; }
    public bool Active { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed class AdminAuditLog
{
    public long Id { get; set; }
    public string Action { get; set; } = "";
    public string Entity { get; set; } = "";
    public string EntityId { get; set; } = "";
    public string DetailsJson { get; set; } = "{}";
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed class OracleQuestion
{
    public long Id { get; set; }
    public string Text { get; set; } = "";
    public string Category { get; set; } = "";
    public bool Active { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed class PlayerOracleAnswer
{
    public Guid PlayerId { get; set; }
    public long QuestionId { get; set; }
    public string Answer { get; set; } = "";
    public DateTimeOffset AnsweredAt { get; set; } = DateTimeOffset.UtcNow;

    public Player Player { get; set; } = null!;
    public OracleQuestion OracleQuestion { get; set; } = null!;
}

public sealed class AppConfig
{
    public string Key { get; set; } = "";
    public string ValueJson { get; set; } = "{}";
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed class SchemaMigration
{
    public string Name { get; set; } = "";
    public DateTimeOffset AppliedAt { get; set; } = DateTimeOffset.UtcNow;
}
