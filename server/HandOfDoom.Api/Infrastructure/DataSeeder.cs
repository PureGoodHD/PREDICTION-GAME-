using HandOfDoom.Api.Data;
using HandOfDoom.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace HandOfDoom.Api.Infrastructure;

public static class DataSeeder
{
    public static async Task SeedAsync(IServiceProvider services, CancellationToken cancellationToken = default)
    {
        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var seasons = scope.ServiceProvider.GetRequiredService<Services.SeasonService>();

        var existing = await db.Achievements.ToDictionaryAsync(item => item.Id, cancellationToken);
        foreach (var definition in Achievements.Definitions)
        {
            if (existing.TryGetValue(definition.Id, out var achievement))
            {
                achievement.Name = definition.Name;
                achievement.Description = definition.Description;
                achievement.Icon = definition.Icon;
                achievement.Metric = definition.Metric;
                achievement.Target = definition.Target;
                achievement.SortOrder = definition.SortOrder;
            }
            else
            {
                db.Achievements.Add(new Achievement
                {
                    Id = definition.Id,
                    Name = definition.Name,
                    Description = definition.Description,
                    Icon = definition.Icon,
                    Metric = definition.Metric,
                    Target = definition.Target,
                    SortOrder = definition.SortOrder
                });
            }
        }

        await db.SaveChangesAsync(cancellationToken);
        await seasons.GetCurrentAsync(cancellationToken);
    }
}
