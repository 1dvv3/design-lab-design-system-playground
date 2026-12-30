"use strict";
/* Marlowe playground. One token object drives CSS variables, the YAML doc,
   the export panel, and the contrast checks. Pure helpers are exported for tests. */

var SKINS = {
  modern: { note: "Modern: warm neutrals, one green accent, hairline elevation.", radius: 10,
    light: { canvas:"#faf9f6", surface:"#fffdf9", "surface-2":"#f1ede3", ink:"#1c1a17", "ink-muted":"#5f594f", hairline:"#ddd6c9", primary:"#0f5c4d", "on-primary":"#ffffff", "primary-hover":"#0b463b", focus:"#0f5c4d", success:"#177245", warning:"#8a5200", danger:"#b3261e" },
    dark:  { canvas:"#14120f", surface:"#1d1a16", "surface-2":"#28231d", ink:"#f2ede3", "ink-muted":"#beb4a2", hairline:"#3a342b", primary:"#57c7a8", "on-primary":"#05231b", "primary-hover":"#7ad6bc", focus:"#57c7a8", success:"#5fc98b", warning:"#e0a63f", danger:"#ff8a80" } },
  tacky: { note: "Tacky: bubble gloss and dashed outlines, a deliberate parody. Contrast rules still hold.", radius: 22,
    light: { canvas:"#fff3fb", surface:"#ffffff", "surface-2":"#ffe3f4", ink:"#1a1a2e", "ink-muted":"#4c4468", hairline:"#e58ac6", primary:"#b8126e", "on-primary":"#ffffff", "primary-hover":"#940f5a", focus:"#6d28d9", success:"#137547", warning:"#8a5200", danger:"#c81e1e" },
    dark:  { canvas:"#241433", surface:"#331d4a", "surface-2":"#442763", ink:"#fff5fd", "ink-muted":"#e3c8f2", hairline:"#7b4ba8", primary:"#ff9fd6", "on-primary":"#3d0a2a", "primary-hover":"#ffb8e2", focus:"#8fd8ff", success:"#6fe3a5", warning:"#ffd166", danger:"#ff9d9d" } },
  brutalist: { note: "Brutalist: 3px borders, hard shadows, uppercase. Hover inverts the offset.", radius: 0,
    light: { canvas:"#ffffff", surface:"#ffffff", "surface-2":"#e8e8e8", ink:"#000000", "ink-muted":"#3d3d3d", hairline:"#000000", primary:"#ff4d00", "on-primary":"#000000", "primary-hover":"#ff7a3d", focus:"#0000ee", success:"#007a33", warning:"#8a5200", danger:"#c40000" },
    dark:  { canvas:"#000000", surface:"#111111", "surface-2":"#222222", ink:"#ffffff", "ink-muted":"#d6d6d6", hairline:"#ffffff", primary:"#d8ff00", "on-primary":"#000000", "primary-hover":"#eaff70", focus:"#d8ff00", success:"#00e676", warning:"#ffcc00", danger:"#ff7070" } },
  editorial: { note: "Editorial: serif display, paper ground, red used for rules and the primary action only.", radius: 2,
    light: { canvas:"#f7f5f0", surface:"#fffdf8", "surface-2":"#ede9df", ink:"#111110", "ink-muted":"#55554e", hairline:"#d8d2c4", primary:"#b3001b", "on-primary":"#ffffff", "primary-hover":"#8f0016", focus:"#b3001b", success:"#177245", warning:"#8a5200", danger:"#b3261e" },
    dark:  { canvas:"#171613", surface:"#201e1a", "surface-2":"#2a2721", ink:"#f3efe6", "ink-muted":"#c2bba9", hairline:"#3d382e", primary:"#ff7a6b", "on-primary":"#2b0905", "primary-hover":"#ffa294", focus:"#ff7a6b", success:"#6fce9b", warning:"#e5b45a", danger:"#ff9d94" } },
  terminal: { note: "Terminal: mono everywhere, one phosphor colour, square corners.", radius: 2,
    light: { canvas:"#f4f1e4", surface:"#fbf8ec", "surface-2":"#e9e3cf", ink:"#1d2a1a", "ink-muted":"#46573f", hairline:"#c9c2a6", primary:"#14632e", "on-primary":"#ffffff", "primary-hover":"#0e4d23", focus:"#14632e", success:"#14632e", warning:"#7a4d00", danger:"#a61c1c" },
    dark:  { canvas:"#0a0f0a", surface:"#10160f", "surface-2":"#18211a", ink:"#d9f2d9", "ink-muted":"#a4c2a4", hairline:"#2a3d2a", primary:"#33ff66", "on-primary":"#04150a", "primary-hover":"#7dff9e", focus:"#33ff66", success:"#33ff66", warning:"#ffb000", danger:"#ff7b7b" } }
};

