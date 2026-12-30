"use strict";
/* Marlowe engine — state, single apply(), rail, contrast verdicts, inspect,
   URL config, and working component behaviour. Contract:
   v2-plans/design-system-playground-CONTRACTS.md
   Chrome is never written to: specimen tokens land on the stage only. */
(function () {
  var core = window.MarloweCore;
  if (!core) return;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }
  function on(el, ev, fn) { if (el) el.addEventListener(ev, fn); }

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
  function geo() { return { radius: state.radius, space: state.space, ratio: state.ratio }; }
  function editedKeys() {
    return core.diffTokens(tokens(), state.mode).concat(core.diffGeometry(geo()));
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
      '<span data-status-diff></span>'
      + '<button type="button" data-status-contrast></button>'
      + '<span data-status-mode></span><span data-status-density></span>'
      + '<span data-status-grid></span><span data-status-viewport></span>'
      + '<span data-status-message role="status"></span>';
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
    var cells = '<span class="pair-label">' + esc(p.label) + '</span>'
      + ' <span class="pair-hex" data-pair-hex></span>';
    var ratio = '<span class="pair-ratio" data-pair-ratio></span>';
    var verdict = '<span class="pair-verdict" data-pair-verdict></span>';
    var action = '<span class="pair-action" data-pair-action></span>';
    return compact
      ? '<div class="contrast-row" data-pair-row="' + p.id + '">' + cells + ratio + verdict + action + "</div>"
      : '<tr data-pair-row="' + p.id + '"><td>' + cells + '</td><td class="num">' + ratio
        + "</td><td>" + verdict + "</td><td>" + action + "</td></tr>";
  }
  function buildContrast() {
    $$("[data-contrast-body], #contrastBody").forEach(function (body) {
      if (!body.children.length) body.innerHTML = core.PAIRS.map(function (p) { return contrastRowHTML(p, false); }).join("");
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
    pairs.forEach(function (p) {
      if (p.pass) delete proposals[p.id];
      $$('[data-pair-row="' + p.id + '"]').forEach(function (row) {
        row.dataset.verdict = p.pass ? "pass" : "fail";
        var hex = $("[data-pair-hex]", row);
        if (hex) hex.textContent = p.fgHex + " on " + p.bgHex;
        var ratio = $("[data-pair-ratio]", row);
        if (ratio) ratio.textContent = p.ratio.toFixed(2) + " : 1";
        var verdict = $("[data-pair-verdict]", row);
        if (verdict) {
          verdict.textContent = p.grade;
          verdict.dataset.verdict = p.pass ? "pass" : "fail";
          verdict.classList.toggle("fail", !p.pass);
        }
        var action = $("[data-pair-action]", row);
        if (!action) return;
        var prop = proposals[p.id];
        var html;
        if (p.pass) html = "";
        else if (prop && prop.error) html = '<span class="pair-note">' + esc(prop.error) + "</span>";
        else if (prop) html = '<span class="pair-note">' + esc(prop.from) + " → " + esc(prop.to)
          + " · " + prop.ratio.toFixed(2) + ' : 1</span> '
          + '<button type="button" data-nudge-accept="' + p.id + '">Accept</button> '
          + '<button type="button" data-nudge-cancel="' + p.id + '">Cancel</button>';
        else html = '<button type="button" data-nudge="' + p.id + '">Nudge to AA</button>';
        if (action.innerHTML !== html) action.innerHTML = html;
      });
      $$('[data-contrast-pair="' + p.id + '"]').forEach(function (el) {
        el.textContent = p.ratio.toFixed(2) + " : 1 · " + p.grade;
        el.dataset.verdict = p.pass ? "pass" : "fail";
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
    return location.origin + location.pathname + "?c=" + core.encodeConfig(state) + location.hash;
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
    var t = tokens(), g = geo(), st = stage();
    var edited = editedKeys();
    var pairs = core.evaluatePairs(t);
    var failing = pairs.filter(function (p) { return !p.pass; });

    if (st) {
      core.TOKEN_ORDER.forEach(function (k) { st.style.setProperty("--" + k, t[k]); });
      var r = core.radiusScale(g.radius);
      st.style.setProperty("--radius-sm", r.sm + "px");
      st.style.setProperty("--radius", r.md + "px");
      st.style.setProperty("--radius-lg", r.lg + "px");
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

    /* diff readouts */
    var diffText = edited.length ? edited.length + " edited" : "no edits";
    $$("[data-diff-label], [data-status-diff]").forEach(function (el) {
      el.textContent = "tokens: " + diffText;
    });
    $$("[data-diff-count]").forEach(function (el) { el.textContent = String(edited.length); });
    $$("[data-token-handle-label]").forEach(function (el) {
      el.textContent = "Tokens · " + diffText + " · contrast " + (pairs.length - failing.length) + "/" + pairs.length;
      el.dataset.state = failing.length ? "fail" : "pass";
    });
    var diffReadout = document.getElementById("diffReadout");
    if (diffReadout) diffReadout.innerHTML = "<strong>" + edited.length + "</strong> edited";
    var handleText = document.getElementById("sheetHandleText");
    if (handleText) {
      handleText.innerHTML = "Tokens · " + edited.length + " edited · "
        + (failing.length
          ? '<span class="is-failing">contrast ' + (pairs.length - failing.length) + "/" + pairs.length + " AA</span>"
          : "contrast " + pairs.length + "/" + pairs.length + " AA");
    }
    var exportState = document.getElementById("exportState");
    if (exportState) exportState.textContent = edited.length
      ? edited.length + (edited.length === 1 ? " token" : " tokens") + " edited from the "
        + state.mode + " defaults. The configuration link carries every edit."
      : "Defaults, unedited. The same values DESIGN.md documents.";
    $$("[data-accent]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.accent === t.primary));
    });

    /* conditions */
    [["mode", state.mode], ["density", state.density], ["motion", state.motion]].forEach(function (pair) {
      $$("[data-" + pair[0] + "-btn]").forEach(function (b) {
        b.setAttribute("aria-pressed", String(b.dataset[pair[0] + "Btn"] === pair[1]));
      });
    });
    var modeToggle = document.getElementById("modeToggle");
    if (modeToggle) {
      modeToggle.textContent = state.mode === "dark" ? "Light" : "Dark";
      modeToggle.setAttribute("aria-pressed", String(state.mode === "dark"));
    }
    var motionReport = $("[data-motion-report]") || document.getElementById("motionReport");
    if (motionReport) motionReport.textContent =
      state.motion === "full" ? "Motion is full: 160ms state changes on one easing curve. Your system reduced-motion setting still wins."
      : state.motion === "reduced" ? "Motion is reduced: durations drop and looping decoration stops."
      : "Motion is off: state changes are instant, spinners and skeletons hold still.";

    /* specimen readouts */
    core.TOKEN_ORDER.forEach(function (k) {
      $$('[data-token-value="' + k + '"]').forEach(function (el) { el.textContent = t[k]; });
      $$('[data-token-swatch="' + k + '"], [data-token-field="' + k + '"]').forEach(function (el) {
        el.style.background = t[k];
      });
    });
    core.typeScale(g.ratio).forEach(function (s) {
      $$('[data-type-step="' + s.step + '"]').forEach(function (row) {
        var meta = $("[data-type-meta]", row);
        if (meta) meta.textContent = s.name + " " + s.px + "px";
        var spec = $("[data-type-specimen]", row);
        if (spec) spec.style.fontSize = s.px + "px";
      });
    });

    /* contrast verdicts everywhere */
    renderContrast(pairs);
    var contrastText = failing.length
      ? "contrast: " + (pairs.length - failing.length) + "/" + pairs.length + " AA · "
        + failing.length + " failing — jump to token"
      : "contrast: " + pairs.length + "/" + pairs.length + " AA";
    if (contrastText !== lastContrastText) {
      lastContrastText = contrastText;
      $$("[data-status-contrast]").forEach(function (el) {
        el.textContent = contrastText;
        el.dataset.state = failing.length ? "fail" : "pass";
        el.classList.toggle("is-failing", failing.length > 0);
        el.setAttribute("aria-label", failing.length
          ? contrastText + ". Activate to jump to the " + failing[0].fg + " token."
          : contrastText);
      });
    }
    $$("[data-status-mode]").forEach(function (el) { el.textContent = "specimen: " + state.mode; });
    $$("[data-status-density]").forEach(function (el) { el.textContent = "density: " + state.density; });
    $$("[data-status-grid]").forEach(function (el) { el.textContent = "grid: " + g.space + "px"; });

    $$("[data-inspect-value]").forEach(function (el) {
      el.textContent = tokenDisplayValue(el.dataset.inspectValue);
    });
    $$("[data-inspect-swatch]").forEach(function (el) {
      el.style.background = tokenDisplayValue(el.dataset.inspectSwatch);
    });

    /* export outputs */
    var exports = { css: core.tokensToCSS(t, g), json: core.tokensToJSON(t, g, state.mode),
      yaml: core.tokensToYAML(t, g, state.mode) };
    Object.keys(exports).forEach(function (k) {
      $$('[data-export="' + k + '"]').forEach(function (el) { el.textContent = exports[k]; });
      var legacy = document.getElementById("export" + k.charAt(0).toUpperCase() + k.slice(1));
      if (legacy) legacy.textContent = exports[k];
    });

    savePrefs();
    syncUrl();
    document.dispatchEvent(new CustomEvent("marlowe:apply", {
      detail: { mode: state.mode, density: state.density, motion: state.motion,
        edited: edited, failing: failing.map(function (p) { return p.id; }) }
    }));
    return { edited: edited, pairs: pairs, failing: failing };
  }

  /* ---------- mutations (all funnel into apply) ---------- */
  function setToken(key, hex) {
    var norm = core.normalizeHex(hex);
    if (!norm || core.TOKEN_ORDER.indexOf(key) === -1) return false;
    var t = tokens(), old = t[key];
    t[key] = norm;
    if (key === "primary") {
      /* focus + hover follow primary only while they are unedited followers */
      ["focus", "primary-hover"].forEach(function (follower) {
        if (t[follower] === old || t[follower] === core.DEFAULTS[state.mode][follower]) {
          t[follower] = norm;
        }
      });
    }
    apply();
    return true;
  }
  function resetToken(key) {
    if (core.TOKEN_ORDER.indexOf(key) !== -1) {
      var oldValue = tokens()[key];
      tokens()[key] = core.DEFAULTS[state.mode][key];
      if (key === "primary") {
        /* followers that were tracking primary reset with it; a follower
           edited to its own colour is left alone */
        ["focus", "primary-hover"].forEach(function (follower) {
          if (tokens()[follower] === oldValue) {
            tokens()[follower] = core.DEFAULTS[state.mode][follower];
          }
        });
      }
    } else if (key in core.GEOMETRY_DEFAULTS) {
      state[key] = core.GEOMETRY_DEFAULTS[key];
    }
    apply();
  }
  function resetAll() {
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
    drawer.hidden = !open;
    drawer.dataset.open = String(open);
    var scrim = document.getElementById("drawerScrim");
    if (scrim) scrim.hidden = !open;
    document.documentElement.dataset.exportOpen = String(open);
    if (open) {
      drawerReturnFocus = opener || document.activeElement;
      var first = $("[data-export-close], button, [tabindex]", drawer);
      if (first) first.focus();
    } else if (drawerReturnFocus && drawerReturnFocus.focus) {
      drawerReturnFocus.focus();
      drawerReturnFocus = null;
    }
  }
  var modalReturnFocus = null, modalEl = null;
  function openModal(el, opener) {
    if (!el) return;
    modalEl = el;
    modalReturnFocus = opener || document.activeElement;
    el.hidden = false;
    var first = $("[data-modal-close], button:not([disabled])", el);
    if (first) first.focus();
  }
  function closeModal() {
    if (!modalEl) return;
    modalEl.hidden = true;
    modalEl = null;
    if (modalReturnFocus && modalReturnFocus.focus) modalReturnFocus.focus();
    modalReturnFocus = null;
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
    var panel = $("#inspectorBody") || $("[data-inspect-panel]") || $("#inspectPanel");
    if (panel) return panel;
    panel = document.createElement("div");
    panel.setAttribute("data-inspect-panel", "");
    panel.setAttribute("role", "status");
    panel.style.cssText = "position:fixed;right:16px;bottom:52px;z-index:80;max-width:320px;"
      + "background:var(--c-paper,#f2f2ed);color:var(--c-ink,#171917);"
      + "border:1px solid var(--c-hairline,rgba(23,25,23,.25));border-radius:4px;"
      + "padding:12px 14px;font:13px/1.5 'Geist Mono',monospace";
    panel.hidden = true;
    document.body.appendChild(panel);
    return panel;
  }
  function tokenDisplayValue(key) {
    if (key === "radius" || key === "radius-lg" || key === "radius-sm") {
      return core.radiusScale(state.radius)[key === "radius" ? "md" : key.slice(-2)] + "px";
    }
    if (key === "space") return state.space + "px";
    if (key === "ratio") return Number(state.ratio).toFixed(2);
    return tokens()[key] || "";
  }
  function inspect(el) {
    if (!el) return null;
    var holder = el.closest("[data-tokens]");
    var keys = null, name = "";
    if (holder) {
      keys = holder.dataset.tokens.split(/\s+/).filter(Boolean);
      name = holder.dataset.inspectName || holder.className.split(/\s+/)[0] || holder.tagName.toLowerCase();
      el = holder;
    } else {
      for (var i = 0; i < INSPECT_INFER.length; i++) {
        var hit = el.closest(INSPECT_INFER[i][0]);
        if (hit) { keys = INSPECT_INFER[i][1]; el = hit; name = hit.className.split(/\s+/).join(" ") || hit.tagName.toLowerCase(); break; }
      }
    }
    if (!keys) { keys = ["canvas", "ink"]; name = el.tagName.toLowerCase(); }
    if (inspectedEl) { inspectedEl.style.outline = ""; inspectedEl.removeAttribute("data-inspected"); }
    inspectedEl = el;
    el.style.outline = "2px solid var(--focus,#0f5c4d)";
    el.style.outlineOffset = "3px";
    el.setAttribute("data-inspected", "true");
    currentInspect = { name: name, keys: keys };
    var panel = inspectPanel();
    panel.hidden = false;
    panel.innerHTML = '<span class="insp-name">' + esc(name) + "</span><br>" + keys.map(function (k) {
      var swatch = core.TOKEN_ORDER.indexOf(k) !== -1
        ? '<span data-inspect-swatch="' + esc(k) + '" style="display:inline-block;width:10px;height:10px;background:'
          + esc(tokenDisplayValue(k)) + ';border:1px solid rgba(0,0,0,.25);vertical-align:-1px"></span> ' : "";
      return swatch + esc(k) + ' <span data-inspect-value="' + esc(k) + '">' + esc(tokenDisplayValue(k)) + "</span>"
        + ' <button type="button" data-inspect-jump="' + esc(k) + '">edit</button>';
    }).join("<br>");
    return { element: el, name: name, tokens: keys };
  }
  function setInspecting(on) {
    inspecting = on;
    var st = stage();
    if (st) st.dataset.inspecting = String(on);
    $$("[data-inspect-toggle]").forEach(function (b) { b.setAttribute("aria-pressed", String(on)); });
    if (!on) {
      if (inspectedEl) { inspectedEl.style.outline = ""; inspectedEl.removeAttribute("data-inspected"); inspectedEl = null; }
      var panel = $("[data-inspect-panel]");
      if (panel && panel.id !== "inspectorBody") panel.hidden = true;
    }
  }

  /* ---------- sheet routing (hash; config stays in ?c=) ---------- */
  var sheets = [];
  function showSheet(id, focusTitle) {
    if (!sheets.length) return;
    if (sheets.indexOf(id) === -1) id = sheets[0];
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
      /* a new sheet starts at its top; also undoes any native anchor
         scroll, which would drag the fixed shell off-screen */
      st.scrollTop = 0;
    }
    if (window.scrollY) window.scrollTo(0, 0);
    if (focusTitle) {
      var title = $('[data-sheet="' + id + '"] h1, [data-sheet="' + id + '"] h2, [data-sheet="' + id + '"] [data-sheet-title]');
      if (title) { title.tabIndex = -1; title.focus({ preventScroll: true }); }
    }
    measureTargets();
  }
  function initRouting() {
    sheets = $$("section[data-sheet], [data-sheet].sheet").map(function (s) { return s.dataset.sheet; });
    if (!sheets.length) return;
    $$("[data-sheet-nav] a[href^='#']").forEach(function (a) {
      if (!a.dataset.sheetLink) a.dataset.sheetLink = a.getAttribute("href").slice(1);
    });
    showSheet((location.hash || "").slice(1) || sheets[0], false);
    window.addEventListener("hashchange", function () {
      showSheet((location.hash || "").slice(1) || sheets[0], false);
    });
    document.addEventListener("click", function (e) {
      var link = e.target.closest("[data-sheet-link]");
      if (!link) return;
      var id = link.dataset.sheetLink;
      /* never let the native anchor jump run: it scrolls the fixed
         100dvh shell itself and blanks the workbench */
      e.preventDefault();
      if (location.hash !== "#" + id) history.pushState(null, "", "#" + id);
      showSheet(id, e.detail === 0);
    });
  }

  /* ---------- break-it / fix-it (generalised) ---------- */
  function initBreakToggles() {
    document.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-break-toggle]");
      if (!btn) return;
      var target = document.getElementById(btn.getAttribute("aria-controls"))
        || btn.closest("[data-break-scope]") || btn.parentElement;
      if (!target) return;
      var broken = target.dataset.broken !== "true";
      target.dataset.broken = String(broken);
      btn.setAttribute("aria-pressed", String(broken));
      btn.textContent = broken ? "Fix it" : "Break it";
      $$("[data-break-good]", target).forEach(function (el) {
        el.hidden = broken;
        if (broken) el.setAttribute("aria-hidden", "true"); else el.removeAttribute("aria-hidden");
      });
      $$("[data-break-bad]", target).forEach(function (el) {
        el.hidden = !broken;
        if (broken) el.removeAttribute("aria-hidden"); else el.setAttribute("aria-hidden", "true");
      });
      $$("[data-break-note]", target).forEach(function (el) {
        var text = broken ? el.dataset.badText : el.dataset.goodText;
        if (text) el.textContent = text;
      });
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
    while (stack.children.length >= 4) stack.firstChild.remove();
    var el = document.createElement("div");
    el.className = "toast " + (kind || "info");
    el.dataset.kind = kind || "info";
    el.innerHTML = "<p></p><button type='button' aria-label='Dismiss notification'>×</button>";
    el.querySelector("p").textContent = msg;
    function dismiss() {
      el.classList.add("leaving");
      setTimeout(function () { el.remove(); }, state.motion === "off" ? 0 : 200);
    }
    el.querySelector("button").addEventListener("click", dismiss);
    stack.appendChild(el);
    setTimeout(dismiss, 5200);
  }
  function copyText(text, done) {
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      var okCopy = false;
      try { okCopy = document.execCommand("copy"); } catch (e) {}
      ta.remove();
      toast(okCopy ? done : "Copy was blocked. Select the text and copy it manually.", okCopy ? "success" : "warning");
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      /* some contexts leave the promise pending forever (unfocused
         document, permission prompt); race it so copy always resolves */
      var settled = false;
      var timer = setTimeout(function () { if (!settled) { settled = true; fallback(); } }, 800);
      navigator.clipboard.writeText(text).then(
        function () { if (!settled) { settled = true; clearTimeout(timer); toast(done, "success"); } },
        function () { if (!settled) { settled = true; clearTimeout(timer); fallback(); } });
    } else fallback();
  }

  /* ---------- target measurement (honest, measured live) ---------- */
  function measureTargets() {
    var report = $("[data-target-report]") || document.getElementById("targetReport");
    if (!report) return;
    var st = stage();
    if (!st) return;
    var els = $$(".btn, .icon-btn, input, select, [data-measure-target]", st)
      .filter(function (el) { return el.offsetParent !== null && !el.closest("[data-token-rail]"); });
    if (!els.length) return;
    var heights = els.map(function (el) { return Math.round(el.getBoundingClientRect().height); });
    var min = Math.min.apply(null, heights);
    var under = heights.filter(function (h) { return h < 44; }).length;
    report.textContent = "Measured " + heights.length + " visible specimen controls. Smallest is " + min
      + "px tall; " + under + " sit under the 44px touch guideline"
      + (state.density === "compact"
        ? " because compact density trades target size for rows on screen. Switch to comfortable for touch layouts."
        : under ? ". Compact density would take more of them under." : ".");
    report.dataset.minTarget = String(min);
    report.dataset.underTarget = String(under);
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
      if (row) row.innerHTML = broken
        ? '<button class="btn btn-primary" type="button">Submit</button><button class="btn btn-primary" type="button">OK</button><button class="btn btn-primary" type="button">Yes</button>'
        : '<button class="btn btn-primary" type="button" data-toast="Invoice 1042 paid. Receipt emailed.">Pay invoice 1042</button><button class="btn btn-secondary" type="button" data-toast="Invoice PDF downloaded.">Download PDF</button>';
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

    /* booking form */
    var form = document.getElementById("bookingForm");
    if (form) {
      var setError = function (id, msg) {
        var input = document.getElementById(id);
        var err = document.getElementById("e-" + id.slice(2));
        if (err) { err.textContent = msg || ""; err.hidden = !msg; }
        if (input) input.setAttribute("aria-invalid", msg ? "true" : "false");
      };
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var today = new Date();
        today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
        var values = { name: form.querySelector("#f-name").value,
          email: form.querySelector("#f-email").value, room: form.querySelector("#f-room").value,
          date: form.querySelector("#f-date").value, terms: form.querySelector("#f-terms").checked,
          today: today.toISOString().slice(0, 10) };
        var errors = core.validateBooking(values);
        ["f-name", "f-email", "f-room", "f-date", "f-terms"].forEach(function (id) {
          setError(id, errors[id.slice(2)] || "");
        });
        var status = document.getElementById("formStatus");
        var firstBad = ["f-name", "f-email", "f-room", "f-date", "f-terms"]
          .filter(function (id) { return errors[id.slice(2)]; })[0];
        if (firstBad) {
          if (status) { status.textContent = "A few fields need attention before this can be sent."; status.className = "form-status"; }
          document.getElementById(firstBad).focus();
        } else {
          if (status) {
            status.textContent = "Request sent: " + values.room + " on " + values.date + " for "
              + values.name.trim() + ". A confirmation is on its way to " + values.email + ".";
            status.className = "form-status ok";
          }
          toast("Booking request sent for " + values.date + ".", "success");
        }
      });
      ["f-name", "f-email", "f-room", "f-date", "f-terms"].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.addEventListener("input", function () { setError(id, ""); });
        if (el) el.addEventListener("change", function () { setError(id, ""); });
      });
      on(document.getElementById("formReset"), "click", function () {
        setTimeout(function () {
          ["f-name", "f-email", "f-room", "f-date", "f-terms"].forEach(function (id) { setError(id, ""); });
          var status = document.getElementById("formStatus");
          if (status) status.textContent = "";
          var count = document.getElementById("notesCount");
          if (count) count.textContent = "0";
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
      if (out) out.textContent = guests.value;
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
      function setN(v) { n = Math.max(min, Math.min(max, v)); if (countEl) countEl.textContent = n; }
      on($("[data-stepper-minus]", box), "click", function () { setN(n - 1); });
      on($("[data-stepper-plus]", box), "click", function () { setN(n + 1); });
    });
    var chairs = 2;
    function setChairs(n) {
      chairs = Math.max(0, Math.min(20, n));
      var el = document.getElementById("chairCount");
      if (el) el.textContent = chairs;
    }
    on(document.getElementById("chairMinus"), "click", function () { setChairs(chairs - 1); });
    on(document.getElementById("chairPlus"), "click", function () { setChairs(chairs + 1); });

    /* week chart */
    var weekBars = document.getElementById("weekBars");
    if (weekBars) {
      if (!weekBars.children.length) {
        var week = [["Mon", 6], ["Tue", 9], ["Wed", 7], ["Thu", 12], ["Fri", 10], ["Sat", 14], ["Sun", 4]];
        var maxBar = 14;
        weekBars.innerHTML = week.map(function (d) {
          return '<div class="bar-col"><button type="button" class="bar" style="height:'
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
        var readout = document.getElementById("barReadout");
        if (readout) readout.textContent = b.dataset.day + ": " + b.dataset.count + " bookings (sample data).";
      });
    }
    var occ = 72;
    on(document.getElementById("occSim"), "click", function () {
      occ = occ >= 100 ? 58 : Math.min(100, occ + 7);
      var num = document.getElementById("occNum");
      if (num) num.textContent = occ;
      var bar = document.getElementById("occBar");
      if (bar) {
        bar.setAttribute("aria-valuenow", occ);
        var fill = bar.querySelector("span");
        if (fill) fill.style.width = occ + "%";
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
        });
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
    var formats = ["css", "json", "yaml"];
    for (var i = 0; i < formats.length; i++) {
      var el = $('[data-export="' + formats[i] + '"]', drawer || document);
      if (el && el.offsetParent !== null) {
        return { text: el.textContent, name: "marlowe-tokens." + formats[i] };
      }
    }
    return { text: core.tokensToCSS(tokens(), geo()), name: "marlowe-tokens.css" };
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
        var numVal = Number(el.value);
        if (numKey && isFinite(numVal) && el.value !== "") {
          var bounds = { radius: [0, 28], space: [4, 14], ratio: [1.1, 1.5] }[numKey];
          state[numKey] = Math.max(bounds[0], Math.min(bounds[1], numVal));
          apply();
        }
      } else if (el.matches("[data-geometry]")) {
        state[el.dataset.geometry] = Number(el.value);
        apply();
      } else if (el.id === "radiusRange") { state.radius = Number(el.value); apply(); }
      else if (el.id === "spaceRange") { state.space = Number(el.value); apply(); }
      else if (el.id === "ratioRange") { state.ratio = Number(el.value); apply(); }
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
        setToken("primary", el.dataset.accent);
        toast("Primary set to " + el.dataset.accent + ". Contrast verdicts updated.", "info");
        return;
      }
      if ((el = e.target.closest("[data-mode-btn]"))) { setCondition("mode", el.dataset.modeBtn); return; }
      if ((el = e.target.closest("[data-density-btn]"))) { setCondition("density", el.dataset.densityBtn); return; }
      if ((el = e.target.closest("[data-motion-btn]"))) { setCondition("motion", el.dataset.motionBtn); return; }
      if (e.target.closest("#modeToggle")) {
        setCondition("mode", state.mode === "dark" ? "light" : "dark");
        return;
      }
      if ((el = e.target.closest("[data-status-contrast]"))) {
        var failing = core.evaluatePairs(tokens()).filter(function (p) { return !p.pass; });
        if (failing.length) jumpToToken(failing[0].fg);
        else setStatusMessage("All 8 pairs pass AA.");
        return;
      }
      if ((el = e.target.closest("[data-nudge]"))) {
        var pair = core.PAIRS.filter(function (p) { return p.id === el.dataset.nudge; })[0];
        if (!pair) return;
        var result = core.nudgeToAA(tokens()[pair.fg], tokens()[pair.bg], pair.target);
        proposals[pair.id] = result.ok
          ? { from: tokens()[pair.fg], to: result.hex, ratio: result.ratio }
          : { error: result.reason };
        var report = document.getElementById("nudgeReport");
        if (report) report.textContent = result.ok
          ? "Proposed: " + pair.fg + " " + tokens()[pair.fg] + " → " + result.hex
            + " (" + result.ratio.toFixed(2) + " : 1). Accept in the row, or cancel and edit by hand."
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
          delete proposals[pairA.id];
          setToken(pairA.fg, to);
          var reportA = document.getElementById("nudgeReport");
          if (reportA) reportA.textContent = pairA.fg + " " + from + " → " + to
            + " · " + ratio.toFixed(2) + " : 1. AA restored; hue untouched, lightness only.";
          toast(pairA.fg + " " + from + " → " + to + " · " + ratio.toFixed(2) + ":1, AA restored.", "success");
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
        copyText(activeExport().text, "Export copied to the clipboard.");
        return;
      }
      if (e.target.closest("[data-copy-config]")) {
        copyText(configUrl(), "Configuration link copied. It carries every edit.");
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
      if (e.key === "Escape") {
        if (modalEl) { closeModal(); return; }
        var drawer = drawerEl();
        if (drawer && !drawer.hidden) { setDrawerOpen(false); return; }
        if (document.documentElement.dataset.railOpen === "true") { setRailOpen(false); return; }
        if (inspecting) { setInspecting(false); return; }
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
    });

    /* Inspector is always on: selecting a specimen never blocks using it. */
    document.addEventListener("click", function (e) {
      if (inspecting) return;
      var st = stage();
      if (!st || !st.contains(e.target)) return;
      var holder = e.target.closest("[data-tokens]");
      if (holder) inspect(holder);
    });
    var tokenForm = document.getElementById("tokenForm");
    if (tokenForm) tokenForm.addEventListener("submit", function (e) { e.preventDefault(); });

    var resizeTimer = null;
    function viewportReadout() {
      $$("[data-status-viewport]").forEach(function (el) {
        el.textContent = "viewport: " + window.innerWidth + "px";
      });
    }
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () { viewportReadout(); measureTargets(); }, 120);
    });
    viewportReadout();
  }

  /* ---------- init ---------- */
  function init() {
    buildTokenRows();
    buildPresets();
    buildStatusBar();
    buildTypeScale();
    buildContrast();
    initRouting();
    initBreakToggles();
    initTabs();
    initComponents();
    initInstrument();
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
    resetToken: resetToken, resetAll: resetAll, setCondition: setCondition,
    jumpToToken: jumpToToken, inspect: inspect, setInspecting: setInspecting,
    toast: toast, configUrl: configUrl,
    contrastPairs: function () { return core.evaluatePairs(tokens()); },
    editedKeys: editedKeys
  };
})();
