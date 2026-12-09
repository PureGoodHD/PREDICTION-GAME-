using Microsoft.EntityFrameworkCore;

namespace HandOfDoom.Api.Data;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Player> Players => Set<Player>();
    public DbSet<PlayerAccount> PlayerAccounts => Set<PlayerAccount>();
    public DbSet<PlayerSession> PlayerSessions => Set<PlayerSession>();
    public DbSet<PlayerProgress> PlayerProgress => Set<PlayerProgress>();
    public DbSet<Fortune> Fortunes => Set<Fortune>();
    public DbSet<Reading> Readings => Set<Reading>();
    public DbSet<FortuneStat> FortuneStats => Set<FortuneStat>();
    public DbSet<Achievement> Achievements => Set<Achievement>();
    public DbSet<PlayerAchievement> PlayerAchievements => Set<PlayerAchievement>();
    public DbSet<DailyReading> DailyReadings => Set<DailyReading>();
    public DbSet<PlayerQuest> PlayerQuests => Set<PlayerQuest>();
    public DbSet<PlayerFavorite> PlayerFavorites => Set<PlayerFavorite>();
    public DbSet<Feedback> Feedback => Set<Feedback>();
    public DbSet<Season> Seasons => Set<Season>();
    public DbSet<PlayerSeasonStat> PlayerSeasonStats => Set<PlayerSeasonStat>();
    public DbSet<AnalyticsEvent> AnalyticsEvents => Set<AnalyticsEvent>();
    public DbSet<GlobalOmen> GlobalOmens => Set<GlobalOmen>();
    public DbSet<AdminAuditLog> AdminAuditLogs => Set<AdminAuditLog>();
    public DbSet<OracleQuestion> OracleQuestions => Set<OracleQuestion>();
    public DbSet<PlayerOracleAnswer> PlayerOracleAnswers => Set<PlayerOracleAnswer>();
    public DbSet<AppConfig> AppConfig => Set<AppConfig>();
    public DbSet<SchemaMigration> SchemaMigrations => Set<SchemaMigration>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Player>(entity =>
        {
            entity.ToTable("players");
            entity.HasKey(player => player.Id);
            entity.Property(player => player.Id).HasColumnName("id");
            entity.Property(player => player.CreatedAt).HasColumnName("created_at");
            entity.Property(player => player.UpdatedAt).HasColumnName("updated_at");
            entity.Property(player => player.MatureConfirmed).HasColumnName("mature_confirmed");
            entity.Property(player => player.MatureConfirmedAt).HasColumnName("mature_confirmed_at");
            entity.Property(player => player.MatureEnabled).HasColumnName("mature_enabled");
            entity.Property(player => player.DailyStreak).HasColumnName("daily_streak");
            entity.Property(player => player.LastDailyDate).HasColumnName("last_daily_date");
            entity.Property(player => player.DisplayName).HasColumnName("display_name");
            entity.Property(player => player.LegacyProgressImported)
                .HasColumnName("legacy_progress_imported")
                .IsConcurrencyToken();
        });

        modelBuilder.Entity<PlayerAccount>(entity =>
        {
            entity.ToTable("player_accounts");
            entity.HasKey(account => account.PlayerId);
            entity.Property(account => account.PlayerId).HasColumnName("player_id");
            entity.Property(account => account.Email).HasColumnName("email");
            entity.Property(account => account.NormalizedEmail).HasColumnName("normalized_email");
            entity.Property(account => account.DisplayName).HasColumnName("display_name");
            entity.Property(account => account.PasswordHash).HasColumnName("password_hash");
            entity.Property(account => account.CreatedAt).HasColumnName("created_at");
            entity.Property(account => account.LastLoginAt).HasColumnName("last_login_at");
            entity.HasIndex(account => account.NormalizedEmail).IsUnique();
            entity.HasOne(account => account.Player)
                .WithOne(player => player.Account)
                .HasForeignKey<PlayerAccount>(account => account.PlayerId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<PlayerSession>(entity =>
        {
            entity.ToTable("player_sessions");
            entity.HasKey(session => session.Id);
            entity.Property(session => session.Id).HasColumnName("id");
            entity.Property(session => session.PlayerId).HasColumnName("player_id");
            entity.Property(session => session.TokenHash).HasColumnName("token_hash");
            entity.Property(session => session.CreatedAt).HasColumnName("created_at");
            entity.Property(session => session.ExpiresAt).HasColumnName("expires_at");
            entity.Property(session => session.LastSeenAt).HasColumnName("last_seen_at");
            entity.Property(session => session.RevokedAt).HasColumnName("revoked_at");
            entity.Property(session => session.UserAgent).HasColumnName("user_agent");
            entity.HasIndex(session => session.TokenHash).IsUnique();
            entity.HasIndex(session => new { session.PlayerId, session.ExpiresAt });
            entity.HasOne(session => session.Player)
                .WithMany(player => player.Sessions)
                .HasForeignKey(session => session.PlayerId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<PlayerProgress>(entity =>
        {
            entity.ToTable("player_progress");
            entity.HasKey(progress => progress.PlayerId);
            entity.Property(progress => progress.PlayerId).HasColumnName("player_id");
            entity.Property(progress => progress.Xp).HasColumnName("xp");
            entity.Property(progress => progress.Shards).HasColumnName("shards");
            entity.Property(progress => progress.Favor).HasColumnName("favor");
            entity.Property(progress => progress.ReadingStreak).HasColumnName("reading_streak");
            entity.Property(progress => progress.LastReadDate).HasColumnName("last_read_date");
            entity.Property(progress => progress.ReadingCount).HasColumnName("reading_count");
            entity.Property(progress => progress.CameraCount).HasColumnName("camera_count");
            entity.Property(progress => progress.AcceptCount).HasColumnName("accept_count");
            entity.Property(progress => progress.ArgueCount).HasColumnName("argue_count");
            entity.Property(progress => progress.RerollCount).HasColumnName("reroll_count");
            entity.Property(progress => progress.GoldenRerollCount).HasColumnName("golden_reroll_count");
            entity.Property(progress => progress.NewFortuneCount).HasColumnName("new_fortune_count");
            entity.Property(progress => progress.DailyCount).HasColumnName("daily_count");
            entity.Property(progress => progress.ShareCount).HasColumnName("share_count");
            entity.Property(progress => progress.BestStreak).HasColumnName("best_streak");
            entity.Property(progress => progress.UpdatedAt).HasColumnName("updated_at");
            entity.HasOne(progress => progress.Player)
                .WithOne(player => player.Progress)
                .HasForeignKey<PlayerProgress>(progress => progress.PlayerId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Fortune>(entity =>
        {
            entity.ToTable("fortunes");
            entity.HasKey(fortune => fortune.Id);
            entity.Property(fortune => fortune.Id).HasColumnName("id").UseIdentityByDefaultColumn();
            entity.Property(fortune => fortune.Category).HasColumnName("category");
            entity.Property(fortune => fortune.Tags).HasColumnName("tags").HasColumnType("text[]");
            entity.Property(fortune => fortune.Pack).HasColumnName("pack");
            entity.Property(fortune => fortune.Weight).HasColumnName("weight");
            entity.Property(fortune => fortune.Active).HasColumnName("active");
            entity.Property(fortune => fortune.Opening).HasColumnName("opening");
            entity.Property(fortune => fortune.FingerLinesJson).HasColumnName("finger_lines").HasColumnType("jsonb");
            entity.Property(fortune => fortune.Closing).HasColumnName("closing");
            entity.Property(fortune => fortune.Mature).HasColumnName("mature");
            entity.Property(fortune => fortune.CreatedAt).HasColumnName("created_at");
            entity.Property(fortune => fortune.UpdatedAt).HasColumnName("updated_at");
            entity.HasIndex(fortune => new { fortune.Active, fortune.Category, fortune.Mature });
            entity.HasIndex(fortune => fortune.Mature);
        });

        modelBuilder.Entity<Reading>(entity =>
        {
            entity.ToTable("readings");
            entity.HasKey(reading => reading.Id);
            entity.Property(reading => reading.Id).HasColumnName("id").UseIdentityByDefaultColumn();
            entity.Property(reading => reading.PlayerId).HasColumnName("player_id");
            entity.Property(reading => reading.FortuneId).HasColumnName("fortune_id");
            entity.Property(reading => reading.FeaturesJson).HasColumnName("features").HasColumnType("jsonb");
            entity.Property(reading => reading.Source).HasColumnName("source");
            entity.Property(reading => reading.Rating).HasColumnName("rating");
            entity.Property(reading => reading.Rarity).HasColumnName("rarity");
            entity.Property(reading => reading.XpAwarded).HasColumnName("xp_awarded");
            entity.Property(reading => reading.ShardsAwarded).HasColumnName("shards_awarded");
            entity.Property(reading => reading.IsNew).HasColumnName("is_new");
            entity.Property(reading => reading.SeasonId).HasColumnName("season_id");
            entity.Property(reading => reading.CreatedAt).HasColumnName("created_at");
            entity.HasIndex(reading => new { reading.PlayerId, reading.FortuneId });
            entity.HasIndex(reading => new { reading.PlayerId, reading.CreatedAt });
            entity.HasIndex(reading => reading.FortuneId);
            entity.HasIndex(reading => reading.SeasonId);
            entity.HasOne(reading => reading.Player)
                .WithMany(player => player.Readings)
                .HasForeignKey(reading => reading.PlayerId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasOne(reading => reading.Fortune)
                .WithMany()
                .HasForeignKey(reading => reading.FortuneId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasOne(reading => reading.Season)
                .WithMany(season => season.Readings)
                .HasForeignKey(reading => reading.SeasonId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<FortuneStat>(entity =>
        {
            entity.ToTable("fortune_stats");
            entity.HasKey(stat => stat.FortuneId);
            entity.Property(stat => stat.FortuneId).HasColumnName("fortune_id");
            entity.Property(stat => stat.AcceptCount).HasColumnName("accept_count");
            entity.Property(stat => stat.ArgueCount).HasColumnName("argue_count");
            entity.Property(stat => stat.RerollCount).HasColumnName("reroll_count");
            entity.HasOne(stat => stat.Fortune)
                .WithMany()
                .HasForeignKey(stat => stat.FortuneId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Achievement>(entity =>
        {
            entity.ToTable("achievements");
            entity.HasKey(achievement => achievement.Id);
            entity.Property(achievement => achievement.Id).HasColumnName("id");
            entity.Property(achievement => achievement.Name).HasColumnName("name");
            entity.Property(achievement => achievement.Description).HasColumnName("description");
            entity.Property(achievement => achievement.Icon).HasColumnName("icon");
            entity.Property(achievement => achievement.Metric).HasColumnName("metric");
            entity.Property(achievement => achievement.Target).HasColumnName("target");
            entity.Property(achievement => achievement.SortOrder).HasColumnName("sort_order");
        });

        modelBuilder.Entity<PlayerAchievement>(entity =>
        {
            entity.ToTable("player_achievements");
            entity.HasKey(item => new { item.PlayerId, item.AchievementId });
            entity.Property(item => item.PlayerId).HasColumnName("player_id");
            entity.Property(item => item.AchievementId).HasColumnName("achievement_id");
            entity.Property(item => item.EarnedAt).HasColumnName("earned_at");
            entity.HasOne(item => item.Player)
                .WithMany(player => player.Achievements)
                .HasForeignKey(item => item.PlayerId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasOne(item => item.Achievement)
                .WithMany()
                .HasForeignKey(item => item.AchievementId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<DailyReading>(entity =>
        {
            entity.ToTable("daily_readings");
            entity.HasKey(item => new { item.PlayerId, item.ReadingDate });
            entity.Property(item => item.PlayerId).HasColumnName("player_id");
            entity.Property(item => item.ReadingDate).HasColumnName("reading_date");
            entity.Property(item => item.ReadingId).HasColumnName("reading_id");
            entity.HasOne(item => item.Player)
                .WithMany()
                .HasForeignKey(item => item.PlayerId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasOne(item => item.Reading)
                .WithMany()
                .HasForeignKey(item => item.ReadingId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<PlayerQuest>(entity =>
        {
            entity.ToTable("player_quests");
            entity.HasKey(quest => quest.Id);
            entity.Property(quest => quest.Id).HasColumnName("id").UseIdentityByDefaultColumn();
            entity.Property(quest => quest.PlayerId).HasColumnName("player_id");
            entity.Property(quest => quest.QuestDate).HasColumnName("quest_date");
            entity.Property(quest => quest.QuestKey).HasColumnName("quest_key");
            entity.Property(quest => quest.Progress).HasColumnName("progress");
            entity.Property(quest => quest.Target).HasColumnName("target");
            entity.Property(quest => quest.Xp).HasColumnName("xp");
            entity.Property(quest => quest.Shards).HasColumnName("shards");
            entity.Property(quest => quest.ClaimedAt).HasColumnName("claimed_at");
            entity.Property(quest => quest.CreatedAt).HasColumnName("created_at");
            entity.HasIndex(quest => new { quest.PlayerId, quest.QuestDate, quest.QuestKey }).IsUnique();
            entity.HasOne(quest => quest.Player)
                .WithMany(player => player.Quests)
                .HasForeignKey(quest => quest.PlayerId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<PlayerFavorite>(entity =>
        {
            entity.ToTable("player_favorites");
            entity.HasKey(favorite => new { favorite.PlayerId, favorite.FortuneId });
            entity.Property(favorite => favorite.PlayerId).HasColumnName("player_id");
            entity.Property(favorite => favorite.FortuneId).HasColumnName("fortune_id");
            entity.Property(favorite => favorite.CreatedAt).HasColumnName("created_at");
            entity.HasOne(favorite => favorite.Player)
                .WithMany(player => player.Favorites)
                .HasForeignKey(favorite => favorite.PlayerId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasOne(favorite => favorite.Fortune)
                .WithMany()
                .HasForeignKey(favorite => favorite.FortuneId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Feedback>(entity =>
        {
            entity.ToTable("feedback");
            entity.HasKey(item => item.Id);
            entity.Property(item => item.Id).HasColumnName("id").UseIdentityByDefaultColumn();
            entity.Property(item => item.PlayerId).HasColumnName("player_id");
            entity.Property(item => item.Kind).HasColumnName("kind");
            entity.Property(item => item.Message).HasColumnName("message");
            entity.Property(item => item.Status).HasColumnName("status");
            entity.Property(item => item.AdminNote).HasColumnName("admin_note");
            entity.Property(item => item.CreatedAt).HasColumnName("created_at");
            entity.Property(item => item.UpdatedAt).HasColumnName("updated_at");
            entity.HasIndex(item => new { item.Status, item.CreatedAt });
            entity.HasOne(item => item.Player)
                .WithMany()
                .HasForeignKey(item => item.PlayerId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Season>(entity =>
        {
            entity.ToTable("seasons");
            entity.HasKey(season => season.Id);
            entity.Property(season => season.Id).HasColumnName("id").UseIdentityByDefaultColumn();
            entity.Property(season => season.Key).HasColumnName("key");
            entity.Property(season => season.Name).HasColumnName("name");
            entity.Property(season => season.StartsAt).HasColumnName("starts_at");
            entity.Property(season => season.EndsAt).HasColumnName("ends_at");
            entity.Property(season => season.IsActive).HasColumnName("is_active");
            entity.Property(season => season.CreatedAt).HasColumnName("created_at");
            entity.HasIndex(season => season.Key).IsUnique();
        });

        modelBuilder.Entity<PlayerSeasonStat>(entity =>
        {
            entity.ToTable("player_season_stats");
            entity.HasKey(stat => new { stat.PlayerId, stat.SeasonId });
            entity.Property(stat => stat.PlayerId).HasColumnName("player_id");
            entity.Property(stat => stat.SeasonId).HasColumnName("season_id");
            entity.Property(stat => stat.Points).HasColumnName("points");
            entity.Property(stat => stat.Readings).HasColumnName("readings");
            entity.Property(stat => stat.Discoveries).HasColumnName("discoveries");
            entity.Property(stat => stat.BestStreak).HasColumnName("best_streak");
            entity.Property(stat => stat.RarePlusCount).HasColumnName("rare_plus_count");
            entity.Property(stat => stat.MythicCount).HasColumnName("mythic_count");
            entity.Property(stat => stat.UpdatedAt).HasColumnName("updated_at");
            entity.HasIndex(stat => new { stat.SeasonId, stat.Points });
            entity.HasOne(stat => stat.Player)
                .WithMany(player => player.SeasonStats)
                .HasForeignKey(stat => stat.PlayerId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasOne(stat => stat.Season)
                .WithMany(season => season.PlayerStats)
                .HasForeignKey(stat => stat.SeasonId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<AnalyticsEvent>(entity =>
        {
            entity.ToTable("analytics_events");
            entity.HasKey(item => item.Id);
            entity.Property(item => item.Id).HasColumnName("id").UseIdentityByDefaultColumn();
            entity.Property(item => item.PlayerId).HasColumnName("player_id");
            entity.Property(item => item.Name).HasColumnName("name");
            entity.Property(item => item.OccurredAt).HasColumnName("occurred_at");
            entity.Property(item => item.ReceivedAt).HasColumnName("received_at");
            entity.Property(item => item.PropertiesJson).HasColumnName("properties").HasColumnType("jsonb");
            entity.Property(item => item.SessionId).HasColumnName("session_id");
            entity.HasIndex(item => new { item.Name, item.OccurredAt });
            entity.HasIndex(item => new { item.PlayerId, item.OccurredAt });
            entity.HasOne(item => item.Player)
                .WithMany()
                .HasForeignKey(item => item.PlayerId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<GlobalOmen>(entity =>
        {
            entity.ToTable("global_omens");
            entity.HasKey(omen => omen.Id);
            entity.Property(omen => omen.Id).HasColumnName("id").UseIdentityByDefaultColumn();
            entity.Property(omen => omen.Title).HasColumnName("title");
            entity.Property(omen => omen.Message).HasColumnName("message");
            entity.Property(omen => omen.Kind).HasColumnName("kind");
            entity.Property(omen => omen.StartsAt).HasColumnName("starts_at");
            entity.Property(omen => omen.EndsAt).HasColumnName("ends_at");
            entity.Property(omen => omen.Active).HasColumnName("active");
            entity.Property(omen => omen.CreatedAt).HasColumnName("created_at");
            entity.HasIndex(omen => new { omen.Active, omen.StartsAt });
        });

        modelBuilder.Entity<AdminAuditLog>(entity =>
        {
            entity.ToTable("admin_audit_log");
            entity.HasKey(log => log.Id);
            entity.Property(log => log.Id).HasColumnName("id").UseIdentityByDefaultColumn();
            entity.Property(log => log.Action).HasColumnName("action");
            entity.Property(log => log.Entity).HasColumnName("entity");
            entity.Property(log => log.EntityId).HasColumnName("entity_id");
            entity.Property(log => log.DetailsJson).HasColumnName("details").HasColumnType("jsonb");
            entity.Property(log => log.CreatedAt).HasColumnName("created_at");
            entity.HasIndex(log => log.CreatedAt);
        });

        modelBuilder.Entity<OracleQuestion>(entity =>
        {
            entity.ToTable("oracle_questions");
            entity.HasKey(question => question.Id);
            entity.Property(question => question.Id).HasColumnName("id").UseIdentityByDefaultColumn();
            entity.Property(question => question.Text).HasColumnName("text");
            entity.Property(question => question.Category).HasColumnName("category");
            entity.Property(question => question.Active).HasColumnName("active");
            entity.Property(question => question.CreatedAt).HasColumnName("created_at");
            entity.Property(question => question.UpdatedAt).HasColumnName("updated_at");
            entity.HasIndex(question => question.Active);
        });

        modelBuilder.Entity<PlayerOracleAnswer>(entity =>
        {
            entity.ToTable("player_oracle_answers");
            entity.HasKey(answer => new { answer.PlayerId, answer.QuestionId });
            entity.Property(answer => answer.PlayerId).HasColumnName("player_id");
            entity.Property(answer => answer.QuestionId).HasColumnName("question_id");
            entity.Property(answer => answer.Answer).HasColumnName("answer");
            entity.Property(answer => answer.AnsweredAt).HasColumnName("answered_at");
            entity.HasIndex(answer => new { answer.PlayerId, answer.QuestionId });
            entity.HasOne(answer => answer.Player)
                .WithMany()
                .HasForeignKey(answer => answer.PlayerId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasOne(answer => answer.OracleQuestion)
                .WithMany()
                .HasForeignKey(answer => answer.QuestionId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<AppConfig>(entity =>
        {
            entity.ToTable("app_config");
            entity.HasKey(config => config.Key);
            entity.Property(config => config.Key).HasColumnName("key");
            entity.Property(config => config.ValueJson).HasColumnName("value").HasColumnType("jsonb");
            entity.Property(config => config.UpdatedAt).HasColumnName("updated_at");
        });

        modelBuilder.Entity<SchemaMigration>(entity =>
        {
            entity.ToTable("schema_migrations");
            entity.HasKey(migration => migration.Name);
            entity.Property(migration => migration.Name).HasColumnName("name");
            entity.Property(migration => migration.AppliedAt).HasColumnName("applied_at");
        });
    }
}
