using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using HandOfDoom.Api.Contracts;
using HandOfDoom.Api.Data;
using HandOfDoom.Api.Domain;
using HandOfDoom.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace HandOfDoom.Api.Tests;

public sealed class ApiTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private static readonly object Features = new
    {
        size = 0.35,
        spread = 0.7,
        thumb = 0.4,
        curled = 0.4,
        fingers = new
        {
            thumb = 0.4,
            index = 0.5,
            middle = 0.5,
            ring = 0.5,
            pinky = 0.5
        }
    };

    [Fact]
    public async Task Health_reports_ok()
    {
        using var client = factory.CreateClient();
        var response = await client.GetAsync("/api/health");
        response.EnsureSuccessStatusCode();
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(body.GetProperty("ok").GetBoolean());
    }

    [Fact]
    public async Task Player_can_confirm_and_disable_after_dark()
    {
        var (client, _) = await NewPlayerAsync();
        using var _client = client;

        var initial = await client.GetFromJsonAsync<SettingsResponse>("/api/players/me/settings");
        Assert.NotNull(initial);
        Assert.False(initial!.MatureConfirmed);
        Assert.False(initial.MatureEnabled);

        var confirm = await client.PostAsJsonAsync("/api/players/me/mature", new { confirmed = true });
        confirm.EnsureSuccessStatusCode();
        var enabled = await confirm.Content.ReadFromJsonAsync<SettingsResponse>();
        Assert.True(enabled!.MatureConfirmed);
        Assert.True(enabled.MatureEnabled);

        var disable = await client.PostAsJsonAsync("/api/players/me/mature", new { enabled = false });
        disable.EnsureSuccessStatusCode();
        var disabled = await disable.Content.ReadFromJsonAsync<SettingsResponse>();
        Assert.True(disabled!.MatureConfirmed);
        Assert.False(disabled.MatureEnabled);
    }

    [Fact]
    public async Task Reading_and_rating_update_progression()
    {
        var (client, _) = await NewPlayerAsync();
        using var _client = client;

        var reading = await CreateReadingAsync(client);
        Assert.True(reading.ReadingId > 0);
        Assert.False(string.IsNullOrWhiteSpace(reading.Fortune.Opening));
        Assert.InRange(reading.Rarity.Stars, 1, 5);
        Assert.True(reading.Rewards.Xp > 0);
        Assert.Equal(1, reading.Progression.Stats.Readings);
        Assert.Contains("first_reading", reading.Progression.EarnedAchievements);

        var response = await client.PostAsJsonAsync(
            $"/api/readings/{reading.ReadingId}/rate",
            new { action = "accept" });
        response.EnsureSuccessStatusCode();
        var rating = await response.Content.ReadFromJsonAsync<RatingApiResponse>();
        Assert.NotNull(rating);
        Assert.True(rating!.Ok);
        Assert.Equal(1, rating.Progression.Stats.Accepts);
        Assert.Equal(56, rating.Progression.Favor);
        Assert.Equal(6, rating.Reward!.Favor);
        Assert.Equal(3, rating.Progression.Quests.Count);
    }

    [Fact]
    public async Task Rating_is_idempotent_and_rejects_conflicting_actions()
    {
        var (client, _) = await NewPlayerAsync();
        using var _client = client;

        var reading = await CreateReadingAsync(client);
        var firstResponse = await client.PostAsJsonAsync(
            $"/api/readings/{reading.ReadingId}/rate",
            new { action = "accept" });
        firstResponse.EnsureSuccessStatusCode();
        var first = await firstResponse.Content.ReadFromJsonAsync<RatingApiResponse>();
        Assert.NotNull(first);
        Assert.NotNull(first!.Reward);

        var repeatResponse = await client.PostAsJsonAsync(
            $"/api/readings/{reading.ReadingId}/rate",
            new { action = "accept" });
        repeatResponse.EnsureSuccessStatusCode();
        var repeat = await repeatResponse.Content.ReadFromJsonAsync<RatingApiResponse>();
        Assert.NotNull(repeat);
        Assert.Null(repeat!.Reward);
        Assert.Equal(first.Progression.Xp, repeat.Progression.Xp);
        Assert.Equal(first.Progression.Shards, repeat.Progression.Shards);
        Assert.Equal(first.Progression.Favor, repeat.Progression.Favor);
        Assert.Equal(1, repeat.Progression.Stats.Accepts);

        var conflict = await client.PostAsJsonAsync(
            $"/api/readings/{reading.ReadingId}/rate",
            new { action = "argue" });
        Assert.Equal(HttpStatusCode.Conflict, conflict.StatusCode);
    }

    [Fact]
    public async Task Golden_reroll_requires_shards_and_guarantees_rare_or_better()
    {
        var (client, _) = await NewPlayerAsync();
        using var _client = client;

        var rejected = await client.PostAsJsonAsync("/api/readings", new
        {
            features = Features,
            golden = true
        });
        Assert.Equal(HttpStatusCode.Conflict, rejected.StatusCode);

        var import = await client.PostAsJsonAsync("/api/players/me/import", new
        {
            xp = 0,
            shards = 10,
            favor = 50,
            stats = new { readings = 1 }
        });
        import.EnsureSuccessStatusCode();

        var response = await client.PostAsJsonAsync("/api/readings", new
        {
            features = Features,
            golden = true
        });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var golden = await response.Content.ReadFromJsonAsync<ReadingResponse>();
        Assert.NotNull(golden);
        Assert.True(golden!.Rarity.Stars >= 3, "A golden reroll should be at least Rare.");
        Assert.True(golden.Progression.Shards >= 8,
            $"Expected 10 imported shards minus the 2-shard reroll plus rewards, got {golden.Progression.Shards}.");
    }

    [Fact]
    public async Task Share_completes_and_claims_a_quest()
    {
        var (client, playerId) = await NewPlayerAsync();
        using var _client = client;

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var definition = Quests.ById("share");
        Assert.NotNull(definition);
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.PlayerQuests.Add(new PlayerQuest
            {
                PlayerId = playerId,
                QuestDate = today,
                QuestKey = definition!.Id,
                Progress = 0,
                Target = definition.Target,
                Xp = definition.Xp,
                Shards = definition.Shards,
                CreatedAt = DateTimeOffset.UtcNow
            });
            await db.SaveChangesAsync();
        }

        var before = await client.GetFromJsonAsync<ProgressResponse>("/api/players/me/progress");
        Assert.NotNull(before);
        var shareQuest = Assert.Single(before!.Progression.Quests, quest => quest.Id == "share");
        Assert.Equal(0, shareQuest.Progress);

        var share = await client.PostAsync("/api/players/me/share", null);
        share.EnsureSuccessStatusCode();
        var shared = await share.Content.ReadFromJsonAsync<ProgressionDto>();
        Assert.NotNull(shared);
        Assert.True(Assert.Single(shared!.Quests, quest => quest.Id == "share").Progress >= 1);

        var claim = await client.PostAsync("/api/players/me/progress/quests/share/claim", null);
        claim.EnsureSuccessStatusCode();
        var claimed = await claim.Content.ReadFromJsonAsync<QuestClaimResponse>();
        Assert.NotNull(claimed);
        Assert.Equal(definition.Xp, claimed!.Reward.Xp);
        Assert.Equal(definition.Shards, claimed.Reward.Shards);
        Assert.True(Assert.Single(claimed.Progression.Quests, quest => quest.Id == "share").Claimed);

        var duplicate = await client.PostAsync("/api/players/me/progress/quests/share/claim", null);
        Assert.Equal(HttpStatusCode.Conflict, duplicate.StatusCode);

        var missing = await client.PostAsync("/api/players/me/progress/quests/not-a-quest/claim", null);
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
    }

    [Fact]
    public async Task Guest_auth_rejects_account_players_and_expired_sessions_stop_working()
    {
        using var guestClient = factory.CreateClient();
        var guestResponse = await guestClient.PostAsJsonAsync("/api/auth/guest", new { playerId = Guid.NewGuid() });
        guestResponse.EnsureSuccessStatusCode();
        var guest = await guestResponse.Content.ReadFromJsonAsync<AuthResponse>();
        Assert.NotNull(guest);

        var email = $"guest-{Guid.NewGuid():N}@example.com";
        using var registerClient = factory.CreateClient();
        registerClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", guest!.Token);
        registerClient.DefaultRequestHeaders.Add("x-player-id", guest!.Player.Id.ToString());
        var registerResponse = await registerClient.PostAsJsonAsync(
            "/api/auth/register",
            new { email, password = "correct horse battery staple", displayName = "Guest To Account" });
        registerResponse.EnsureSuccessStatusCode();

        using var anonymous = factory.CreateClient();
        var conflict = await anonymous.PostAsJsonAsync("/api/auth/guest", new { playerId = guest.Player.Id });
        Assert.Equal(HttpStatusCode.Conflict, conflict.StatusCode);

        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var hash = TokenService.HashToken(guest.Token);
            var session = await db.PlayerSessions.SingleAsync(item => item.TokenHash == hash);
            session.ExpiresAt = DateTimeOffset.UtcNow.AddMinutes(-1);
            await db.SaveChangesAsync();
        }

        using var expiredClient = factory.CreateClient();
        expiredClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", guest.Token);
        var me = await expiredClient.GetAsync("/api/auth/me");
        Assert.Equal(HttpStatusCode.NotFound, me.StatusCode);
    }

    [Fact]
    public async Task Oracle_questions_are_listed_and_answers_are_stored()
    {
        using var client = factory.CreatePlayerClient(out var playerId);
        using var _client = client;
        await factory.CreatePlayerAsync(client, playerId);

        var questions = await client.GetFromJsonAsync<OracleQuestionsResponse>("/api/oracle/questions");
        Assert.NotNull(questions);
        Assert.True(questions!.Items.Count > 0);

        var question = questions.Items[0];
        var answer = await client.PostAsJsonAsync("/api/oracle/answers", new { questionId = question.Id, answer = "I keep meaning to call my brother." });
        Assert.Equal(HttpStatusCode.OK, answer.StatusCode);
        var body = await answer.Content.ReadFromJsonAsync<OracleAnswerResponse>();
        Assert.NotNull(body);
        Assert.Equal(question.Id, body!.QuestionId);
        Assert.Equal("I keep meaning to call my brother.", body.Answer);

        var missing = await client.PostAsJsonAsync("/api/oracle/answers", new { questionId = 999999, answer = "Who knows." });
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);

        var empty = await client.PostAsJsonAsync("/api/oracle/answers", new { questionId = question.Id, answer = "   " });
        Assert.Equal(HttpStatusCode.BadRequest, empty.StatusCode);
    }

    [Fact]
    public async Task Oracle_answer_weaves_into_the_prediction()
    {
        using var client = factory.CreatePlayerClient(out var playerId);
        using var _client = client;
        await factory.CreatePlayerAsync(client, playerId);

        var questions = await client.GetFromJsonAsync<OracleQuestionsResponse>("/api/oracle/questions");
        Assert.NotNull(questions);
        var question = questions!.Items[0];

        var answered = await client.PostAsJsonAsync("/api/oracle/answers", new { questionId = question.Id, answer = "I keep meaning to call my brother." });
        Assert.Equal(HttpStatusCode.OK, answered.StatusCode);
        var answerBody = await answered.Content.ReadFromJsonAsync<OracleAnswerResponse>();
        Assert.NotNull(answerBody);
        Assert.Equal("I keep meaning to call my brother.", answerBody!.Answer);

        var reading = await CreateReadingAsync(client);
        Assert.NotNull(reading.Answer);
        Assert.Equal(question.Id, reading.Answer!.QuestionId);
        Assert.Equal("I keep meaning to call my brother.", reading.Answer.Answer);
        Assert.Equal(question.Category, reading.Answer.Category);
    }

    [Fact]
    public async Task Import_restores_local_progress_and_level_up_awards_shards()
    {
        var (client, _) = await NewPlayerAsync();
        using var _client = client;

        var response = await client.PostAsJsonAsync("/api/players/me/import", new
        {
            xp = 89,
            shards = 1,
            favor = 61,
            streak = 3,
            lastReadDate = "2026-12-06",
            dailyStreak = 4,
            dailyClaimedDate = "2026-12-06",
            stats = new
            {
                readings = 12,
                argues = 2,
                accepts = 3,
                rerolls = 1,
                camera = 4,
                daily = 3,
                newFortunes = 8,
                collected = 10,
                categories = new Dictionary<string, int> { ["wide"] = 4 },
                goldenRerolls = 2,
                shares = 3
            },
            earnedAchievements = new[] { "first_reading" }
        });
        response.EnsureSuccessStatusCode();
        var imported = await response.Content.ReadFromJsonAsync<ProgressionDto>();
        Assert.NotNull(imported);
        Assert.Equal(89, imported!.Xp);
        Assert.Equal(1, imported.Shards);
        Assert.Equal(61, imported.Favor);
        Assert.Equal(3, imported.Streak);
        Assert.Equal(4, imported.DailyStreak);
        Assert.Equal(12, imported.Stats.Readings);
        Assert.Equal(2, imported.Stats.GoldenRerolls);
        Assert.Equal(3, imported.Stats.Shares);
        Assert.Contains("first_reading", imported.EarnedAchievements);

        var reading = await CreateReadingAsync(client);
        Assert.True(reading.Progression.LevelInfo.Level >= 2);
        Assert.True(reading.Progression.Shards >= 5,
            $"Expected imported shards plus reading and level-up shards, got {reading.Progression.Shards}.");
    }

    [Fact]
    public async Task Daily_reading_is_idempotent_for_the_day()
    {
        var (client, _) = await NewPlayerAsync();
        using var _client = client;

        var first = await client.PostAsJsonAsync("/api/daily", new { });
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);
        var daily = await first.Content.ReadFromJsonAsync<DailyResponse>();
        Assert.NotNull(daily);
        Assert.False(daily!.AlreadyClaimed);
        Assert.Equal(1, daily.Streak);
        Assert.Equal(daily.Date, daily.Progression.DailyClaimedDate);
        Assert.True(daily.Rewards.Xp > 0);
        Assert.True(daily.Rewards.Shards > 0);

        var second = await client.PostAsJsonAsync("/api/daily", new { });
        Assert.Equal(HttpStatusCode.OK, second.StatusCode);
        var repeat = await second.Content.ReadFromJsonAsync<DailyResponse>();
        Assert.NotNull(repeat);
        Assert.True(repeat!.AlreadyClaimed);
        Assert.Equal(daily.ReadingId, repeat.ReadingId);
        Assert.Equal(0, repeat.Rewards.Xp);
        Assert.Equal(0, repeat.Rewards.Shards);
    }

    [Fact]
    public async Task Codex_and_favorites_reflect_readings()
    {
        var (client, _) = await NewPlayerAsync();
        using var _client = client;

        var reading = await CreateReadingAsync(client);
        var codex = await client.GetFromJsonAsync<CodexResponse>("/api/codex");
        Assert.NotNull(codex);
        Assert.Contains(codex!.Fortunes, fortune => fortune.Id == reading.Fortune.Id);

        var progress = await client.GetFromJsonAsync<ProgressResponse>("/api/players/me/progress");
        Assert.NotNull(progress);
        Assert.Equal(1, progress!.Readings);
        Assert.Equal(1, progress.Collected);
        var first = Assert.Single(progress.Achievements, item => item.Id == "first_reading");
        Assert.NotNull(first.EarnedAt);

        var favorite = await client.PostAsync($"/api/players/me/favorites/{reading.Fortune.Id}", null);
        favorite.EnsureSuccessStatusCode();
        var result = await favorite.Content.ReadFromJsonAsync<FavoriteResponse>();
        Assert.True(result!.Favorited);

        var favoritedCodex = await client.GetFromJsonAsync<CodexResponse>("/api/codex");
        Assert.True(favoritedCodex!.Fortunes.Single(fortune => fortune.Id == reading.Fortune.Id).Favorited);
    }

    [Fact]
    public async Task Leaderboard_includes_player_after_a_reading()
    {
        var (client, _) = await NewPlayerAsync();
        using var _client = client;

        await CreateReadingAsync(client);
        var board = await client.GetFromJsonAsync<LeaderboardResponse>("/api/leaderboards?board=xp&limit=50");
        Assert.NotNull(board);
        Assert.Contains(board!.Entries, entry => entry.IsMe);

        var season = await client.GetFromJsonAsync<SeasonSummaryResponse>("/api/seasons/current");
        Assert.NotNull(season);
        Assert.True(season!.Points > 0);
        Assert.True(season.Position >= 1);
    }

    [Fact]
    public async Task Guest_token_registers_and_logs_in_across_devices()
    {
        using var guestClient = factory.CreateClient();
        var guestResponse = await guestClient.PostAsJsonAsync("/api/auth/guest", new { playerId = Guid.NewGuid() });
        guestResponse.EnsureSuccessStatusCode();
        var guest = await guestResponse.Content.ReadFromJsonAsync<AuthResponse>();
        Assert.NotNull(guest);
        Assert.True(guest!.Player.IsGuest);
        Assert.StartsWith("hod_", guest.Token);

        using var tokenClient = factory.CreateClient();
        tokenClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", guest.Token);
        await CreateReadingAsync(tokenClient);

        var email = $"oracle-{Guid.NewGuid():N}@example.com";
        const string password = "correct horse battery staple";
        using var registerClient = factory.CreateClient();
        registerClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", guest!.Token);
        registerClient.DefaultRequestHeaders.Add("x-player-id", guest.Player.Id.ToString());
        var registerResponse = await registerClient.PostAsJsonAsync(
            "/api/auth/register",
            new { email, password, displayName = "Test Oracle" });
        registerResponse.EnsureSuccessStatusCode();
        var registered = await registerResponse.Content.ReadFromJsonAsync<AuthResponse>();
        Assert.NotNull(registered);
        Assert.False(registered!.Player.IsGuest);
        Assert.Equal("Test Oracle", registered.Player.DisplayName);
        Assert.Equal(guest.Player.Id, registered.Player.Id);
        Assert.True(registered.Progression.Stats.Readings >= 1);

        using var loginClient = factory.CreateClient();
        var loginResponse = await loginClient.PostAsJsonAsync("/api/auth/login", new { email, password });
        loginResponse.EnsureSuccessStatusCode();
        var loggedIn = await loginResponse.Content.ReadFromJsonAsync<AuthResponse>();
        Assert.NotNull(loggedIn);
        Assert.Equal(registered.Player.Id, loggedIn!.Player.Id);
        Assert.True(loggedIn.Progression.Stats.Readings >= 1);

        using var meClient = factory.CreateClient();
        meClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", loggedIn.Token);
        var me = await meClient.GetFromJsonAsync<MeResponse>("/api/auth/me");
        Assert.NotNull(me);
        Assert.Equal(registered.Player.Id, me!.Player.Id);
        Assert.True(me.Progression.Stats.Readings >= 1);
    }

    [Fact]
    public async Task Feedback_is_accepted_and_visible_to_admin()
    {
        var (client, _) = await NewPlayerAsync();
        using var _client = client;

        var response = await client.PostAsJsonAsync("/api/feedback", new
        {
            kind = "bug",
            message = "A test bug report."
        });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        using var admin = factory.CreateAdminClient();
        var listing = await admin.GetFromJsonAsync<JsonElement>("/api/admin/feedback?status=new&page=1&pageSize=100");
        Assert.Contains(
            listing.GetProperty("items").EnumerateArray(),
            item => item.GetProperty("message").GetString() == "A test bug report.");
    }

    [Fact]
    public async Task Analytics_events_are_accepted_and_visible_to_admin()
    {
        var (client, _) = await NewPlayerAsync();
        using var _client = client;

        var payload = new
        {
            events = new[]
            {
                new
                {
                    name = "reading_started",
                    occurredAt = DateTimeOffset.UtcNow,
                    properties = new { category = "wide" },
                    sessionId = "test-session"
                }
            }
        };
        var response = await client.PostAsJsonAsync("/api/analytics/events", payload);
        response.EnsureSuccessStatusCode();
        var accepted = await response.Content.ReadFromJsonAsync<AcceptedResponse>();
        Assert.Equal(1, accepted!.Accepted);

        using var admin = factory.CreateAdminClient();
        var overview = await admin.GetFromJsonAsync<JsonElement>("/api/admin/analytics?days=30");
        Assert.True(overview.GetProperty("events").GetArrayLength() >= 1);
    }

    [Fact]
    public async Task Admin_routes_require_token_and_support_fortune_crud()
    {
        var (client, _) = await NewPlayerAsync();
        using var _client = client;

        using var anonymous = factory.CreateClient();
        var unauthorized = await anonymous.GetAsync("/api/admin/stats");
        Assert.Equal(HttpStatusCode.Unauthorized, unauthorized.StatusCode);

        using var admin = factory.CreateAdminClient();
        var stats = await admin.GetFromJsonAsync<AdminStatsResponse>("/api/admin/stats");
        Assert.NotNull(stats);
        Assert.True(stats!.Players >= 1);
        Assert.True(stats.ActiveFortunes >= 5);

        var input = new
        {
            category = "balanced",
            tags = new[] { "test" },
            pack = "default",
            weight = 1,
            active = true,
            opening = "A test opening.",
            fingerLines = new Dictionary<string, string>
            {
                ["thumb"] = "t",
                ["index"] = "i",
                ["middle"] = "m",
                ["ring"] = "r",
                ["pinky"] = "p"
            },
            closing = "A test closing.",
            mature = false
        };
        var create = await admin.PostAsJsonAsync("/api/admin/fortunes", input);
        Assert.Equal(HttpStatusCode.Created, create.StatusCode);
        var created = await create.Content.ReadFromJsonAsync<AdminFortuneDto>();
        Assert.NotNull(created);

        var update = await admin.PutAsJsonAsync($"/api/admin/fortunes/{created!.Id}", new
        {
            category = "balanced",
            tags = new[] { "test", "updated" },
            pack = "default",
            weight = 2,
            active = true,
            opening = "An updated test opening.",
            fingerLines = input.fingerLines,
            closing = "An updated test closing.",
            mature = false
        });
        update.EnsureSuccessStatusCode();
        var updated = await update.Content.ReadFromJsonAsync<AdminFortuneDto>();
        Assert.Equal(2, updated!.Weight);

        var deactivate = await admin.PostAsJsonAsync(
            $"/api/admin/fortunes/{created.Id}/active",
            new { active = false });
        deactivate.EnsureSuccessStatusCode();
        var deactivated = await deactivate.Content.ReadFromJsonAsync<AdminFortuneDto>();
        Assert.False(deactivated!.Active);

        var delete = await admin.DeleteAsync($"/api/admin/fortunes/{created.Id}");
        delete.EnsureSuccessStatusCode();
        var deleted = await delete.Content.ReadFromJsonAsync<DeletedResponse>();
        Assert.True(deleted!.Deleted);
    }

    [Fact]
    public async Task Deleting_player_removes_access()
    {
        var (client, _) = await NewPlayerAsync();
        using var _client = client;

        await CreateReadingAsync(client);
        var delete = await client.DeleteAsync("/api/players/me");
        delete.EnsureSuccessStatusCode();
        var deleted = await delete.Content.ReadFromJsonAsync<DeletedResponse>();
        Assert.True(deleted!.Deleted);

        var settings = await client.GetAsync("/api/players/me/settings");
        Assert.Equal(HttpStatusCode.NotFound, settings.StatusCode);
    }

    [Fact]
    public async Task Invalid_payloads_are_rejected()
    {
        using var anonymous = factory.CreateClient();
        var badPlayer = await anonymous.PostAsJsonAsync("/api/players", new { id = Guid.Empty });
        Assert.Equal(HttpStatusCode.BadRequest, badPlayer.StatusCode);

        var (client, _) = await NewPlayerAsync();
        using var _client = client;
        var badReading = await client.PostAsJsonAsync("/api/readings", new
        {
            features = new
            {
                size = 2,
                spread = 0.7,
                thumb = 0.4,
                curled = 0.4,
                fingers = new { thumb = 0.4, index = 0.5, middle = 0.5, ring = 0.5, pinky = 0.5 }
            }
        });
        Assert.Equal(HttpStatusCode.BadRequest, badReading.StatusCode);

        var missing = await anonymous.GetAsync("/api/players/me/settings");
        Assert.Equal(HttpStatusCode.BadRequest, missing.StatusCode);
    }

    [Fact(Timeout = 20000)]
    public async Task Event_stream_opens_with_omens()
    {
        using var client = factory.CreateClient();
        using var cancellation = new CancellationTokenSource(TimeSpan.FromSeconds(15));
        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/events/stream");
        using var response = await client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cancellation.Token);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("text/event-stream", response.Content.Headers.ContentType?.MediaType);

        await using var stream = await response.Content.ReadAsStreamAsync(cancellation.Token);
        using var reader = new StreamReader(stream);
        var found = false;
        for (var index = 0; index < 20 && !found; index += 1)
        {
            var line = await reader.ReadLineAsync(cancellation.Token);
            if (line is null) break;
            if (line.StartsWith("event: omens", StringComparison.Ordinal)) found = true;
        }

        Assert.True(found, "The SSE stream should announce active omens.");
    }

    private async Task<(HttpClient Client, Guid PlayerId)> NewPlayerAsync()
    {
        var client = factory.CreatePlayerClient(out var playerId);
        await factory.CreatePlayerAsync(client, playerId);
        return (client, playerId);
    }

    private static async Task<ReadingResponse> CreateReadingAsync(HttpClient client)
    {
        var response = await client.PostAsJsonAsync("/api/readings", new { features = Features });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var reading = await response.Content.ReadFromJsonAsync<ReadingResponse>();
        Assert.NotNull(reading);
        return reading!;
    }
}
