using HandOfDoom.Api.Data;

namespace HandOfDoom.Api.Infrastructure;

public sealed class PlayerContext
{
    public Player? Player { get; set; }
    public PlayerSession? Session { get; set; }
    public bool HasPlayerHint { get; set; }
    public bool HasBearerToken { get; set; }
    public Guid? PlayerId => Player?.Id;
}

public sealed class ApiException(int statusCode, string message) : Exception(message)
{
    public int StatusCode { get; } = statusCode;
}

public static class ApiResults
{
    public static Player RequirePlayer(HttpContext context)
    {
        var playerContext = context.RequestServices.GetRequiredService<PlayerContext>();
        if (playerContext.Player is { } player)
        {
            if (player.Account is not null && playerContext.Session is null)
            {
                throw new ApiException(401, "A valid account session is required");
            }
            return player;
        }
        if (playerContext.HasPlayerHint || playerContext.HasBearerToken)
        {
            throw new ApiException(404, "Player not found");
        }
        throw new ApiException(400, "A valid player id is required");
    }

}
