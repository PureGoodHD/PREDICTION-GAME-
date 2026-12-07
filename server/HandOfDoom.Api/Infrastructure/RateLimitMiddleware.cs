using System.Globalization;
using System.Collections.Concurrent;

namespace HandOfDoom.Api.Infrastructure;

public sealed class RateLimitMiddleware(RequestDelegate next, TimeProvider time)
{
    private sealed class Window
    {
        public long StartTicks;
        public int Count;
    }

    private const int WindowSeconds = 60;
    private const int GlobalLimit = 120;
    private const int PlayerLimit = 40;
    private readonly ConcurrentDictionary<string, Window> _windows = new(StringComparer.Ordinal);
    private long _lastSweepTicks;

    public async Task InvokeAsync(HttpContext context)
    {
        var now = time.GetUtcNow();
        Sweep(now);

        var ip = context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        var global = Check($"ip:{ip}", GlobalLimit, now);
        var player = (Allowed: true, RetryAfter: 0);
        if (Guid.TryParse(context.Request.Headers["x-player-id"].ToString(), out var playerId))
        {
            player = Check($"player:{playerId:N}", PlayerLimit, now);
        }

        if (!global.Allowed || !player.Allowed)
        {
            var retryAfter = Math.Max(global.RetryAfter, player.RetryAfter);
            context.Response.StatusCode = StatusCodes.Status429TooManyRequests;
            context.Response.Headers.RetryAfter = retryAfter.ToString(CultureInfo.InvariantCulture);
            await context.Response.WriteAsJsonAsync(new { error = "Too many requests" });
            return;
        }

        await next(context);
    }

    private (bool Allowed, int RetryAfter) Check(string key, int limit, DateTimeOffset now)
    {
        var window = _windows.GetOrAdd(key, _ => new Window { StartTicks = now.UtcTicks });
        lock (window)
        {
            if (now.UtcTicks - window.StartTicks >= TimeSpan.TicksPerMinute)
            {
                window.StartTicks = now.UtcTicks;
                window.Count = 0;
            }

            if (window.Count >= limit)
            {
                var elapsed = TimeSpan.FromTicks(Math.Max(0, now.UtcTicks - window.StartTicks));
                var remaining = TimeSpan.FromSeconds(WindowSeconds) - elapsed;
                return (false, Math.Max(1, (int)Math.Ceiling(remaining.TotalSeconds)));
            }

            window.Count += 1;
            return (true, 0);
        }
    }

    private void Sweep(DateTimeOffset now)
    {
        var last = Interlocked.Read(ref _lastSweepTicks);
        if (now.UtcTicks - last < TimeSpan.TicksPerMinute * 5) return;
        if (Interlocked.CompareExchange(ref _lastSweepTicks, now.UtcTicks, last) != last) return;

        foreach (var pair in _windows)
        {
            if (now.UtcTicks - pair.Value.StartTicks > TimeSpan.TicksPerMinute * 2)
            {
                _windows.TryRemove(pair.Key, out _);
            }
        }
    }
}
