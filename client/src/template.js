export const appMarkup = `
  <canvas id="fx-canvas" class="fx-canvas" aria-hidden="true"></canvas>
  <div id="toasts" class="toasts" aria-live="polite"></div>

  <header class="topbar">
    <a id="home-link" class="brand" href="#home" aria-label="The Hand of Doom home">
      <span class="brand-dot" aria-hidden="true"></span>
      <span>Hand of Doom</span>
    </a>
    <div class="hud" aria-label="Player status">
      <div class="hud-level" id="hud-level" title="Rank">
        <span class="hud-lv">Lv <strong id="hud-level-number">1</strong></span>
        <span id="hud-rank" class="hud-rank">Palm Curious</span>
        <span class="xp-track"><i id="hud-xp-bar"></i></span>
      </div>
      <span class="hud-pill" title="Streak">🔥 <strong id="hud-streak">0</strong></span>
      <span class="hud-pill" title="Shards">✦ <strong id="hud-shards">0</strong></span>
      <button id="sound-toggle" class="icon-button sound-button" type="button" aria-pressed="false" aria-label="Toggle sound" title="Sound">♪</button>
    </div>
  </header>

  <main>
    <section id="consent" class="modal-card" aria-labelledby="consent-title" hidden>
      <h1 id="consent-title" tabindex="-1">Camera access</h1>
      <p>Hand tracking runs on-device. No video is saved or uploaded.</p>
      <div class="button-row">
        <button id="accept-consent" class="button primary" type="button">Allow camera</button>
        <button id="cancel-consent" class="button secondary" type="button">Cancel</button>
      </div>
    </section>

    <section class="screen active" data-screen="home" aria-labelledby="home-title">
      <div class="stack home-stack">
        <div class="hero">
          <img class="hero-emblem" src="/art/hand-wide.jpg" alt="" width="112" height="112" />
          <h1 id="home-title">Read your palm.</h1>
          <div class="button-row">
            <button id="open-camera" class="button primary big" type="button">Scan hand</button>
            <button id="no-camera" class="button secondary big" type="button">Quick reading</button>
          </div>
        </div>

        <section class="panel" aria-label="Daily quests">
          <div class="panel-head">
            <h2>Quests</h2>
            <span id="quest-reset" class="mini-note"></span>
          </div>
          <div id="quest-list" class="quest-list"></div>
        </section>
      </div>
    </section>

    <section class="screen" data-screen="scan" aria-labelledby="scan-title">
      <div class="stack">
        <div class="section-head">
          <h1 id="scan-title">Scan hand</h1>
        </div>
        <div class="scanner" id="scanner">
          <video id="camera-video" playsinline muted aria-label="Camera preview"></video>
          <canvas id="landmark-canvas" aria-hidden="true"></canvas>
          <div class="scan-hud" aria-hidden="true">
            <svg class="hand-target" viewBox="0 0 200 240" aria-hidden="true">
              <path d="M58 112 V56 a12 12 0 0 1 24 0 v44 M82 100 V40 a12 12 0 0 1 24 0 v58 M106 98 V48 a12 12 0 0 1 24 0 v50 M130 104 V66 a12 12 0 0 1 24 0 v54 M58 112 c-14 7 -21 20 -19 36 l6 40 c4 24 24 40 47 40 h22 c28 0 50 -22 50 -50 v-44" />
            </svg>
            <div class="scan-footer-hud">
              <span class="stability-track"><i id="stability-bar"></i></span>
              <span id="countdown-ring" class="countdown-pill"><span id="countdown">3</span></span>
            </div>
          </div>
          <div class="scanner-empty" id="scanner-empty">Starting camera…</div>
        </div>
        <div class="panel scan-bar">
          <div class="scan-status-wrap">
            <span class="status-dot" id="status-dot" data-state="searching"></span>
            <span id="scan-status" class="scan-status" aria-live="polite">Show open hand</span>
          </div>
          <div class="button-row">
            <button id="scan-skip" class="button secondary" type="button">Quick reading</button>
            <button id="cancel-scan" class="button text-button" type="button">Cancel</button>
          </div>
        </div>
      </div>
      <pre id="debug-overlay" class="debug-overlay" hidden></pre>
    </section>

    <section class="screen" data-screen="reading" aria-labelledby="reading-title">
      <div class="reading-center">
        <div class="spinner" aria-hidden="true"></div>
        <h1 id="reading-title">Reading…</h1>
      </div>
    </section>

    <section class="screen" data-screen="reveal" aria-labelledby="reveal-title">
      <h1 id="reveal-title" class="sr-only">Reading</h1>
      <div class="stack">
        <div id="fortune-card" class="card-slot"></div>

        <div class="panel reward-bar">
          <div class="reward-summary">
            <span id="reveal-stars" class="rarity-stars" aria-label="Rarity stars">★</span>
            <span id="reveal-xp" class="reward-stat">+0 XP</span>
            <span id="reveal-shards" class="reward-stat">+0 ✦</span>
            <span id="reveal-streak" class="reward-stat">0d</span>
            <span id="reveal-new" class="badge" hidden>New</span>
            <span id="mature-badge" class="badge mature-badge" hidden>18+</span>
          </div>
          <div class="reveal-actions">
            <button id="accept-reading" class="button primary" type="button">Accept</button>
            <button id="argue-reading" class="button secondary" type="button">Argue</button>
            <button id="reroll-reading" class="button secondary" type="button">Reroll</button>
            <button id="golden-reroll" class="button gold-button" type="button">Golden ✦ 2</button>
            <button id="share-reading" class="button text-button" type="button">Share</button>
          </div>
          <p id="reading-offline-note" class="offline-note" role="status" hidden>Offline · standard pool</p>
        </div>

        <div id="oracle-answer" class="panel oracle-answer" hidden>
          <p id="oracle-question-text" class="oracle-question"></p>
          <textarea id="oracle-answer-input" rows="2" placeholder="Optional reply"></textarea>
          <div class="button-row">
            <button id="oracle-submit-answer" class="button secondary" type="button">Send</button>
            <span id="oracle-answer-status" class="mini-note" role="status"></span>
          </div>
        </div>
      </div>
    </section>

    <section class="screen" data-screen="daily" aria-labelledby="daily-title">
      <div class="stack">
        <div class="section-head">
          <h1 id="daily-title">Daily</h1>
          <div class="daily-meta">
            <strong id="daily-streak-copy">0d streak</strong>
            <span id="daily-reward-preview" class="mini-note"></span>
          </div>
        </div>
        <div id="daily-result" class="list-content" aria-live="polite"></div>
        <div id="daily-empty" class="panel daily-empty">
          <img class="daily-card-art" src="/art/rarity-common.jpg" alt="" width="120" height="160" />
          <button id="claim-daily" class="button primary big" type="button">Claim</button>
        </div>
        <p id="daily-offline-note" class="offline-note" role="status" hidden>Offline · standard pool</p>
      </div>
    </section>

    <section class="screen" data-screen="codex" aria-labelledby="codex-title">
      <div class="stack">
        <div class="section-head">
          <h1 id="codex-title">Codex</h1>
          <span class="mini-note"><strong id="codex-count">0</strong> collected · <span id="codex-types">0/5 types</span></span>
        </div>
        <div id="codex-filters" class="filter-row"></div>
        <div class="progress-line"><i id="codex-progress-bar"></i></div>
        <div id="codex-list" class="collection-list"></div>
      </div>
    </section>

    <section class="screen" data-screen="achievements" aria-labelledby="achievements-title">
      <div class="stack">
        <div class="section-head">
          <h1 id="achievements-title">Rank</h1>
          <div class="screen-tabs" role="tablist" aria-label="Progress view">
            <button class="filter-chip active" data-screen="achievements" type="button">Rank</button>
            <button class="filter-chip" data-screen="leaderboard" type="button">Leaderboard</button>
          </div>
        </div>
        <div class="panel rank-card">
          <div class="rank-top">
            <div class="rank-identity">
              <div id="rank-emblem" class="rank-emblem" aria-hidden="true">✋</div>
              <div>
                <h2 id="rank-name">Palm Curious</h2>
                <p id="rank-next" class="mini-note"></p>
              </div>
            </div>
            <div class="rank-stats">
              <div><strong id="rank-readings">0</strong><span>readings</span></div>
              <div><strong id="rank-collected">0</strong><span>cards</span></div>
              <div><strong id="rank-streak">0</strong><span>streak</span></div>
            </div>
          </div>
          <div class="progress-line"><i id="rank-xp-bar"></i></div>
          <p id="rank-xp-copy" class="mini-note">0 / 90 XP</p>
        </div>
        <div id="progress-summary" class="mini-note"></div>
        <div id="achievement-list" class="achievement-list"></div>
      </div>
    </section>

    <section class="screen" data-screen="leaderboard" aria-labelledby="leaderboard-title">
      <div class="stack">
        <div class="section-head">
          <div>
            <h1 id="leaderboard-title">Leaderboard</h1>
            <p id="leaderboard-season-copy" class="mini-note"></p>
          </div>
          <div class="screen-tabs" role="tablist" aria-label="Progress view">
            <button class="filter-chip" data-screen="achievements" type="button">Rank</button>
            <button class="filter-chip active" data-screen="leaderboard" type="button">Leaderboard</button>
          </div>
        </div>
        <div class="panel rank-card">
          <div class="rank-top">
            <div>
              <h2 id="leaderboard-personal">Unranked</h2>
              <p id="leaderboard-personal-copy" class="mini-note"></p>
            </div>
            <div class="rank-stats">
              <div><strong id="leaderboard-points">0</strong><span>points</span></div>
              <div><strong id="leaderboard-position">—</strong><span>place</span></div>
              <div><strong id="leaderboard-discoveries">0</strong><span>finds</span></div>
            </div>
          </div>
        </div>
        <div id="leaderboard-filters" class="filter-row" aria-label="Leaderboard board"></div>
        <div id="leaderboard-list" class="achievement-list leaderboard-list" aria-live="polite"></div>
      </div>
    </section>

    <section class="screen" data-screen="settings" aria-labelledby="settings-title">
      <div class="stack">
        <div class="section-head">
          <h1 id="settings-title">Settings</h1>
        </div>
        <div class="panel settings-list">
          <div class="settings-row">
            <span>18+ Pack</span>
            <label class="switch"><input id="mature-toggle" type="checkbox" aria-label="Enable 18+ pack"><span class="switch-track" aria-hidden="true"></span></label>
          </div>
          <div id="mature-confirm" class="inline-drawer" hidden>
            <p>Confirm you are 18+.</p>
            <div class="button-row">
              <button id="confirm-mature" class="button primary" type="button">Confirm</button>
              <button id="cancel-mature" class="button secondary" type="button">Cancel</button>
            </div>
          </div>
          <p id="offline-note" class="offline-note" role="status" hidden>Offline · standard pool</p>

          <div class="settings-row">
            <div><span>Account</span><p id="account-copy" class="mini-note">Guest</p></div>
            <div class="button-row">
              <button id="account-open" class="button secondary" type="button">Sign in</button>
              <button id="account-logout" class="button text-button" type="button" hidden>Sign out</button>
            </div>
          </div>
          <div id="account-panel" class="inline-drawer" hidden>
            <div class="account-mode" role="group" aria-label="Account action">
              <button id="account-mode-login" class="button secondary active" type="button" aria-pressed="true">Sign in</button>
              <button id="account-mode-register" class="button secondary" type="button" aria-pressed="false">Create account</button>
            </div>
            <form id="account-form">
              <div class="field-grid">
                <label>Email<input id="account-email" type="email" autocomplete="email" required /></label>
                <label>Password<input id="account-password" type="password" autocomplete="current-password" minlength="8" maxlength="128" required /></label>
                <label id="account-name-field" hidden>Name<input id="account-name" minlength="2" maxlength="24" autocomplete="nickname" /></label>
              </div>
              <p id="account-form-status" class="mini-note" role="status"></p>
              <div class="button-row">
                <button id="account-submit" class="button primary" type="submit">Sign in</button>
                <button id="account-cancel" class="button text-button" type="button">Close</button>
              </div>
            </form>
          </div>

          <div class="settings-row">
            <span>Feedback</span>
            <button id="feedback-open" class="button secondary" type="button">Send</button>
          </div>
          <div id="feedback-panel" class="inline-drawer" hidden>
            <div class="field-grid">
              <label>Type<select id="feedback-kind"><option value="bug">Bug</option><option value="fortune">Fortune</option><option value="other">Other</option></select></label>
              <label>Message<textarea id="feedback-message" rows="3" maxlength="1200" placeholder="Details"></textarea></label>
            </div>
            <p id="feedback-status" class="mini-note" role="status"></p>
            <div class="button-row">
              <button id="feedback-send" class="button primary" type="button">Send</button>
              <button id="feedback-cancel" class="button text-button" type="button">Cancel</button>
            </div>
          </div>

          <div class="settings-row">
            <span>Sound</span>
            <button id="settings-sound" class="button secondary" type="button">Off</button>
          </div>
          <div class="settings-row">
            <span>Privacy</span>
            <button class="button secondary" data-screen="privacy" type="button">View</button>
          </div>
          <div class="settings-row danger-row">
            <span>Local cache</span>
            <button id="reset-progress" class="button danger" type="button">Clear</button>
          </div>
        </div>
      </div>
    </section>

    <section class="screen" data-screen="privacy" aria-labelledby="privacy-title">
      <div class="stack">
        <div class="section-head">
          <h1 id="privacy-title">Privacy</h1>
          <button class="button secondary" data-screen="settings" type="button">← Settings</button>
        </div>
        <article class="panel privacy-copy">
          <h2>Camera</h2>
          <p>Runs locally. No video or images are uploaded.</p>
          <h2>18+ Pack</h2>
          <p>Optional. Stores only your confirmation and toggle state.</p>
          <h2>Progress</h2>
          <p>Synced via guest ID or optional account.</p>
          <button id="delete-data" class="button danger" type="button">Delete my data</button>
        </article>
      </div>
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

  <dialog id="share-confirm" class="modal-dialog">
    <h2>Share 18+ card?</h2>
    <div class="button-row">
      <button id="confirm-share" class="button primary" type="button">Share</button>
      <button id="cancel-share" class="button secondary" type="button">Cancel</button>
    </div>
  </dialog>
`;
