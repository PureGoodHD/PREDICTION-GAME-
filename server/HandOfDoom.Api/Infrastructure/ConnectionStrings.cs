namespace HandOfDoom.Api.Infrastructure;

public sealed class AppOptions
{
    public string FrontendOrigin { get; set; } = "http://localhost:5173";
    public string AdminToken { get; set; } = "";
    public bool AutoMigrate { get; set; } = true;
    public int SessionDays { get; set; } = 30;
    public int GuestSessionDays { get; set; } = 365;
    public int MaxAnalyticsBatch { get; set; } = 50;
    public bool RateLimitEnabled { get; set; } = true;
}

public static class ConnectionStrings
{
    public static string Resolve(IConfiguration configuration)
    {
        var direct = configuration.GetConnectionString("Default");
        var url = Environment.GetEnvironmentVariable("DATABASE_URL") ?? configuration["DATABASE_URL"];
        if (!string.IsNullOrWhiteSpace(url) && (url.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase) || url.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase)))
        {
            return FromUrl(url, configuration);
        }

        if (!string.IsNullOrWhiteSpace(direct)) return EnsurePoolSize(direct);
        if (!string.IsNullOrWhiteSpace(url)) return EnsurePoolSize(url);

        return "Host=localhost;Port=5432;Database=hand_of_doom;Username=hand_of_doom;Password=local_dev_only;Maximum Pool Size=5";
    }

    private static string FromUrl(string value, IConfiguration configuration)
    {
        var uri = new Uri(value);
        var userInfo = uri.UserInfo.Split(':', 2);
        var username = Uri.UnescapeDataString(userInfo[0]);
        var password = userInfo.Length > 1 ? Uri.UnescapeDataString(userInfo[1]) : "";
        var database = uri.AbsolutePath.TrimStart('/');
        var builder = new Npgsql.NpgsqlConnectionStringBuilder
        {
            Host = uri.Host,
            Port = uri.Port > 0 ? uri.Port : 5432,
            Database = database,
            Username = username,
            Password = password,
            MaxPoolSize = 5,
            Timeout = 15,
            CommandTimeout = 30
        };

        var sslMode = configuration["Database:SslMode"];
        if (!string.IsNullOrWhiteSpace(sslMode) && Enum.TryParse<Npgsql.SslMode>(sslMode, true, out var parsed))
        {
            builder.SslMode = parsed;
        }
        else if (!uri.Host.Equals("localhost", StringComparison.OrdinalIgnoreCase) && !uri.Host.Equals("127.0.0.1", StringComparison.OrdinalIgnoreCase))
        {
            builder.SslMode = Npgsql.SslMode.Require;
        }

        return builder.ConnectionString;
    }

    private static string EnsurePoolSize(string connectionString)
    {
        var builder = new Npgsql.NpgsqlConnectionStringBuilder(connectionString);
        if (builder.MaxPoolSize <= 0) builder.MaxPoolSize = 5;
        if (builder.CommandTimeout <= 0) builder.CommandTimeout = 30;
        return builder.ConnectionString;
    }
}
