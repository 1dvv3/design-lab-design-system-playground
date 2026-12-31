// Node tests for marlowe-core.js — run: node js/marlowe.test.mjs
import { createRequire } from "node:module";
const core = createRequire(import.meta.url)("./marlowe-core.js");

let pass = 0, fail = 0;
function ok(cond, name, extra = "") {
  if (cond) { pass++; console.log("  ok  " + name); }
  else { fail++; console.log("FAIL  " + name + (extra ? " — " + extra : "")); }
}
const near = (a, b, eps = 0.01) => Math.abs(a - b) <= eps;

console.log("contrast known values");
ok(near(core.contrast("#000000", "#ffffff"), 21), "black/white = 21", core.contrast("#000", "#fff"));
ok(near(core.contrast("#ffffff", "#ffffff"), 1), "white/white = 1");
ok(near(core.contrast("#0f5c4d", "#fafaf7"), core.contrast("#fafaf7", "#0f5c4d"), 1e-9), "symmetric");
ok(core.contrast("#767676", "#ffffff") >= 4.5 && core.contrast("#777777", "#ffffff") < 4.5,
  "#767676 passes AA on white, #777777 fails (WCAG boundary)");

console.log("APCA Lc known values");
ok(near(core.apcaLc("#000000", "#ffffff"), 106, 1.5), "black on white Lc ≈ 106", core.apcaLc("#000", "#fff"));
ok(near(core.apcaLc("#ffffff", "#000000"), -108, 1.5), "white on black Lc ≈ -108", core.apcaLc("#fff", "#000"));
ok(core.apcaLc("#808080", "#808080") === 0, "identical colours Lc = 0");
ok(core.apcaLc("#1a1c1a", "#fafaf7") > 90, "ink on canvas Lc > 90 (body text)");

console.log("OKLCH conversion + derived tokens");
{
  const o = core.hexToOklch("#0f5c4d");
  ok(near(o.l, 0.427, 0.005) && near(o.c, 0.075, 0.005) && near(o.h, 176, 2),
    "primary oklch ≈ 43% 0.075 176", JSON.stringify(o));
  ok(core.oklchToHex(o.l, o.c, o.h) === "#0f5c4d", "oklch round-trip is exact");
  ok(core.formatOklch("#0f5c4d") === "oklch(43% 0.075 176)", "formatOklch", core.formatOklch("#0f5c4d"));
  for (const mode of ["light", "dark"]) {
    const eff = core.deriveTokens(core.DEFAULTS[mode], mode);
    ok(eff.focus === core.DEFAULTS[mode].primary, mode + ": focus follows primary");
    ok(eff["primary-hover"] === core.DEFAULTS[mode]["primary-hover"],
      mode + ": default hover is the derived value", eff["primary-hover"]);
    ok(core.derivedChanged(core.DEFAULTS[mode], mode).length === 0, mode + ": no derived drift at defaults");
  }
  const edited = { ...core.DEFAULTS.light, primary: "#b3001b" };
  const eff = core.deriveTokens(edited, "light");
  ok(eff.focus === "#b3001b" && eff["primary-hover"] !== "#b3001b", "editing primary re-derives hover + focus");
  ok(core.hexToOklch(eff["primary-hover"]).l < core.hexToOklch("#b3001b").l, "light hover is darker (l-0.08)");
  const effDark = core.deriveTokens({ ...core.DEFAULTS.dark, primary: "#57c7a8" }, "dark");
  ok(core.hexToOklch(effDark["primary-hover"]).l > core.hexToOklch("#57c7a8").l, "dark hover is lighter (l+0.08)");
  ok(core.derivedChanged(edited, "light").join() === "primary-hover,focus", "derived change is reported");
  ok(near(core.hexToOklch(core.shiftLightness("#b3001b", -0.08)).h, core.hexToOklch("#b3001b").h, 1.5),
    "lightness shift preserves hue");
}

console.log("defaults pass their own instrument (14 judged + 2 informational)");
for (const mode of ["light", "dark"]) {
  const pairs = core.evaluatePairs(core.deriveTokens(core.DEFAULTS[mode], mode));
  const judged = core.judgedPairs(pairs);
  ok(pairs.length === 16 && judged.length === 14, mode + ": 14 judged, 2 informational");
  for (const p of judged) ok(p.pass, `${mode} ${p.id} ${p.ratio.toFixed(2)} >= ${p.target}`);
  const hair = pairs.find(p => p.id === "hairline-on-canvas");
  ok(!!hair.informational && hair.grade.includes("exempt"), mode + ": hairline measured, exempt, not counted");
  ok(pairs.every(p => typeof p.apca === "number"), mode + ": every pair carries APCA Lc");
}

console.log("hex validation");
ok(core.normalizeHex("#0F5C4D") === "#0f5c4d", "uppercase normalises");
ok(core.normalizeHex("0f5") === "#00ff55", "3-digit expands");
ok(core.normalizeHex("#xyz") === null && core.normalizeHex("") === null &&
   core.normalizeHex("#12345") === null && core.normalizeHex(null) === null, "garbage rejected");

