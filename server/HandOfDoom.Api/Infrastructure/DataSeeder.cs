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

        if (!await db.OracleQuestions.AnyAsync(cancellationToken))
        {
            foreach (var question in OracleQuestionPool)
            {
                db.OracleQuestions.Add(new OracleQuestion
                {
                    Text = question.Text,
                    Category = question.Category,
                    Active = true
                });
            }
        }

        await db.SaveChangesAsync(cancellationToken);
        await seasons.GetCurrentAsync(cancellationToken);
    }

    private static readonly (string Text, string Category)[] OracleQuestionPool =
    [
        ("What is the one thing you believe about yourself that most people get wrong?", "self"),
        ("What are you secretly proud of that you'd never post about?", "self"),
        ("What's a skill you pretend to have but don't really?", "self"),
        ("What's your biggest risk that you're currently avoiding?", "risk"),
        ("What's a goal you've been putting off for over a year?", "risk"),
        ("Do you believe the future is fixed or made by choices?", "future"),
        ("What's a choice you've been ruminating on for months?", "choices"),
        ("What's your fear about intimacy, if any?", "love"),
        ("What does success mean to you now, versus five years ago?", "career"),
        ("What would your future self warn you about?", "future")
    ];
}
