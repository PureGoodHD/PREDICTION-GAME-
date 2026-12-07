using HandOfDoom.Api.Data;
using HandOfDoom.Api.Infrastructure;

namespace HandOfDoom.Api.Endpoints;

public static class FeedbackEndpoints
{
    public static IEndpointRouteBuilder MapFeedbackEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/feedback", async (
            Contracts.FeedbackRequest? body,
            HttpContext context,
            AppDbContext db,
            TimeProvider time,
            CancellationToken cancellationToken) =>
        {
            var (kind, message) = Validation.ValidateFeedback(body);
            var player = ApiResults.RequirePlayer(context);
            db.Feedback.Add(new Feedback
            {
                PlayerId = player.Id,
                Kind = kind,
                Message = message,
                CreatedAt = time.GetUtcNow()
            });
            await db.SaveChangesAsync(cancellationToken);
            return Results.Json(new { ok = true }, statusCode: StatusCodes.Status201Created);
        });

        return app;
    }
}
