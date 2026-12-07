using HandOfDoom.Api.Contracts;
using HandOfDoom.Api.Data;
using HandOfDoom.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HandOfDoom.Api.Services;

public sealed class CodexService(AppDbContext db, TimeProvider time)
{
    public async Task<CodexResponse> GetAsync(Player player, bool matureAllowed, CancellationToken cancellationToken = default)
    {
        var ids = await db.Readings
            .AsNoTracking()
            .Where(reading => reading.PlayerId == player.Id)
            .Select(reading => reading.FortuneId)
            .Distinct()
            .ToListAsync(cancellationToken);
        if (ids.Count == 0) return new CodexResponse([], 0);

        var fortunes = await db.Fortunes
            .AsNoTracking()
            .Where(fortune => ids.Contains(fortune.Id) && (!fortune.Mature || matureAllowed))
            .OrderBy(fortune => fortune.Category)
            .ThenBy(fortune => fortune.Id)
            .ToListAsync(cancellationToken);
        var favorites = await db.PlayerFavorites
            .AsNoTracking()
            .Where(favorite => favorite.PlayerId == player.Id)
            .Select(favorite => favorite.FortuneId)
            .ToListAsync(cancellationToken);
        var favoriteSet = favorites.ToHashSet();
        return new CodexResponse(
            fortunes.Select(fortune => FortuneService.ToDto(fortune, favoriteSet.Contains(fortune.Id))).ToList(),
            fortunes.Count
        );
    }

    public async Task<bool> ToggleFavoriteAsync(Player player, long fortuneId, CancellationToken cancellationToken = default)
    {
        if (!await db.Fortunes.AnyAsync(fortune => fortune.Id == fortuneId, cancellationToken))
        {
            throw new ApiException(404, "Fortune not found");
        }

        var favorite = await db.PlayerFavorites.FindAsync(new object[] { player.Id, fortuneId }, cancellationToken);
        if (favorite is null)
        {
            db.PlayerFavorites.Add(new PlayerFavorite
            {
                PlayerId = player.Id,
                FortuneId = fortuneId,
                CreatedAt = time.GetUtcNow()
            });
            await db.SaveChangesAsync(cancellationToken);
            return true;
        }

        db.PlayerFavorites.Remove(favorite);
        await db.SaveChangesAsync(cancellationToken);
        return false;
    }

}
