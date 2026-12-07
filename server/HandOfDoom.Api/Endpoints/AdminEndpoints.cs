using HandOfDoom.Api.Contracts;
using HandOfDoom.Api.Infrastructure;
using HandOfDoom.Api.Services;

namespace HandOfDoom.Api.Endpoints;

public static class AdminEndpoints
{
    public static IEndpointRouteBuilder MapAdminEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/admin");

        group.MapGet("/stats", async (
            HttpContext context,
            AdminService admin,
            CancellationToken cancellationToken) =>
        {
            RequireAdmin(context, admin);
            return Results.Ok(await admin.StatsAsync(cancellationToken));
        });

        group.MapGet("/fortunes", async (
            HttpContext context,
            AdminService admin,
            string? query,
            string? category,
            string? pack,
            bool? active,
            int? page,
            int? pageSize,
            CancellationToken cancellationToken) =>
        {
            RequireAdmin(context, admin);
            return Results.Ok(await admin.ListFortunesAsync(
                query,
                category,
                pack,
                active,
                page ?? 1,
                pageSize ?? 25,
                cancellationToken));
        });

        group.MapPost("/fortunes", async (
            AdminFortuneInput? body,
            HttpContext context,
            AdminService admin,
            CancellationToken cancellationToken) =>
        {
            RequireAdmin(context, admin);
            if (body is null) throw new ApiException(400, "Invalid request");
            var created = await admin.CreateFortuneAsync(body, cancellationToken);
            return Results.Json(created, statusCode: StatusCodes.Status201Created);
        });

        group.MapPut("/fortunes/{id:long}", async (
            long id,
            AdminFortuneInput? body,
            HttpContext context,
            AdminService admin,
            CancellationToken cancellationToken) =>
        {
            RequireAdmin(context, admin);
            if (body is null) throw new ApiException(400, "Invalid request");
            return Results.Ok(await admin.UpdateFortuneAsync(id, body, cancellationToken));
        });

        group.MapPost("/fortunes/{id:long}/active", async (
            long id,
            ActiveRequest? body,
            HttpContext context,
            AdminService admin,
            CancellationToken cancellationToken) =>
        {
            RequireAdmin(context, admin);
            if (body is null) throw new ApiException(400, "Invalid request");
            return Results.Ok(await admin.SetActiveAsync(id, body.Active, cancellationToken));
        });

        group.MapDelete("/fortunes/{id:long}", async (
            long id,
            HttpContext context,
            AdminService admin,
            CancellationToken cancellationToken) =>
        {
            RequireAdmin(context, admin);
            await admin.DeleteFortuneAsync(id, cancellationToken);
            return Results.Ok(new { deleted = true });
        });

        group.MapGet("/feedback", async (
            HttpContext context,
            AdminService admin,
            string? status,
            int? page,
            int? pageSize,
            CancellationToken cancellationToken) =>
        {
            RequireAdmin(context, admin);
            return Results.Ok(await admin.ListFeedbackAsync(
                status,
                page ?? 1,
                pageSize ?? 25,
                cancellationToken));
        });

        group.MapPatch("/feedback/{id:long}", async (
            long id,
            AdminFeedbackUpdateRequest? body,
            HttpContext context,
            AdminService admin,
            CancellationToken cancellationToken) =>
        {
            RequireAdmin(context, admin);
            if (body is null) throw new ApiException(400, "Invalid request");
            return Results.Ok(await admin.UpdateFeedbackAsync(id, body.Status ?? "", body.Note, cancellationToken));
        });

        group.MapGet("/players", async (
            HttpContext context,
            AdminService admin,
            string? query,
            int? page,
            int? pageSize,
            CancellationToken cancellationToken) =>
        {
            RequireAdmin(context, admin);
            return Results.Ok(await admin.ListPlayersAsync(
                query,
                page ?? 1,
                pageSize ?? 25,
                cancellationToken));
        });

        group.MapGet("/analytics", async (
            HttpContext context,
            AdminService admin,
            AnalyticsService analytics,
            int? days,
            CancellationToken cancellationToken) =>
        {
            RequireAdmin(context, admin);
            return Results.Ok(await analytics.OverviewAsync(days ?? 30, cancellationToken));
        });

        group.MapPost("/omens", async (
            GlobalOmenInput? body,
            HttpContext context,
            AdminService admin,
            CancellationToken cancellationToken) =>
        {
            RequireAdmin(context, admin);
            if (body is null) throw new ApiException(400, "Invalid request");
            var created = await admin.CreateOmenAsync(body, cancellationToken);
            return Results.Json(created, statusCode: StatusCodes.Status201Created);
        });

        group.MapGet("/seasons", async (
            HttpContext context,
            AdminService admin,
            CancellationToken cancellationToken) =>
        {
            RequireAdmin(context, admin);
            return Results.Ok(await admin.ListSeasonsAsync(cancellationToken));
        });

        group.MapPost("/seasons", async (
            AdminSeasonInput? body,
            HttpContext context,
            AdminService admin,
            CancellationToken cancellationToken) =>
        {
            RequireAdmin(context, admin);
            if (body is null) throw new ApiException(400, "Invalid request");
            var created = await admin.CreateSeasonAsync(body, cancellationToken);
            return Results.Json(created, statusCode: StatusCodes.Status201Created);
        });

        group.MapPost("/seasons/{id:int}/active", async (
            int id,
            ActiveRequest? body,
            HttpContext context,
            AdminService admin,
            CancellationToken cancellationToken) =>
        {
            RequireAdmin(context, admin);
            if (body is null) throw new ApiException(400, "Invalid request");
            return Results.Ok(await admin.SetSeasonActiveAsync(id, body.Active, cancellationToken));
        });

        group.MapGet("/audit", async (
            HttpContext context,
            AdminService admin,
            int? limit,
            CancellationToken cancellationToken) =>
        {
            RequireAdmin(context, admin);
            return Results.Ok(await admin.ListAuditAsync(limit ?? 50, cancellationToken));
        });

        return app;
    }

    private static void RequireAdmin(HttpContext context, AdminService admin)
    {
        if (!admin.IsAuthorized(context)) throw new ApiException(401, "Unauthorized");
    }
}
