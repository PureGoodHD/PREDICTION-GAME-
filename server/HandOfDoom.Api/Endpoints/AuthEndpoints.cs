using HandOfDoom.Api.Contracts;
using HandOfDoom.Api.Infrastructure;
using HandOfDoom.Api.Services;

namespace HandOfDoom.Api.Endpoints;

public static class AuthEndpoints
{
    public static IEndpointRouteBuilder MapAuthEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/auth");

        group.MapPost("/guest", async (
            GuestRequest? body,
            HttpContext context,
            AuthService auth,
            CancellationToken cancellationToken) =>
        {
            var requested = body?.PlayerId;
            if (requested is null && Guid.TryParse(context.Request.Headers["x-player-id"].ToString(), out var hinted))
            {
                requested = hinted;
            }

            if (requested is not null) Validation.RequirePlayerId(requested.Value);
            var result = await auth.GuestAsync(requested, RequestHelpers.UserAgent(context), cancellationToken);
            return Results.Ok(result);
        });

        group.MapPost("/register", async (
            RegisterRequest? body,
            HttpContext context,
            AuthService auth,
            CancellationToken cancellationToken) =>
        {
            if (body is null) throw new ApiException(400, "Invalid request");
            Validation.ValidateEmail(body.Email);
            Validation.ValidatePassword(body.Password);
            Validation.ValidateDisplayName(body.DisplayName);

            var requested = body.PlayerId;
            if (requested is null && Guid.TryParse(context.Request.Headers["x-player-id"].ToString(), out var hinted))
            {
                requested = hinted;
            }
            var playerContext = context.RequestServices.GetRequiredService<PlayerContext>();
            if (requested is null || playerContext.Session is null || playerContext.PlayerId != requested)
            {
                throw new ApiException(401, "Sign in as a guest before creating an account");
            }
            Validation.RequirePlayerId(requested.Value);

            var result = await auth.RegisterAsync(
                body.Email!.Trim(),
                body.Password!,
                body.DisplayName!,
                requested,
                RequestHelpers.UserAgent(context),
                cancellationToken);
            return Results.Ok(result);
        });

        group.MapPost("/login", async (
            LoginRequest? body,
            HttpContext context,
            AuthService auth,
            CancellationToken cancellationToken) =>
        {
            if (body is null) throw new ApiException(400, "Invalid request");
            Validation.ValidateEmail(body.Email);
            var result = await auth.LoginAsync(
                body.Email!.Trim(),
                body.Password ?? "",
                RequestHelpers.UserAgent(context),
                cancellationToken);
            return Results.Ok(result);
        });

        group.MapPost("/logout", async (
            HttpContext context,
            AuthService auth,
            PlayerContext playerContext,
            CancellationToken cancellationToken) =>
        {
            if (playerContext.Session is null) throw new ApiException(401, "Not signed in");
            await auth.LogoutAsync(playerContext.Session, cancellationToken);
            return Results.Ok(new { ok = true });
        });

        group.MapGet("/me", async (
            HttpContext context,
            ProgressionService progression,
            CancellationToken cancellationToken) =>
        {
            var player = ApiResults.RequirePlayer(context);
            var dto = AuthService.ToDto(player);
            var progress = await progression.BuildAsync(player, cancellationToken);
            return Results.Ok(new MeResponse(dto, progress));
        });

        return app;
    }
}
