using System.Net.Http.Json;
using System.Text.Json;
using HandOfDoom.Api.Data;
using HandOfDoom.Api.Domain;
using HandOfDoom.Api.Infrastructure;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;

namespace HandOfDoom.Api.Tests;

public sealed class ApiFactory : WebApplicationFactory<Program>
{
    public const string AdminToken = "test-admin-token";
    private readonly string _databaseName = $"hand-of-doom-tests-{Guid.NewGuid():N}";

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");
        builder.ConfigureAppConfiguration((_, configuration) =>
        {
            configuration.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["App:AutoMigrate"] = "false",
                ["App:AdminToken"] = AdminToken,
                ["App:FrontendOrigin"] = "http://localhost:5173",
                ["App:RateLimitEnabled"] = "false"
            });
        });
        builder.ConfigureServices(services =>
        {
            services.RemoveAll<AppOptions>();
            services.AddSingleton(new AppOptions
            {
                AutoMigrate = false,
                AdminToken = AdminToken,
                FrontendOrigin = "http://localhost:5173",
                RateLimitEnabled = false
            });

            var toRemove = services
                .Where(descriptor =>
                    descriptor.ServiceType == typeof(DbContextOptions<AppDbContext>) ||
                    descriptor.ServiceType == typeof(DbContextOptions) ||
                    descriptor.ServiceType == typeof(AppDbContext) ||
                    (descriptor.ServiceType.FullName?.Contains(
                        "IDbContextOptionsConfiguration", StringComparison.Ordinal) ?? false))
                .ToList();
            foreach (var descriptor in toRemove)
            {
                services.Remove(descriptor);
            }

            services.AddDbContext<AppDbContext>(options => options.UseInMemoryDatabase(_databaseName));
        });
    }

    protected override IHost CreateHost(IHostBuilder builder)
    {
        var host = base.CreateHost(builder);
        SeedAsync(host.Services).GetAwaiter().GetResult();
        return host;
    }

    public HttpClient CreatePlayerClient(out Guid playerId)
    {
        playerId = Guid.NewGuid();
        var client = CreateClient();
        client.DefaultRequestHeaders.Add("x-player-id", playerId.ToString());
        return client;
    }

    public async Task<Guid> CreatePlayerAsync(HttpClient client, Guid playerId)
    {
        var response = await client.PostAsJsonAsync("/api/players", new { id = playerId });
        response.EnsureSuccessStatusCode();
        return playerId;
    }

    public HttpClient CreateAdminClient()
    {
        var client = CreateClient();
        client.DefaultRequestHeaders.Authorization =
            new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", AdminToken);
        return client;
    }

    private static async Task SeedAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        if (!await db.Fortunes.AnyAsync())
        {
            var lines = new Dictionary<string, string>
            {
                ["thumb"] = "The thumb has opinions.",
                ["index"] = "The index points somewhere.",
                ["middle"] = "The middle is patient.",
                ["ring"] = "The ring is committed.",
                ["pinky"] = "The pinky knows."
            };
            var json = JsonSerializer.Serialize(lines);
            foreach (var category in Categories.All)
            {
                db.Fortunes.Add(new Fortune
                {
                    Category = category,
                    Tags = [category],
                    Pack = "default",
                    Weight = 1,
                    Opening = $"A {category} opening for testing.",
                    FingerLinesJson = json,
                    Closing = $"A {category} closing for testing.",
                    Mature = false,
                    CreatedAt = DateTimeOffset.UtcNow,
                    UpdatedAt = DateTimeOffset.UtcNow
                });
            }

            db.Fortunes.Add(new Fortune
            {
                Category = "wide",
                Tags = ["after-dark"],
                Pack = "after_dark",
                Weight = 1,
                Opening = "An after-dark opening for testing.",
                FingerLinesJson = json,
                Closing = "An after-dark closing for testing.",
                Mature = true,
                CreatedAt = DateTimeOffset.UtcNow,
                UpdatedAt = DateTimeOffset.UtcNow
            });

            db.GlobalOmens.Add(new GlobalOmen
            {
                Title = "Test omen",
                Message = "The tests are watching.",
                Kind = "omen",
                StartsAt = DateTimeOffset.UtcNow.AddMinutes(-1),
                EndsAt = DateTimeOffset.UtcNow.AddDays(1),
                Active = true,
                CreatedAt = DateTimeOffset.UtcNow
            });

            await db.SaveChangesAsync();
        }

        await DataSeeder.SeedAsync(services);
    }
}
