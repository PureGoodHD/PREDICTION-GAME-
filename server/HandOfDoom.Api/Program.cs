using System.Text.Json;
using HandOfDoom.Api.Data;
using HandOfDoom.Api.Endpoints;
using HandOfDoom.Api.Infrastructure;
using HandOfDoom.Api.Realtime;
using HandOfDoom.Api.Services;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

var options = builder.Configuration.GetSection("App").Get<AppOptions>() ?? new AppOptions();
options.FrontendOrigin =
    Environment.GetEnvironmentVariable("FRONTEND_ORIGIN") ??
    builder.Configuration["FRONTEND_ORIGIN"] ??
    options.FrontendOrigin;
options.AdminToken =
    Environment.GetEnvironmentVariable("ADMIN_TOKEN") ??
    builder.Configuration["ADMIN_TOKEN"] ??
    options.AdminToken;
if (bool.TryParse(Environment.GetEnvironmentVariable("AUTO_MIGRATE"), out var autoMigrate))
{
    options.AutoMigrate = autoMigrate;
}
if (bool.TryParse(Environment.GetEnvironmentVariable("RATE_LIMIT_ENABLED"), out var rateLimitEnabled))
{
    options.RateLimitEnabled = rateLimitEnabled;
}

builder.Services.AddSingleton(options);
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddSingleton<OracleEventHub>();
builder.Services.AddSingleton<DatabaseMigrator>();
builder.Services.AddScoped<PlayerContext>();
builder.Services.AddScoped<FortuneService>();
builder.Services.AddScoped<SeasonService>();
builder.Services.AddScoped<ProgressionService>();
builder.Services.AddScoped<AuthService>();
builder.Services.AddScoped<ReadingService>();
builder.Services.AddScoped<CodexService>();
builder.Services.AddScoped<DailyService>();
builder.Services.AddScoped<AnalyticsService>();
builder.Services.AddScoped<AdminService>();

var connectionString = ConnectionStrings.Resolve(builder.Configuration);
builder.Services.AddDbContext<AppDbContext>(database =>
    database.UseNpgsql(connectionString, npgsql => npgsql.CommandTimeout(30)));

builder.Services.AddOpenApi();
builder.Services.ConfigureHttpJsonOptions(json =>
{
    json.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    json.SerializerOptions.PropertyNameCaseInsensitive = true;
});
builder.WebHost.ConfigureKestrel(kestrel =>
{
    kestrel.Limits.MaxRequestBodySize = 128 * 1024;
});

var allowedOrigins = options.FrontendOrigin
    .Split([',', ';'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
    .Select(origin => origin.TrimEnd('/'))
    .ToHashSet(StringComparer.OrdinalIgnoreCase);
builder.Services.AddCors(cors => cors.AddDefaultPolicy(policy =>
{
    policy
        .SetIsOriginAllowed(origin =>
        {
            if (string.IsNullOrWhiteSpace(origin)) return false;
            var normalized = origin.TrimEnd('/');
            if (allowedOrigins.Contains(normalized)) return true;
            if (!builder.Environment.IsDevelopment()) return false;
            return Uri.TryCreate(normalized, UriKind.Absolute, out var uri) &&
                   (uri.Host.Equals("localhost", StringComparison.OrdinalIgnoreCase) ||
                    uri.Host.Equals("127.0.0.1", StringComparison.OrdinalIgnoreCase));
        })
        .AllowAnyHeader()
        .AllowAnyMethod();
}));

builder.Services.Configure<ForwardedHeadersOptions>(forwarded =>
{
    forwarded.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    forwarded.KnownIPNetworks.Clear();
    forwarded.KnownProxies.Clear();
});

var app = builder.Build();

if (args.Contains("--migrate", StringComparer.OrdinalIgnoreCase))
{
    await app.Services.GetRequiredService<DatabaseMigrator>().MigrateAsync();
    await DataSeeder.SeedAsync(app.Services);
    return;
}

if (options.AutoMigrate)
{
    await using var scope = app.Services.CreateAsyncScope();
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    if (db.Database.IsRelational())
    {
        await app.Services.GetRequiredService<DatabaseMigrator>().MigrateAsync();
        await DataSeeder.SeedAsync(app.Services);
    }
}

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseForwardedHeaders();
app.UseMiddleware<ApiExceptionMiddleware>();
app.UseMiddleware<SecurityHeadersMiddleware>();
app.UseMiddleware<RequestLoggingMiddleware>();
app.UseCors();
if (options.RateLimitEnabled)
{
    app.UseMiddleware<RateLimitMiddleware>();
}
app.UseMiddleware<PlayerContextMiddleware>();

app.MapGet("/", () => Results.Ok(new
{
    name = "The Hand of Doom API",
    status = "ok",
    docs = "/openapi/v1.json"
}));

app.MapHealthEndpoints();
app.MapAuthEndpoints();
app.MapPlayerEndpoints();
app.MapReadingEndpoints();
app.MapCodexEndpoints();
app.MapDailyEndpoints();
app.MapFeedbackEndpoints();
app.MapLeaderboardEndpoints();
app.MapAnalyticsEndpoints();
app.MapEventEndpoints();
app.MapOracleEndpoints();
app.MapAdminEndpoints();

app.Run();

public partial class Program;
