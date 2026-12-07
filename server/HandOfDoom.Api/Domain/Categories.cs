namespace HandOfDoom.Api.Domain;

public sealed record HandFingers(double Thumb, double Index, double Middle, double Ring, double Pinky);

public sealed record HandFeatures(double Size, double Spread, double Thumb, double Curled, HandFingers Fingers);

public static class Categories
{
    public static readonly string[] All = ["wide", "thumb", "fist", "small", "balanced"];

    public static string Classify(HandFeatures features)
    {
        if (features.Size <= 0.17) return "small";
        if (features.Curled >= 0.72) return "fist";
        if (features.Spread >= 0.95 && features.Size >= 0.18) return "wide";
        if (features.Thumb >= 0.62) return "thumb";
        return "balanced";
    }

    public static string ForDate(DateOnly date)
    {
        var index = ((date.DayNumber % All.Length) + All.Length) % All.Length;
        return All[index];
    }

    public static bool IsValid(string? category) =>
        category is not null && All.Contains(category, StringComparer.Ordinal);
}