var EDITABLE = [
  ["canvas","Canvas"],["surface","Surface"],["ink","Ink"],["ink-muted","Ink muted"],
  ["primary","Primary"],["on-primary","On primary"],["success","Success"],
  ["warning","Warning"],["danger","Danger"]
];

function hexToRgb(hex){
  var h = String(hex).replace("#","");
  if (h.length === 3) h = h.split("").map(function(c){return c+c;}).join("");
  return [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16)];
}
function relLum(hex){
  var rgb = hexToRgb(hex).map(function(v){
    v = v/255; return v <= 0.03928 ? v/12.92 : Math.pow((v+0.055)/1.055, 2.4);
  });
  return 0.2126*rgb[0] + 0.7152*rgb[1] + 0.0722*rgb[2];
}
function contrast(a,b){
  var la = relLum(a), lb = relLum(b);
  var hi = Math.max(la,lb), lo = Math.min(la,lb);
  return (hi+0.05)/(lo+0.05);
}
function validateBooking(v){
  var errors = {};
  if (!v.name || v.name.trim().length < 2) errors.name = "Add the name the booking is under.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email || "")) errors.email = "That email is missing a part. Check for an @ and a domain.";
  if (!v.room) errors.room = "Choose a room so we know what to hold.";
  if (!v.date) errors.date = "Pick a date.";
  else if (v.today && v.date < v.today) errors.date = "That date has passed. Pick a day from today onward.";
  if (!v.terms) errors.terms = "Tick the box to accept the cancellation terms.";
  return errors;
}
function passwordScore(p){
  if (!p) return 0;
  var s = 0;
  if (p.length >= 10) s++;
  if (p.length >= 14) s++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
  if (/\d/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p)) s++;
  return Math.min(s,4);
}
function tokensToCSS(t, radius, space){
  var lines = Object.keys(t).map(function(k){ return "  --"+k+": "+t[k]+";"; });
  lines.push("  --radius: "+radius+"px;", "  --radius-lg: "+Math.round(radius*1.6)+"px;", "  --space: "+space+"px;");
  return ":root {\n"+lines.join("\n")+"\n}";
}
function tokensToJSON(t, radius, space, ratio){
  return JSON.stringify({ color:t, radius:{ md:radius, lg:Math.round(radius*1.6) },
    spacing:{ unit:space }, type:{ ratio:ratio } }, null, 2);
}
function tokensToYAML(t, radius, space, ratio, skin, mode){
  var lines = ["name: Marlowe","skin: "+skin,"mode: "+mode,"colors:"];
  Object.keys(t).forEach(function(k){ lines.push('  '+k+': "'+t[k]+'"'); });
  lines.push("rounded: { md: \""+radius+"px\", lg: \""+Math.round(radius*1.6)+"px\" }");
  lines.push("spacing: { unit: \""+space+"px\" }");
  lines.push("typography: { ratio: "+ratio+", base: \"16px\" }");
  return lines.join("\n");
}
function sortRows(rows, key, dir){
  return rows.slice().sort(function(a,b){
    var x=a[key], y=b[key];
    if (typeof x === "number") return (x-y)*dir;
    return String(x).localeCompare(String(y))*dir;
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { SKINS, contrast, relLum, validateBooking, passwordScore,
    tokensToCSS, tokensToJSON, tokensToYAML, sortRows };
}

if (typeof document !== "undefined") {
(function(){
  var root = document.documentElement;
  var state = {
    variant: root.dataset.variant || "modern",
    mode: root.dataset.mode || "light",
    density: root.dataset.density || "comfortable",
    motion: root.dataset.motion || "full",
    tokens: {}, radius: 10, space: 8, ratio: 1.25, edited: false
  };
  var $ = function(id){ return document.getElementById(id); };

  function savePrefs(){
    try{ localStorage.setItem("marlowe-prefs", JSON.stringify(
      { variant:state.variant, mode:state.mode, density:state.density, motion:state.motion })); }catch(e){}
  }
  function loadSkin(){
    var skin = SKINS[state.variant];
    state.tokens = Object.assign({}, skin[state.mode]);
    state.radius = skin.radius; state.space = 8; state.ratio = 1.25; state.edited = false;
    $("radiusRange").value = state.radius; $("spaceRange").value = 8; $("ratioRange").value = 1.25;
    $("skinNote").textContent = skin.note;
    buildSwatches(); apply();
  }
  function apply(){
    Object.keys(state.tokens).forEach(function(k){ root.style.setProperty("--"+k, state.tokens[k]); });
    root.style.setProperty("--radius", state.radius+"px");
    root.style.setProperty("--radius-lg", Math.round(state.radius*1.6)+"px");
    root.style.setProperty("--space", state.space+"px");
    root.style.setProperty("--type-ratio", state.ratio);
    root.dataset.variant = state.variant; root.dataset.mode = state.mode;
    root.dataset.density = state.density; root.dataset.motion = state.motion;
    $("radiusOut").textContent = state.radius+"px";
    $("spaceOut").textContent = state.space+"px";
    $("ratioOut").textContent = Number(state.ratio).toFixed(2);
    var yaml = tokensToYAML(state.tokens, state.radius, state.space, Number(state.ratio).toFixed(2), state.variant, state.mode);
    $("yamlOut").innerHTML = yaml.split("\n").map(function(line){
      var m = line.match(/^(\s*[\w-]+:)(.*)$/);
      if (!m) return escapeHtml(line);
      return '<span class="tok-key">'+escapeHtml(m[1])+'</span><span class="tok-val">'+escapeHtml(m[2])+"</span>";
    }).join("\n");
    $("exportCss").textContent = tokensToCSS(state.tokens, state.radius, state.space);
    $("exportJson").textContent = tokensToJSON(state.tokens, state.radius, state.space, Number(state.ratio));
    $("exportYaml").textContent = yaml;
    var badge = $("docState");
    badge.textContent = state.edited ? "edited, not saved" : "in sync";
    badge.className = "badge " + (state.edited ? "badge-warn" : "badge-ok");
    renderTypeScale(); renderContrast(); syncControls(); savePrefs();
  }
  function escapeHtml(s){ return s.replace(/&/g,"&amp;").replace(/</g,"&lt;"); }
  function syncControls(){
    document.querySelectorAll("[data-variant-btn]").forEach(function(b){
      b.setAttribute("aria-pressed", String(b.dataset.variantBtn === state.variant)); });
    document.querySelectorAll("[data-density-btn]").forEach(function(b){
      b.setAttribute("aria-pressed", String(b.dataset.densityBtn === state.density)); });
    document.querySelectorAll("[data-motion-btn]").forEach(function(b){
      b.setAttribute("aria-pressed", String(b.dataset.motionBtn === state.motion)); });
    var mt = $("modeToggle");
    mt.textContent = state.mode === "dark" ? "Light" : "Dark";
    mt.setAttribute("aria-pressed", String(state.mode === "dark"));
    $("motionReport").textContent = state.motion === "full"
      ? "Motion is full: 160ms state changes on one easing curve. Your system reduced-motion setting still wins."
      : state.motion === "reduced"
      ? "Motion is reduced: durations drop to 60ms and looping decoration stops."
      : "Motion is off: state changes are instant, spinners and skeletons hold still.";
  }
  function buildSwatches(){
    $("swatchList").innerHTML = EDITABLE.map(function(pair){
      var key = pair[0];
      return '<div class="swatch"><input type="color" id="tok-'+key+'" data-token="'+key+'" value="'+state.tokens[key]+'" aria-label="'+pair[1]+' colour">'
        + '<label for="tok-'+key+'">'+pair[1]+'<output id="out-'+key+'">'+state.tokens[key]+'</output></label></div>';
    }).join("");
    $("swatchList").querySelectorAll("input[type=color]").forEach(function(input){
      input.addEventListener("input", function(){
        state.tokens[input.dataset.token] = input.value;
        if (input.dataset.token === "primary") { state.tokens.focus = input.value; state.tokens["primary-hover"] = input.value; }
        $("out-"+input.dataset.token).textContent = input.value;
        state.edited = true; apply();
      });
    });
  }
  function renderTypeScale(){
    var steps = [["caption",-1],["body",0],["card title",1],["section",2],["display",3]];
    $("typeScale").innerHTML = steps.map(function(s){
      var px = Math.round(16 * Math.pow(state.ratio, s[1]));
      return '<div><span class="ts-meta">'+s[0]+" "+px+'px</span><span style="font-size:'+px+'px;line-height:1.15">Room held for Tuesday</span></div>';
    }).join("");
  }
  function renderContrast(){
    var t = state.tokens;
    var pairs = [
      ["Ink on canvas", t.ink, t.canvas, 4.5], ["Ink muted on canvas", t["ink-muted"], t.canvas, 4.5],
      ["Ink on surface", t.ink, t.surface, 4.5], ["On primary on primary", t["on-primary"], t.primary, 4.5],
      ["Primary on canvas", t.primary, t.canvas, 3], ["Danger on canvas", t.danger, t.canvas, 4.5],
      ["Success on canvas", t.success, t.canvas, 4.5], ["Warning on canvas", t.warning, t.canvas, 4.5]
    ];
    $("contrastBody").innerHTML = pairs.map(function(p){
      var r = contrast(p[1], p[2]);
      var pass = r >= p[3];
      var label = r >= 7 ? "AAA" : pass ? "AA pass" : "Fails AA";
      return "<tr><td>"+p[0]+"</td><td class='num'>"+r.toFixed(2)+" : 1</td><td>"
        + '<span class="badge '+(pass ? "badge-ok" : "badge-bad")+'">'+label+"</span></td></tr>";
    }).join("");
  }

  /* toasts */
  var toastMsgs = { success:"Invoice 1042 paid. Receipt emailed.",
    warning:"Studio B has a booking ending 15 minutes before yours.",
    error:"Payment did not go through. The card was declined.",
    info:"A new room, the Annexe, opens for booking on Monday." };
  function toast(msg, kind){
    var stack = $("toastStack");
    while (stack.children.length >= 4) stack.firstChild.remove();
    var el = document.createElement("div");
    el.className = "toast " + (kind || "info");
    el.innerHTML = "<p></p><button type='button' aria-label='Dismiss notification'>x</button>";
    el.querySelector("p").textContent = msg;
    function dismiss(){ el.classList.add("leaving"); setTimeout(function(){ el.remove(); }, state.motion === "off" ? 0 : 200); }
    el.querySelector("button").addEventListener("click", dismiss);
    stack.appendChild(el);
    setTimeout(dismiss, 5200);
  }

  /* toolbar wiring */
  $("variantGroup").addEventListener("click", function(e){
    var b = e.target.closest("[data-variant-btn]"); if (!b) return;
    state.variant = b.dataset.variantBtn; loadSkin();
    toast("Skin: "+state.variant+". Same components, remapped tokens.", "info");
  });
  $("densityGroup").addEventListener("click", function(e){
    var b = e.target.closest("[data-density-btn]"); if (!b) return;
    state.density = b.dataset.densityBtn; apply(); measureTargets();
  });
  $("motionGroup").addEventListener("click", function(e){
    var b = e.target.closest("[data-motion-btn]"); if (!b) return;
    state.motion = b.dataset.motionBtn; apply();
  });
  $("modeToggle").addEventListener("click", function(){
    state.mode = state.mode === "dark" ? "light" : "dark"; loadSkin();
  });

  /* token editor wiring */
  $("radiusRange").addEventListener("input", function(e){ state.radius = +e.target.value; state.edited = true; apply(); });
  $("spaceRange").addEventListener("input", function(e){ state.space = +e.target.value; state.edited = true; apply(); });
  $("ratioRange").addEventListener("input", function(e){ state.ratio = +e.target.value; state.edited = true; apply(); });
  $("resetTokens").addEventListener("click", function(){ loadSkin(); toast("Tokens reset to the "+state.variant+" defaults.", "success"); });
  var accents = ["#0f5c4d","#b3001b","#1d4e89","#7a3b00","#4a2c82","#0e6b7a"];
  var accentIdx = 0;
  $("randomAccent").addEventListener("click", function(){
    accentIdx = (accentIdx+1) % accents.length;
    state.tokens.primary = accents[accentIdx]; state.tokens.focus = accents[accentIdx];
    state.tokens["primary-hover"] = accents[accentIdx]; state.edited = true;
    buildSwatches(); apply();
    toast("Accent set to "+accents[accentIdx]+". Check the contrast table before keeping it.", "info");
  });
  function copyText(text, done){
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function(){ toast(done, "success"); },
        function(){ toast("Copy was blocked by the browser. Select the text and copy it manually.", "warning"); });
    } else toast("Copy is not available here. Select the text and copy it manually.", "warning");
  }
  $("copyYaml").addEventListener("click", function(){
    copyText($("exportYaml").textContent, "YAML copied. Paste it into DESIGN.md."); });
  function activeExport(){
    if (!$("panel-json").hidden) return { text:$("exportJson").textContent, name:"marlowe-tokens.json" };
    if (!$("panel-yaml").hidden) return { text:$("exportYaml").textContent, name:"marlowe-tokens.yaml" };
    return { text:$("exportCss").textContent, name:"marlowe-tokens.css" };
  }
  $("copyExport").addEventListener("click", function(){ copyText(activeExport().text, "Export copied to the clipboard."); });
  $("downloadExport").addEventListener("click", function(){
    var ex = activeExport();
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([ex.text], { type:"text/plain" }));
    a.download = ex.name; a.click();
    setTimeout(function(){ URL.revokeObjectURL(a.href); }, 500);
    toast("Downloaded "+ex.name+".", "success");
  });

  /* tabs (shared behaviour, arrow keys) */
  document.querySelectorAll('[role="tablist"]').forEach(function(list){
    var tabs = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));
    function select(tab, focus){
      tabs.forEach(function(t){
        var on = t === tab;
        t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1;
        $(t.getAttribute("aria-controls")).hidden = !on;
      });
      if (focus) tab.focus();
    }
    tabs.forEach(function(tab, i){
      tab.addEventListener("click", function(){ select(tab, false); });
      tab.addEventListener("keydown", function(e){
        var next = null;
        if (e.key === "ArrowRight") next = tabs[(i+1) % tabs.length];
        if (e.key === "ArrowLeft") next = tabs[(i-1+tabs.length) % tabs.length];
        if (e.key === "Home") next = tabs[0];
        if (e.key === "End") next = tabs[tabs.length-1];
        if (next) { e.preventDefault(); select(next, true); }
      });
    });
  });

  /* buttons */
  document.querySelectorAll("[data-toast]").forEach(function(b){
    b.addEventListener("click", function(){ toast(b.dataset.toast, "success"); });
  });
  document.querySelectorAll("[data-toast-kind]").forEach(function(b){
    b.addEventListener("click", function(){ toast(toastMsgs[b.dataset.toastKind], b.dataset.toastKind); });
  });
  $("heroToast").addEventListener("click", function(){ toast("Tokens, components, and checks all read the same variables.", "info"); });
  $("loadingBtn").addEventListener("click", function(){
    var b = this; if (b.disabled) return;
    var original = b.textContent;
    b.disabled = true;
    b.innerHTML = '<span class="spinner" aria-hidden="true"></span> Sending';
    setTimeout(function(){ b.disabled = false; b.textContent = original;
      toast("Invoice sent to jordan@example.com.", "success"); }, 1100);
  });
  var ddBad = false;
  $("ddToggle").addEventListener("click", function(){
    ddBad = !ddBad;
    this.setAttribute("aria-pressed", String(ddBad));
    this.textContent = ddBad ? "Show the do" : "Show the don't";
    $("ddTitle").textContent = ddBad
      ? "Don't: three filled buttons, none of them named for its object."
      : "Do: one primary action, named for its object.";
    $("ddRow").innerHTML = ddBad
      ? '<button class="btn btn-primary" type="button">Submit</button><button class="btn btn-primary" type="button">OK</button><button class="btn btn-primary" type="button">Yes</button>'
      : '<button class="btn btn-primary" type="button">Pay invoice 1042</button><button class="btn btn-secondary" type="button">Download PDF</button>';
    $("ddDemo").classList.toggle("dd-bad", ddBad);
  });

  /* form */
  var form = $("bookingForm");
  function setError(id, msg){
    var input = $(id), err = $("e-"+id.slice(2));
    if (!err) return;
    err.textContent = msg || ""; err.hidden = !msg;
    if (input) input.setAttribute("aria-invalid", msg ? "true" : "false");
  }
  form.addEventListener("submit", function(e){
    e.preventDefault();
    var today = new Date(); today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
    var values = { name:$("f-name").value, email:$("f-email").value, room:$("f-room").value,
      date:$("f-date").value, terms:$("f-terms").checked, today:today.toISOString().slice(0,10) };
    var errors = validateBooking(values);
    ["f-name","f-email","f-room","f-date","f-terms"].forEach(function(id){
      setError(id, errors[id.slice(2)] || ""); });
    var status = $("formStatus");
    var firstBad = ["f-name","f-email","f-room","f-date","f-terms"].filter(function(id){ return errors[id.slice(2)]; })[0];
    if (firstBad) {
      status.textContent = "A few fields need attention before this can be sent.";
      status.className = "form-status";
      $(firstBad).focus();
    } else {
      status.textContent = "Request sent: "+values.room+" on "+values.date+" for "+values.name.trim()+". A confirmation is on its way to "+values.email+".";
      status.className = "form-status ok";
      toast("Booking request sent for "+values.date+".", "success");
    }
  });
  ["f-name","f-email","f-room","f-date"].forEach(function(id){
    $(id).addEventListener("input", function(){ setError(id, ""); });
  });
  $("f-terms").addEventListener("change", function(){ setError("f-terms", ""); });
  $("formReset").addEventListener("click", function(){
    setTimeout(function(){
      ["f-name","f-email","f-room","f-date","f-terms"].forEach(function(id){ setError(id, ""); });
      $("formStatus").textContent = ""; $("notesCount").textContent = "0";
    }, 0);
  });
  $("f-notes").addEventListener("input", function(){ $("notesCount").textContent = this.value.length; });

  /* controls panel */
  var passLabels = ["not set","weak","fair","good","strong"];
  $("f-pass").addEventListener("input", function(){
    var s = passwordScore(this.value);
    var meter = $("passMeter");
    meter.style.width = (s*25)+"%";
    meter.style.background = s <= 1 ? "var(--danger)" : s === 2 ? "var(--warning)" : "var(--success)";
    $("passHint").textContent = "Strength: "+passLabels[s]+(this.value && this.value.length < 10 ? ". Use at least 10 characters." : "");
  });
  $("passToggle").addEventListener("click", function(){
    var input = $("f-pass"), show = input.type === "password";
    input.type = show ? "text" : "password";
    this.textContent = show ? "Hide" : "Show";
    this.setAttribute("aria-pressed", String(show));
  });
  $("f-guests").addEventListener("input", function(){ $("guestsOut").textContent = this.value; });
  [["switchReminders","Email reminders"],["switchPublic","Public listing"]].forEach(function(pair){
    $(pair[0]).addEventListener("click", function(){
      var on = this.getAttribute("aria-checked") !== "true";
      this.setAttribute("aria-checked", String(on));
      toast(pair[1]+" turned "+(on ? "on" : "off")+".", "info");
    });
  });
  var rooms = ["Studio A","Studio B","Hall"];
  $("f-search").addEventListener("input", function(){
    var q = this.value.trim().toLowerCase();
    var hits = rooms.filter(function(r){ return r.toLowerCase().indexOf(q) !== -1; });
    $("searchResult").textContent = hits.length
      ? hits.length+(hits.length === 1 ? " room matches: " : " rooms match: ")+hits.join(", ")+"."
      : "No rooms match. Try studio or hall.";
  });
  var chairs = 2;
  function setChairs(n){
    chairs = Math.max(0, Math.min(20, n));
    $("chairCount").textContent = chairs;
  }
  $("chairMinus").addEventListener("click", function(){ setChairs(chairs-1); });
  $("chairPlus").addEventListener("click", function(){ setChairs(chairs+1); });

  /* dashboard */
  var week = [["Mon",6],["Tue",9],["Wed",7],["Thu",12],["Fri",10],["Sat",14],["Sun",4]];
  var maxBar = Math.max.apply(null, week.map(function(d){ return d[1]; }));
  $("weekBars").innerHTML = week.map(function(d){
    return '<div class="bar-col"><button type="button" class="bar" style="height:'+Math.round(d[1]/maxBar*100)
      +'%" data-day="'+d[0]+'" data-count="'+d[1]+'" aria-pressed="false" aria-label="'+d[0]+': '+d[1]+' bookings"></button>'
      + '<span class="bar-day">'+d[0]+"</span></div>";
  }).join("");
  $("weekBars").addEventListener("click", function(e){
    var b = e.target.closest(".bar"); if (!b) return;
    $("weekBars").querySelectorAll(".bar").forEach(function(x){ x.setAttribute("aria-pressed","false"); });
    b.setAttribute("aria-pressed","true");
    $("barReadout").textContent = b.dataset.day+": "+b.dataset.count+" bookings (sample data).";
  });
  var occ = 72;
  $("occSim").addEventListener("click", function(){
    occ = occ >= 100 ? 58 : Math.min(100, occ+7);
    $("occNum").textContent = occ;
    var bar = $("occBar");
    bar.setAttribute("aria-valuenow", occ);
    bar.querySelector("span").style.width = occ+"%";
    toast(occ >= 100 ? "Fully booked. The next request joins the waitlist." : "Booking added. Occupancy is now "+occ+"%.", "info");
  });

  /* table */
  var bookings = [
    { guest:"Jordan Ellis", room:"Studio A", date:"2027-01-05", total:56, status:"Confirmed" },
    { guest:"Sam Whitaker", room:"Hall", date:"2027-01-09", total:240, status:"Confirmed" },
    { guest:"Priya Nair", room:"Studio B", date:"2027-01-06", total:90, status:"Pending" },
    { guest:"Alex Morgan", room:"Studio A", date:"2027-01-12", total:28, status:"Cancelled" },
    { guest:"Riley Chen", room:"Studio B", date:"2027-01-08", total:112, status:"Confirmed" },
    { guest:"Noor Haddad", room:"Hall", date:"2027-01-15", total:180, status:"Pending" }
  ];
  var sortKey = "date", sortDir = 1;
  function badgeFor(status){
    var cls = status === "Confirmed" ? "badge-ok" : status === "Pending" ? "badge-warn" : "badge-bad";
    return '<span class="badge '+cls+'">'+status+"</span>";
  }
  function renderTable(){
    var filter = $("statusFilter").value;
    var rows = bookings.filter(function(b){ return filter === "all" || b.status === filter; });
    rows = sortRows(rows, sortKey, sortDir);
    $("bookingBody").innerHTML = rows.map(function(b){
      return "<tr><td>"+b.guest+"</td><td>"+b.room+"</td><td>"+b.date+"</td><td class='num'>$"+b.total+"</td><td>"+badgeFor(b.status)+"</td></tr>";
    }).join("");
    $("tableEmpty").hidden = rows.length > 0;
    $("bookingTable").hidden = rows.length === 0;
    $("rowCount").textContent = rows.length+(rows.length === 1 ? " booking shown." : " bookings shown.");
    document.querySelectorAll("[data-sort]").forEach(function(btn){
      var active = btn.dataset.sort === sortKey;
      btn.innerHTML = btn.textContent.replace(/\s*[▲▼]$/,"") + (active ? ' <span class="arrow">'+(sortDir === 1 ? "▲" : "▼")+"</span>" : "");
      btn.setAttribute("aria-label", "Sort by "+btn.dataset.sort+(active ? (sortDir === 1 ? ", ascending" : ", descending") : ""));
    });
  }
  $("statusFilter").addEventListener("change", renderTable);
  $("clearFilter").addEventListener("click", function(){ $("statusFilter").value = "all"; renderTable(); });
  document.querySelectorAll("[data-sort]").forEach(function(btn){
    btn.addEventListener("click", function(){
      if (sortKey === btn.dataset.sort) sortDir = -sortDir;
      else { sortKey = btn.dataset.sort; sortDir = 1; }
      renderTable();
    });
  });

  /* modal with focus trap */
  var lastFocus = null;
  function openModal(from){
    lastFocus = from || document.activeElement;
    $("modalBackdrop").hidden = false;
    $("modalCancel").focus();
  }
  function closeModal(){
    $("modalBackdrop").hidden = true;
    if (lastFocus) lastFocus.focus();
  }
  $("openModal").addEventListener("click", function(){ openModal(this); });
  $("dangerBtn").addEventListener("click", function(){ openModal(this); });
  $("openModal2").addEventListener("click", function(){
    $("modalTitle").textContent = "Revenue breakdown, June";
    $("modalBody").textContent = "Hall hire $2,410, studio hire $1,870, minus $128 in card fees. Sample figures for a fictional venue.";
    $("modalConfirm").textContent = "Got it";
    openModal(this);
  });
  $("modalCancel").addEventListener("click", function(){ resetModal(); closeModal(); });
  $("modalConfirm").addEventListener("click", function(){
    var wasDelete = this.textContent.indexOf("Delete") !== -1;
    resetModal(); closeModal();
    toast(wasDelete ? "Studio B deleted in this demo. Nothing real was harmed." : "Breakdown closed.", wasDelete ? "warning" : "info");
  });
  function resetModal(){
    $("modalTitle").textContent = "Delete Studio B?";
    $("modalBody").textContent = "Its 14 upcoming bookings will be cancelled and guests emailed. This cannot be undone.";
    $("modalConfirm").textContent = "Delete room";
  }
  $("modalBackdrop").addEventListener("click", function(e){ if (e.target === this) { resetModal(); closeModal(); } });
  document.addEventListener("keydown", function(e){
    if ($("modalBackdrop").hidden) return;
    if (e.key === "Escape") { resetModal(); closeModal(); return; }
    if (e.key !== "Tab") return;
    var focusables = Array.prototype.slice.call(
      $("modalBackdrop").querySelectorAll("button:not([disabled])"));
    var first = focusables[0], last = focusables[focusables.length-1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  /* empty + loading demos */
  var inboxOriginal = $("inboxDemo").innerHTML;
  function wireInbox(){
    var b = $("inboxClear"); if (!b) return;
    b.addEventListener("click", function(){
      $("inboxDemo").innerHTML = '<div class="empty" style="padding:12px 0">'
        + '<p class="card-title">Inbox zero</p><p class="muted">No unread messages. New ones will land here.</p>'
        + '<button class="btn btn-ghost btn-sm" type="button" id="inboxRestore">Bring the messages back</button></div>';
      $("inboxRestore").addEventListener("click", function(){
        $("inboxDemo").innerHTML = inboxOriginal; wireInbox();
      });
      toast("All messages marked read.", "success");
    });
  }
  wireInbox();
  function wireSkeleton(){
    var b = $("skeletonBtn"); if (!b || b.dataset.wired) return; b.dataset.wired = "1";
    b.addEventListener("click", function(){
      var box = $("skeletonDemo");
      box.innerHTML = '<div class="skeleton" aria-label="Loading bookings"><span></span><span></span><span></span></div>';
      setTimeout(function(){
        box.innerHTML = '<p class="muted">3 bookings loaded: pottery class, choir practice, board meeting.</p>'
          + '<button class="btn btn-secondary btn-sm" type="button" id="skeletonBtn">Reload list</button>';
        wireSkeleton();
      }, state.motion === "off" ? 300 : 1100);
    });
  }

  /* a11y panel */
  $("focusDemo").addEventListener("click", function(){ $("focusTarget").focus(); });
  function measureTargets(){
    var els = Array.prototype.slice.call(document.querySelectorAll("main .btn, main .icon-btn, main input, main select"));
    var heights = els.filter(function(el){ return el.offsetParent !== null; })
      .map(function(el){ return Math.round(el.getBoundingClientRect().height); });
    if (!heights.length) return;
    var min = Math.min.apply(null, heights);
    var under = heights.filter(function(h){ return h < 44; }).length;
    $("targetReport").textContent = "Measured "+heights.length+" visible controls in the main column. Smallest is "+min
      +"px tall; "+under+" sit under the 44px touch guideline"
      +(state.density === "compact" ? " because compact density trades target size for rows on screen. Switch back to comfortable for touch layouts." : ". Small buttons are 40px by design and meant for pointer use.");
  }
  $("remeasure").addEventListener("click", measureTargets);

  wireSkeleton();
  loadSkin();
  renderTable();
  measureTargets();
})();
}
