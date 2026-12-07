using HandOfDoom.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace HandOfDoom.Api.Endpoints;

public static class HealthEndpoints
{
    public static IEndpointRouteBuilder MapHealthEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/health", async (AppDbContext db, CancellationToken cancellationToken) =>
        {
            if (db.Database.IsRelational())
            {
                await db.Database.ExecuteSqlRawAsync("SELECT 1", cancellationToken);
            }
            else if (!await db.Database.CanConnectAsync(cancellationToken))
            {
                return Results.Json(new { error = "Database unavailable" }, statusCode: StatusCodes.Status503ServiceUnavailable);
            }

            return Results.Ok(new { ok = true });
        });

        return app;
    }
}
