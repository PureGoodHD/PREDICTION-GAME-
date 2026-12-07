using HandOfDoom.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace HandOfDoom.Api.Infrastructure;

public sealed class PlayerContextMiddleware(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext context, AppDbContext db, PlayerContext playerContext, ILogger<PlayerContextMiddleware> logger)
    {
        var authorization = context.Request.Headers.Authorization.ToString();
        if (authorization.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
        {
            var token = authorization["Bearer ".Length..].Trim();
            if (!string.IsNullOrWhiteSpace(token))
            {
                playerContext.HasBearerToken = true;
                var hash = TokenService.HashToken(token);
                var session = await db.PlayerSessions
                    .Include(item => item.Player)
                    .ThenInclude(player => player.Account)
                    .Include(item => item.Player)
                    .ThenInclude(player => player.Progress)
                    .FirstOrDefaultAsync(item => item.TokenHash == hash, context.RequestAborted);

                if (session is not null && session.RevokedAt is null && session.ExpiresAt > DateTimeOffset.UtcNow)
                {
                    playerContext.Player = session.Player;
                    playerContext.Session = session;
                    if (session.LastSeenAt < DateTimeOffset.UtcNow.AddMinutes(-5))
                    {
                        session.LastSeenAt = DateTimeOffset.UtcNow;
                        try
                        {
                            await db.SaveChangesAsync(context.RequestAborted);
                        }
                        catch (Exception exception)
                        {
                            logger.LogDebug(exception, "Could not update session last-seen timestamp");
                        }
                    }
                }
            }
        }

        if (playerContext.Player is null && Guid.TryParse(context.Request.Headers["x-player-id"].ToString(), out var playerId))
        {
            playerContext.HasPlayerHint = true;
            playerContext.Player = await db.Players
                .Include(player => player.Account)
                .Include(player => player.Progress)
                .FirstOrDefaultAsync(player => player.Id == playerId && player.Account == null, context.RequestAborted);
        }

        await next(context);
    }
}
