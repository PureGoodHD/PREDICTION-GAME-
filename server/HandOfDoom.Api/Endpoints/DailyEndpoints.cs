using HandOfDoom.Api.Infrastructure;
using HandOfDoom.Api.Services;

namespace HandOfDoom.Api.Endpoints;

public static class DailyEndpoints
{
    public static IEndpointRouteBuilder MapDailyEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/daily", async (
            HttpContext context,
            DailyService daily,
            CancellationToken cancellationToken) =>
        {
            var player = ApiResults.RequirePlayer(context);
            var result = await daily.ClaimAsync(player, cancellationToken);
            return Results.Json(
                result,
                statusCode: result.AlreadyClaimed
                    ? StatusCodes.Status200OK
                    : StatusCodes.Status201Created);
        });

        return app;
    }
}
