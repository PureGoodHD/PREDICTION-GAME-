using System.Net.Mail;
using HandOfDoom.Api.Contracts;
using HandOfDoom.Api.Data;
using HandOfDoom.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HandOfDoom.Api.Services;

public sealed class AuthService(
    AppDbContext db,
    ProgressionService progression,
    AppOptions options,
    TimeProvider time)
{
    public async Task<AuthResponse> RegisterAsync(
        string email,
        string password,
        string displayName,
        Guid? playerId,
        string? userAgent,
        CancellationToken cancellationToken = default)
    {
        var normalizedEmail = NormalizeEmail(email);
        ValidateEmail(normalizedEmail);
        ValidatePassword(password);
        var safeName = ValidateDisplayName(displayName);

        if (await db.PlayerAccounts.AnyAsync(account => account.NormalizedEmail == normalizedEmail, cancellationToken))
        {
            throw new ApiException(409, "An account with that email already exists");
        }

        Player? player = null;
        if (playerId is not null)
        {
            player = await db.Players
                .Include(item => item.Account)
                .Include(item => item.Progress)
                .FirstOrDefaultAsync(item => item.Id == playerId, cancellationToken);
            if (player?.Account is not null) throw new ApiException(409, "That player already has an account");
        }

        player ??= new Player { Id = playerId ?? Guid.NewGuid() };
        if (db.Entry(player).State == EntityState.Detached) db.Players.Add(player);
        var guestSessions = await db.PlayerSessions
            .Where(session => session.PlayerId == player.Id && session.RevokedAt == null)
            .ToListAsync(cancellationToken);
        foreach (var session in guestSessions) session.RevokedAt = time.GetUtcNow();
        player.DisplayName = safeName;
        player.UpdatedAt = time.GetUtcNow();
        player.Account = new PlayerAccount
        {
            PlayerId = player.Id,
            Email = email.Trim(),
            NormalizedEmail = normalizedEmail,
            DisplayName = safeName,
            PasswordHash = PasswordHasher.Hash(password),
            CreatedAt = time.GetUtcNow(),
            LastLoginAt = time.GetUtcNow()
        };
        await progression.EnsureProgressAsync(player, cancellationToken);

        var token = CreateSession(player, options.SessionDays, userAgent);
        await db.SaveChangesAsync(cancellationToken);
        var progress = await progression.BuildAsync(player, cancellationToken);
        return new AuthResponse(token.Token, token.ExpiresAt, ToDto(player), progress);
    }

    public async Task<AuthResponse> LoginAsync(
        string email,
        string password,
        string? userAgent,
        CancellationToken cancellationToken = default)
    {
        var normalizedEmail = NormalizeEmail(email);
        var account = await db.PlayerAccounts
            .Include(item => item.Player)
            .ThenInclude(player => player.Progress)
            .FirstOrDefaultAsync(item => item.NormalizedEmail == normalizedEmail, cancellationToken);
        if (account is null || !PasswordHasher.Verify(password, account.PasswordHash))
        {
            throw new ApiException(401, "Invalid email or password");
        }

        account.LastLoginAt = time.GetUtcNow();
        account.Player.UpdatedAt = time.GetUtcNow();
        await progression.EnsureProgressAsync(account.Player, cancellationToken);
        var token = CreateSession(account.Player, options.SessionDays, userAgent);
        await db.SaveChangesAsync(cancellationToken);
        var progress = await progression.BuildAsync(account.Player, cancellationToken);
        return new AuthResponse(token.Token, token.ExpiresAt, ToDto(account.Player), progress);
    }

    public async Task<AuthResponse> GuestAsync(
        Guid? requestedId,
        string? userAgent,
        CancellationToken cancellationToken = default)
    {
        Player? player = null;
        if (requestedId is not null)
        {
            player = await db.Players
                .Include(item => item.Account)
                .Include(item => item.Progress)
                .FirstOrDefaultAsync(item => item.Id == requestedId, cancellationToken);
            if (player?.Account is not null)
            {
                throw new ApiException(409, "That player already has an account. Sign in instead.");
            }
        }

        if (player is null)
        {
            player = new Player { Id = requestedId ?? Guid.NewGuid(), UpdatedAt = time.GetUtcNow() };
            db.Players.Add(player);
        }

        await progression.EnsureProgressAsync(player, cancellationToken);
        var token = CreateSession(player, options.GuestSessionDays, userAgent);
        await db.SaveChangesAsync(cancellationToken);
        var progress = await progression.BuildAsync(player, cancellationToken);
        return new AuthResponse(token.Token, token.ExpiresAt, ToDto(player), progress);
    }

    public async Task LogoutAsync(PlayerSession? session, CancellationToken cancellationToken = default)
    {
        if (session is null) return;
        session.RevokedAt = time.GetUtcNow();
        await db.SaveChangesAsync(cancellationToken);
    }

    public static PlayerDto ToDto(Player player) => new(
        player.Id,
        SeasonService.DisplayNameFor(player),
        player.Account?.Email,
        player.Account is null
    );

    private (string Token, DateTimeOffset ExpiresAt) CreateSession(Player player, int days, string? userAgent)
    {
        var token = TokenService.CreateToken();
        var expiresAt = time.GetUtcNow().AddDays(days);
        db.PlayerSessions.Add(new PlayerSession
        {
            Id = Guid.NewGuid(),
            PlayerId = player.Id,
            TokenHash = TokenService.HashToken(token),
            CreatedAt = time.GetUtcNow(),
            ExpiresAt = expiresAt,
            LastSeenAt = time.GetUtcNow(),
            UserAgent = userAgent
        });
        return (token, expiresAt);
    }

    private static string NormalizeEmail(string email) => (email ?? "").Trim().ToLowerInvariant();

    private static void ValidateEmail(string email)
    {
        if (email.Length is < 5 or > 254) throw new ApiException(400, "Enter a valid email address");
        try
        {
            var address = new MailAddress(email);
            if (!string.Equals(address.Address, email, StringComparison.OrdinalIgnoreCase))
            {
                throw new ApiException(400, "Enter a valid email address");
            }
        }
        catch (FormatException)
        {
            throw new ApiException(400, "Enter a valid email address");
        }
    }

    private static void ValidatePassword(string password)
    {
        if (string.IsNullOrWhiteSpace(password) || password.Length is < 8 or > 128)
        {
            throw new ApiException(400, "Password must be between 8 and 128 characters");
        }
    }

    private static string ValidateDisplayName(string displayName)
    {
        var value = (displayName ?? "").Trim();
        if (value.Length is < 2 or > 24) throw new ApiException(400, "Display name must be between 2 and 24 characters");
        if (value.Any(char.IsControl)) throw new ApiException(400, "Display name contains invalid characters");
        return value;
    }
}