console.log("nudge to AA (OKLCH lightness, hue locked)");
{
  const n = core.nudgeToAA("#fafaf7", "#fafaf7", 4.5); // ink == canvas disaster
  ok(n.ok && core.contrast(n.hex, "#fafaf7") >= 4.5, "ink=canvas nudged to AA", JSON.stringify(n));
  ok(n.ratio < 4.7, "correction is minimal, not an overshoot", n.ratio);
  const n2 = core.nudgeToAA("#8fb8ad", "#fafaf7", 4.5); // pale green
  const h0 = core.hexToOklch("#8fb8ad").h;
  const h1 = core.hexToOklch(n2.hex).h;
  ok(n2.ok && Math.abs(h0 - h1) < 2, "OKLCH hue preserved", `${h0.toFixed(1)} -> ${h1.toFixed(1)}`);
  ok(n2.apca > n2.fromApca, "nudge reports APCA before/after");
  const up = core.nudgeToAA("#3a3a3a", "#14120f", 4.5); // too dark on dark: must lighten
  ok(up.ok && core.hexToOklch(up.hex).l > core.hexToOklch("#3a3a3a").l, "dark-on-dark nudges lighter");
  const stuck = core.nudgeToAA("#808080", "#7f7f7f", 21); // impossible target
  ok(!stuck.ok && /lightness alone/.test(stuck.reason), "impossible target reported, not looped");
  const already = core.nudgeToAA("#000000", "#ffffff", 4.5);
  ok(already.ok && already.steps === 0, "already-passing is a no-op");
}

console.log("serializers");
{
  const geo = { radius: 4, space: 8, ratio: 1.2 };
  const css = core.tokensToCSS(core.DEFAULTS.light, geo, "light");
  ok(css.includes("--primary: #0f5c4d;") && css.includes("--radius: 4px;") &&
     css.includes("--radius-lg: 6px;") && css.includes("--radius-sm: 2px;"), "CSS vars + radius scale 2/4/6");
  ok(css.includes("oklch(43% 0.075 176)") && css.includes("calc(l - 0.08)"),
    "CSS carries OKLCH values + derived formula");
  const yaml = core.tokensToYAML(core.DEFAULTS.light, geo, "light");
  ok(yaml.includes('primary: "#0f5c4d"') && yaml.includes("version: 3.0.0") &&
     yaml.includes("# derived from primary"), "YAML v3 + derived marked");
  const json = JSON.parse(core.tokensToJSON(core.DEFAULTS.dark, geo, "dark"));
  ok(json.color.primary === "#57c7a8" && json.type.ratio === 1.2 && json.version === "3.0.0",
    "JSON round-trips at v3");
  const dtcg = JSON.parse(core.tokensToDTCG(core.DEFAULTS.light, geo, "light"));
  const prim = dtcg.color.primary;
  ok(prim.$type === "color" && prim.$value.colorSpace === "oklch" &&
     prim.$value.hex === "#0f5c4d" && near(prim.$value.components[0], 0.427, 0.005),
    "DTCG colour object: oklch components + hex fallback", JSON.stringify(prim));
  ok(dtcg.radius.md.$type === "dimension" && dtcg.radius.md.$value.value === 4 &&
     dtcg.radius.md.$value.unit === "px", "DTCG dimension objects");
  ok(dtcg.color["primary-hover"].$description.includes("Derived"), "DTCG derived formula in $description");
  ok(dtcg.$schema.includes("2025.10"), "DTCG 2025.10 schema declared");
}

console.log("diff counts decisions, not derived followers");
{
  const state = { mode: "dark", density: "compact", motion: "reduced", radius: 10, space: 6, ratio: 1.333,
    tokensByMode: { light: { ...core.DEFAULTS.light, primary: "#b3001b", focus: "#b3001b", "primary-hover": "#8f0016" },
                    dark: { ...core.DEFAULTS.dark, ink: "#ffffff" } } };
  ok(core.diffTokens(state.tokensByMode.light, "light").join() === "primary",
    "primary edit counts once, followers excluded");
  ok(core.diffAllTokens(state.tokensByMode.light, "light").join() === "primary,primary-hover,focus",
    "raw diff still available");
  ok(core.diffGeometry(state).join() === "radius,space,ratio", "geometry diff");
  const enc = core.encodeConfig(state);
  ok(!/focus|primary-hover/.test(enc), "config encodes decisions only", enc);
  const dec = core.decodeConfig(enc);
  ok(dec.mode === "dark" && dec.density === "compact" && dec.motion === "reduced" &&
     dec.radius === 10 && dec.space === 6 && near(dec.ratio, 1.33), "conditions survive", enc);
  ok(dec.tokensByMode.light.primary === "#b3001b" && dec.tokensByMode.dark.ink === "#ffffff" &&
     Object.keys(dec.tokensByMode.light).length === 1, "per-mode diffs survive");
  const legacy = core.decodeConfig("light.comfortable.full.4.8.120;l-primary:b3001b,l-focus:b3001b");
  ok(legacy.tokensByMode.light.focus === "#b3001b", "v2 links carrying derived keys still decode");
  ok(core.decodeConfig("garbage") === null, "garbage config rejected");
  const clamped = core.decodeConfig("light.comfortable.full.99.99.999;l-primary:zzzzzz,l-ink:000000");
  ok(clamped.radius === 28 && clamped.space === 14 && clamped.ratio === 1.5 &&
     !clamped.tokensByMode.light.primary && clamped.tokensByMode.light.ink === "#000000",
    "out-of-range clamped, bad hex dropped");
}

console.log("component helpers");
ok(Object.keys(core.validateBooking({})).length === 5, "empty booking = 5 errors");
ok(core.parseDateDMY("27", "3", "2027") === "2027-03-27", "DD/MM/YYYY parses AU order");
ok(core.parseDateDMY("31", "2", "2027") === null && core.parseDateDMY("29", "2", "2028") === "2028-02-29",
  "real calendar dates only (leap year honoured)");
ok(core.parseDateDMY("", "", "") === null && core.parseDateDMY("1", "13", "2027") === null,
  "partial/impossible dates rejected");
ok(core.passwordScore("") === 0 && core.passwordScore("Abcdefghij1!xyz") === 4, "password score bounds");
ok(core.typeScale(1.2).map(s => s.px).join() === "13,16,19,23,28,33", "type scale at 1.2 incl. poster step");

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
