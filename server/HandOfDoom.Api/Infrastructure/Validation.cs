using HandOfDoom.Api.Contracts;
using HandOfDoom.Api.Domain;

namespace HandOfDoom.Api.Infrastructure;

public static class Validation
{
    public static readonly HashSet<string> FeedbackKinds = new(StringComparer.Ordinal) { "bug", "fortune", "other" };
    public static readonly HashSet<string> RatingActions = new(StringComparer.Ordinal) { "accept", "argue", "reroll" };
    public static readonly HashSet<string> ReadingSources = new(StringComparer.OrdinalIgnoreCase) { "scan", "fallback", "daily", "camera", "fate" };

    public static bool IsPlayerId(Guid id) => id != Guid.Empty;

    public static void RequirePlayerId(Guid id, string message = "A valid player id is required")
    {
        if (!IsPlayerId(id)) throw new ApiException(400, message);
    }

    public static void ValidateMature(MatureRequest? body)
    {
        if (body is null) throw new ApiException(400, "Invalid request");
        var enable = body.Confirmed == true;
        var disable = body.Enabled == false || body.Confirmed == false;
        if (!enable && !disable) throw new ApiException(400, "Invalid request");
    }

    public static bool MatureEnables(MatureRequest body) => body.Confirmed == true;

    public static void ValidateReading(ReadingRequest? body)
    {
        if (body?.Features is null) throw new ApiException(400, "Invalid request");
        var features = body.Features;
        if (!InRange(features.Size, 0, 1) ||
            !InRange(features.Spread, 0, 4) ||
            !InRange(features.Thumb, 0, 4) ||
            !InRange(features.Curled, 0, 1))
        {
            throw new ApiException(400, "Invalid request");
        }

        var fingers = features.Fingers;
        if (fingers is null ||
            !InRange(fingers.Thumb, 0, 1) ||
            !InRange(fingers.Index, 0, 1) ||
            !InRange(fingers.Middle, 0, 1) ||
            !InRange(fingers.Ring, 0, 1) ||
            !InRange(fingers.Pinky, 0, 1))
        {
            throw new ApiException(400, "Invalid request");
        }

        if (body.Source is not null && !ReadingSources.Contains(body.Source))
        {
            throw new ApiException(400, "Invalid reading source");
        }
    }

    public static string ValidateRating(RatingRequest? body)
    {
        var action = body?.Action ?? "";
        if (!RatingActions.Contains(action)) throw new ApiException(400, "Invalid request");
        return action;
    }

    public static (string Kind, string Message) ValidateFeedback(FeedbackRequest? body)
    {
        var kind = body?.Kind ?? "";
        var message = (body?.Message ?? "").Trim();
        if (!FeedbackKinds.Contains(kind) || message.Length is < 1 or > 1200)
        {
            throw new ApiException(400, "Invalid request");
        }
        return (kind, message);
    }

    public static void ValidateDisplayName(string? displayName)
    {
        var value = (displayName ?? "").Trim();
        if (value.Length is < 2 or > 24 || value.Any(char.IsControl))
        {
            throw new ApiException(400, "Display name must be between 2 and 24 characters");
        }
    }

    public static void ValidatePassword(string? password)
    {
        if (string.IsNullOrWhiteSpace(password) || password.Length is < 8 or > 128)
        {
            throw new ApiException(400, "Password must be between 8 and 128 characters");
        }
    }

    public static void ValidateEmail(string? email)
    {
        var value = (email ?? "").Trim();
        if (value.Length is < 5 or > 254 || !value.Contains('@') || value.Any(char.IsControl))
        {
            throw new ApiException(400, "Enter a valid email address");
        }
    }

    private static bool InRange(double value, double min, double max) =>
        double.IsFinite(value) && value >= min && value <= max;
}
