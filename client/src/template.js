export const appMarkup = `
  <div class="ambient" aria-hidden="true">
    <span class="orb orb-a"></span><span class="orb orb-b"></span><span class="orb orb-c"></span>
    <span class="stars stars-a"></span><span class="stars stars-b"></span>
    <span class="grain"></span>
  </div>
  <canvas id="fx-canvas" class="fx-canvas" aria-hidden="true"></canvas>
  <div id="toasts" class="toasts" aria-live="polite"></div>

  <header class="topbar">
    <a id="home-link" class="brand" href="#home" aria-label="The Hand of Doom home">
      <span class="brand-mark" aria-hidden="true"><span class="brand-eye"></span></span>
      <span class="brand-copy"><strong>The Hand</strong><span>of Doom</span></span>
    </a>
    <div class="hud" aria-label="Player status">
      <div class="hud-level" id="hud-level" title="Your rank">
        <span class="hud-ring" id="hud-level-ring"><span id="hud-level-number">1</span></span>
        <span class="hud-level-copy"><span class="hud-kicker">Rank</span><strong id="hud-rank">Palm Curious</strong><span class="xp-track"><i id="hud-xp-bar"></i></span></span>
      </div>
      <div class="hud-pill" title="Daily streak"><span class="hud-icon">🔥</span><strong id="hud-streak">0</strong><span class="hud-label">streak</span></div>
      <div class="hud-pill" title="Fate shards"><span class="hud-icon shard">✦</span><strong id="hud-shards">0</strong><span class="hud-label">shards</span></div>
      <div class="hud-favor" title="Oracle favor">
        <span class="hud-kicker">Favor</span>
        <span class="favor-track"><i id="hud-favor-bar"></i></span>
        <strong id="hud-favor-value">50</strong>
      </div>
      <button id="sound-toggle" class="icon-button sound-button" type="button" aria-pressed="false"><span id="sound-icon">♪</span><span id="sound-label">Sound off</span></button>
    </div>
  </header>

  <main>
    <section id="consent" class="consent-card" aria-labelledby="consent-title" hidden>
      <span class="consent-sigil" aria-hidden="true">◉</span>
      <p class="eyebrow">A small note before the prophecy</p><h1 id="consent-title" tabindex="-1">The camera stays with you.</h1>
      <p>Your webcam is used only on this device to find hand landmarks. No video or images are recorded or uploaded. The game sends a few rounded hand measurements to make a reading. You can also play without a camera.</p>
      <div class="hero-meta consent-meta"><span>⌁ On-device analysis</span><span>✦ No uploads</span><span>♾ No sign-up</span></div>
      <div class="button-row"><button id="accept-consent" class="button primary big" type="button">Continue with camera</button><button id="cancel-consent" class="button secondary" type="button">Not now</button></div>
    </section>

    <section class="screen active" data-screen="home" aria-labelledby="home-title">
      <div class="lobby">
        <div class="hero-grid">
          <div class="hero-copy">
            <p class="eyebrow"><span class="eyebrow-dot"></span>A questionable science</p>
            <h1 id="home-title">Your palm has been <em>waiting</em> to over-share.</h1>
            <p class="lede">Show the oracle your hand. Collect absurd fortunes, level up your rank, and argue with the cosmos about snacks.</p>
            <div class="hero-actions">
              <button id="open-camera" class="button primary big" type="button"><span class="button-icon">◉</span> Begin the ritual</button>
              <button id="no-camera" class="button secondary big" type="button">No camera, just fate</button>
            </div>
            <div class="hero-meta"><span>⌁ On-device camera</span><span>✦ 300 possible fortunes</span><span>♾ No sign-up</span></div>
          </div>
          <div class="oracle-stage" aria-hidden="true">
            <div class="oracle-halo"></div>
            <div class="orbit-ring ring-one"></div><div class="orbit-ring ring-two"></div><div class="orbit-ring ring-three"></div>
            <div class="hand-illustration">
              <div class="sun-disc"></div>
              <div class="palm-shape"><i></i><i></i><i></i><i></i><i></i><b></b></div>
              <span class="spark spark-one">✳</span><span class="spark spark-two">✦</span><span class="spark spark-three">✧</span>
            </div>
            <span class="float-chip chip-one">DESTINY <b>99.9%</b></span>
            <span class="float-chip chip-two">SNACKS <b>FOUND</b></span>
            <span class="float-chip chip-three">VIBE <b>OMINOUS</b></span>
          </div>
        </div>

        <div class="stat-strip">
          <div class="stat"><span class="stat-icon">✦</span><strong id="stat-level">1</strong><span>Rank level</span></div>
          <div class="stat"><span class="stat-icon">◉</span><strong id="stat-readings">0</strong><span>Readings</span></div>
          <div class="stat"><span class="stat-icon">▤</span><strong id="stat-codex">0</strong><span>Collected</span></div>
          <div class="stat"><span class="stat-icon">🔥</span><strong id="stat-streak">0</strong><span>Day streak</span></div>
        </div>

        <div class="home-grid">
          <div class="panel quest-panel">
            <div class="panel-head"><div><p class="eyebrow">Daily contract</p><h2>Today's small bargains</h2></div><span id="quest-reset" class="mini-note">Resets at midnight</span></div>
            <div id="quest-list" class="quest-list"></div>
          </div>
          <div class="panel oracle-panel" id="oracle-panel">
            <div class="oracle-avatar" aria-hidden="true">◉</div>
            <p class="eyebrow">The oracle says</p>
            <blockquote id="oracle-line">The oracle is watching with the enthusiasm of a cat near a closed door.</blockquote>
            <div class="favor-display"><span id="favor-label">Neutral</span><span class="favor-track big"><i id="favor-bar"></i></span><strong id="favor-value">50</strong></div>
            <p class="mini-note">Accepting pleases the oracle. Arguing entertains it. Both earn XP.</p>
          </div>
        </div>

        <div class="home-cards">
          <button class="feature-card daily-card" data-screen="daily" type="button"><span class="feature-icon">☀</span><span class="card-kicker" id="home-daily-kicker">Once a day</span><strong>Daily omen</strong><span id="home-daily-copy">A fresh, deeply unverified forecast.</span><span class="card-arrow">→</span></button>
          <button class="feature-card" data-screen="codex" type="button"><span class="feature-icon">▤</span><span class="card-kicker">Your collection</span><strong>Fortune codex</strong><span id="home-codex-count">0 cards collected</span><span class="card-arrow">→</span></button>
          <button class="feature-card" data-screen="achievements" type="button"><span class="feature-icon">♛</span><span class="card-kicker">Mild bragging</span><strong>Rank & achievements</strong><span id="home-achievement-count">0/16 unlocked</span><span class="card-arrow">→</span></button>
          <button class="feature-card" data-screen="leaderboard" type="button"><span class="feature-icon">♆</span><span class="card-kicker">Seasonal standings</span><strong>Oracle leaderboard</strong><span id="home-leaderboard-copy">See who the cosmos favors this season.</span><span class="card-arrow">→</span></button>
        </div>
      </div>
    </section>

    <section class="screen" data-screen="scan" aria-labelledby="scan-title">
      <div class="section-heading compact-heading"><p class="eyebrow">Camera reading</p><h1 id="scan-title">Find your signal.</h1></div>
      <div class="scanner-wrap">
        <div class="scanner" id="scanner">
          <video id="camera-video" playsinline muted aria-label="Your local camera preview"></video>
          <canvas id="landmark-canvas" aria-hidden="true"></canvas>
          <div class="scan-hud" aria-hidden="true">
            <span class="hud-corner tl"></span><span class="hud-corner tr"></span><span class="hud-corner bl"></span><span class="hud-corner br"></span>
            <div class="scan-line"></div>
            <svg class="hand-target" viewBox="0 0 200 240" aria-hidden="true">
              <path d="M58 112 V56 a12 12 0 0 1 24 0 v44 M82 100 V40 a12 12 0 0 1 24 0 v58 M106 98 V48 a12 12 0 0 1 24 0 v50 M130 104 V66 a12 12 0 0 1 24 0 v54 M58 112 c-14 7 -21 20 -19 36 l6 40 c4 24 24 40 47 40 h22 c28 0 50 -22 50 -50 v-44" />
              <circle cx="70" cy="56" r="3" /><circle cx="94" cy="40" r="3" /><circle cx="118" cy="48" r="3" /><circle cx="142" cy="66" r="3" /><circle cx="34" cy="146" r="3" />
            </svg>
            <div class="scan-readout"><span class="readout-label">SIGNAL</span><span id="signal-state" class="readout-value">SEARCHING</span></div>
            <div class="stability"><span class="readout-label">STABILITY</span><span class="stability-track"><i id="stability-bar"></i></span></div>
            <div id="countdown-ring" class="countdown-ring">
              <svg viewBox="0 0 100 100"><circle class="ring-bg" cx="50" cy="50" r="44" /><circle id="countdown-arc" class="ring-fg" cx="50" cy="50" r="44" transform="rotate(-90 50 50)" /></svg>
              <span id="countdown">3</span>
            </div>
          </div>
          <div class="scanner-empty" id="scanner-empty"><span class="camera-glyph" aria-hidden="true">◉</span><span>Camera preview stays on this device</span></div>
          <div id="scan-flash" class="scan-flash"></div>
        </div>
        <aside class="scanner-side">
          <div class="scan-status-card"><span class="status-dot" id="status-dot" data-state="searching"></span><p id="scan-status" class="scan-status" aria-live="polite">Place your open hand in view.</p></div>
          <div class="button-row"><button id="cancel-scan" class="button text-button" type="button">Cancel scan</button><button id="scan-skip" class="button secondary" type="button">Use fate instead</button></div>
        </aside>
      </div>
      <pre id="debug-overlay" class="debug-overlay" hidden></pre>
    </section>

    <section class="screen" data-screen="reading" aria-labelledby="reading-title">
      <div class="ritual">
        <div class="ritual-sigil" aria-hidden="true">
          <span class="sigil-ring ring-a"></span><span class="sigil-ring ring-b"></span><span class="sigil-ring ring-c"></span>
          <span class="sigil-eye">◉</span><span class="sigil-rune rune-a">✦</span><span class="sigil-rune rune-b">☾</span><span class="sigil-rune rune-c">✧</span><span class="sigil-rune rune-d">✳</span>
        </div>
        <p class="eyebrow">Consulting the highly qualified hand</p>
        <h1 id="reading-title">The oracle is connecting the dots.</h1>
        <p id="ritual-message" class="ritual-message" aria-live="off">Shuffling the deck of consequences…</p>
        <div class="ritual-progress" role="progressbar" aria-label="Generating fortune"><i id="ritual-progress-bar"></i></div>
        <p class="mini-note">One moment. It is making this more dramatic than necessary.</p>
      </div>
    </section>

    <section class="screen" data-screen="reveal" aria-labelledby="reveal-title">
      <h1 id="reveal-title" class="sr-only">Your reading</h1>
      <div class="reveal-top">
        <div><p class="eyebrow">The oracle has spoken</p><p id="reveal-mood" class="reveal-mood"></p></div>
        <div class="reveal-badges"><span id="reveal-rarity" class="rarity-badge rarity-common">Common</span><span id="mature-badge" class="badge mature-badge" hidden>18+</span></div>
      </div>
      <div class="reveal-layout">
        <div class="card-stage">
          <div class="card-aura" id="card-aura"></div>
          <div id="fortune-card" class="card-slot"></div>
        </div>
        <aside class="reward-panel panel">
          <div id="reveal-stars" class="rarity-stars" aria-label="Rarity stars">★</div>
          <p id="reveal-rarity-name" class="reward-kicker">Common find</p>
          <div class="reward-grid">
            <div class="reward-chip"><span>XP</span><strong id="reveal-xp">+0</strong></div>
            <div class="reward-chip"><span>Shards</span><strong id="reveal-shards">+0</strong></div>
            <div class="reward-chip"><span>Streak</span><strong id="reveal-streak">0</strong></div>
          </div>
          <p id="reveal-new" class="new-badge" hidden>✦ New discovery</p>
          <p id="reveal-reward-note" class="mini-note"></p>
          <div class="reveal-actions">
            <button id="accept-reading" class="button primary" type="button">Accept fate</button>
            <button id="argue-reading" class="button secondary" type="button">Argue with fate</button>
            <button id="reroll-reading" class="button text-button" type="button">Reroll</button>
            <button id="golden-reroll" class="button gold-button" type="button">Golden reroll <span>✦ 2</span></button>
            <button id="share-reading" class="button share-button" type="button">Share card</button>
          </div>
          <p id="reading-offline-note" class="offline-note" role="status" hidden>After Dark is offline. The all-ages fallback is ready.</p>
          <div id="oracle-answer" class="panel oracle-answer" hidden>
            <p class="eyebrow">The oracle asks</p>
            <h2 id="oracle-question-text">The future is listening.</h2>
            <p id="oracle-question-category" class="mini-note"></p>
            <textarea id="oracle-answer-input" class="oracle-answer-input" rows="3" placeholder="Answer honestly. The oracle loves specifics, contradictions, and kitchen-table truths."></textarea>
            <button id="oracle-submit-answer" class="button secondary" type="button">Send answer to the oracle</button>
            <p id="oracle-answer-status" class="mini-note" role="status"></p>
          </div>
        </aside>
      </div>
    </section>

    <section class="screen" data-screen="daily" aria-labelledby="daily-title">
      <div class="section-heading compact-heading"><p class="eyebrow">A daily dose of certainty</p><h1 id="daily-title">Today's omen</h1><p>Your daily reading uses the all-ages pool unless After Dark is on.</p></div>
      <div class="daily-layout">
        <div class="daily-stage">
          <div id="daily-flames" class="streak-flames" aria-hidden="true"></div>
          <div id="daily-result" class="list-content" aria-live="polite"></div>
          <div id="daily-empty" class="daily-empty panel"><span class="card-back-sigil">?</span><strong>The daily card waits.</strong><span>One reveal each day.</span></div>
        </div>
        <aside class="daily-side panel">
          <p class="eyebrow">Daily ritual</p>
          <h2>Keep the calendar nervous.</h2>
          <p id="daily-streak-copy">Your daily streak starts after your first claim.</p>
          <p id="daily-reward-preview" class="mini-note"></p>
          <button id="claim-daily" class="button primary big" type="button">Reveal today's omen</button>
          <p id="daily-offline-note" class="offline-note" role="status" hidden>After Dark is offline. The all-ages fallback is ready.</p>
          <p class="mini-note">Rewards scale with your daily streak. Claim once per day.</p>
        </aside>
      </div>
    </section>

    <section class="screen" data-screen="codex" aria-labelledby="codex-title">
      <div class="section-heading compact-heading"><p class="eyebrow">Collected wisdom, allegedly</p><h1 id="codex-title">Fortune codex</h1><p>Mature fortunes appear here only while After Dark is enabled.</p></div>
      <div class="codex-toolbar">
        <div class="codex-stats"><strong id="codex-count">0</strong> fortunes collected <span id="codex-types" class="mini-note">0/5 hand types</span></div>
        <div id="codex-filters" class="filter-row"></div>
      </div>
      <div class="codex-progress"><i id="codex-progress-bar"></i></div>
      <div id="codex-list" class="collection-list"></div>
    </section>

    <section class="screen" data-screen="achievements" aria-labelledby="achievements-title">
      <div class="section-heading compact-heading"><p class="eyebrow">A chart of questionable honor</p><h1 id="achievements-title">Rank & achievements</h1></div>
      <div class="rank-card panel">
        <div class="rank-medallion" id="rank-medallion">✋</div>
        <div class="rank-copy"><p class="eyebrow">Current rank</p><h2 id="rank-name">Palm Curious</h2><p id="rank-next" class="mini-note"></p>
          <div class="xp-track big"><i id="rank-xp-bar"></i></div><p id="rank-xp-copy" class="mini-note">0 / 90 XP</p>
        </div>
        <div class="rank-stats"><div><strong id="rank-readings">0</strong><span>readings</span></div><div><strong id="rank-collected">0</strong><span>cards</span></div><div><strong id="rank-streak">0</strong><span>streak</span></div></div>
      </div>
      <div id="progress-summary" class="progress-summary"></div>
      <div id="achievement-list" class="achievement-list"></div>
    </section>

    <section class="screen" data-screen="leaderboard" aria-labelledby="leaderboard-title">
      <div class="section-heading compact-heading"><p class="eyebrow">Seasonal standings</p><h1 id="leaderboard-title">The oracle's favorites</h1><p id="leaderboard-season-copy">Every season resets the cosmic scoreboard. The oracle denies playing favorites.</p></div>
      <div class="rank-card panel leaderboard-summary">
        <div class="rank-medallion">♆</div>
        <div class="rank-copy"><p class="eyebrow">Your season</p><h2 id="leaderboard-personal">Unranked</h2><p id="leaderboard-personal-copy" class="mini-note">Receive a reading to enter the standings.</p></div>
        <div class="rank-stats"><div><strong id="leaderboard-points">0</strong><span>points</span></div><div><strong id="leaderboard-position">—</strong><span>place</span></div><div><strong id="leaderboard-discoveries">0</strong><span>finds</span></div></div>
      </div>
      <div id="leaderboard-filters" class="filter-row" aria-label="Leaderboard board"></div>
      <div id="leaderboard-list" class="achievement-list leaderboard-list" aria-live="polite"></div>
    </section>

    <section class="screen" data-screen="settings" aria-labelledby="settings-title">
      <div class="section-heading compact-heading"><p class="eyebrow">Personalize the prophecy</p><h1 id="settings-title">Settings</h1></div>
      <div class="settings-card"><div><strong>After Dark (18+)</strong><p>Opt in to an adult-humor fortune pack. It is off by default.</p></div><label class="switch"><input id="mature-toggle" type="checkbox" aria-label="Enable After Dark 18 plus pack"><span class="switch-track" aria-hidden="true"></span></label></div>
      <div id="mature-confirm" class="confirm-card" hidden><p class="eyebrow">After Dark</p><h2>This pack contains adult humor. Confirm you are 18 or older.</h2><div class="button-row"><button id="confirm-mature" class="button primary" type="button">Confirm</button><button id="cancel-mature" class="button secondary" type="button">Cancel</button></div></div>
      <p id="offline-note" class="offline-note" role="status" hidden>After Dark is offline. The all-ages fallback is ready.</p>
      <div class="settings-card account-card"><div><strong>Account & cross-device sync</strong><p id="account-copy">Playing as a guest. Create an optional account to carry your rank and codex to other devices.</p></div><div class="button-row"><button id="account-open" class="button secondary" type="button">Sign in</button><button id="account-logout" class="button text-button" type="button" hidden>Sign out</button></div></div>
      <div id="account-panel" class="confirm-card" hidden>
        <p class="eyebrow">Optional account</p>
        <h2>Carry your doom to other devices.</h2>
        <p class="mini-note">Creating an account keeps the guest progress already earned on this device. Signing in loads the account's server progress.</p>
        <div class="account-mode" role="group" aria-label="Account action">
          <button id="account-mode-login" class="button secondary active" type="button" aria-pressed="true">Sign in</button>
          <button id="account-mode-register" class="button secondary" type="button" aria-pressed="false">Create account</button>
        </div>
        <form id="account-form">
          <div class="field-grid">
            <label>Email<input id="account-email" type="email" autocomplete="email" required /></label>
            <label>Password<input id="account-password" type="password" autocomplete="current-password" minlength="8" maxlength="128" required /></label>
            <label id="account-name-field" hidden>Display name<input id="account-name" minlength="2" maxlength="24" autocomplete="nickname" /></label>
          </div>
          <p id="account-form-status" class="mini-note" role="status"></p>
          <div class="button-row"><button id="account-submit" class="button primary" type="submit">Sign in</button><button id="account-cancel" class="button text-button" type="button">Close</button></div>
        </form>
      </div>
      <div class="settings-card feedback-card"><div><strong>Tell the oracle</strong><p>Report a bug, a broken fortune, or a small cosmic grievance.</p></div><button id="feedback-open" class="button secondary" type="button">Send feedback</button></div>
      <div id="feedback-panel" class="confirm-card" hidden>
        <p class="eyebrow">Feedback</p>
        <h2>What did the oracle get wrong?</h2>
        <div class="field-grid">
          <label>Kind<select id="feedback-kind"><option value="bug">Bug</option><option value="fortune">Fortune</option><option value="other">Other</option></select></label>
          <label>Details<textarea id="feedback-message" rows="4" maxlength="1200" placeholder="Describe what happened."></textarea></label>
        </div>
        <p id="feedback-status" class="mini-note" role="status"></p>
        <div class="button-row"><button id="feedback-send" class="button primary" type="button">Send feedback</button><button id="feedback-cancel" class="button text-button" type="button">Cancel</button></div>
      </div>
      <div class="settings-card"><div><strong>Sound & feedback</strong><p>Synth chimes, reveal stingers, and a very quiet cosmic hum.</p></div><button id="settings-sound" class="button secondary" type="button">Turn sound on</button></div>
      <div class="settings-card"><div><strong>Privacy</strong><p>Read how the camera and your anonymous progress are handled.</p></div><button class="button secondary" data-screen="privacy" type="button">Privacy page</button></div>
      <div class="settings-card danger-zone"><div><strong>Local cache</strong><p>Clear this browser's cached profile and codex. Server progress is re-downloaded on reload; offline-only discoveries are forgotten.</p></div><button id="reset-progress" class="button danger" type="button">Clear local cache</button></div>
    </section>

    <section class="screen" data-screen="privacy" aria-labelledby="privacy-title">
      <div class="section-heading compact-heading"><p class="eyebrow">Plain-language privacy</p><h1 id="privacy-title">Your hand stays yours.</h1></div>
      <article class="privacy-copy"><h2>Camera</h2><p>Hand detection runs locally in your browser. The game does not record or upload video or images. Only rounded hand features are sent to the server for a reading.</p><h2>After Dark (18+)</h2><p>The mature pack is optional and off by default. It contains adult humor. The server stores only a yes/no age confirmation and whether the pack is enabled. No birthdate is collected. Your confirmation is deleted when you choose “Delete my data.”</p><h2>Progress and accounts</h2><p>Your game uses a random guest ID stored in this browser. Readings, ratings, achievements, daily streaks, level, XP, shards, favor, and quests are synced to the server so progress survives across devices. Accounts are optional; a password is stored only as a salted hash, and session tokens can be revoked by signing out. You can delete the server data at any time.</p><button id="delete-data" class="button danger" type="button">Delete my data</button></article>
    </section>

    <p id="global-status" class="global-status" role="status" aria-live="polite"></p>
  </main>

  <nav class="bottom-nav" aria-label="Main navigation">
    <button data-screen="home" class="nav-button active" type="button"><span class="nav-icon">⌂</span><span>Home</span></button>
    <button data-screen="daily" class="nav-button" type="button"><span class="nav-icon">☀</span><span>Daily</span></button>
    <button data-screen="codex" class="nav-button" type="button"><span class="nav-icon">▤</span><span>Codex</span></button>
    <button data-screen="achievements" class="nav-button" type="button"><span class="nav-icon">♛</span><span>Rank</span></button>
    <button data-screen="settings" class="nav-button" type="button"><span class="nav-icon">⚙</span><span>Settings</span></button>
  </nav>

  <dialog id="share-confirm" class="share-confirm"><p class="eyebrow">Share this reading</p><h2>This fortune is marked 18+.</h2><p>Choose to make and share a card with the visible 18+ badge.</p><div class="button-row"><button id="confirm-share" class="button primary" type="button">Share this 18+ reading</button><button id="cancel-share" class="button secondary" type="button">Cancel</button></div></dialog>
`;
