using HandOfDoom.Api.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace HandOfDoom.Api.Infrastructure;

public sealed class DatabaseMigrator(
    IServiceScopeFactory scopeFactory,
    ILogger<DatabaseMigrator> logger)
{
    public async Task MigrateAsync(CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await db.Database.OpenConnectionAsync(cancellationToken);
        try
        {
            await db.Database.ExecuteSqlRawAsync(
                "CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())",
                cancellationToken);
            await db.Database.ExecuteSqlRawAsync(
                "ALTER TABLE schema_migrations ENABLE ROW LEVEL SECURITY",
                cancellationToken);

            var applied = await db.SchemaMigrations
                .AsNoTracking()
                .Select(migration => migration.Name)
                .ToListAsync(cancellationToken);
            var appliedSet = applied.ToHashSet(StringComparer.Ordinal);

            var directory = Path.Combine(AppContext.BaseDirectory, "Migrations");
            if (!Directory.Exists(directory)) directory = Path.Combine(Directory.GetCurrentDirectory(), "Migrations");
            if (!Directory.Exists(directory))
            {
                logger.LogWarning("No migrations directory found at {Directory}", directory);
                return;
            }

            var files = Directory.EnumerateFiles(directory, "*.sql")
                .Where(file => !file.EndsWith(".down.sql", StringComparison.OrdinalIgnoreCase))
                .OrderBy(file => Path.GetFileName(file), StringComparer.Ordinal)
                .ToList();

            foreach (var file in files)
            {
                var name = Path.GetFileName(file);
                if (appliedSet.Contains(name)) continue;

                logger.LogInformation("Applying database migration {Migration}", name);
                var sql = await File.ReadAllTextAsync(file, cancellationToken);
                await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
                try
                {
                    await using var command = db.Database.GetDbConnection().CreateCommand();
                    command.CommandText = sql;
                    command.Transaction = transaction.GetDbTransaction();
                    command.CommandTimeout = db.Database.GetCommandTimeout() ?? 30;
                    await command.ExecuteNonQueryAsync(cancellationToken);
                    await db.Database.ExecuteSqlRawAsync(
                        "INSERT INTO schema_migrations (name) VALUES ({0})",
                        [name],
                        cancellationToken);
                    await transaction.CommitAsync(cancellationToken);
                }
                catch
                {
                    await transaction.RollbackAsync(cancellationToken);
                    throw;
                }
            }

            logger.LogInformation("Database migrations are up to date");
        }
        finally
        {
            await db.Database.CloseConnectionAsync();
        }
    }
}
