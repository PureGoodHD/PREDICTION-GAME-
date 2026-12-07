using System.Text.Json;
using HandOfDoom.Api.Data;
using HandOfDoom.Api.Realtime;
using Microsoft.EntityFrameworkCore;

namespace HandOfDoom.Api.Endpoints;

public static class EventEndpoints
{
    public static IEndpointRouteBuilder MapEventEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/omens", async (
            AppDbContext db,
            TimeProvider time,
            CancellationToken cancellationToken) =>
        {
            var now = time.GetUtcNow();
            var omens = await db.GlobalOmens
                .AsNoTracking()
                .Where(omen => omen.Active && omen.StartsAt <= now && (omen.EndsAt == null || omen.EndsAt > now))
                .OrderByDescending(omen => omen.StartsAt)
                .Take(5)
                .Select(omen => new
                {
                    omen.Id,
                    omen.Title,
                    omen.Message,
                    omen.Kind,
                    omen.StartsAt,
                    omen.EndsAt
                })
                .ToListAsync(cancellationToken);
            return Results.Ok(new { omens });
        });

        app.MapGet("/api/events/stream", async (
            HttpContext context,
            OracleEventHub hub,
            AppDbContext db,
            TimeProvider time,
            CancellationToken cancellationToken) =>
        {
            context.Response.StatusCode = StatusCodes.Status200OK;
            context.Response.ContentType = "text/event-stream";
            context.Response.Headers.CacheControl = "no-cache, no-transform";
            context.Response.Headers.Connection = "keep-alive";
            context.Response.Headers["X-Accel-Buffering"] = "no";

            var (id, reader) = hub.Subscribe();
            try
            {
                await context.Response.WriteAsync("retry: 10000\n\n", cancellationToken);
                var now = time.GetUtcNow();
                var omens = await db.GlobalOmens
                    .AsNoTracking()
                    .Where(omen => omen.Active && omen.StartsAt <= now && (omen.EndsAt == null || omen.EndsAt > now))
                    .OrderByDescending(omen => omen.StartsAt)
                    .Take(3)
                    .Select(omen => new { omen.Id, omen.Title, omen.Message, omen.Kind, omen.StartsAt, omen.EndsAt })
                    .ToListAsync(cancellationToken);
                if (omens.Count > 0)
                {
                    var json = JsonSerializer.Serialize(omens, OracleEvent.JsonOptions);
                    await context.Response.WriteAsync($"event: omens\ndata: {json}\n\n", cancellationToken);
                }

                await context.Response.Body.FlushAsync(cancellationToken);
                var readTask = reader.ReadAsync(cancellationToken).AsTask();
                while (!cancellationToken.IsCancellationRequested)
                {
                    var heartbeat = Task.Delay(TimeSpan.FromSeconds(15), cancellationToken);
                    var completed = await Task.WhenAny(readTask, heartbeat);
                    if (completed == readTask)
                    {
                        var value = await readTask;
                        await context.Response.WriteAsync(value.ToSse(), cancellationToken);
                        readTask = reader.ReadAsync(cancellationToken).AsTask();
                    }
                    else
                    {
                        await context.Response.WriteAsync(": ping\n\n", cancellationToken);
                    }

                    await context.Response.Body.FlushAsync(cancellationToken);
                }
            }
            catch (OperationCanceledException)
            {
            }
            catch (IOException)
            {
            }
            finally
            {
                hub.Unsubscribe(id);
            }
        });

        return app;
    }
}
