using HandOfDoom.Api.Contracts;

namespace HandOfDoom.Api.Tests;

public sealed record AcceptedResponse(int Accepted);

public sealed record DeletedResponse(bool Deleted);

public sealed record FavoriteResponse(bool Favorited);

public sealed record RatingApiResponse(
    bool Ok,
    ProgressionDto Progression,
    RewardDto? Reward,
    IReadOnlyList<string> AchievementsUnlocked
);

public sealed record QuestClaimResponse(RewardDto Reward, ProgressionDto Progression);
