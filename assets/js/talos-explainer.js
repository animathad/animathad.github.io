/* Interactive Anthropic-style pipeline walkthrough for the Talos project explainer */
(() => {
  'use strict';

  const root = document.getElementById('talos-pipeline');
  if (!root) return;

  const trackBtns = [...root.querySelectorAll('[data-talos-track]')];
  const stageBtns = [...root.querySelectorAll('[data-talos-stage]')];
  const playBtn = document.getElementById('talos-play-btn');

  const statRaw = document.getElementById('talos-stat-raw');
  const statValid = document.getElementById('talos-stat-valid');
  const statDropped = document.getElementById('talos-stat-dropped');
  const statPosted = document.getElementById('talos-stat-posted');
  const stage1Meta = document.getElementById('talos-stage1-meta');

  const visualEl = document.getElementById('talos-visual');
  const kickerEl = document.getElementById('talos-detail-kicker');
  const titleEl = document.getElementById('talos-detail-title');
  const descEl = document.getElementById('talos-detail-desc');
  const notesEl = document.getElementById('talos-detail-notes');

  const TRACKS = {
    app: {
      stats: { raw: '11', valid: '7', dropped: '−4', posted: '3' },
      stage1Meta: '7 specialists',
      stages: [
        {
          kicker: 'STAGE 01 · CONTEXT & ROUTING',
          title: 'Fetch once, cache everywhere, trust only the base branch',
          desc: 'Before any reviewer runs, the orchestrator fetches the PR diff, metadata, and repository guidance once through the SCM MCP server and caches the snapshot for every downstream subagent.',
          notes: [
            'Reads .github/copilot-instructions.md and path-scoped rules from the base revision—never the untrusted PR branch.',
            'Detects repository type automatically from changed file paths (app code vs. K8s/Helm/Argo deploy configs).',
            'Cleans up prior bot comments so re-runs stay tidy.'
          ],
          visual: () => `
            <div class="talos-finding">
              <div class="talos-finding__top"><span>PR SNAPSHOT · CACHED</span><span class="talos-verdict talos-verdict--keep">APP TRACK</span></div>
              <p><strong>14 files changed</strong> (+284 / −91) · TypeScript service + API contract</p>
              <small>Loaded base-branch instructions: <code>.github/copilot-instructions.md</code></small>
            </div>
            <div class="talos-finding">
              <div class="talos-finding__top"><span>ROUTING DECISION</span><span>AUTO-DETECT</span></div>
              <p>Matched application source paths → dispatching 6 core specialists + I18n/L10n (locale strings touched).</p>
            </div>
          `
        },
        {
          kicker: 'STAGE 02 · PARALLEL SPECIALIST FAN-OUT',
          title: 'Focused reviewers beat one overloaded mega-prompt',
          desc: 'Instead of asking a single model call to care about security, architecture, and formatting at once, Talos fans out to independent specialist personas running in parallel.',
          notes: [
            'Each specialist receives only the rubric and tools relevant to its domain.',
            'Every reviewer returns structured, typed observations anchored to exact files and line ranges.',
            'I18n/L10n activates conditionally only when localization files or locale-sensitive logic change.'
          ],
          visual: () => `
            <div class="talos-chip-grid">
              <div class="talos-agent-card"><strong>Security</strong><span>2 obs</span></div>
              <div class="talos-agent-card"><strong>Correctness</strong><span>3 obs</span></div>
              <div class="talos-agent-card"><strong>Architecture</strong><span>2 obs</span></div>
              <div class="talos-agent-card"><strong>Standards</strong><span>2 obs</span></div>
              <div class="talos-agent-card"><strong>DevOps</strong><span>1 obs</span></div>
              <div class="talos-agent-card"><strong>Documentation</strong><span>1 obs</span></div>
              <div class="talos-agent-card is-conditional"><strong>I18n / L10n</strong><span>conditional</span></div>
            </div>
          `
        },
        {
          kicker: 'STAGE 03 · SCHEMA & DIFF VALIDATION',
          title: 'Eliminate malformed, duplicate, and off-diff claims early',
          desc: 'Raw specialist outputs pass through deterministic validation via the Review-Tools MCP server before any adversarial LLM review spends tokens on them.',
          notes: [
            'Drops observations referencing lines outside the PR hunk or files that do not exist.',
            'Deduplicates overlapping findings raised by multiple specialists (e.g., Security + Correctness).',
            'Enforces severity taxonomy and required evidence fields.'
          ],
          visual: () => `
            <div class="talos-finding">
              <div class="talos-finding__top"><span>SCHEMA CHECK</span><span class="talos-verdict talos-verdict--keep">7 VALID</span></div>
              <p>Verified file paths, diff line anchors, and required evidence fields across all specialist payloads.</p>
            </div>
            <div class="talos-finding is-dropped">
              <div class="talos-finding__top"><span>FILTERED OUT</span><span class="talos-verdict talos-verdict--drop">−4 PRUNED</span></div>
              <p>2 duplicate findings merged · 1 unanchored style nit · 1 comment on unchanged legacy code.</p>
            </div>
          `
        },
        {
          kicker: 'STAGE 04 · ADVERSARIAL CHALLENGE',
          title: 'A dedicated skeptic whose only job is to disprove findings',
          desc: 'The single biggest lever for developer trust is false-positive suppression. A separate Challenge reviewer inspects the actual codebase to verify whether each remaining finding is real, reachable, and worth interrupting an engineer.',
          notes: [
            'Reads surrounding callers, types, and guards before agreeing with a specialist.',
            'Rejects speculative edge cases already handled upstream or contradicted by repo conventions.',
            'Only findings that survive adversarial scrutiny advance to formatting.'
          ],
          visual: () => `
            <div class="talos-finding">
              <div class="talos-finding__top"><span>CORRECTNESS · AUTH.TS:142</span><span class="talos-verdict talos-verdict--keep">KEPT</span></div>
              <p>Race between token refresh and concurrent retry can drop the idempotency key on 401.</p>
              <small>Challenge verified: retry loop mutates shared headers object without cloning.</small>
            </div>
            <div class="talos-finding is-dropped">
              <div class="talos-finding__top"><span>SECURITY · HANDLER.TS:88</span><span class="talos-verdict talos-verdict--drop">DROPPED</span></div>
              <p>Possible unvalidated redirect parameter from query string.</p>
              <small>Challenge refuted: route middleware already enforces allowlisted relative paths.</small>
            </div>
          `
        },
        {
          kicker: 'STAGE 05 · INLINE PR REVIEW',
          title: 'Fewer comments, higher acceptance rate',
          desc: 'Surviving findings are formatted into concise, actionable inline comments with clear remediation—never walls of praise or speculative nits.',
          notes: [
            '11 raw observations narrowed to 3 verified, high-impact inline comments.',
            'Works identically whether posted to a GitHub PR or surfaced locally before git push.',
            'Every run emits telemetry for precision evals and latency tracking.'
          ],
          visual: () => `
            <div class="talos-finding">
              <div class="talos-finding__top"><span>POSTED TO PULL REQUEST</span><span class="talos-verdict talos-verdict--keep">3 INLINE COMMENTS</span></div>
              <p><strong>1 High · 2 Medium</strong> — zero style nits, zero unverified claims.</p>
              <small>Signal ratio: 3 / 11 raw observations published (73% noise filtered before reaching the author).</small>
            </div>
          `
        }
      ]
    },
    deploy: {
      stats: { raw: '6', valid: '5', dropped: '−2', posted: '3' },
      stage1Meta: 'GitOps specialist',
      stages: [
        {
          kicker: 'STAGE 01 · CONTEXT & ROUTING',
          title: 'Detect deployment repos and switch review tracks automatically',
          desc: 'When a PR modifies Kubernetes manifests, Helm charts, or Argo rollout configs, application-code personas miss the real blast radius. Talos routes these PRs to a dedicated deployment review track.',
          notes: [
            'Matches deployment paths (k8s, helm, argo) automatically or via explicit --repo-type.',
            'Loads environment promotion rules and cluster baseline constraints from the base branch.',
            'Caches full manifest diff so validation checks stay fast.'
          ],
          visual: () => `
            <div class="talos-finding">
              <div class="talos-finding__top"><span>PR SNAPSHOT · CACHED</span><span class="talos-verdict talos-verdict--keep">GITOPS TRACK</span></div>
              <p><strong>5 manifests changed</strong> · Helm values + Argo rollout strategy</p>
              <small>Detected <code>helm/values-prod.yaml</code> and <code>argo/rollout.yaml</code></small>
            </div>
          `
        },
        {
          kicker: 'STAGE 02 · DEPLOYMENT SPECIALIST',
          title: 'Inspect rollout safety, parity, and blast radius',
          desc: 'Instead of generic code-style feedback, the deployment reviewer focuses on what breaks production: environment drift, missing resource limits, unsafe canary steps, and Helm template hazards.',
          notes: [
            'Checks staging-to-production parity for env vars, secrets references, and probes.',
            'Validates rollout steps, PDBs, and replica bounds against high-availability expectations.',
            'Flags Helm value overrides that silently disable safeguards.'
          ],
          visual: () => `
            <div class="talos-chip-grid">
              <div class="talos-agent-card"><strong>Rollout Safety</strong><span>2 obs</span></div>
              <div class="talos-agent-card"><strong>Env Parity</strong><span>2 obs</span></div>
              <div class="talos-agent-card"><strong>Helm / Argo</strong><span>1 obs</span></div>
              <div class="talos-agent-card"><strong>Resource Guardrails</strong><span>1 obs</span></div>
            </div>
          `
        },
        {
          kicker: 'STAGE 03 · SCHEMA & DIFF VALIDATION',
          title: 'Anchor every config warning to exact YAML keys',
          desc: 'Observations are validated against the exact rendered diff hunks and schema rules before entering the Challenge stage.',
          notes: [
            'Ensures every finding points to an exact changed YAML key and line number.',
            'Merges overlapping warnings across environment files.',
            'Strips ungrounded generic Kubernetes advice.'
          ],
          visual: () => `
            <div class="talos-finding">
              <div class="talos-finding__top"><span>SCHEMA CHECK</span><span class="talos-verdict talos-verdict--keep">5 VALID</span></div>
              <p>5 manifest observations anchored cleanly to changed Helm and Argo lines; 1 generic warning pruned.</p>
            </div>
          `
        },
        {
          kicker: 'STAGE 04 · ADVERSARIAL CHALLENGE',
          title: 'Verify config risk against chart defaults and cluster policy',
          desc: 'The Challenge reviewer checks base Helm defaults and inherited templates so Talos does not flag values that are already safely set upstream.',
          notes: [
            'Confirms whether a "missing" probe or limit is actually inherited from base values.yaml.',
            'Keeps only concrete production rollout risks with verifiable impact.'
          ],
          visual: () => `
            <div class="talos-finding">
              <div class="talos-finding__top"><span>ROLLOUT · VALUES-PROD.YAML:41</span><span class="talos-verdict talos-verdict--keep">KEPT</span></div>
              <p>Canary weight jumps directly from 10% to 100% with analysis pause removed.</p>
              <small>Challenge verified: base template has no fallback pause step.</small>
            </div>
            <div class="talos-finding is-dropped">
              <div class="talos-finding__top"><span>LIMITS · VALUES-PROD.YAML:19</span><span class="talos-verdict talos-verdict--drop">DROPPED</span></div>
              <p>Memory limit not specified in production override file.</p>
              <small>Challenge refuted: inherited cleanly from <code>values.yaml</code> default (2Gi).</small>
            </div>
          `
        },
        {
          kicker: 'STAGE 05 · INLINE PR REVIEW',
          title: 'Catch production rollout regressions before merge',
          desc: 'Posts concise inline warnings directly on the manifest lines that introduce deployment risk, keeping GitOps PRs fast to review and safe to promote.',
          notes: [
            '6 raw observations narrowed to 3 verified rollout and parity findings.',
            'Prevents silent misconfigurations before Argo syncs them to production.'
          ],
          visual: () => `
            <div class="talos-finding">
              <div class="talos-finding__top"><span>POSTED TO DEPLOY PR</span><span class="talos-verdict talos-verdict--keep">3 INLINE COMMENTS</span></div>
              <p><strong>2 High · 1 Medium</strong> — canary pause, env parity, and PDB floor.</p>
              <small>Verified against base Helm templates before posting.</small>
            </div>
          `
        }
      ]
    }
  };

  let currentTrack = 'app';
  let currentStage = 0;
  let timer = null;

  const stopTrace = () => {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    if (playBtn) {
      playBtn.setAttribute('aria-pressed', 'false');
      playBtn.textContent = '▶ Run trace';
    }
  };

  const render = (emitSound = false) => {
    const track = TRACKS[currentTrack];
    const stage = track.stages[currentStage];

    statRaw.textContent = track.stats.raw;
    statValid.textContent = track.stats.valid;
    statDropped.textContent = track.stats.dropped;
    statPosted.textContent = track.stats.posted;
    if (stage1Meta) stage1Meta.textContent = track.stage1Meta;

    stageBtns.forEach((btn, idx) => {
      const active = idx === currentStage;
      btn.classList.toggle('is-active', active);
      btn.classList.toggle('is-done', idx < currentStage);
      btn.setAttribute('aria-selected', String(active));
    });

    kickerEl.textContent = stage.kicker;
    titleEl.textContent = stage.title;
    descEl.textContent = stage.desc;
    notesEl.innerHTML = stage.notes.map(n => `<li>${n}</li>`).join('');
    visualEl.innerHTML = stage.visual();

    if (emitSound) {
      window.InferenceSynth?.tick(0.35 + currentStage * 0.14);
      const rect = stageBtns[currentStage]?.getBoundingClientRect();
      if (rect) {
        window.InferenceBus?.emit('pulse', {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
          warm: currentStage === 3
        });
      }
    }
  };

  trackBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      stopTrace();
      currentTrack = btn.dataset.talosTrack;
      currentStage = 0;
      trackBtns.forEach(b => b.classList.toggle('is-active', b === btn));
      render(true);
    });
  });

  stageBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      stopTrace();
      currentStage = Number(btn.dataset.talosStage);
      render(true);
    });
  });

  playBtn?.addEventListener('click', () => {
    if (timer) {
      stopTrace();
      return;
    }
    playBtn.setAttribute('aria-pressed', 'true');
    playBtn.textContent = '■ Pause';
    currentStage = 0;
    render(true);
    timer = setInterval(() => {
      if (currentStage >= 4) {
        stopTrace();
        window.InferenceSynth?.cheer();
        return;
      }
      currentStage += 1;
      render(true);
    }, 1500);
  });

  render(false);
})();
