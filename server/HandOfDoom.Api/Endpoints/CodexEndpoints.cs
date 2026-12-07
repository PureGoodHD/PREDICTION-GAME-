using HandOfDoom.Api.Infrastructure;
using HandOfDoom.Api.Services;

namespace HandOfDoom.Api.Endpoints;

public static class CodexEndpoints
{
    public static IEndpointRouteBuilder MapCodexEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/codex", async (
            HttpContext context,
            CodexService codex,
            CancellationToken cancellationToken) =>
        {
            var player = ApiResults.RequirePlayer(context);
            var matureAllowed = player.MatureConfirmed && player.MatureEnabled;
            return Results.Ok(await codex.GetAsync(player, matureAllowed, cancellationToken));
        });

        return app;
    }
}
