"use strict";
/* Marlowe engine v3 — state, single apply(), token editor with OKLCH
   channels + derived tokens + undo, spring physics (WAAPI, velocity-
   carrying where a finger can grab), inspector with banner/dock, GOV.UK
   form errors, APCA + vision simulation, DTCG export, hash routing that
   never anchor-scrolls. Chrome is never rethemed: specimen tokens land
   on the stage only. Layout/type/grid CSS is builder C's; the small
   #marlowe-b-styles block below styles only nodes this file injects,
   at :where() specificity so the stylesheet always wins. */
(function () {
  var core = window.MarloweCore;
  if (!core) return;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }
  function on(el, ev, fn) { if (el) el.addEventListener(ev, fn); }

  /* ---------- motion + spring physics ----------
     Two spring characters, sampled from a damped oscillator into CSS
     linear() easings for WAAPI: zeta .5 pops (press, toast, break-it),
     zeta .8 settles (panels, FLIP, modal). Draggables integrate the same
     oscillator in JS so they carry finger velocity. Motion=reduced/off
     and the OS preference remove movement entirely — no exceptions. */
  var reducedMQ = matchMedia("(prefers-reduced-motion: reduce)");
  function motionOK() { return state.motion === "full" && !reducedMQ.matches; }
  var springCache = {};
  function springCurve(zeta) {
    if (springCache[zeta]) return springCache[zeta];
    var w = zeta < 0.65 ? 15 : 12.5, wd = w * Math.sqrt(1 - zeta * zeta);
    var pts = [];
    for (var i = 0; i <= 28; i++) {
      var t = i / 28;
      var x = 1 - Math.exp(-zeta * w * t) *
        (Math.cos(wd * t) + (zeta / Math.sqrt(1 - zeta * zeta)) * Math.sin(wd * t));
      pts.push((i === 28 ? 1 : Math.round(x * 1000) / 1000) + " " + Math.round(t * 100) + "%");
    }
    return (springCache[zeta] = "linear(" + pts.join(",") + ")");
  }
  function springAnim(el, keyframes, opts) {
    if (!el || !el.animate || !motionOK()) return null;
    opts = opts || {};
    return el.animate(keyframes, {
      duration: opts.duration || 420,
      delay: opts.delay || 0,
      easing: springCurve(opts.zeta == null ? 0.8 : opts.zeta),
      fill: opts.fill || "none"
    });
  }
  function tickEl(el) { /* tabular readout tick on value change */
    springAnim(el, [{ transform: "translateY(2px) scale(1.07)" }, { transform: "none" }],
      { duration: 320, zeta: 0.5 });
  }
  function flipCapture(els, keyFn) {
    var map = {};
    els.forEach(function (el) { map[keyFn(el)] = el.getBoundingClientRect(); });
    return map;
  }
  function flipPlay(els, keyFn, before, opts) {
    if (!motionOK()) return;
    els.forEach(function (el) {
      var old = before[keyFn(el)], now = el.getBoundingClientRect();
      if (!old) {
        springAnim(el, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }],
          { duration: 420, zeta: 0.8 });
        return;
      }
      var dx = old.left - now.left, dy = old.top - now.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      springAnim(el, [{ transform: "translate(" + dx + "px," + dy + "px)" }, { transform: "none" }],
        { duration: (opts && opts.duration) || 480, zeta: 0.8 });
    });
  }
  /* Pointer drag with velocity tracking + rubber-band resistance past
     the ends. onMove(pos) paints; onEnd(pos, velocity) decides. */
  function rubberBand(d, limit) {
    var a = Math.abs(d);
    return (d < 0 ? -1 : 1) * limit * (1 - Math.exp(-a / limit));
  }
  function dragify(el, opts) {
    if (!el) return;
    el.addEventListener("pointerdown", function (e) {
      if (e.button != null && e.button !== 0) return;
      if (opts.ignore && e.target.closest(opts.ignore)) return;
      var startX = e.clientX, startY = e.clientY, lastT = performance.now();
      var lastPos = 0, vel = 0, moved = false;
      function pos(ev) { return opts.axis === "y" ? ev.clientY - startY : ev.clientX - startX; }
      function move(ev) {
        var p = pos(ev), now = performance.now();
        if (Math.abs(p) > 5) moved = true;
        if (!moved) return;
        if (now > lastT) vel = 0.7 * vel + 0.3 * ((p - lastPos) / (now - lastT));
        lastPos = p; lastT = now;
        opts.onMove(p, vel);
      }
      function up(ev) {
        document.removeEventListener("pointermove", move);
        document.removeEventListener("pointerup", up);
        document.removeEventListener("pointercancel", up);
        if (moved) {
          el.dataset.dragged = "true";
          setTimeout(function () { delete el.dataset.dragged; }, 80);
          opts.onEnd(pos(ev), vel);
        }
      }
      document.addEventListener("pointermove", move);
      document.addEventListener("pointerup", up);
      document.addEventListener("pointercancel", up);
    });
  }

  /* ---------- injected-node styles (:where = stylesheet wins) ---------- */
  function injectStyles() {
    if (document.getElementById("marlowe-b-styles")) return;
    var st = document.createElement("style");
    st.id = "marlowe-b-styles";
    st.textContent = [
      ":where(.b-oklch-toggle){border:0;background:none;cursor:pointer;font-family:var(--c-mono);",
      "font-size:11px;color:var(--c-signal);padding:10px 4px;margin:-10px 0 -10px 6px;min-height:40px;",
      "text-decoration:underline;text-underline-offset:3px;vertical-align:baseline}",
      ":where(.b-oklch-panel){padding:10px 2px 14px;border-bottom:1px solid var(--c-hairline-soft)}",
      ":where(.b-oklch-panel[hidden]){display:none}",
      ":where(.b-oklch-readout){font-family:var(--c-mono);font-size:12px;color:var(--c-muted);",
      "white-space:nowrap;margin-bottom:4px}",
      ":where(.b-oklch-row){display:grid;grid-template-columns:16px 1fr 52px;align-items:center;gap:10px}",
      ":where(.b-oklch-row label){font-family:var(--c-mono);font-size:12px;color:var(--c-muted)}",
      ":where(.b-oklch-row output){font-family:var(--c-mono);font-size:12px;text-align:right;",
      "font-variant-numeric:tabular-nums}",
      ":where(.b-oklch-row input[type=range]){height:36px}",
      ":where(.b-derived-swatch){display:inline-block;width:14px;height:14px;border:1px solid var(--c-hairline);",
      "border-radius:3px;vertical-align:-2px;margin-right:2px}",
      ":where(.b-inspect-dock){position:fixed;left:50%;transform:translateX(-50%);bottom:56px;z-index:96;",
      "max-width:min(680px,calc(100vw - 24px));background:var(--c-surface);color:var(--c-ink);",
      "border:1px solid var(--c-hairline);border-radius:6px;box-shadow:0 18px 48px rgb(18 21 18/.18);",
      "padding:12px 16px;font-family:var(--c-mono);font-size:12.5px;line-height:1.9}",
      ":where(.b-inspect-dock[hidden]){display:none}",
      ":where(.b-inspect-dock .b-dock-name){font-family:var(--c-font);font-weight:600;font-size:14px}",
      ":where(.b-inspect-dock button){font-family:var(--c-mono);font-size:12px;border:0;background:none;",
      "color:var(--c-signal);cursor:pointer;padding:6px 4px;min-height:36px;text-decoration:underline;",
      "text-underline-offset:3px}",
      ":where(.b-chip){display:inline-block;width:12px;height:12px;border:1px solid rgb(18 21 18/.25);",
      "border-radius:2px;vertical-align:-1px;margin-right:3px}",
      ":where(.b-toast-progress){position:absolute;left:0;bottom:0;height:2px;width:100%;",
      "background:currentColor;opacity:.45;transform-origin:left}",
      ":where(.toast){position:relative;overflow:hidden;touch-action:pan-y}",
      ":where(.b-range-wrap){position:relative;display:block}",
      ":where(.b-bubble){position:absolute;bottom:calc(100% - 6px);transform:translate(-50%,4px) scale(.9);",
      "background:var(--ink,#171917);color:var(--canvas,#fff);font-family:var(--c-mono);font-size:12px;",
      "padding:3px 8px;border-radius:4px;pointer-events:none;opacity:0;transition:opacity .18s,transform .3s;",
      "font-variant-numeric:tabular-nums;z-index:5}",
      ":where(.b-range-wrap.is-active .b-bubble){opacity:1;transform:translate(-50%,0) scale(1)}",
      ":where([data-token-value].b-copyable){cursor:copy}",
      ":where(.code .b-k){color:var(--c-muted)}",
      ":where(.code .b-v){color:var(--c-signal)}",
      ":where(.b-shortcuts){position:fixed;inset:0;z-index:160;display:flex;align-items:center;",
      "justify-content:center;background:rgb(18 20 18/.38)}",
      ":where(.b-shortcuts[hidden]){display:none}",
      ":where(.b-shortcuts-card){background:var(--c-surface);color:var(--c-ink);border:1px solid var(--c-hairline);",
      "border-radius:6px;padding:22px 26px;max-width:min(420px,calc(100vw - 32px));",
      "box-shadow:0 18px 48px rgb(18 21 18/.2)}",
      ":where(.b-shortcuts-card table){border-collapse:collapse;font-size:14px}",
      ":where(.b-shortcuts-card td){padding:5px 18px 5px 0}",
      ":where(.b-shortcuts-card td:first-child){font-family:var(--c-mono);font-size:12.5px;color:var(--c-signal)}",
      "@media (max-width:860px){:where(.b-inspect-dock){bottom:68px}}"
    ].join("");
    document.head.appendChild(st);
  }

  /* ---------- state: URL config > prefs > system preference ---------- */
  var prefs = window.__marlowePrefs || {};
  if (!window.__marlowePrefs) {
    try { prefs = JSON.parse(localStorage.getItem("marlowe-prefs") || "{}"); } catch (e) {}
  }
  var htmlData = document.documentElement.dataset;
  var state = {
    mode: prefs.mode || htmlData.specimenMode ||
      (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"),
    density: prefs.density || htmlData.specimenDensity || "comfortable",
    motion: prefs.motion || htmlData.specimenMotion ||
      (matchMedia("(prefers-reduced-motion: reduce)").matches ? "reduced" : "full"),
    radius: core.GEOMETRY_DEFAULTS.radius,
    space: core.GEOMETRY_DEFAULTS.space,
    ratio: core.GEOMETRY_DEFAULTS.ratio,
    vision: "none",
    tokensByMode: {
      light: Object.assign({}, core.DEFAULTS.light),
      dark: Object.assign({}, core.DEFAULTS.dark)
    }
  };
  if (state.mode !== "dark") state.mode = "light";
  if (state.density !== "compact") state.density = "comfortable";
  if (["full", "reduced", "off"].indexOf(state.motion) === -1) state.motion = "full";

  var urlConfig = null;
  try { urlConfig = core.decodeConfig(new URLSearchParams(location.search).get("c")); } catch (e) {}
  if (urlConfig) {
    if (urlConfig.mode) state.mode = urlConfig.mode;
    if (urlConfig.density) state.density = urlConfig.density;
    if (urlConfig.motion) state.motion = urlConfig.motion;
    if (urlConfig.radius != null) state.radius = urlConfig.radius;
    if (urlConfig.space != null) state.space = urlConfig.space;
    if (urlConfig.ratio != null) state.ratio = urlConfig.ratio;
    ["light", "dark"].forEach(function (m) {
      Object.assign(state.tokensByMode[m], urlConfig.tokensByMode[m]);
    });
  }

  function tokens() { return state.tokensByMode[state.mode]; }
  /* Effective tokens: decisions + derived followers, mathematically. */
  function effTokens() { return core.deriveTokens(tokens(), state.mode); }
  function geo() { return { radius: state.radius, space: state.space, ratio: state.ratio }; }
  /* Edited = decisions only. Derived followers are reported separately,
     never counted (audit #15). */
  function editedKeys() {
    return core.diffTokens(tokens(), state.mode).concat(core.diffGeometry(geo()));
  }
  function derivedKeys() { return core.derivedChanged(tokens(), state.mode); }

  /* ---------- undo history (token + geometry decisions) ---------- */
  var historyStack = [], lastPush = { key: null, at: 0 };
  function snapshot() {
    return JSON.stringify({ t: state.tokensByMode, radius: state.radius,
      space: state.space, ratio: state.ratio });
  }
  function pushHistory(coalesceKey) {
    var now = Date.now();
    if (coalesceKey && lastPush.key === coalesceKey && now - lastPush.at < 900) {
      lastPush.at = now; return;
    }
    lastPush = { key: coalesceKey, at: now };
    var snap = snapshot();
    if (historyStack[historyStack.length - 1] !== snap) historyStack.push(snap);
    if (historyStack.length > 80) historyStack.shift();
  }
  function undo() {
    var snap = historyStack.pop();
    if (!snap) { setStatusMessage("Nothing to undo."); return false; }
    var data = JSON.parse(snap);
    state.tokensByMode = data.t;
    state.radius = data.radius; state.space = data.space; state.ratio = data.ratio;
    proposals = {};
    lastPush = { key: null, at: 0 };
    apply();
    var n = editedKeys().length;
    setStatusMessage("Undone. " + (n ? n + " edited." : "Back to defaults."));
    return true;
  }
  function stage() { return $("[data-stage]") || $("#stage") || $("main"); }

  /* ---------- build rail / presets / status / type scale if layout left shells ---------- */
  function buildTokenRows() {
    $$("[data-token-list], #tokenList, #swatchList").forEach(function (list) {
      if (list.children.length) return;
      list.innerHTML = core.EDITABLE.map(function (pair) {
        var key = pair[0];
        return '<div class="token-row" data-token-row="' + key + '">'
          + '<input type="color" data-token-input="' + key + '" value="' + tokens()[key]
          + '" aria-label="' + pair[1] + ' colour">'
          + '<span class="token-name">' + key + '</span>'
          + '<span class="token-tick" data-edited-tick hidden aria-hidden="true">✓</span>'
          + '<input type="text" data-token-hex="' + key + '" value="' + tokens()[key]
          + '" spellcheck="false" autocomplete="off" aria-label="' + pair[1] + ' hex value">'
          + '<button type="button" data-token-reset="' + key + '" hidden '
          + 'aria-label="Reset ' + key + ' to default">Reset</button></div>';
      }).join("");
    });
  }
  function buildPresets() {
    $$("[data-accent-presets]").forEach(function (box) {
      if (box.children.length) return;
      box.innerHTML = core.ACCENT_PRESETS.map(function (hex) {
        return '<button type="button" data-accent="' + hex + '" style="background:' + hex
          + '" aria-label="Set primary to ' + hex + '"></button>';
      }).join("");
    });
  }
  function buildStatusBar() {
    var bar = $("[data-status-bar]") || $("#statusBar");
    if (!bar || bar.children.length) return;
    bar.innerHTML =
      '<button type="button" class="status-contrast" data-status-contrast></button>'
      + '<span class="status-edited" data-status-diff hidden></span>'
      + '<span class="status-message" data-status-message role="status"></span>'
      + '<span class="status-grid" data-status-grid></span>';
  }
  function buildTypeScale() {
    $$("[data-type-scale], #typeScale").forEach(function (box) {
      if (box.children.length) return;
      box.innerHTML = core.typeScale(state.ratio).map(function (s) {
        return '<div class="type-row" data-type-step="' + s.step + '">'
          + '<span data-type-meta></span>'
          + '<span data-type-specimen>Room held for Tuesday</span></div>';
      }).join("");
    });
  }

  /* ---------- contrast rows: built once, updated in place (focus-safe) ---------- */
  var proposals = {}; /* pairId -> {from,to,ratio} | {error} */
  function contrastRowHTML(p, compact) {
    var cells = '<span class="pair-chips" aria-hidden="true"><i class="b-chip" data-pair-chip-fg></i>'
      + '<i class="b-chip" data-pair-chip-bg></i></span> '
      + '<span class="pair-label">' + esc(p.label) + '</span>'
      + ' <span class="pair-hex" data-pair-hex></span>';
    var ratio = '<span class="pair-ratio" data-pair-ratio></span>';
    var apca = '<span class="pair-apca" data-pair-apca></span>';
    var verdict = '<span class="pair-verdict" data-pair-verdict></span>';
    var action = '<span class="pair-action" data-pair-action></span>';
    return compact
      ? '<div class="contrast-row" data-pair-row="' + p.id + '">' + cells + ratio + apca + verdict + action + "</div>"
      : '<tr data-pair-row="' + p.id + '"><td>' + cells + '</td><td class="num">' + ratio
        + '</td><td class="num">' + apca + "</td><td>" + verdict + "</td><td>" + action + "</td></tr>";
  }
  function buildContrast() {
    $$("[data-contrast-body], #contrastBody").forEach(function (body) {
      /* static HTML carries the v2 eight; append the v3 pairs it lacks */
      /* static rows get the same swatch chips as engine-built rows */
      $$("[data-pair-row]", body).forEach(function (row) {
        if ($("[data-pair-chip-fg]", row)) return;
        var cell = row.querySelector("td") || row;
        var chips = document.createElement("span");
        chips.className = "pair-chips";
        chips.setAttribute("aria-hidden", "true");
        chips.innerHTML = '<i class="b-chip" data-pair-chip-fg></i>'
          + '<i class="b-chip" data-pair-chip-bg></i> ';
        cell.insertBefore(chips, cell.firstChild);
      });
      core.PAIRS.forEach(function (pair) {
        if (!$('[data-pair-row="' + pair.id + '"]', body)) {
          var tpl = document.createElement("tbody");
          tpl.innerHTML = contrastRowHTML(pair, false);
          body.appendChild(tpl.firstChild);
        }
      });
    });
    $$("[data-contrast-list]").forEach(function (list) {
      if (list.children.length) return;
      var wanted = (list.getAttribute("data-pairs") || "").split(/\s+/).filter(Boolean);
      var pairs = wanted.length
        ? core.PAIRS.filter(function (p) { return wanted.indexOf(p.id) !== -1; })
        : core.PAIRS;
      list.innerHTML = pairs.map(function (p) { return contrastRowHTML(p, true); }).join("");
    });
  }
  function renderContrast(pairs) {
    var judged = core.judgedPairs(pairs);
    var allPass = judged.every(function (p) { return p.pass; });
    var table = document.getElementById("contrastTable");
    if (table) table.dataset.allPass = String(allPass);
    pairs.forEach(function (p) {
      if (p.pass || p.informational) delete proposals[p.id];
      $$('[data-pair-row="' + p.id + '"]').forEach(function (row) {
        row.dataset.verdict = p.informational ? "info" : p.pass ? "pass" : "fail";
        if (p.informational) row.dataset.informational = "true";
        var chipFg = $("[data-pair-chip-fg]", row), chipBg = $("[data-pair-chip-bg]", row);
        if (chipFg) chipFg.style.background = p.fgHex;
        if (chipBg) chipBg.style.background = p.bgHex;
        var hex = $("[data-pair-hex]", row);
        if (hex) hex.textContent = p.fgHex + " on " + p.bgHex;
        var ratio = $("[data-pair-ratio]", row);
        if (ratio) ratio.textContent = p.ratio.toFixed(2) + " : 1";
        var apca = $("[data-pair-apca]", row);
        if (apca) apca.textContent = "Lc " + Math.round(p.apca);
        var verdict = $("[data-pair-verdict]", row);
        if (verdict) {
          verdict.textContent = p.grade;
          verdict.dataset.verdict = p.informational ? "info" : p.pass ? "pass" : "fail";
          verdict.classList.toggle("fail", !p.pass && !p.informational);
        }
        var action = $("[data-pair-action]", row);
        if (!action) return;
        var prop = proposals[p.id];
        var html;
        if (p.pass || p.informational) html = "";
        else if (prop && prop.error) html = '<span class="pair-note">' + esc(prop.error) + "</span>";
        else if (prop) html = '<span class="pair-note">' + esc(prop.from) + " → " + esc(prop.to)
          + " · " + prop.ratio.toFixed(2) + " : 1 · Lc " + Math.round(prop.fromApca)
          + " → " + Math.round(prop.apca) + '</span> '
          + '<button type="button" data-nudge-accept="' + p.id + '">Accept</button> '
          + '<button type="button" data-nudge-cancel="' + p.id + '">Cancel</button>';
        else html = '<button type="button" data-nudge="' + p.id + '">Nudge to AA</button>';
        if (action.innerHTML !== html) action.innerHTML = html;
      });
      $$('[data-contrast-pair="' + p.id + '"]').forEach(function (el) {
        el.textContent = p.ratio.toFixed(2) + " : 1 · Lc " + Math.round(p.apca) + " · " + p.grade;
        el.dataset.verdict = p.informational ? "info" : p.pass ? "pass" : "fail";
      });
    });
  }

  /* ---------- status message ---------- */
  var messageTimer = null;
  function setStatusMessage(msg) {
    var el = $("[data-status-message]");
    if (!el) { toast(msg, "warning"); return; }
    el.textContent = msg;
    clearTimeout(messageTimer);
    messageTimer = setTimeout(function () { el.textContent = ""; }, 5000);
  }

  /* ---------- URL config (debounced replaceState; hash keeps the sheet) ---------- */
  var urlTimer = null;
  function syncUrl() {
    clearTimeout(urlTimer);
    urlTimer = setTimeout(function () {
      try {
        history.replaceState(null, "",
          location.pathname + "?c=" + core.encodeConfig(state) + location.hash);
      } catch (e) { /* file:// in some browsers: config still copyable via button */ }
    }, 120);
  }
  function configUrl() {
    var base = location.href.split(/[?#]/)[0];
    return base + "?c=" + core.encodeConfig(state) + location.hash;
  }
  function savePrefs() {
    try {
      localStorage.setItem("marlowe-prefs", JSON.stringify(
        { mode: state.mode, density: state.density, motion: state.motion }));
    } catch (e) {}
  }

  /* ---------- THE single apply() ---------- */
  var lastContrastText = "";
  function apply() {
    var t = effTokens(), g = geo(), st = stage();
    /* keep stored followers in sync so readouts/config never disagree;
       encode excludes derived keys, so links carry decisions only */
    tokens().focus = t.focus;
    tokens()["primary-hover"] = t["primary-hover"];
    var edited = editedKeys(), derived = derivedKeys();
    var pairs = core.evaluatePairs(t);
    var judged = core.judgedPairs(pairs);
    var failing = judged.filter(function (p) { return !p.pass; });

    if (st) {
      core.TOKEN_ORDER.forEach(function (k) { st.style.setProperty("--" + k, t[k]); });
      var r = core.radiusScale(g.radius);
      /* specimens cap radius at 16px: at the slider's extremes the system
         argues back instead of turning into pills (audit #24). Export and
         readouts still report the true value. */
      st.style.setProperty("--radius-sm", Math.min(r.sm, 8) + "px");
      st.style.setProperty("--radius", Math.min(r.md, 16) + "px");
      st.style.setProperty("--radius-lg", Math.min(r.lg, 24) + "px");
      st.style.setProperty("--space", g.space + "px");
      st.style.setProperty("--grid-unit", g.space + "px");
      st.style.setProperty("--type-ratio", g.ratio);
      st.dataset.mode = state.mode;
      st.dataset.density = state.density;
      st.dataset.motion = state.motion;
    }
    var root = document.documentElement;
    root.dataset.specimenMode = state.mode;
    root.dataset.mode = state.mode;
    root.dataset.specimenDensity = state.density;
    root.dataset.specimenMotion = state.motion;

    /* rail controls (all rails sync; never fight the field being typed in) */
    $$("[data-token-input]").forEach(function (input) {
      var v = t[input.dataset.tokenInput];
      if (v && input.value !== v) input.value = v;
    });
    $$("[data-token-hex]").forEach(function (input) {
      var v = t[input.dataset.tokenHex];
      if (v && document.activeElement !== input && input.value !== v) input.value = v;
    });
    $$("input[type='color'][data-token]").forEach(function (input) {
      var v = t[input.dataset.token];
      if (v && input.value !== v) input.value = v;
    });
    $$("[data-hex-for]").forEach(function (input) {
      var v = t[input.dataset.hexFor];
      if (v && document.activeElement !== input && input.value !== v) input.value = v;
    });
    $$("[data-token-row]").forEach(function (row) {
      var isEdited = edited.indexOf(row.dataset.tokenRow) !== -1;
      row.dataset.edited = String(isEdited);
      row.classList.toggle("is-edited", isEdited);
      $$("[data-token-reset]", row).forEach(function (b) { b.hidden = !isEdited; });
      $$("[data-edited-tick]", row).forEach(function (tick) { tick.hidden = !isEdited; });
    });
    $$("[data-geometry]").forEach(function (input) {
      var v = g[input.dataset.geometry];
      if (v != null && Number(input.value) !== Number(v)) input.value = v;
    });
    [["radiusRange", "radius"], ["spaceRange", "space"], ["ratioRange", "ratio"]].forEach(function (pair) {
      var input = document.getElementById(pair[0]);
      if (input && Number(input.value) !== Number(g[pair[1]])) input.value = g[pair[1]];
    });
    var rScale = core.radiusScale(g.radius);
    var fmt = { radius: g.radius + "px", "radius-sm": rScale.sm + "px", "radius-lg": rScale.lg + "px",
      space: g.space + "px", ratio: Number(g.ratio).toFixed(2) };
    $$("[data-number-for]").forEach(function (input) {
      var key = { radiusRange: "radius", spaceRange: "space", ratioRange: "ratio" }[input.dataset.numberFor];
      if (key && document.activeElement !== input && Number(input.value) !== Number(g[key])) {
        input.value = key === "ratio" ? Number(g[key]).toFixed(2) : g[key];
      }
    });
    Object.keys(fmt).forEach(function (k) {
      $$('[data-geometry-out="' + k + '"], [data-geometry-value="' + k + '"]').forEach(function (el) {
        el.textContent = fmt[k];
      });
    });
    [["radiusOut", "radius"], ["spaceOut", "space"], ["ratioOut", "ratio"]].forEach(function (pair) {
      var el = document.getElementById(pair[0]);
      if (el) el.textContent = fmt[pair[1]];
    });
    $$("[data-radius-cap]").forEach(function (el) {
      el.textContent = g.radius > 16
        ? g.radius + "px — specimens cap at 16; the system argues back."
        : g.radius === core.GEOMETRY_DEFAULTS.radius ? "4px is the system."
        : g.radius + "px corner radius.";
    });
    syncSliderFills();
    syncOklchPanels(t);

    /* diff readouts: decisions counted, derived labelled, never merged */
    var diffText = edited.length
      ? edited.length + " edited" + (derived.length ? " +" + derived.length + " derived" : "")
      : "no edits";
    $$("[data-diff-label]").forEach(function (el) {
      el.innerHTML = edited.length
        ? "<strong>" + edited.length + "</strong> edited"
          + (derived.length ? " +" + derived.length + " derived" : "")
        : "no edits";
    });
    $$("[data-status-diff]").forEach(function (el) {
      el.textContent = edited.length ? diffText : "";
      el.hidden = !edited.length;
    });
    $$("[data-diff-count]").forEach(function (el) { el.textContent = String(edited.length); });
    $$("[data-derived-count]").forEach(function (el) { el.textContent = String(derived.length); });
    var handleText = document.getElementById("sheetHandleText");
    if (handleText) {
      handleText.innerHTML = "Tokens · " + edited.length + " · "
        + (failing.length
          ? '<span class="is-failing">' + failing.length + " failing · "
            + (judged.length - failing.length) + "/" + judged.length + " AA</span>"
          : judged.length + "/" + judged.length + " AA");
      handleText.dataset.state = failing.length ? "fail" : "pass";
    }
    $$("[data-token-handle-label]").forEach(function (el) {
      if (el === handleText) return;
      el.textContent = "Tokens · " + edited.length + " · "
        + (judged.length - failing.length) + "/" + judged.length + " AA";
      el.dataset.state = failing.length ? "fail" : "pass";
    });
    var exportState = document.getElementById("exportState");
    if (exportState) exportState.textContent = edited.length
      ? diffText + " from the " + state.mode + " defaults. The configuration link carries every decision."
      : "Defaults, unedited. The same values DESIGN.md documents.";
    $$("[data-accent]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.accent === t.primary));
    });
    $$("[data-undo]").forEach(function (b) {
      b.disabled = !historyStack.length;
      b.textContent = historyStack.length ? "Undo (" + historyStack.length + ")" : "Undo";
      b.setAttribute("aria-label", historyStack.length
        ? "Undo last token edit, " + historyStack.length + " steps available" : "Undo");
    });

    /* conditions */
    [["mode", state.mode], ["density", state.density], ["motion", state.motion]].forEach(function (pair) {
      $$("[data-" + pair[0] + "-btn]").forEach(function (b) {
        b.setAttribute("aria-pressed", String(b.dataset[pair[0] + "Btn"] === pair[1]));
      });
    });
    $$("[data-vision-btn]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.visionBtn === state.vision));
    });
    var modeToggle = document.getElementById("modeToggle");
    if (modeToggle) {
      modeToggle.textContent = state.mode === "dark" ? "Light" : "Dark";
      modeToggle.setAttribute("aria-pressed", String(state.mode === "dark"));
    }
    var motionReport = $("[data-motion-report]") || document.getElementById("motionReport");
    if (motionReport) motionReport.textContent =
      state.motion === "full" ? "Motion is full: controls settle on springs, drags carry velocity, nothing crossfades through grey. Your system reduced-motion setting still wins."
      : state.motion === "reduced" ? "Motion is reduced: movement is removed, state changes are instant cuts."
      : "Motion is off: state changes are instant, spinners and skeletons hold still.";

    /* specimen readouts */
    core.TOKEN_ORDER.forEach(function (k) {
      $$('[data-token-value="' + k + '"]').forEach(function (el) {
        if (el.dataset.copying) return;
        el.textContent = t[k];
      });
      $$('[data-token-swatch="' + k + '"], [data-token-field="' + k + '"]').forEach(function (el) {
        el.style.background = t[k];
      });
      $$('[data-derived-swatch="' + k + '"]').forEach(function (el) {
        el.style.background = t[k];
      });
    });
    core.typeScale(g.ratio).forEach(function (s) {
      $$('[data-type-step="' + s.step + '"]').forEach(function (row) {
        var meta = $("[data-type-meta]", row);
        if (meta) meta.textContent = s.name + " · " + s.px + "px";
        var spec = $("[data-type-specimen]", row);
        if (spec) spec.style.fontSize = s.px + "px";
      });
    });
    $$("[data-ratio-numeral], [data-type-ratio-value]").forEach(function (el) {
      el.textContent = Number(g.ratio).toFixed(2);
    });

    /* contrast verdicts everywhere — judged pairs only in the count */
    renderContrast(pairs);
    var contrastText = failing.length
      ? failing.length + " failing · " + (judged.length - failing.length) + "/" + judged.length
        + " AA — jump to token"
      : judged.length + "/" + judged.length + " AA";
    if (contrastText !== lastContrastText) {
      lastContrastText = contrastText;
      $$("[data-status-contrast]").forEach(function (el) {
        el.textContent = contrastText;
        el.dataset.state = failing.length ? "fail" : "pass";
        el.classList.toggle("is-failing", failing.length > 0);
        el.setAttribute("aria-label", failing.length
          ? contrastText + ". Activate to jump to the " + failing[0].fg + " token."
          : contrastText + ". All judged pairs pass.");
      });
    }
    $$("[data-status-mode]").forEach(function (el) { el.textContent = "specimen: " + state.mode; });
    $$("[data-status-density]").forEach(function (el) { el.textContent = "density: " + state.density; });
    $$("[data-status-grid]").forEach(function (el) { el.textContent = "grid " + g.space + "px"; });

    $$("[data-inspect-value]").forEach(function (el) {
      el.textContent = tokenDisplayValue(el.dataset.inspectValue);
    });
    $$("[data-inspect-swatch]").forEach(function (el) {
      el.style.background = tokenDisplayValue(el.dataset.inspectSwatch);
    });

    /* export outputs, edited lines marked */
    renderExports(t, g, edited.concat(derived));

    savePrefs();
    syncUrl();
    document.dispatchEvent(new CustomEvent("marlowe:apply", {
      detail: { mode: state.mode, density: state.density, motion: state.motion,
        edited: edited.concat(derived), decisions: edited, derived: derived,
        failing: failing.map(function (p) { return p.id; }) }
    }));
    return { edited: edited, derived: derived, pairs: pairs, failing: failing };
  }

  /* ---------- export rendering: syntax tint + edited-line marks ---------- */
  function exportText(format, t, g) {
    t = t || effTokens(); g = g || geo();
    if (format === "dtcg") return core.tokensToDTCG(t, g, state.mode);
    if (format === "json") return core.tokensToJSON(t, g, state.mode);
    if (format === "yaml") return core.tokensToYAML(t, g, state.mode);
    return core.tokensToCSS(t, g, state.mode);
  }
  function lineIsEdited(line, editedKeysAll) {
    return editedKeysAll.some(function (k) {
      if (line.indexOf("--" + k + ":") !== -1) return true;
      if (line.indexOf('"' + k + '":') !== -1) return true;
      if (new RegExp("^\\s+" + k + ":").test(line)) return true;
      if (k === "radius" && /radius|rounded/.test(line)) return true;
      if (k === "space" && /--space|spacing/.test(line)) return true;
      if (k === "ratio" && /ratio|typography/.test(line)) return true;
      return false;
    });
  }
  function tintLine(line) {
    var out = esc(line);
    out = out.replace(/(--[\w-]+|&quot;[\w$-]+&quot;(?=:)|^\s*[\w-]+(?=:))/g,
      '<span class="b-k">$1</span>');
    out = out.replace(/(#[0-9a-f]{6})/gi, '<span class="b-v">$1</span>');
    return out;
  }
  function renderExports(t, g, editedKeysAll) {
    ["css", "dtcg", "json", "yaml"].forEach(function (format) {
      var text = exportText(format, t, g);
      var els = $$('[data-export="' + format + '"]');
      var legacy = document.getElementById("export" + format.charAt(0).toUpperCase() + format.slice(1));
      if (legacy && els.indexOf(legacy) === -1) els.push(legacy);
      els.forEach(function (el) {
        if (el.dataset.renderedText === text) return;
        el.dataset.renderedText = text;
        var scroll = el.scrollTop;
        el.innerHTML = text.split("\n").map(function (line) {
          return lineIsEdited(line, editedKeysAll)
            ? '<span class="code-edited">' + tintLine(line) + "</span>"
            : tintLine(line);
        }).join("\n");
        el.scrollTop = scroll;
      });
    });
  }

  /* ---------- mutations (all funnel into apply) ---------- */
  function setToken(key, hex, opts) {
    opts = opts || {};
    var norm = core.normalizeHex(hex);
    if (!norm || core.TOKEN_ORDER.indexOf(key) === -1) return false;
    if (core.DERIVED.indexOf(key) !== -1) return false; /* derived: edit primary */
    if (tokens()[key] === norm) return true;
    if (!opts.skipHistory) pushHistory(opts.forceHistory ? null : "token:" + key);
    tokens()[key] = norm;
    apply();
    return true;
  }
  function setGeometry(key, value, opts) {
    opts = opts || {};
    var bounds = { radius: [0, 28], space: [4, 14], ratio: [1.1, 1.5] }[key];
    if (!bounds || !isFinite(value)) return false;
    value = Math.max(bounds[0], Math.min(bounds[1], Number(value)));
    if (state[key] === value) return true;
    if (!opts.skipHistory) pushHistory(opts.forceHistory ? null : "geo:" + key);
    state[key] = value;
    apply();
    return true;
  }
  function resetToken(key) {
    pushHistory(null);
    if (core.TOKEN_ORDER.indexOf(key) !== -1 && core.DERIVED.indexOf(key) === -1) {
      tokens()[key] = core.DEFAULTS[state.mode][key];
    } else if (key in core.GEOMETRY_DEFAULTS) {
      state[key] = core.GEOMETRY_DEFAULTS[key];
    }
    apply();
  }
  function resetAll() {
    pushHistory(null); /* one undoable step */
    state.tokensByMode[state.mode] = Object.assign({}, core.DEFAULTS[state.mode]);
    state.radius = core.GEOMETRY_DEFAULTS.radius;
    state.space = core.GEOMETRY_DEFAULTS.space;
    state.ratio = core.GEOMETRY_DEFAULTS.ratio;
    proposals = {};
    apply();
  }
  function setCondition(name, value) {
    if (name === "mode" && (value === "light" || value === "dark")) state.mode = value;
    else if (name === "density" && (value === "comfortable" || value === "compact")) state.density = value;
    else if (name === "motion" && ["full", "reduced", "off"].indexOf(value) !== -1) state.motion = value;
    else return;
    apply();
    if (name === "density") measureTargets();
  }
  function jumpToToken(key) {
    var rowKey = core.EDITABLE.some(function (p) { return p[0] === key; }) ? key
      : (key === "focus" || key === "primary-hover") ? "primary" : null;
    if (!rowKey) { setStatusMessage(key + " has no rail row; edit it via the URL config or export."); return; }
    if (matchMedia("(max-width: 860px)").matches) setRailOpen(true);
    var rows = $$('[data-token-row="' + rowKey + '"]');
    var row = rows.filter(function (r) { return r.offsetParent !== null; })[0] || rows[0];
    if (!row) return;
    row.scrollIntoView({ block: "center", behavior: state.motion === "full" ? "smooth" : "auto" });
    row.dataset.highlight = "true";
    row.classList.add("is-highlight");
    setTimeout(function () { delete row.dataset.highlight; row.classList.remove("is-highlight"); }, 1800);
    var field = $("[data-token-hex], [data-hex-for]", row) || $("[data-token-input], input[type='color']", row);
    if (field) setTimeout(function () { field.focus({ preventScroll: true }); field.select && field.select(); }, 60);
  }

  /* ---------- overlays: token sheet, export drawer, modal (focus trap + return) ---------- */
  var railReturnFocus = null;
  function railEl() { return $("[data-token-rail]") || $("#tokenRail") || $("[data-rail]"); }
  function setRailOpen(open, opener) {
    document.documentElement.dataset.railOpen = String(open);
    var rail = railEl();
    if (rail) rail.classList.toggle("is-open", open);
    $$("[data-token-sheet-open], #tokenSheetHandle").forEach(function (b) {
      b.setAttribute("aria-expanded", String(open));
    });
    var handleAction = document.getElementById("sheetHandleAction");
    if (handleAction) handleAction.textContent = open ? "Close" : "Open";
    if (open) {
      railReturnFocus = opener || document.activeElement;
      var first = rail && $(".rail-conditions button, .token-row input, button, input, [tabindex]", rail);
      if (first) setTimeout(function () { first.focus(); }, 40);
    } else if (railReturnFocus && railReturnFocus.focus) {
      railReturnFocus.focus();
      railReturnFocus = null;
    }
  }
  function trapTab(container, e) {
    var focusables = $$("button:not([disabled]), input:not([disabled]), select, textarea, a[href], [tabindex]:not([tabindex='-1'])", container)
      .filter(function (el) { return el.offsetParent !== null; });
    if (!focusables.length) return;
    var first = focusables[0], last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  var drawerReturnFocus = null;
  function drawerEl() { return $("[data-export-drawer]") || $("#exportDrawer"); }
  function setDrawerOpen(open, opener) {
    var drawer = drawerEl();
    if (!drawer) return;
    var scrim = document.getElementById("drawerScrim");
    document.documentElement.dataset.exportOpen = String(open);
    if (open) {
      drawer.hidden = false;
      drawer.dataset.open = "true";
      if (scrim) { scrim.hidden = false;
        springAnim(scrim, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, zeta: 0.8 }); }
      drawerReturnFocus = opener || document.activeElement;
      var first = $("[data-export-close], button, [tabindex]", drawer);
      if (first) first.focus();
    } else {
      drawer.dataset.open = "false";
      var doneOnce = false;
      var done = function () {
        if (doneOnce) return;
        doneOnce = true;
        drawer.hidden = true; drawer.style.transform = "";
      };
      if (motionOK() && !drawer.hidden) {
        var anim = drawer.animate(
          [{ transform: drawer.style.transform || "none", opacity: 1 },
           { transform: "translateX(56px)", opacity: 0.4 }],
          { duration: 300, easing: springCurve(0.8), fill: "forwards" });
        if (anim) anim.onfinish = done;
        setTimeout(done, 380);
        if (scrim) { var sa = scrim.animate([{ opacity: 1 }, { opacity: 0 }],
          { duration: 240, fill: "forwards" });
          if (sa) sa.onfinish = function () { scrim.hidden = true; }; }
      } else { done(); if (scrim) scrim.hidden = true; }
      if (drawerReturnFocus && drawerReturnFocus.focus) drawerReturnFocus.focus();
      drawerReturnFocus = null;
    }
  }
  var modalReturnFocus = null, modalEl = null, modalTrigger = null;
  function openModal(el, opener) {
    if (!el) return;
    modalEl = el;
    modalTrigger = opener || document.activeElement;
    modalReturnFocus = modalTrigger;
    el.hidden = false;
    /* springs from the trigger: origin at its centre, soft overshoot */
    var box = $(".modal", el) || el;
    if (motionOK() && modalTrigger && modalTrigger.getBoundingClientRect) {
      var tr = modalTrigger.getBoundingClientRect(), br = box.getBoundingClientRect();
      if (br.width) {
        box.style.transformOrigin =
          ((tr.left + tr.width / 2 - br.left) / br.width * 100) + "% " +
          ((tr.top + tr.height / 2 - br.top) / br.height * 100) + "%";
      }
      springAnim(box, [{ transform: "translateY(10px) scale(0.96)", opacity: 0.4 },
                       { transform: "none", opacity: 1 }], { duration: 480, zeta: 0.7 });
      springAnim(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 260, zeta: 0.8 });
    }
    var first = $("[data-modal-close], button:not([disabled])", el);
    if (first) first.focus();
  }
  function closeModal() {
    if (!modalEl) return;
    var el = modalEl, box = $(".modal", el) || el;
    modalEl = null;
    var finished = false;
    var done = function () {
      if (finished) return;
      finished = true;
      el.hidden = true; box.style.transform = "";
    };
    if (motionOK()) {
      var anim = box.animate(
        [{ transform: "none", opacity: 1 },
         { transform: "translateY(8px) scale(0.97)", opacity: 0 }],
        { duration: 260, easing: springCurve(0.8), fill: "forwards" });
      if (anim) anim.onfinish = done;
      setTimeout(done, 340);
    } else done();
    if (modalReturnFocus && modalReturnFocus.focus) modalReturnFocus.focus();
    modalReturnFocus = null; modalTrigger = null;
  }

  /* ---------- click-to-inspect ---------- */
  var inspecting = false, inspectedEl = null;
  var INSPECT_INFER = [
    [".btn-primary", ["primary", "on-primary", "radius"]],
    [".btn-danger", ["danger", "on-primary", "radius"]],
    [".btn-secondary, .btn-ghost, .btn", ["surface", "ink", "hairline", "radius"]],
    [".badge-ok", ["success", "radius"]], [".badge-warn", ["warning", "radius"]],
    [".badge-bad", ["danger", "radius"]], [".badge", ["surface-2", "ink", "radius"]],
    ["input, select, textarea", ["surface", "ink", "hairline", "radius"]],
    [".field-error", ["danger"]], [".muted, .field-hint", ["ink-muted"]],
    ["table, .table-frame", ["surface", "ink", "hairline"]],
    [".toast", ["surface", "ink", "hairline", "radius-lg"]],
    [".modal", ["surface", "ink", "radius-lg"]],
    [".progress, .meter", ["primary", "surface-2"]],
    [".bar", ["primary"]], [".switch", ["primary", "surface-2"]],
    [".canvas, [data-grid]", ["canvas", "space"]]
  ];
  var currentInspect = null;
  function inspectPanel() {
    return $("#inspectorBody") || $("[data-inspect-panel]") || $("#inspectPanel");
  }
  function inspectDock() {
    var dock = document.getElementById("inspectDock");
    if (dock) return dock;
    dock = document.createElement("div");
    dock.id = "inspectDock";
    dock.className = "b-inspect-dock";
    dock.setAttribute("data-inspect-panel", "");
    dock.setAttribute("role", "status");
    dock.hidden = true;
    document.body.appendChild(dock);
    return dock;
  }
  function inspectBanner() {
    var banner = document.getElementById("inspectBanner");
    if (banner) return banner;
    banner = document.createElement("div");
    banner.id = "inspectBanner";
    banner.className = "inspect-banner";
    banner.innerHTML = "Inspecting — click a specimen <span aria-hidden=\"true\">·</span> Esc to exit";
    banner.hidden = true;
    document.body.appendChild(banner);
    return banner;
  }
  function tokenDisplayValue(key) {
    if (key === "radius" || key === "radius-lg" || key === "radius-sm") {
      return core.radiusScale(state.radius)[key === "radius" ? "md" : key.slice(-2)] + "px";
    }
    if (key === "space") return state.space + "px";
    if (key === "ratio") return Number(state.ratio).toFixed(2);
    return effTokens()[key] || "";
  }
  function resolveInspectTarget(el) {
    if (!el || !el.closest) return null;
    var holder = el.closest("[data-tokens]");
    if (holder) return { el: holder, keys: holder.dataset.tokens.split(/\s+/).filter(Boolean),
      name: holder.dataset.inspectName || holder.className.split(/\s+/)[0] || holder.tagName.toLowerCase() };
    for (var i = 0; i < INSPECT_INFER.length; i++) {
      var hit = el.closest(INSPECT_INFER[i][0]);
      if (hit) return { el: hit, keys: INSPECT_INFER[i][1],
        name: hit.className.split(/\s+/).join(" ") || hit.tagName.toLowerCase() };
    }
    return null;
  }
  function dimensionText(el) {
    var r = el.getBoundingClientRect();
    var u = state.space || 8;
    return Math.round(r.width) + "×" + Math.round(r.height) + " · "
      + (r.width / u).toFixed(1) + "u×" + (r.height / u).toFixed(1) + "u";
  }
  function inspect(el) {
    var found = resolveInspectTarget(el);
    if (!found) return null;
    el = found.el;
    var keys = found.keys, name = found.name;
    if (inspectedEl && inspectedEl !== el) {
      inspectedEl.style.outline = ""; inspectedEl.removeAttribute("data-inspected");
    }
    inspectedEl = el;
    el.style.outline = "2px solid var(--focus,#0f5c4d)";
    el.style.outlineOffset = "3px";
    el.setAttribute("data-inspected", "true");
    currentInspect = { name: name, keys: keys };
    var rows = keys.map(function (k) {
      var swatch = core.TOKEN_ORDER.indexOf(k) !== -1
        ? '<span class="b-chip" data-inspect-swatch="' + esc(k) + '" style="background:'
          + esc(tokenDisplayValue(k)) + '"></span>' : "";
      var derived = core.DERIVED.indexOf(k) !== -1 ? " (derived)" : "";
      return swatch + esc(k) + derived + ' <span data-inspect-value="' + esc(k) + '">'
        + esc(tokenDisplayValue(k)) + "</span>"
        + ' <button type="button" data-inspect-jump="' + esc(k) + '">edit</button>';
    }).join("<br>");
    var panel = inspectPanel();
    if (panel) {
      panel.hidden = false;
      panel.innerHTML = '<span class="insp-name">' + esc(name) + "</span> · "
        + esc(dimensionText(el)) + "<br>" + rows;
    }
    if (inspecting) {
      var dock = inspectDock();
      dock.hidden = false;
      dock.innerHTML = '<span class="b-dock-name">' + esc(name) + "</span> · "
        + esc(dimensionText(el)) + "<br>" + rows;
      springAnim(dock, [{ opacity: 0, transform: "translate(-50%,10px)" },
                        { opacity: 1, transform: "translate(-50%,0)" }],
        { duration: 420, zeta: 0.7 });
    }
    return { element: el, name: name, tokens: keys };
  }
  function setInspecting(on) {
    inspecting = on;
    var st = stage();
    if (st) st.dataset.inspecting = String(on);
    $$("[data-inspect-toggle]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(on));
      b.textContent = on ? "Stop inspecting" : "Inspect a specimen";
    });
    inspectBanner().hidden = !on;
    var tag = document.getElementById("inspectTag");
    if (tag && !on) tag.hidden = true;
    if (!on) {
      inspectDock().hidden = true;
      if (inspectedEl) { inspectedEl.style.outline = "";
        inspectedEl.removeAttribute("data-inspected"); inspectedEl = null; }
    } else {
      setStatusMessage("Inspecting. Click a specimen; Esc exits.");
    }
  }
  function initInspectHover() {
    var st = stage();
    if (!st) return;
    var hoverEl = null;
    st.addEventListener("pointermove", function (e) {
      if (!inspecting) return;
      var tag = document.getElementById("inspectTag");
      if (!tag) return;
      var found = resolveInspectTarget(e.target);
      if (!found) { tag.hidden = true; hoverEl = null; return; }
      if (hoverEl && hoverEl !== found.el && hoverEl !== inspectedEl) hoverEl.style.outline = "";
      hoverEl = found.el;
      if (hoverEl !== inspectedEl) {
        hoverEl.style.outline = "1px dashed var(--focus,#0f5c4d)";
        hoverEl.style.outlineOffset = "3px";
      }
      var r = hoverEl.getBoundingClientRect();
      tag.hidden = false;
      tag.textContent = dimensionText(hoverEl);
      tag.style.transform = "translate(" + Math.round(r.left) + "px,"
        + Math.round(Math.max(60, r.top - 30)) + "px)";
    });
    st.addEventListener("pointerleave", function () {
      var tag = document.getElementById("inspectTag");
      if (tag) tag.hidden = true;
      if (hoverEl && hoverEl !== inspectedEl) hoverEl.style.outline = "";
      hoverEl = null;
    });
  }

  /* ---------- sheet routing (hash; config stays in ?c=) ---------- */
  var sheets = [], currentSheet = null;
  function showSheet(id, focusTitle) {
    if (!sheets.length) return;
    if (sheets.indexOf(id) === -1) id = sheets[0];
    var changed = currentSheet !== null && currentSheet !== id;
    currentSheet = id;
    if (changed && inspecting) setInspecting(false); /* a mode you can't see is a trap */
    $$("section[data-sheet], [data-sheet].sheet").forEach(function (sheet) {
      var active = sheet.dataset.sheet === id;
      sheet.hidden = !active;
      sheet.dataset.active = String(active);
    });
    $$("[data-sheet-link]").forEach(function (link) {
      var active = link.dataset.sheetLink === id;
      link.dataset.active = String(active);
      if (active) link.setAttribute("aria-current", "page"); else link.removeAttribute("aria-current");
      if (active && link.scrollIntoView && matchMedia("(max-width: 860px)").matches) {
        link.scrollIntoView({ inline: "center", block: "nearest" });
      }
    });
    document.documentElement.dataset.activeSheet = id;
    var st = stage();
    if (st) {
      st.dataset.activeSheet = id;
      st.scrollTop = 0;
    }
    if (window.scrollY) window.scrollTo(0, 0);
    if (focusTitle) {
      var title = $('[data-sheet="' + id + '"] h1, [data-sheet="' + id + '"] h2, [data-sheet="' + id + '"] [data-sheet-title]');
      if (title) { title.tabIndex = -1; title.focus({ preventScroll: true }); }
    }
    if (id === "data") animateChart();
    measureTargets();
  }
  function routeFromHash(focusTitle) {
    var id = (location.hash || "").slice(1) || sheets[0];
    if (id === currentSheet) { if (window.scrollY) window.scrollTo(0, 0); return; }
    showSheet(id, focusTitle);
  }
  function goToSheet(id, focusTitle) {
    if (location.hash !== "#" + id) {
      try { history.pushState(null, "", "#" + id); } catch (e) {}
    }
    showSheet(id, focusTitle);
  }
  function initRouting() {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    sheets = $$("section[data-sheet], [data-sheet].sheet").map(function (s) { return s.dataset.sheet; });
    if (!sheets.length) return;
    $$("[data-sheet-nav] a[href^='#']").forEach(function (a) {
      if (!a.dataset.sheetLink) a.dataset.sheetLink = a.getAttribute("href").slice(1);
    });
    /* deep link: kill any native anchor scroll before it can strand the
       topbar offscreen (audit #1 — topbar y must be 0 on hash load) */
    window.scrollTo(0, 0);
    showSheet((location.hash || "").slice(1) || sheets[0], false);
    window.scrollTo(0, 0);
    requestAnimationFrame(function () { window.scrollTo(0, 0); });
    window.addEventListener("hashchange", function () { routeFromHash(false); });
    window.addEventListener("popstate", function () { routeFromHash(false); });
    document.addEventListener("click", function (e) {
      var skip = e.target.closest("a.skip");
      if (skip) {
        e.preventDefault();
        var st = stage();
        if (st) st.focus({ preventScroll: true });
        return;
      }
      var link = e.target.closest("[data-sheet-link]");
      if (!link) return;
      e.preventDefault(); /* never let the native anchor jump run */
      goToSheet(link.dataset.sheetLink, e.detail === 0);
    });
  }

  /* ---------- break-it / fix-it (generalised) ---------- */
  function initBreakToggles() {
    document.addEventListener("click", function (e) {
      /* feedback break-it: the broken button really does interrupt you */
      var badBtn = e.target.closest("#dd-feedback [data-break-bad] button");
      if (badBtn) { openModal(document.getElementById("modalBackdrop"), badBtn); return; }
      var btn = e.target.closest("[data-break-toggle]");
      if (!btn) return;
      var target = document.getElementById(btn.getAttribute("aria-controls"))
        || btn.closest("[data-break-scope]") || btn.parentElement;
      if (!target) return;
      var broken = target.dataset.broken !== "true";
      var beforeH = target.getBoundingClientRect().height;
      target.dataset.broken = String(broken);
      btn.setAttribute("aria-pressed", String(broken));
      btn.textContent = broken ? "Fix it" : "Break it";
      $$("[data-break-good]", target).forEach(function (el) {
        el.hidden = broken;
        if (broken) el.setAttribute("aria-hidden", "true"); else el.removeAttribute("aria-hidden");
      });
      var incoming = [];
      $$("[data-break-bad]", target).forEach(function (el) {
        el.hidden = !broken;
        if (broken) { el.removeAttribute("aria-hidden"); incoming.push(el); }
        else el.setAttribute("aria-hidden", "true");
      });
      if (!broken) incoming = $$("[data-break-good]", target);
      $$("[data-break-note]", target).forEach(function (el) {
        var text = broken ? el.dataset.badText : el.dataset.goodText;
        if (text) el.textContent = text;
      });
      /* morph the live specimen in place: height FLIP + spring entrance */
      if (motionOK()) {
        var afterH = target.getBoundingClientRect().height;
        if (Math.abs(afterH - beforeH) > 2) {
          target.animate([{ height: beforeH + "px" }, { height: afterH + "px" }],
            { duration: 460, easing: springCurve(0.8) });
        }
        incoming.forEach(function (el) {
          springAnim(el, [{ opacity: 0, transform: "translateY(8px) scale(0.99)" },
                          { opacity: 1, transform: "none" }], { duration: 460, zeta: 0.6 });
        });
      }
    });
  }

  /* ---------- generic tabs (arrow keys) ---------- */
  function initTabs() {
    $$('[role="tablist"]').forEach(function (list) {
      var tabs = $$('[role="tab"]', list);
      function select(tab, focus) {
        tabs.forEach(function (t) {
          var onTab = t === tab;
          t.setAttribute("aria-selected", String(onTab));
          t.tabIndex = onTab ? 0 : -1;
          var panel = document.getElementById(t.getAttribute("aria-controls"));
          if (panel) panel.hidden = !onTab;
        });
        if (focus) tab.focus();
      }
      tabs.forEach(function (tab, i) {
        tab.addEventListener("click", function () { select(tab, false); });
        tab.addEventListener("keydown", function (e) {
          var next = null;
          if (e.key === "ArrowRight") next = tabs[(i + 1) % tabs.length];
          if (e.key === "ArrowLeft") next = tabs[(i - 1 + tabs.length) % tabs.length];
          if (e.key === "Home") next = tabs[0];
          if (e.key === "End") next = tabs[tabs.length - 1];
          if (next) { e.preventDefault(); select(next, true); }
        });
      });
    });
  }

  /* ---------- toasts ---------- */
  var TOAST_MSGS = { success: "Invoice 1042 paid. Receipt emailed.",
    warning: "Studio B has a booking ending 15 minutes before yours.",
    error: "Payment did not go through. The card was declined.",
    info: "A new room, the Annexe, opens for booking on Monday." };
  var toastQueue = [];
  function toast(msg, kind) {
    var stack = document.getElementById("toastStack") || $("[data-toast-stack]");
    if (!stack) {
      stack = document.createElement("div");
      stack.id = "toastStack";
      stack.className = "toast-stack";
      stack.setAttribute("aria-live", "polite");
      stack.setAttribute("aria-label", "Notifications");
      (stage() || document.body).appendChild(stack);
    }
    kind = kind || "info";
    var visible = $$(".toast", stack).filter(function (el) { return !el.classList.contains("leaving"); });
    if (visible.length >= 3) {
      toastQueue.push([msg, kind]);
      var chip = $(".b-toast-count", stack);
      if (!chip) {
        chip = document.createElement("div");
        chip.className = "toast info b-toast-count";
        chip.innerHTML = "<p></p>";
        stack.appendChild(chip);
      }
      chip.querySelector("p").textContent = "+" + toastQueue.length + " more waiting";
      return;
    }
    var before = flipCapture($$(".toast", stack), function (el) { return el.dataset.toastId; });
    var el = document.createElement("div");
    el.className = "toast " + kind;
    el.dataset.kind = kind;
    el.dataset.toastId = "t" + (++toastSeq);
    var kindWord = { success: "Success: ", warning: "Warning: ", error: "Error: ", info: "Info: " }[kind] || "";
    el.innerHTML = "<p><span class=\"visually-hidden\"></span><span class=\"b-toast-msg\"></span></p>"
      + "<button type='button' aria-label='Dismiss notification'>×</button>"
      + "<i class=\"b-toast-progress\" aria-hidden=\"true\"></i>";
    el.querySelector(".visually-hidden").textContent = kindWord;
    el.querySelector(".b-toast-msg").textContent = msg;
    stack.appendChild(el);
    flipPlay($$(".toast", stack), function (n) { return n.dataset.toastId; }, before);
    var progress = el.querySelector(".b-toast-progress");
    var life = 5200, timer = null, startedAt = 0, remaining = life;
    function dismiss() {
      if (el.classList.contains("leaving")) return;
      clearTimeout(timer);
      var sibs = $$(".toast", stack).filter(function (n) { return n !== el; });
      var sibBefore = flipCapture(sibs, function (n) { return n.dataset.toastId; });
      el.classList.add("leaving");
      setTimeout(function () {
        el.remove();
        flipPlay($$(".toast", stack), function (n) { return n.dataset.toastId; }, sibBefore);
        var next = toastQueue.shift();
        var chip2 = $(".b-toast-count", stack);
        if (chip2) {
          if (toastQueue.length) chip2.querySelector("p").textContent =
            "+" + toastQueue.length + " more waiting";
          else chip2.remove();
        }
        if (next) toast(next[0], next[1]);
      }, motionOK() ? 220 : 0);
    }
    function arm() {
      startedAt = Date.now();
      clearTimeout(timer);
      timer = setTimeout(dismiss, remaining);
      if (progress && motionOK()) {
        progress.getAnimations().forEach(function (a) { a.cancel(); });
        var frac = remaining / life;
        progress.animate(
          [{ transform: "scaleX(" + frac + ")" }, { transform: "scaleX(0)" }],
          { duration: remaining, easing: "linear", fill: "forwards" });
      } else if (progress) progress.style.display = "none";
    }
    function pause() {
      clearTimeout(timer);
      remaining = Math.max(600, remaining - (Date.now() - startedAt));
      if (progress) progress.getAnimations().forEach(function (a) { a.pause(); });
    }
    el.querySelector("button").addEventListener("click", dismiss);
    el.addEventListener("pointerenter", pause);
    el.addEventListener("pointerleave", arm);
    el.addEventListener("focusin", pause);
    el.addEventListener("focusout", arm);
    /* swipe to dismiss: momentum out, rubber-band back */
    dragify(el, { axis: "x", ignore: "button",
      onMove: function (dx) {
        el.style.transition = "none";
        el.style.transform = "translateX(" + (dx > 0 ? dx : rubberBand(dx, 60)) + "px)";
        el.style.opacity = String(Math.max(0.25, 1 - Math.abs(dx) / 260));
      },
      onEnd: function (dx, vel) {
        el.style.transition = "";
        if (dx > 90 || vel > 0.55) {
          var anim = motionOK() && el.animate(
            [{ transform: "translateX(" + dx + "px)", opacity: el.style.opacity },
             { transform: "translateX(" + (dx + 320 + vel * 240) + "px)", opacity: 0 }],
            { duration: 320, easing: "cubic-bezier(.2,.7,.3,1)", fill: "forwards" });
          if (anim) anim.onfinish = dismiss; else dismiss();
        } else {
          el.style.opacity = "";
          springAnim(el, [{ transform: "translateX(" + dx + "px)" }, { transform: "none" }],
            { duration: 460, zeta: 0.55 });
          el.style.transform = "";
        }
      } });
    arm();
    return el;
  }
  var toastSeq = 0;
  function copyText(text, done, onDone) {
    var finish = function (okCopy) {
      if (onDone) onDone(okCopy);
      toast(okCopy ? done : "Copy was blocked. Select the text and copy it manually.",
        okCopy ? "success" : "warning");
    };
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      var okCopy = false;
      try { okCopy = document.execCommand("copy"); } catch (e) {}
      ta.remove();
      finish(okCopy);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      /* some contexts leave the promise pending forever (unfocused
         document, permission prompt); race it so copy always resolves */
      var settled = false;
      var timer = setTimeout(function () { if (!settled) { settled = true; fallback(); } }, 800);
      navigator.clipboard.writeText(text).then(
        function () { if (!settled) { settled = true; clearTimeout(timer); finish(true); } },
        function () { if (!settled) { settled = true; clearTimeout(timer); fallback(); } });
    } else fallback();
  }

  /* ---------- target measurement (honest, measured live) ---------- */
  function measureTargets() {
    var report = $("[data-target-report]") || document.getElementById("targetReport");
    if (!report) return;
    var els = $$("button, a[href], input, select, textarea, [role='switch'], [role='tab']")
      .filter(function (el) {
        if (el.classList.contains("skip") || el.type === "hidden") return false;
        if (el.tagName === "A" && el.closest("p, li, td") && !el.closest(".index")) return false;
        if (el.closest("[hidden]")) return false;
        var r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return false;
        if (el.checkVisibility && !el.checkVisibility({ checkOpacity: true })) return false;
        return true;
      });
    if (!els.length) return;
    var measured = els.map(function (el) {
      var r = el.getBoundingClientRect();
      var name = el.getAttribute("aria-label") || el.textContent.trim().slice(0, 28)
        || el.id || el.className.split(/\s+/)[0] || el.tagName.toLowerCase();
      return { name: name, h: Math.round(r.height), w: Math.round(r.width) };
    });
    var coarse = matchMedia("(pointer: coarse)").matches;
    var guideline = coarse ? 44 : 40;
    var under = measured.filter(function (m) { return m.h < guideline; });
    var under44 = measured.filter(function (m) { return m.h < 44; });
    var smallest = measured.slice().sort(function (a, b) { return a.h - b.h; })[0];
    var list = under.slice().sort(function (a, b) { return a.h - b.h; }).slice(0, 6)
      .map(function (m) { return m.name + " " + m.h + "px"; }).join(", ");
    report.textContent = "Measured " + measured.length + " visible controls, chrome included. "
      + "Smallest is " + smallest.h + "px tall (" + smallest.name + "). "
      + (under.length
        ? under.length + " sit under the " + guideline + "px "
          + (coarse ? "touch" : "desktop") + " guideline: " + list
          + (under.length > 6 ? ", and more" : "") + "."
          + (state.density === "compact"
            ? " Compact density trades target size for rows on screen."
            : " The instrument audits itself first.")
        : "None under the " + guideline + "px " + (coarse ? "touch" : "desktop") + " guideline"
          + (!coarse && under44.length
            ? " (" + under44.length + " are 40–43px, under the 44px touch guideline — "
              + "they grow on touch layouts)."
            : state.density === "compact" ? ", even in compact density." : "."));
    report.dataset.minTarget = String(smallest.h);
    report.dataset.underTarget = String(under.length);
    report.dataset.guideline = String(guideline);
    report.dataset.measured = String(measured.length);
  }

  function animateChart() {
    var bars = $$("#weekBars .bar");
    if (!bars.length || !motionOK()) return;
    bars.forEach(function (b, i) {
      b.style.transformOrigin = "bottom";
      springAnim(b, [{ transform: "scaleY(0.08)" }, { transform: "none" }],
        { duration: 640, zeta: 0.75, delay: i * 40 });
    });
  }

  /* ---------- component behaviour (v1 logic, re-mounted, all guarded) ---------- */
  function initComponents() {
    document.addEventListener("click", function (e) {
      var toastBtn = e.target.closest("[data-toast]");
      if (toastBtn) toast(toastBtn.dataset.toast, "success");
      var kindBtn = e.target.closest("[data-toast-kind]");
      if (kindBtn) toast(TOAST_MSGS[kindBtn.dataset.toastKind] || "Notification.", kindBtn.dataset.toastKind);
      var modalBtn = e.target.closest("[data-modal-open]");
      if (modalBtn) openModal(document.getElementById(modalBtn.dataset.modalOpen), modalBtn);
      if (e.target.closest("[data-modal-close]")) closeModal();
      var switchEl = e.target.closest("[role='switch']");
      if (switchEl) {
        var onSwitch = switchEl.getAttribute("aria-checked") !== "true";
        switchEl.setAttribute("aria-checked", String(onSwitch));
        var word = switchEl.parentElement
          && $("[data-switch-word]", switchEl.parentElement);
        if (word) { word.textContent = onSwitch ? "On" : "Off"; tickEl(word); }
        var label = switchEl.dataset.switchLabel || switchEl.getAttribute("aria-label") || "Setting";
        toast(label + " turned " + (onSwitch ? "on" : "off") + ".", "info");
      }
    });
    $$(".modal-backdrop, [data-modal-backdrop]").forEach(function (backdrop) {
      backdrop.addEventListener("click", function (e) { if (e.target === backdrop) closeModal(); });
    });
    on(document.getElementById("dangerBtn"), "click", function () {
      openModal(document.getElementById("modalBackdrop"), this);
    });
    on(document.getElementById("openModal"), "click", function () {
      openModal(document.getElementById("modalBackdrop"), this);
    });
    on(document.getElementById("modalCancel"), "click", closeModal);
    on(document.getElementById("modalConfirm"), "click", function () {
      closeModal();
      toast("Studio B deleted in this demo. Nothing real was harmed.", "warning");
    });

    var ddToggle = document.getElementById("ddToggle");
    /* layout may mount Actions break-it generically (data-break-toggle);
       only bind the bespoke swap when it has not */
    if (ddToggle && ddToggle.hasAttribute("data-break-toggle")) ddToggle = null;
    on(ddToggle, "click", function () {
      var demo = document.getElementById("ddDemo");
      var broken = !demo || demo.dataset.broken !== "true";
      if (demo) demo.dataset.broken = String(broken);
      ddToggle.setAttribute("aria-pressed", String(broken));
      ddToggle.textContent = broken ? "Fix it" : "Break it";
      var title = document.getElementById("ddTitle");
      if (title) title.textContent = broken
        ? "Don't: three filled buttons, none of them named for its object."
        : "Do: one primary action, named for its object.";
      var row = document.getElementById("ddRow");
      var beforeH = row ? row.getBoundingClientRect().height : 0;
      if (row) row.innerHTML = broken
        ? '<button class="btn btn-primary" type="button">Submit</button><button class="btn btn-primary" type="button">OK</button><button class="btn btn-primary" type="button">Yes</button>'
        : '<button class="btn btn-primary" type="button" data-toast="Invoice 1042 paid. Receipt emailed.">Pay invoice 1042</button><button class="btn btn-secondary" type="button" data-toast="Invoice PDF downloaded.">Download PDF</button>';
      if (row && motionOK()) {
        $$("button", row).forEach(function (b, i) {
          springAnim(b, [{ opacity: 0, transform: "translateY(8px) scale(0.98)" },
                         { opacity: 1, transform: "none" }],
            { duration: 460, zeta: 0.6, delay: i * 45 });
        });
      }
    });

    var loadingBtn = document.getElementById("loadingBtn");
    on(loadingBtn, "click", function () {
      if (loadingBtn.disabled) return;
      var original = loadingBtn.textContent;
      loadingBtn.disabled = true;
      loadingBtn.dataset.loading = "true";
      loadingBtn.innerHTML = '<span class="spinner" aria-hidden="true"></span> Sending';
      setTimeout(function () {
        loadingBtn.disabled = false;
        delete loadingBtn.dataset.loading;
        loadingBtn.textContent = original;
        toast("Invoice sent to jordan@example.com.", "success");
      }, state.motion === "off" ? 300 : 1100);
    });

    /* booking form: GOV.UK pattern — summary at top, focus moved to it,
       same words inline, values never cleared */
    var form = document.getElementById("bookingForm");
    if (form) {
      var dateD = document.getElementById("f-date-d");
      var dateM = document.getElementById("f-date-m");
      var dateY = document.getElementById("f-date-y");
      var dateHidden = document.getElementById("f-date");
      function syncDate() {
        if (!dateHidden) return "";
        if (dateD && dateM && dateY) {
          dateHidden.value = core.parseDateDMY(dateD.value, dateM.value, dateY.value) || "";
        }
        return dateHidden.value;
      }
      [dateD, dateM, dateY].forEach(function (input, i) {
        if (!input) return;
        input.addEventListener("input", function () {
          input.value = input.value.replace(/\D/g, "").slice(0, i === 2 ? 4 : 2);
          syncDate();
          setError("f-date", "");
          var max = i === 2 ? 4 : 2;
          if (input.value.length === max && i < 2) {
            var next = [dateD, dateM, dateY][i + 1];
            if (next) next.focus();
          }
        });
        input.addEventListener("keydown", function (e) {
          if (e.key === "Backspace" && !input.value && i > 0) {
            var prev = [dateD, dateM, dateY][i - 1];
            if (prev) prev.focus();
          }
        });
      });
      var setError = function (id, msg) {
        var input = document.getElementById(id);
        var err = document.getElementById("e-" + id.slice(2));
        if (err) { err.textContent = msg || ""; err.hidden = !msg; }
        if (input) input.setAttribute("aria-invalid", msg ? "true" : "false");
        if (id === "f-date") [dateD, dateM, dateY].forEach(function (d) {
          if (d) d.setAttribute("aria-invalid", msg ? "true" : "false");
        });
      };
      var FIELD_ORDER = ["f-name", "f-email", "f-room", "f-date", "f-terms"];
      function focusField(id) {
        var el = id === "f-date" ? (dateD || document.getElementById(id))
          : document.getElementById(id);
        if (el) { el.focus({ preventScroll: false }); }
      }
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var today = new Date();
        today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
        var datePartial = !!(dateD && (dateD.value || dateM.value || dateY.value) && !syncDate());
        var values = { name: form.querySelector("#f-name").value,
          email: form.querySelector("#f-email").value, room: form.querySelector("#f-room").value,
          date: syncDate(), datePartial: datePartial,
          terms: form.querySelector("#f-terms").checked,
          today: today.toISOString().slice(0, 10) };
        var errors = core.validateBooking(values);
        FIELD_ORDER.forEach(function (id) { setError(id, errors[id.slice(2)] || ""); });
        var status = document.getElementById("formStatus");
        var summary = document.getElementById("formErrorSummary");
        var bad = FIELD_ORDER.filter(function (id) { return errors[id.slice(2)]; });
        if (bad.length) {
          if (status) status.textContent = "";
          if (summary) {
            summary.hidden = false;
            summary.innerHTML = "<h3>There is a problem</h3><ul>" + bad.map(function (id) {
              return '<li><a href="#' + id + '" data-error-link="' + id + '">'
                + esc(errors[id.slice(2)]) + "</a></li>";
            }).join("") + "</ul>";
            springAnim(summary, [{ opacity: 0, transform: "translateY(-6px)" },
                                 { opacity: 1, transform: "none" }],
              { duration: 420, zeta: 0.7 });
            summary.focus({ preventScroll: false });
          } else focusField(bad[0]);
        } else {
          if (summary) { summary.hidden = true; summary.innerHTML = ""; }
          var pretty = values.date.split("-").reverse().join("/");
          if (status) {
            status.textContent = "Request sent: " + values.room + " on " + pretty + " for "
              + values.name.trim() + ". A confirmation is on its way to " + values.email + ".";
            status.className = "form-status ok";
          }
          toast("Booking request sent for " + pretty + ".", "success");
        }
      });
      form.addEventListener("click", function (e) {
        var link = e.target.closest("[data-error-link]");
        if (!link) return;
        e.preventDefault(); /* no hash jump; focus is the navigation */
        focusField(link.dataset.errorLink);
      });
      FIELD_ORDER.forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.addEventListener("input", function () { setError(id, ""); });
        if (el) el.addEventListener("change", function () { setError(id, ""); });
      });
      on(document.getElementById("formReset"), "click", function () {
        setTimeout(function () {
          FIELD_ORDER.forEach(function (id) { setError(id, ""); });
          var summary = document.getElementById("formErrorSummary");
          if (summary) { summary.hidden = true; summary.innerHTML = ""; }
          var status = document.getElementById("formStatus");
          if (status) status.textContent = "";
          var count = document.getElementById("notesCount");
          if (count) count.textContent = "0";
          syncDate();
        }, 0);
      });
    }
    var notes = document.getElementById("f-notes");
    on(notes, "input", function () {
      var count = document.getElementById("notesCount");
      if (count) count.textContent = notes.value.length;
    });

    /* password */
    var pass = document.getElementById("f-pass");
    on(pass, "input", function () {
      var labels = ["not set", "weak", "fair", "good", "strong"];
      var s = core.passwordScore(pass.value);
      var meter = document.getElementById("passMeter");
      if (meter) {
        meter.style.width = (s * 25) + "%";
        meter.style.background = s <= 1 ? "var(--danger)" : s === 2 ? "var(--warning)" : "var(--success)";
        meter.dataset.score = String(s);
        springAnim(meter.parentElement, [{ transform: "scaleY(1.6)" }, { transform: "none" }],
          { duration: 380, zeta: 0.5 });
      }
      var hint = document.getElementById("passHint");
      if (hint) hint.textContent = "Strength: " + labels[s]
        + (pass.value && pass.value.length < 10 ? ". Use at least 10 characters." : "");
    });
    on(document.getElementById("passToggle"), "click", function () {
      if (!pass) return;
      var show = pass.type === "password";
      pass.type = show ? "text" : "password";
      this.textContent = show ? "Hide" : "Show";
      this.setAttribute("aria-pressed", String(show));
    });

    var guests = document.getElementById("f-guests");
    on(guests, "input", function () {
      var out = document.getElementById("guestsOut");
      if (out && out.textContent !== guests.value) {
        out.textContent = guests.value;
        tickEl(out);
      }
    });
    var search = document.getElementById("f-search");
    on(search, "input", function () {
      var rooms = ["Studio A", "Studio B", "Hall"];
      var q = search.value.trim().toLowerCase();
      var hits = rooms.filter(function (r) { return r.toLowerCase().indexOf(q) !== -1; });
      var result = document.getElementById("searchResult");
      if (result) result.textContent = hits.length
        ? hits.length + (hits.length === 1 ? " room matches: " : " rooms match: ") + hits.join(", ") + "."
        : "No rooms match. Try studio or hall.";
    });

    /* stepper (generic + v1 chair ids) */
    $$("[data-stepper]").forEach(function (box) {
      var countEl = $("[data-stepper-count]", box);
      var n = parseInt(countEl && countEl.textContent, 10) || 0;
      var min = parseInt(box.dataset.stepperMin || "0", 10);
      var max = parseInt(box.dataset.stepperMax || "20", 10);
      function setN(v) { n = Math.max(min, Math.min(max, v));
        if (countEl && countEl.textContent !== String(n)) { countEl.textContent = n; tickEl(countEl); } }
      on($("[data-stepper-minus]", box), "click", function () { setN(n - 1); });
      on($("[data-stepper-plus]", box), "click", function () { setN(n + 1); });
    });
    var chairs = 2;
    function setChairs(n) {
      chairs = Math.max(0, Math.min(20, n));
      var el = document.getElementById("chairCount");
      if (el && el.textContent !== String(chairs)) { el.textContent = chairs; tickEl(el); }
    }
    on(document.getElementById("chairMinus"), "click", function () { setChairs(chairs - 1); });
    on(document.getElementById("chairPlus"), "click", function () { setChairs(chairs + 1); });

    /* week chart: values on the bars, springs on entry */
    var weekBars = document.getElementById("weekBars");
    if (weekBars) {
      if (!weekBars.children.length) {
        var week = [["Mon", 6], ["Tue", 9], ["Wed", 7], ["Thu", 12], ["Fri", 10], ["Sat", 14], ["Sun", 4]];
        var maxBar = 14;
        weekBars.innerHTML = week.map(function (d) {
          return '<div class="bar-col"><span class="bar-value" aria-hidden="true">' + d[1] + "</span>"
            + '<button type="button" class="bar" style="height:'
            + Math.round(d[1] / maxBar * 100) + '%" data-day="' + d[0] + '" data-count="' + d[1]
            + '" aria-pressed="false" aria-label="' + d[0] + ": " + d[1] + ' bookings"></button>'
            + '<span class="bar-day">' + d[0] + "</span></div>";
        }).join("");
      }
      weekBars.addEventListener("click", function (e) {
        var b = e.target.closest(".bar");
        if (!b) return;
        $$(".bar", weekBars).forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        b.setAttribute("aria-pressed", "true");
        springAnim(b, [{ transform: "scaleY(0.96)" }, { transform: "none" }],
          { duration: 420, zeta: 0.5 });
        var readout = document.getElementById("barReadout");
        if (readout) readout.textContent = b.dataset.day + ": " + b.dataset.count + " bookings (sample data).";
      });
    }
    var occ = 72;
    on(document.getElementById("occSim"), "click", function () {
      var from = occ;
      occ = occ >= 100 ? 58 : Math.min(100, occ + 7);
      var num = document.getElementById("occNum");
      if (num) {
        if (motionOK()) {
          var t0 = performance.now();
          (function step(now) {
            var k = Math.min(1, (now - t0) / 520);
            var eased = 1 - Math.pow(1 - k, 3);
            num.textContent = Math.round(from + (occ - from) * eased);
            if (k < 1) requestAnimationFrame(step);
          })(t0);
        } else num.textContent = occ;
      }
      var bar = document.getElementById("occBar");
      if (bar) {
        bar.setAttribute("aria-valuenow", occ);
        var fill = bar.querySelector("span");
        if (fill) fill.style.width = occ + "%"; /* CSS spring-soft settles it */
      }
      toast(occ >= 100 ? "Fully booked. The next request joins the waitlist."
        : "Booking added. Occupancy is now " + occ + "%.", "info");
    });

    /* bookings table: sortable, filterable, real empty state; cells carry
       data-label so layout CSS can stack records on mobile */
    var tbody = document.getElementById("bookingBody") || $("[data-booking-body]");
    if (tbody) {
      var bookings = [
        { guest: "Jordan Ellis", room: "Studio A", date: "2027-01-05", total: 56, status: "Confirmed" },
        { guest: "Sam Whitaker", room: "Hall", date: "2027-01-09", total: 240, status: "Confirmed" },
        { guest: "Priya Nair", room: "Studio B", date: "2027-01-06", total: 90, status: "Pending" },
        { guest: "Alex Morgan", room: "Studio A", date: "2027-01-12", total: 28, status: "Cancelled" },
        { guest: "Riley Chen", room: "Studio B", date: "2027-01-08", total: 112, status: "Confirmed" },
        { guest: "Noor Haddad", room: "Hall", date: "2027-01-15", total: 180, status: "Pending" }
      ];
      var sortKey = "date", sortDir = 1;
      function badgeFor(status) {
        var cls = status === "Confirmed" ? "badge-ok" : status === "Pending" ? "badge-warn" : "badge-bad";
        return '<span class="badge ' + cls + '">' + status + "</span>";
      }
      function renderTable() {
        var oldRows = $$("tr", tbody);
        var before = flipCapture(oldRows, function (r) {
          var c = r.querySelector("[data-label='Guest']");
          return c ? c.textContent : "";
        });
        var filterEl = document.getElementById("statusFilter");
        var filter = filterEl ? filterEl.value : "all";
        var rows = core.sortRows(bookings.filter(function (b) {
          return filter === "all" || b.status === filter;
        }), sortKey, sortDir);
        tbody.innerHTML = rows.map(function (b) {
          return '<tr><td data-label="Guest">' + esc(b.guest) + '</td><td data-label="Room">' + esc(b.room)
            + '</td><td data-label="Date">' + b.date + '</td><td data-label="Total" class="num">$' + b.total
            + '</td><td data-label="Status">' + badgeFor(b.status) + "</td></tr>";
        }).join("");
        var empty = document.getElementById("tableEmpty");
        if (empty) empty.hidden = rows.length > 0;
        var table = document.getElementById("bookingTable");
        if (table) table.hidden = rows.length === 0;
        var count = document.getElementById("rowCount");
        if (count) count.textContent = rows.length + (rows.length === 1 ? " booking shown." : " bookings shown.");
        $$("[data-sort]").forEach(function (btn) {
          var active = btn.dataset.sort === sortKey;
          btn.dataset.sortDir = active ? (sortDir === 1 ? "asc" : "desc") : "";
          btn.setAttribute("aria-label", "Sort by " + btn.dataset.sort
            + (active ? (sortDir === 1 ? ", ascending" : ", descending") : ""));
          var th = btn.closest("th");
          if (th) th.setAttribute("aria-sort",
            active ? (sortDir === 1 ? "ascending" : "descending") : "none");
        });
        flipPlay($$("tr", tbody), function (r) {
          var c = r.querySelector("[data-label='Guest']");
          return c ? c.textContent : "";
        }, before);
      }
      on(document.getElementById("statusFilter"), "change", renderTable);
      on(document.getElementById("clearFilter"), "click", function () {
        var filterEl = document.getElementById("statusFilter");
        if (filterEl) filterEl.value = "all";
        renderTable();
      });
      $$("[data-sort]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          if (sortKey === btn.dataset.sort) sortDir = -sortDir;
          else { sortKey = btn.dataset.sort; sortDir = 1; }
          renderTable();
        });
      });
      renderTable();
    }

    /* inbox empty state + skeleton */
    var inbox = document.getElementById("inboxDemo");
    if (inbox) {
      var inboxOriginal = inbox.innerHTML;
      (function wireInbox() {
        var b = document.getElementById("inboxClear");
        if (!b) return;
        b.addEventListener("click", function () {
          inbox.innerHTML = '<div class="empty"><p class="card-title">Inbox zero</p>'
            + '<p class="muted">No unread messages. New ones will land here.</p>'
            + '<button class="btn btn-ghost btn-sm" type="button" id="inboxRestore">Bring the messages back</button></div>';
          document.getElementById("inboxRestore").addEventListener("click", function () {
            inbox.innerHTML = inboxOriginal;
            wireInbox();
          });
          toast("All messages marked read.", "success");
        });
      })();
    }
    (function wireSkeleton() {
      var b = document.getElementById("skeletonBtn");
      if (!b || b.dataset.wired) return;
      b.dataset.wired = "1";
      b.addEventListener("click", function () {
        var box = document.getElementById("skeletonDemo");
        if (!box) return;
        box.innerHTML = '<div class="skeleton" aria-label="Loading bookings"><span></span><span></span><span></span></div>';
        setTimeout(function () {
          box.innerHTML = '<p class="muted">3 bookings loaded: pottery class, choir practice, board meeting.</p>'
            + '<button class="btn btn-secondary btn-sm" type="button" id="skeletonBtn">Reload list</button>';
          wireSkeleton();
        }, state.motion === "off" ? 300 : 1100);
      });
    })();

    on(document.getElementById("focusDemo"), "click", function () {
      var target = document.getElementById("focusTarget");
      if (target) target.focus();
    });
    on($("[data-focus-demo]"), "click", function () {
      var target = $("[data-focus-target]");
      if (target) target.focus();
    });
    on(document.getElementById("remeasure"), "click", measureTargets);
    on($("[data-remeasure]"), "click", measureTargets);
  }

  /* ---------- instrument wiring (delegated; survives layout re-renders) ---------- */
  function activeExport() {
    var drawer = drawerEl();
    var formats = ["css", "dtcg", "json", "yaml"];
    for (var i = 0; i < formats.length; i++) {
      var el = $('[data-export="' + formats[i] + '"]', drawer || document);
      if (el && el.offsetParent !== null) {
        return { format: formats[i], text: exportText(formats[i]),
          name: formats[i] === "dtcg" ? "marlowe-tokens.dtcg.json"
            : "marlowe-tokens." + formats[i] };
      }
    }
    return { format: "css", text: exportText("css"), name: "marlowe-tokens.css" };
  }
  function initInstrument() {
    document.addEventListener("input", function (e) {
      var el = e.target;
      if (!el.matches) return;
      if (el.matches("[data-token-input]")) setToken(el.dataset.tokenInput, el.value);
      else if (el.matches("input[type='color'][data-token]")) setToken(el.dataset.token, el.value);
      else if (el.matches("[data-token-hex], [data-hex-for]")) {
        /* live only on a complete 6-digit hex; partial typing is not an edit */
        var raw = el.value.trim().replace(/^#/, "");
        if (/^[0-9a-fA-F]{6}$/.test(raw)) {
          el.removeAttribute("aria-invalid");
          setToken(el.dataset.tokenHex || el.dataset.hexFor, "#" + raw);
        }
      } else if (el.matches("[data-number-for]")) {
        var numKey = { radiusRange: "radius", spaceRange: "space", ratioRange: "ratio" }[el.dataset.numberFor];
        if (numKey && el.value !== "" && isFinite(Number(el.value))) {
          setGeometry(numKey, Number(el.value));
        }
      } else if (el.matches("[data-geometry]") && el.type === "range") {
        setGeometry(el.dataset.geometry, Number(el.value));
        tickGeometryReadout(el.dataset.geometry);
      } else if (el.id === "radiusRange") setGeometry("radius", Number(el.value));
      else if (el.id === "spaceRange") setGeometry("space", Number(el.value));
      else if (el.id === "ratioRange") setGeometry("ratio", Number(el.value));
    });
    document.addEventListener("change", function (e) {
      var el = e.target;
      if (!el.matches || !el.matches("[data-token-hex], [data-hex-for]")) return;
      var key = el.dataset.tokenHex || el.dataset.hexFor;
      var norm = core.normalizeHex(el.value);
      if (!norm) {
        el.value = tokens()[key];
        el.setAttribute("aria-invalid", "true");
        setStatusMessage(key + ": not a hex colour — kept " + tokens()[key]);
        return;
      }
      el.removeAttribute("aria-invalid");
      el.value = norm;
      setToken(key, norm);
    });
    document.addEventListener("keydown", function (e) {
      if (e.target.matches && e.target.matches("[data-token-hex], [data-hex-for]") && e.key === "Enter") {
        e.preventDefault();
        e.target.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });

    document.addEventListener("click", function (e) {
      var el;
      /* conditions disclosure: outside click closes, then the click
         still does its own job below */
      var condPanel = $("[data-conditions-panel]");
      if (condPanel && !condPanel.hidden
          && !e.target.closest(".conditions-wrap, [data-conditions-panel]")) {
        condPanel.hidden = true;
        var condTgl = $("[data-conditions-toggle]");
        if (condTgl) condTgl.setAttribute("aria-expanded", "false");
      }
      if (e.target.closest("[data-undo]")) { undo(); return; }
      if ((el = e.target.closest("[data-conditions-toggle]"))) {
        var panel = $("[data-conditions-panel]");
        if (panel) {
          panel.hidden = !panel.hidden;
          el.setAttribute("aria-expanded", String(!panel.hidden));
          if (!panel.hidden) {
            var firstCond = $("button", panel);
            if (firstCond) firstCond.focus();
          }
        }
        return;
      }
      if (e.target.closest("#modeToggle, [data-mode-toggle]")) {
        setCondition("mode", state.mode === "dark" ? "light" : "dark");
        return;
      }
      if ((el = e.target.closest("[data-vision-btn]"))) { setVision(el.dataset.visionBtn); return; }
      if ((el = e.target.closest("[data-token-reset]"))) { resetToken(el.dataset.tokenReset); return; }
      if ((el = e.target.closest("[data-reset-token]"))) { resetToken(el.dataset.resetToken); return; }
      if (e.target.closest("#tokenSheetHandle")) {
        setRailOpen(document.documentElement.dataset.railOpen !== "true", e.target.closest("#tokenSheetHandle"));
        return;
      }
      if (e.target.id === "drawerScrim") { setDrawerOpen(false); return; }
      if (e.target.closest("[data-reset-all], #resetTokens")) {
        resetAll();
        toast("Tokens reset to the Marlowe " + state.mode + " defaults.", "success");
        return;
      }
      if ((el = e.target.closest("[data-accent]"))) {
        setToken("primary", el.dataset.accent, { forceHistory: true });
        toast("Primary set to " + el.dataset.accent + ". Contrast verdicts updated.", "info");
        return;
      }
      if ((el = e.target.closest("[data-mode-btn]"))) { setCondition("mode", el.dataset.modeBtn); return; }
      if ((el = e.target.closest("[data-density-btn]"))) { setCondition("density", el.dataset.densityBtn); return; }
      if ((el = e.target.closest("[data-motion-btn]"))) { setCondition("motion", el.dataset.motionBtn); return; }
      if ((el = e.target.closest("[data-status-contrast]"))) {
        var judgedNow = core.judgedPairs(core.evaluatePairs(effTokens()));
        var failing = judgedNow.filter(function (p) { return !p.pass; });
        if (failing.length) jumpToToken(failing[0].fg);
        else setStatusMessage("All " + judgedNow.length + " judged pairs pass AA.");
        return;
      }
      if ((el = e.target.closest("[data-nudge]"))) {
        var pair = core.PAIRS.filter(function (p) { return p.id === el.dataset.nudge; })[0];
        if (!pair) return;
        var live = core.evaluatePairs(effTokens()).filter(function (p) { return p.id === pair.id; })[0];
        var result = core.nudgeToAA(live.fgHex, live.bgHex, pair.target);
        proposals[pair.id] = result.ok
          ? { from: live.fgHex, to: result.hex, ratio: result.ratio,
              apca: result.apca, fromApca: result.fromApca }
          : { error: result.reason };
        var report = document.getElementById("nudgeReport");
        if (report) report.textContent = result.ok
          ? "Proposed: " + pair.fg + " " + live.fgHex + " → " + result.hex
            + " (" + result.ratio.toFixed(2) + " : 1, Lc " + Math.round(result.fromApca)
            + " → " + Math.round(result.apca) + "). OKLCH lightness only; hue and chroma locked."
          : result.reason;
        apply();
        var accept = $('[data-nudge-accept="' + pair.id + '"]');
        if (accept) accept.focus();
        return;
      }
      if ((el = e.target.closest("[data-nudge-accept]"))) {
        var pairA = core.PAIRS.filter(function (p) { return p.id === el.dataset.nudgeAccept; })[0];
        var prop = proposals[pairA.id];
        if (pairA && prop && prop.to) {
          var from = prop.from, to = prop.to, ratio = prop.ratio;
          var editKey = core.DERIVED.indexOf(pairA.fg) !== -1 ? "primary" : pairA.fg;
          delete proposals[pairA.id];
          pushHistory(null);
          animateTokenTo(editKey, to, function () {
            var reportA = document.getElementById("nudgeReport");
            if (reportA) reportA.textContent = pairA.fg + " " + from + " → " + to
              + " · " + ratio.toFixed(2) + " : 1. AA restored; hue untouched, lightness only.";
            toast(pairA.fg + " " + from + " → " + to + " · " + ratio.toFixed(2) + ":1, AA restored.", "success");
          });
        }
        return;
      }
      if ((el = e.target.closest("[data-nudge-cancel]"))) {
        delete proposals[el.dataset.nudgeCancel];
        var reportC = document.getElementById("nudgeReport");
        if (reportC) reportC.textContent = "Nudge cancelled. The pair still fails; the rail is right there.";
        apply();
        return;
      }
      /* scoped: <html data-export-open> is state, not an opener */
      if ((el = e.target.closest("button[data-export-open], a[data-export-open]"))) { setDrawerOpen(true, el); return; }
      if (e.target.closest("[data-export-close]")) { setDrawerOpen(false); return; }
      if (e.target.closest("[data-copy-export], #copyExport")) {
        tickButton(e.target.closest("[data-copy-export], #copyExport"), "Copied ✓");
        copyText(activeExport().text, "Export copied to the clipboard.");
        return;
      }
      if (e.target.closest("[data-copy-config]")) {
        tickButton(e.target.closest("[data-copy-config]"), "Link copied ✓");
        copyText(configUrl(), "Configuration link copied. It carries every decision.");
        return;
      }
      if (e.target.closest("[data-download-export], #downloadExport")) {
        var ex = activeExport();
        var a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([ex.text], { type: "text/plain" }));
        a.download = ex.name;
        a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 500);
        toast("Downloaded " + ex.name + ".", "success");
        return;
      }
      if ((el = e.target.closest("[data-token-sheet-open]"))) {
        setRailOpen(document.documentElement.dataset.railOpen !== "true", el);
        return;
      }
      if (e.target.closest("[data-token-sheet-close]")) { setRailOpen(false); return; }
      if (e.target.closest("[data-inspect-toggle]")) { setInspecting(!inspecting); return; }
      if ((el = e.target.closest("[data-inspect-jump]"))) { jumpToToken(el.dataset.inspectJump); return; }
    });

    /* inspect clicks are captured before component behaviour fires */
    document.addEventListener("click", function (e) {
      if (!inspecting) return;
      var st = stage();
      if (!st || !st.contains(e.target)) return;
      if (e.target.closest("[data-inspect-panel]")) return;
      e.preventDefault();
      e.stopPropagation();
      inspect(e.target);
    }, true);

    document.addEventListener("keydown", function (e) {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z") {
        /* token hex fields commit live, so their undo is the token
           history — native text-undo there would re-set the token and
           corrupt the stack. Form text fields keep native undo. */
        if (e.target.matches && e.target.matches("[data-token-hex], [data-hex-for]")) {
          e.preventDefault();
          e.target.blur();
          undo();
          return;
        }
        if (e.target.matches && e.target.matches("input[type='text'], input:not([type]), textarea")) return;
        e.preventDefault();
        undo();
        return;
      }
      if (e.key === "Escape") {
        if (modalEl) { closeModal(); return; }
        var drawer = drawerEl();
        if (drawer && !drawer.hidden) { setDrawerOpen(false); return; }
        var panel = $("[data-conditions-panel]:not([hidden])");
        if (panel) {
          panel.hidden = true;
          var tgl = $("[data-conditions-toggle]");
          if (tgl) { tgl.setAttribute("aria-expanded", "false"); tgl.focus(); }
          return;
        }
        var shortcuts = document.getElementById("shortcutsOverlay");
        if (shortcuts && !shortcuts.hidden) { shortcuts.hidden = true; return; }
        if (inspecting) { setInspecting(false); return; }
        if (document.documentElement.dataset.railOpen === "true") { setRailOpen(false); return; }
      }
      if (e.key === "Tab") {
        if (modalEl) trapTab(modalEl, e);
        else {
          var d = drawerEl();
          if (d && !d.hidden) trapTab(d, e);
          else if (document.documentElement.dataset.railOpen === "true"
                   && matchMedia("(max-width: 860px)").matches) {
            var rail = railEl();
            if (rail) trapTab(rail, e);
          }
        }
      }
      /* operator shortcuts: 1-6 sheets, [ density, ] mode, ? list */
      var typing = e.target.matches &&
        e.target.matches("input, textarea, select, [contenteditable]");
      if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        var idx = ["1", "2", "3", "4", "5", "6"].indexOf(e.key);
        if (idx !== -1 && sheets[idx]) { goToSheet(sheets[idx], false); return; }
        if (e.key === "[") {
          setCondition("density", state.density === "compact" ? "comfortable" : "compact");
          setStatusMessage("Density: " + state.density + ".");
          return;
        }
        if (e.key === "]") {
          setCondition("mode", state.mode === "dark" ? "light" : "dark");
          setStatusMessage("Specimen: " + state.mode + ".");
          return;
        }
        if (e.key === "?") { toggleShortcuts(); return; }
      }
    });

    /* Inspector is always on: selecting a specimen never blocks using it. */
    document.addEventListener("click", function (e) {
      if (inspecting) return;
      var copyEl = e.target.closest("[data-token-value], [data-copy-token]");
      var copyBlock = e.target.closest(".field-block, .semantic-block");
      if (!copyEl && copyBlock) copyEl = $("[data-token-value]", copyBlock);
      if (copyEl && !e.target.closest("button, a, input, select, textarea")) {
        copyTokenValue(copyEl);
        if (copyBlock) {
          copyBlock.classList.add("is-copied");
          setTimeout(function () { copyBlock.classList.remove("is-copied"); }, 1400);
        }
      }
      var st = stage();
      if (!st || !st.contains(e.target)) return;
      var holder = e.target.closest("[data-tokens]");
      if (holder) inspect(holder);
    });
    document.addEventListener("keydown", function (e) {
      if ((e.key === "Enter" || e.key === " ") && e.target.matches
          && e.target.matches("[data-token-value].b-copyable")) {
        e.preventDefault();
        copyTokenValue(e.target);
      }
    });
    var tokenForm = document.getElementById("tokenForm");
    if (tokenForm) tokenForm.addEventListener("submit", function (e) { e.preventDefault(); });

    var resizeTimer = null;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(measureTargets, 140);
    });
  }

  /* ---------- custom detent sliders (native range, drawn + tactile) ----------
     The native input stays for keyboard/SR; CSS draws track, ticks and
     thumb. JS adds fill, shift=×5, value announcements and the Guests
     bubble. Detents are the step values themselves — snap is native. */
  function sliderFill(input) {
    var min = Number(input.min || 0), max = Number(input.max || 100);
    var pct = max > min ? (Number(input.value) - min) / (max - min) * 100 : 0;
    input.style.setProperty("--fill", pct + "%");
    var bubble = input.parentElement && $(".b-bubble", input.parentElement);
    if (bubble) {
      bubble.style.left = pct + "%";
      bubble.textContent = input.value;
    }
    return pct;
  }
  function syncSliderFills() {
    $$("input[type='range']").forEach(function (input) { sliderFill(input); });
  }
  var tickTimers = {};
  function tickGeometryReadout(key) {
    if (tickTimers[key]) return;
    tickTimers[key] = setTimeout(function () { delete tickTimers[key]; }, 160);
    var id = { radius: "radiusNum", space: "spaceNum", ratio: "ratioNum" }[key];
    var el = id && document.getElementById(id);
    if (el) tickEl(el);
  }
  function enhanceSliders() {
    $$("input[type='range']").forEach(function (input) {
      if (input.dataset.enhanced) return;
      input.dataset.enhanced = "true";
      input.classList.add("b-range");
      var min = Number(input.min || 0), max = Number(input.max || 100);
      var step = Number(input.step || 1);
      var ticks = Math.min(60, Math.max(2, Math.round((max - min) / step)));
      input.style.setProperty("--ticks", ticks);
      function announce() {
        var label = input.getAttribute("aria-label")
          || (input.id && ($('label[for="' + input.id + '"]') || {}).textContent) || "Value";
        input.setAttribute("aria-valuetext",
          String(label).trim().replace(/\s+/g, " ") + ": " + input.value);
        sliderFill(input);
      }
      input.addEventListener("input", announce);
      input.addEventListener("keydown", function (e) {
        if (!e.shiftKey) return;
        var dir = (e.key === "ArrowRight" || e.key === "ArrowUp") ? 1
          : (e.key === "ArrowLeft" || e.key === "ArrowDown") ? -1 : 0;
        if (!dir) return;
        e.preventDefault();
        input.value = Math.max(min, Math.min(max, Number(input.value) + dir * step * 5));
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      announce();
    });
    /* Guests gets a value bubble riding the thumb */
    var guests = document.getElementById("f-guests");
    if (guests && !guests.parentElement.classList.contains("b-range-wrap")) {
      var wrap = document.createElement("span");
      wrap.className = "b-range-wrap";
      guests.parentElement.insertBefore(wrap, guests);
      wrap.appendChild(guests);
      var bubble = document.createElement("span");
      bubble.className = "b-bubble";
      bubble.setAttribute("aria-hidden", "true");
      bubble.textContent = guests.value;
      wrap.appendChild(bubble);
      ["pointerdown", "focus"].forEach(function (ev) {
        guests.addEventListener(ev, function () { wrap.classList.add("is-active"); sliderFill(guests); });
      });
      ["pointerup", "blur"].forEach(function (ev) {
        guests.addEventListener(ev, function () { wrap.classList.remove("is-active"); });
      });
      sliderFill(guests);
    }
  }

  /* ---------- OKLCH channel expansion per token row ---------- */
  function buildOklchPanels() {
    $$("[data-token-row]").forEach(function (row) {
      var key = row.dataset.tokenRow;
      if (!key || row.dataset.oklchBuilt) return;
      row.dataset.oklchBuilt = "true";
      var label = $(".token-name", row) || $("label", row) || row;
      var toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "b-oklch-toggle";
      toggle.textContent = "oklch";
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "OKLCH channels for " + key);
      label.appendChild(toggle);
      var panel = document.createElement("div");
      panel.className = "b-oklch-panel";
      panel.hidden = true;
      panel.dataset.oklchPanel = key;
      panel.innerHTML = '<div class="b-oklch-readout"><span data-oklch-format></span></div>' 
        + [["l", "L", 0, 100, 0.5, "%"], ["c", "C", 0, 0.2, 0.002, ""],
           ["h", "H", 0, 360, 1, "°"]].map(function (ch) {
          return '<div class="b-oklch-row"><label for="oklch-' + key + "-" + ch[0] + '">'
            + ch[1] + '</label><input type="range" id="oklch-' + key + "-" + ch[0]
            + '" min="' + ch[2] + '" max="' + ch[3] + '" step="' + ch[4]
            + '" data-oklch-key="' + key + '" data-oklch-channel="' + ch[0]
            + '" aria-label="' + key + " OKLCH " + ch[1] + '">'
            + '<output data-oklch-out="' + ch[0] + '"></output></div>';
        }).join("");
      row.parentElement.insertBefore(panel, row.nextSibling);
      toggle.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        panel.hidden = !panel.hidden;
        toggle.setAttribute("aria-expanded", String(!panel.hidden));
        if (!panel.hidden) {
          syncOklchPanels(effTokens());
          springAnim(panel, [{ opacity: 0, transform: "translateY(-4px)" },
                             { opacity: 1, transform: "none" }],
            { duration: 380, zeta: 0.7 });
        }
      });
    });
    document.addEventListener("input", function (e) {
      var input = e.target;
      if (!input.matches || !input.matches("[data-oklch-key]")) return;
      var key = input.dataset.oklchKey;
      var o = core.hexToOklch(effTokens()[key]);
      if (!o) return;
      var ch = input.dataset.oklchChannel, v = Number(input.value);
      if (ch === "l") o.l = v / 100;
      else if (ch === "c") o.c = v;
      else o.h = v;
      setToken(key, core.oklchToHex(o.l, o.c, o.h));
    });
  }
  function syncOklchPanels(t) {
    $$("[data-oklch-panel]").forEach(function (panel) {
      if (panel.hidden) return;
      var key = panel.dataset.oklchPanel;
      var o = core.hexToOklch(t[key]);
      if (!o) return;
      var fmtEl = $("[data-oklch-format]", panel);
      if (fmtEl) fmtEl.textContent = core.formatOklch(t[key]);
      $$("[data-oklch-key]", panel).forEach(function (input) {
        if (document.activeElement === input) return;
        var ch = input.dataset.oklchChannel;
        input.value = ch === "l" ? o.l * 100 : ch === "c" ? o.c : o.h;
        sliderFill(input);
      });
      $$("[data-oklch-out]", panel).forEach(function (out) {
        var ch = out.dataset.oklchOut;
        out.textContent = ch === "l" ? Math.round(o.l * 100) + "%"
          : ch === "c" ? o.c.toFixed(3) : Math.round(o.h) + "°";
      });
    });
  }
  function buildDerivedSwatches() {
    $$(".derived-rows p").forEach(function (row) {
      var value = $("[data-token-value]", row);
      if (!value || $(".b-derived-swatch", row)) return;
      var sw = document.createElement("i");
      sw.className = "b-derived-swatch";
      sw.setAttribute("data-derived-swatch", value.dataset.tokenValue);
      sw.setAttribute("aria-hidden", "true");
      row.insertBefore(sw, value);
    });
  }

  /* ---------- copy-on-click with in-place tick ---------- */
  function enhanceCopyTargets() {
    $$("[data-token-value]").forEach(function (el) {
      if (el.closest("button, a")) return;
      el.classList.add("b-copyable");
      if (!el.hasAttribute("tabindex")) el.tabIndex = 0;
      el.title = "Copy " + el.dataset.tokenValue;
      el.setAttribute("role", "button");
      el.setAttribute("aria-label", "Copy " + el.dataset.tokenValue + " value");
    });
  }
  function copyTokenValue(el) {
    var key = el.dataset.tokenValue || el.dataset.copyToken;
    var value = tokenDisplayValue(key);
    if (!value) return;
    var original = el.textContent;
    copyText(value, key + " " + value + " copied.", function (okCopy) {
      if (!okCopy) return;
      el.dataset.copying = "true";
      el.textContent = "✓ " + value;
      springAnim(el, [{ transform: "scale(1.12)" }, { transform: "none" }],
        { duration: 380, zeta: 0.5 });
      setTimeout(function () {
        delete el.dataset.copying;
        el.textContent = tokenDisplayValue(key) || original;
      }, 1100);
    });
  }
  function tickButton(btn, label) {
    if (!btn || btn.dataset.ticking) return;
    var original = btn.textContent;
    btn.dataset.ticking = "true";
    btn.textContent = label;
    springAnim(btn, [{ transform: "scale(0.96)" }, { transform: "none" }],
      { duration: 420, zeta: 0.5 });
    setTimeout(function () {
      delete btn.dataset.ticking;
      btn.textContent = original;
    }, 1400);
  }
  /* nudge accept: the token value ticks through OKLCH lightness to the fix */
  function animateTokenTo(key, targetHex, done) {
    var from = core.hexToOklch(tokens()[key]);
    var to = core.hexToOklch(targetHex);
    if (!motionOK() || !from || !to) {
      setToken(key, targetHex, { skipHistory: true });
      if (done) done();
      return;
    }
    var t0 = performance.now(), dur = 420;
    (function step(now) {
      var k = Math.min(1, (now - t0) / dur);
      var eased = 1 - Math.pow(1 - k, 3);
      var hex = core.oklchToHex(from.l + (to.l - from.l) * eased,
        from.c + (to.c - from.c) * eased, from.h);
      tokens()[key] = hex;
      apply();
      if (k < 1) requestAnimationFrame(step);
      else { setToken(key, targetHex, { skipHistory: true }); if (done) done(); }
    })(t0);
  }

  /* ---------- colour-vision simulation (stage only, words carry it) ---------- */
  function buildVisionFilters() {
    if (document.getElementById("b-vision-defs")) return;
    var matrices = {
      deuteranopia: "0.625 0.375 0 0 0  0.7 0.3 0 0 0  0 0.3 0.7 0 0  0 0 0 1 0",
      protanopia: "0.567 0.433 0 0 0  0.558 0.442 0 0 0  0 0.242 0.758 0 0  0 0 0 1 0"
    };
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.id = "b-vision-defs";
    svg.setAttribute("aria-hidden", "true");
    svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
    svg.innerHTML = Object.keys(matrices).map(function (k) {
      return '<filter id="b-vision-' + k + '"><feColorMatrix type="matrix" values="'
        + matrices[k] + '"/></filter>';
    }).join("") + '<filter id="b-vision-greyscale"><feColorMatrix type="saturate" values="0"/></filter>';
    document.body.appendChild(svg);
  }
  function setVision(kind) {
    state.vision = ["none", "deuteranopia", "protanopia", "greyscale"].indexOf(kind) !== -1
      ? kind : "none";
    buildVisionFilters();
    $$("section[data-sheet]").forEach(function (sheet) {
      sheet.style.filter = state.vision === "none" ? "" : "url(#b-vision-" + state.vision + ")";
    });
    $$("[data-vision-btn]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.visionBtn === state.vision));
    });
    setStatusMessage(state.vision === "none"
      ? "Full colour. Status words still carry the meaning."
      : "Simulating " + state.vision + " on the stage. Status is colour plus words, so it survives.");
  }

  /* ---------- crosshair: lagged guides + unit readout (desktop) ---------- */
  function initCrosshair() {
    var box = document.getElementById("crosshair");
    var st = stage();
    if (!box || !st) return;
    var v = $(".ch-v", box), h = $(".ch-h", box), readout = $("#crosshairReadout");
    var target = null, pos = null, raf = null;
    function frame() {
      if (!target) { raf = null; return; }
      pos.x += (target.x - pos.x) * 0.22; /* spring lag, ~120ms settle */
      pos.y += (target.y - pos.y) * 0.22;
      if (v) v.style.transform = "translateX(" + pos.x + "px)";
      if (h) h.style.transform = "translateY(" + pos.y + "px)";
      if (readout) {
        readout.style.transform = "translate(" + (pos.x + 14) + "px," + (pos.y + 14) + "px)";
        var u = state.space || 8;
        readout.textContent = "x " + ((target.x - target.cx) / u).toFixed(1)
          + "u · y " + ((target.y - target.cy) / u).toFixed(1) + "u";
      }
      if (Math.abs(target.x - pos.x) > 0.4 || Math.abs(target.y - pos.y) > 0.4) {
        raf = requestAnimationFrame(frame);
      } else raf = null;
    }
    st.addEventListener("pointermove", function (e) {
      if (!motionOK() || !matchMedia("(pointer: fine)").matches) { box.classList.remove("is-on"); return; }
      var canvas = e.target.closest && e.target.closest(".canvas, [data-grid]");
      if (!canvas) { box.classList.remove("is-on"); target = null; return; }
      var r = canvas.getBoundingClientRect();
      target = { x: e.clientX, y: e.clientY, cx: r.left, cy: r.top };
      if (!pos) pos = { x: e.clientX, y: e.clientY };
      box.classList.add("is-on");
      if (!raf) raf = requestAnimationFrame(frame);
    });
    st.addEventListener("pointerleave", function () {
      box.classList.remove("is-on");
      target = null;
    });
  }

  /* ---------- press physics on every control ---------- */
  function initPressPhysics() {
    var pressed = null;
    document.addEventListener("pointerdown", function (e) {
      if (!motionOK()) return;
      var el = e.target.closest(
        "button:not([disabled]), .btn, [role='switch'], [role='tab'], .index a, .preset");
      if (!el || el.closest(".toast")) return;
      pressed = el;
      el.animate([{ transform: "scale(0.97)" }],
        { duration: 110, easing: "ease-out", fill: "forwards" });
    }, true);
    function release() {
      if (!pressed) return;
      var el = pressed;
      pressed = null;
      springAnim(el, [{ transform: "scale(0.97)" }, { transform: "none" }],
        { duration: 380, zeta: 0.45 });
      el.getAnimations().forEach(function (a) {
        if (a.playState === "finished") a.cancel();
      });
    }
    document.addEventListener("pointerup", release, true);
    document.addEventListener("pointercancel", release, true);
  }

  /* ---------- drag: export drawer + mobile token sheet ---------- */
  function initDragOverlays() {
    var drawer = drawerEl();
    if (drawer) {
      var head = $(".drawer-head", drawer) || drawer;
      dragify(head, { axis: "x", ignore: "button, input, a",
        onMove: function (dx) {
          drawer.style.transition = "none";
          drawer.style.transform = "translateX("
            + (dx > 0 ? dx : rubberBand(dx, 70)) + "px)";
        },
        onEnd: function (dx, vel) {
          drawer.style.transition = "";
          if (dx > 100 || vel > 0.55) setDrawerOpen(false);
          else {
            springAnim(drawer, [{ transform: "translateX(" + Math.max(0, dx) + "px)" },
                                { transform: "none" }], { duration: 480, zeta: 0.7 });
            drawer.style.transform = "";
          }
        } });
    }
    var handle = document.getElementById("tokenSheetHandle");
    var rail = railEl();
    if (handle && rail) {
      var baseTy = 0, closedTy = 0;
      dragify(handle, { axis: "y",
        onMove: function (dy) {
          if (!matchMedia("(max-width: 860px)").matches) return;
          if (!rail.dataset.dragBase) {
            var m = new DOMMatrixReadOnly(getComputedStyle(rail).transform);
            baseTy = m.m42;
            closedTy = rail.offsetHeight - handle.offsetHeight;
            rail.dataset.dragBase = "true";
            rail.style.transition = "none";
          }
          var ty = baseTy + dy;
          if (ty < 0) ty = rubberBand(ty, 90);            /* rubber-band past open */
          if (ty > closedTy) ty = closedTy + rubberBand(ty - closedTy, 60);
          rail.style.transform = "translateY(" + ty + "px)";
        },
        onEnd: function (dy, vel) {
          delete rail.dataset.dragBase;
          rail.style.transition = "";
          if (!matchMedia("(max-width: 860px)").matches) { rail.style.transform = ""; return; }
          var ty = baseTy + dy;
          var open = vel < -0.45 || (vel <= 0.45 && ty < closedTy * 0.55);
          rail.style.transform = "";
          setRailOpen(open, handle);
        } });
      /* a drag must not also fire the toggle click */
      handle.addEventListener("click", function (e) {
        if (handle.dataset.dragged) { e.stopImmediatePropagation(); e.preventDefault(); }
      }, true);
    }
  }

  /* ---------- shortcuts overlay ---------- */
  function toggleShortcuts() {
    var box = document.getElementById("shortcutsOverlay");
    if (!box) {
      box = document.createElement("div");
      box.id = "shortcutsOverlay";
      box.className = "b-shortcuts";
      box.hidden = true;
      box.innerHTML = '<div class="b-shortcuts-card" role="dialog" aria-modal="true"'
        + ' aria-label="Keyboard shortcuts"><h2 style="font-size:17px;margin-bottom:12px">'
        + "Keyboard</h2><table>"
        + [["1 – 6", "Switch sheet"], ["[", "Toggle density"], ["]", "Toggle light / dark"],
           ["Ctrl / Cmd + Z", "Undo token edit"], ["Esc", "Exit inspect, close panels"],
           ["?", "This list"]]
          .map(function (r) { return "<tr><td>" + r[0] + "</td><td>" + r[1] + "</td></tr>"; })
          .join("")
        + '</table><p style="margin-top:14px"><button class="chrome-btn quiet" type="button"'
        + ' data-shortcuts-close>Close</button></p></div>';
      document.body.appendChild(box);
      box.addEventListener("click", function (e) {
        if (e.target === box || e.target.closest("[data-shortcuts-close]")) box.hidden = true;
      });
    }
    box.hidden = !box.hidden;
    if (!box.hidden) {
      springAnim($(".b-shortcuts-card", box),
        [{ opacity: 0, transform: "translateY(10px) scale(0.98)" },
         { opacity: 1, transform: "none" }], { duration: 440, zeta: 0.7 });
      var close = $("[data-shortcuts-close]", box);
      if (close) close.focus();
    }
  }

  /* ---------- init ---------- */
  function init() {
    injectStyles();
    buildTokenRows();
    buildPresets();
    buildStatusBar();
    buildTypeScale();
    buildContrast();
    buildOklchPanels();
    buildDerivedSwatches();
    enhanceSliders();
    enhanceCopyTargets();
    initRouting();
    initBreakToggles();
    initTabs();
    initComponents();
    initInstrument();
    initInspectHover();
    initCrosshair();
    initPressPhysics();
    initDragOverlays();
    apply();
    var handleAction = document.getElementById("sheetHandleAction");
    if (handleAction && document.documentElement.dataset.railOpen !== "true") {
      handleAction.textContent = "Open";
    }
    requestAnimationFrame(measureTargets);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  window.Marlowe = {
    state: state, core: core, apply: apply, setToken: setToken,
    setGeometry: setGeometry, undo: undo,
    historyLength: function () { return historyStack.length; },
    resetToken: resetToken, resetAll: resetAll, setCondition: setCondition,
    jumpToToken: jumpToToken, inspect: inspect, setInspecting: setInspecting,
    toast: toast, configUrl: configUrl, setVision: setVision,
    showSheet: goToSheet,
    effTokens: effTokens,
    contrastPairs: function () { return core.judgedPairs(core.evaluatePairs(effTokens())); },
    contrastPairsAll: function () { return core.evaluatePairs(effTokens()); },
    editedKeys: editedKeys, derivedKeys: derivedKeys
  };
})();
