using HandOfDoom.Api.Domain;

namespace HandOfDoom.Api.Contracts;

public sealed record MatureRequest(bool? Confirmed, bool? Enabled);

public sealed record ReadingRequest(HandFeatures? Features, bool? Mature, string? Source, bool? Golden);

public sealed record RatingRequest(string? Action);

public sealed record FeedbackRequest(string? Kind, string? Message);

public sealed record GuestRequest(Guid? PlayerId);

public sealed record RegisterRequest(string? Email, string? Password, string? DisplayName, Guid? PlayerId);

public sealed record LoginRequest(string? Email, string? Password);

public sealed record AdminFeedbackUpdateRequest(string? Status, string? Note);

public sealed record AdminSeasonInput(
    string? Key,
    string? Name,
    DateTimeOffset? StartsAt,
    DateTimeOffset? EndsAt,
    bool? IsActive
);

public sealed record ActiveRequest(bool Active);

public sealed record MeResponse(PlayerDto Player, ProgressionDto Progression);

public sealed record SeasonSummaryResponse(
    SeasonDto Season,
    long Points,
    int Readings,
    int Discoveries,
    int BestStreak,
    int RarePlusCount,
    int MythicCount,
    int? Position
);
