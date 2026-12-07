using HandOfDoom.Api.Contracts;
using HandOfDoom.Api.Infrastructure;
using HandOfDoom.Api.Services;

namespace HandOfDoom.Api.Endpoints;

public static class ReadingEndpoints
{
    public static IEndpointRouteBuilder MapReadingEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/readings", async (
            ReadingRequest? body,
            HttpContext context,
            ReadingService readings,
            CancellationToken cancellationToken) =>
        {
            Validation.ValidateReading(body);
            var player = ApiResults.RequirePlayer(context);
            var result = await readings.CreateAsync(
                player,
                body!.Features!,
                body.Source,
                body.Golden == true,
                cancellationToken);
            return Results.Json(result, statusCode: StatusCodes.Status201Created);
        });

        app.MapPost("/api/readings/{id:long}/rate", async (
            long id,
            RatingRequest? body,
            HttpContext context,
            ReadingService readings,
            CancellationToken cancellationToken) =>
        {
            var action = Validation.ValidateRating(body);
            var player = ApiResults.RequirePlayer(context);
            var result = await readings.RateAsync(player, id, action, cancellationToken);
            return Results.Ok(new
            {
                ok = true,
                progression = result.Progression,
                reward = result.Reward,
                achievementsUnlocked = result.AchievementsUnlocked
            });
        });

        return app;
    }
}
