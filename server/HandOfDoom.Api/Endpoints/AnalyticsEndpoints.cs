using HandOfDoom.Api.Contracts;
using HandOfDoom.Api.Infrastructure;
using HandOfDoom.Api.Services;

namespace HandOfDoom.Api.Endpoints;

public static class AnalyticsEndpoints
{
    public static IEndpointRouteBuilder MapAnalyticsEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/analytics/events", async (
            AnalyticsBatchRequest? body,
            HttpContext context,
            AnalyticsService analytics,
            CancellationToken cancellationToken) =>
        {
            if (body is null) throw new ApiException(400, "Invalid request");
            var player = context.RequestServices.GetRequiredService<PlayerContext>().Player;
            var accepted = await analytics.IngestAsync(player, body, cancellationToken);
            return Results.Ok(new { accepted });
        });

        return app;
    }
}
