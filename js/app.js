(function(){
  "use strict";

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function(){
      navigator.serviceWorker.register("sw.js").catch(function(){ /* offline install just won't be available */ });
    });
  }

  /* ---------------- appearance (light / dark / system) ---------------- */
  var THEME_KEY = "marigold_theme";
  var themeMeta = document.querySelector('meta[name="theme-color"]');
  var darkQuery = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  function applyTheme(pref){
    if(pref === "light" || pref === "dark"){
      document.documentElement.setAttribute("data-theme", pref);
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
    var resolvedDark = pref === "dark" || (pref !== "light" && darkQuery && darkQuery.matches);
    if(themeMeta) themeMeta.setAttribute("content", resolvedDark ? "#1A150F" : "#F2600C");
    document.querySelectorAll("#themeSeg .seg-btn").forEach(function(b){
      b.setAttribute("aria-pressed", b.getAttribute("data-theme-choice") === pref ? "true" : "false");
    });
  }
  var themePref = localStorage.getItem(THEME_KEY) || "system";
  applyTheme(themePref);
  var themeSeg = document.getElementById("themeSeg");
  if(themeSeg){
    themeSeg.addEventListener("click", function(e){
      var btn = e.target.closest(".seg-btn");
      if(!btn) return;
      themePref = btn.getAttribute("data-theme-choice");
      localStorage.setItem(THEME_KEY, themePref);
      applyTheme(themePref);
    });
  }
  if(darkQuery){
    darkQuery.addEventListener("change", function(){
      if((localStorage.getItem(THEME_KEY) || "system") === "system") applyTheme("system");
    });
  }

  /* ---------------- storage ---------------- */
  var KEYS = {
    settings: "marigold_settings",
    cycles: "marigold_cycles",
    logs: "marigold_logs",
    checkins: "marigold_checkins",
    journal: "marigold_journal"
  };

  function load(key, fallback){
    try{
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    }catch(e){ return fallback; }
  }
  function save(key, value){
    try{ localStorage.setItem(key, JSON.stringify(value)); }catch(e){ /* storage unavailable: app still works this session */ }
  }

  var settings = load(KEYS.settings, { cycleLength: 28, periodLength: 5 });
  var cycles = load(KEYS.cycles, []);     // [{id, startDate: "YYYY-MM-DD"}]
  var logs = load(KEYS.logs, []);         // [{id, date, symptoms:[], flow, mood, note}]
  var checkins = load(KEYS.checkins, {}); // { "YYYY-MM-DD": true }
  var journal = load(KEYS.journal, []);   // [{id, ts, note}]

  var SYMPTOMS = ["Cramps","Headache","Fatigue","Bloating","Backache","Acne","Tender breasts","Nausea","Cravings","Insomnia"];

  function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,7); }
  // Every save announces through both a toast (sighted users) and this
  // visually-hidden aria-live region (screen readers), from one call site.
  // Clearing the text first forces a re-announcement even for the same
  // message twice in a row (e.g. two "Entry saved." in quick succession).
  var liveRegion = document.getElementById("liveRegion");
  var toastEl = document.getElementById("toast");
  var toastTimer = null;
  function showToast(msg){
    if(!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    if(toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function(){ toastEl.classList.remove("show"); }, 1800);
  }
  function announce(msg){
    showToast(msg);
    if(!liveRegion) return;
    liveRegion.textContent = "";
    window.setTimeout(function(){ liveRegion.textContent = msg; }, 30);
  }
  // Pops the digits only when the value actually changed, so loading the
  // same numbers back in on every render (every tab switch) stays silent.
  function setStat(id, val){
    var el = document.getElementById(id);
    if(!el) return;
    var str = String(val);
    if(el.textContent === str) return;
    el.textContent = str;
    el.classList.remove("pop");
    void el.offsetWidth; // restart the animation if it's already mid-run
    el.classList.add("pop");
  }
  function todayISO(){ return new Date().toISOString().slice(0,10); }
  function parseISO(s){ var p = s.split("-"); return new Date(+p[0], +p[1]-1, +p[2]); }
  function daysBetween(a,b){ return Math.round((parseISO(b) - parseISO(a)) / 86400000); }
  function addDays(s, n){ var d = parseISO(s); d.setDate(d.getDate()+n); return d.toISOString().slice(0,10); }
  function fmtDate(s){
    var d = parseISO(s);
    return d.toLocaleDateString(undefined, { month:"short", day:"numeric", year: (d.getFullYear()!==new Date().getFullYear()? "numeric": undefined) });
  }

  /* ---------------- custom dropdown (Flow, Mood) + date picker ---------------- */
  // A plain <select>'s open panel, and a native <input type="date">'s calendar
  // popup, are both drawn by the platform, not this page -- on some systems
  // that's a dense, flat system menu/calendar that looks like it belongs to a
  // different app. These build a real listbox and a real month-grid calendar
  // instead (role="listbox"/"option" and a <button>+grid-of-buttons date
  // picker, both with arrow/Home/End/Enter/Escape keys) out of elements this
  // page already owns and styles, so neither ever breaks from the
  // flower/petal language everywhere else. Both return a tiny object with a
  // plain `.value` getter/setter and `.onChange(fn)`, so the rest of the app
  // can treat them exactly like the native control each replaces. Only one
  // of either kind stays open at a time (shared `closeOpenDropdown`).
  // Replaces window.confirm() for every destructive action in this app (erase
  // all data, delete a journal entry) with a themed dialog instead of the
  // browser's own unstyled alert box. Returns a Promise<boolean>, so a call
  // site reads just like confirm() did: confirmDialog(msg).then(ok => ...).
  function confirmDialog(message, okLabel){
    var overlay = document.getElementById("confirmOverlay");
    var msgEl = document.getElementById("confirmMsg");
    var okBtn = document.getElementById("confirmOkBtn");
    var cancelBtn = document.getElementById("confirmCancelBtn");
    msgEl.textContent = message;
    okBtn.textContent = okLabel || "Remove";
    var previousFocus = document.activeElement;
    overlay.classList.add("active");
    cancelBtn.focus();
    return new Promise(function(resolve){
      function cleanup(result){
        overlay.classList.remove("active");
        okBtn.removeEventListener("click", onOk);
        cancelBtn.removeEventListener("click", onCancel);
        overlay.removeEventListener("keydown", onKeydown);
        overlay.removeEventListener("click", onBackdrop);
        if(previousFocus && previousFocus.focus) previousFocus.focus();
        resolve(result);
      }
      function onOk(){ cleanup(true); }
      function onCancel(){ cleanup(false); }
      function onBackdrop(e){ if(e.target === overlay) cleanup(false); }
      function onKeydown(e){
        if(e.key === "Escape"){ e.stopPropagation(); cleanup(false); return; }
        if(e.key === "Tab"){
          e.preventDefault();
          (document.activeElement === okBtn ? cancelBtn : okBtn).focus();
        }
      }
      okBtn.addEventListener("click", onOk);
      cancelBtn.addEventListener("click", onCancel);
      overlay.addEventListener("keydown", onKeydown);
      overlay.addEventListener("click", onBackdrop);
    });
  }

  var closeOpenDropdown = null;
  function makeDropdown(rootId){
    var root = document.getElementById(rootId);
    var btn = root.querySelector(".dd-btn");
    var label = root.querySelector(".dd-label");
    var list = root.querySelector(".dd-list");
    var options = Array.prototype.slice.call(list.querySelectorAll('[role="option"]'));
    var value = "", changeHandlers = [];

    options.forEach(function(o, i){ o.id = rootId + "_opt" + i; });

    function render(){
      var opt = options.filter(function(o){ return o.dataset.value === value; })[0] || options[0];
      label.textContent = opt ? opt.textContent : "";
      options.forEach(function(o){ o.setAttribute("aria-selected", o === opt ? "true" : "false"); });
    }
    function setValue(v, fire){
      value = v;
      render();
      if(fire) changeHandlers.forEach(function(fn){ fn(value); });
    }
    function focusedOption(){ return options.filter(function(o){ return o.classList.contains("focus"); })[0] || options[0]; }
    function moveFocus(o){
      options.forEach(function(x){ x.classList.remove("focus"); });
      o.classList.add("focus");
      list.setAttribute("aria-activedescendant", o.id);
      o.scrollIntoView({ block: "nearest" });
    }
    function isOpen(){ return !list.hidden; }
    function open(){
      if(closeOpenDropdown && closeOpenDropdown !== close) closeOpenDropdown();
      list.hidden = false;
      btn.setAttribute("aria-expanded", "true");
      root.classList.add("open");
      var current = options.filter(function(o){ return o.dataset.value === value; })[0] || options[0];
      moveFocus(current);
      list.focus();
      closeOpenDropdown = close;
    }
    function close(){
      list.hidden = true;
      btn.setAttribute("aria-expanded", "false");
      root.classList.remove("open");
      if(closeOpenDropdown === close) closeOpenDropdown = null;
    }

    btn.addEventListener("click", function(){ isOpen() ? close() : open(); });
    options.forEach(function(o){
      o.addEventListener("click", function(){ setValue(o.dataset.value, true); close(); btn.focus(); });
      o.addEventListener("mouseenter", function(){ moveFocus(o); });
    });
    list.addEventListener("keydown", function(e){
      var cur = focusedOption(), idx = options.indexOf(cur);
      if(e.key === "ArrowDown"){ e.preventDefault(); moveFocus(options[Math.min(options.length-1, idx+1)]); }
      else if(e.key === "ArrowUp"){ e.preventDefault(); moveFocus(options[Math.max(0, idx-1)]); }
      else if(e.key === "Home"){ e.preventDefault(); moveFocus(options[0]); }
      else if(e.key === "End"){ e.preventDefault(); moveFocus(options[options.length-1]); }
      else if(e.key === "Enter" || e.key === " "){ e.preventDefault(); setValue(cur.dataset.value, true); close(); btn.focus(); }
      else if(e.key === "Escape"){ e.preventDefault(); e.stopPropagation(); close(); btn.focus(); }
      else if(e.key === "Tab"){ close(); }
    });
    document.addEventListener("click", function(e){
      if(isOpen() && !root.contains(e.target)) close();
    });

    render();
    var api = {};
    Object.defineProperty(api, "value", { get: function(){ return value; }, set: function(v){ setValue(v, false); } });
    api.onChange = function(fn){ changeHandlers.push(fn); };
    return api;
  }

  function makeDatePicker(rootId){
    var root = document.getElementById(rootId);
    var btn = root.querySelector(".dp-btn");
    var label = root.querySelector(".dd-label");
    var panel = root.querySelector(".dp-panel");
    var monthLbl = root.querySelector(".dp-month");
    var grid = root.querySelector(".dp-grid");
    var prevBtn = root.querySelector('[data-dir="-1"]');
    var nextBtn = root.querySelector('[data-dir="1"]');
    var value = "", viewYear, viewMonth, changeHandlers = [];

    function pad2n(n){ return n < 10 ? "0" + n : "" + n; }
    function isoOf(y, m, d){ return y + "-" + pad2n(m + 1) + "-" + pad2n(d); }
    function fmtLabel(iso){
      if(!iso) return "Choose a date";
      return parseISO(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
    }
    function render(){ label.textContent = fmtLabel(value); }
    function setValue(v, fire){
      value = v;
      render();
      if(fire) changeHandlers.forEach(function(fn){ fn(value); });
    }
    function buildGrid(){
      monthLbl.textContent = new Date(viewYear, viewMonth, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });
      grid.innerHTML = "";
      var firstDow = new Date(viewYear, viewMonth, 1).getDay();
      var daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
      var daysInPrev = new Date(viewYear, viewMonth, 0).getDate();
      var todayIso = todayISO();
      var cells = [], i, d, pm, py, nm, ny;
      for(i = 0; i < firstDow; i++){
        d = daysInPrev - firstDow + 1 + i;
        pm = viewMonth - 1; py = viewYear;
        if(pm < 0){ pm = 11; py--; }
        cells.push({ iso: isoOf(py, pm, d), day: d, outside: true });
      }
      for(d = 1; d <= daysInMonth; d++) cells.push({ iso: isoOf(viewYear, viewMonth, d), day: d, outside: false });
      var remaining = (7 - (cells.length % 7)) % 7;
      for(i = 1; i <= remaining; i++){
        nm = viewMonth + 1; ny = viewYear;
        if(nm > 11){ nm = 0; ny++; }
        cells.push({ iso: isoOf(ny, nm, i), day: i, outside: true });
      }
      cells.forEach(function(c){
        var cell = document.createElement("button");
        cell.type = "button";
        cell.className = "dp-day" + (c.outside ? " outside" : "") + (c.iso === todayIso ? " today" : "") + (c.iso === value ? " selected" : "");
        cell.textContent = c.day;
        cell.setAttribute("role", "gridcell");
        cell.dataset.iso = c.iso;
        cell.addEventListener("click", function(){ setValue(c.iso, true); close(); btn.focus(); });
        grid.appendChild(cell);
      });
    }
    function isOpen(){ return !panel.hidden; }
    function open(){
      if(closeOpenDropdown && closeOpenDropdown !== close) closeOpenDropdown();
      var base = value ? parseISO(value) : new Date();
      viewYear = base.getFullYear(); viewMonth = base.getMonth();
      buildGrid();
      panel.hidden = false;
      btn.setAttribute("aria-expanded", "true");
      root.classList.add("open");
      closeOpenDropdown = close;
    }
    function close(){
      panel.hidden = true;
      btn.setAttribute("aria-expanded", "false");
      root.classList.remove("open");
      if(closeOpenDropdown === close) closeOpenDropdown = null;
    }

    btn.addEventListener("click", function(){ isOpen() ? close() : open(); });
    prevBtn.addEventListener("click", function(){ viewMonth--; if(viewMonth < 0){ viewMonth = 11; viewYear--; } buildGrid(); });
    nextBtn.addEventListener("click", function(){ viewMonth++; if(viewMonth > 11){ viewMonth = 0; viewYear++; } buildGrid(); });
    // Escape has to be caught on root, not panel: open() never moves focus off
    // btn and into the grid (arrow-key day navigation isn't implemented here),
    // so a listener scoped to panel would never see the keypress at all.
    root.addEventListener("keydown", function(e){ if(e.key === "Escape" && isOpen()){ e.stopPropagation(); close(); btn.focus(); } });
    document.addEventListener("click", function(e){ if(isOpen() && !root.contains(e.target)) close(); });

    render();
    var api = {};
    Object.defineProperty(api, "value", { get: function(){ return value; }, set: function(v){ setValue(v, false); } });
    api.onChange = function(fn){ changeHandlers.push(fn); };
    return api;
  }

  /* ---------------- tabs ---------------- */
  // Staggers each card/row's entrance (reads the --i custom property set by indexCards()),
  // and restarts it by replaying the WAAPI animation so switching tabs feels alive instead
  // of an instant display:none swap.
  function indexCards(panel){
    var items = panel.querySelectorAll(".card, .row-item, .hero");
    items.forEach(function(el, i){ el.style.setProperty("--i", i); });
  }
  var prefersReducedMotion = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  function playPanelIn(panel){
    indexCards(panel);
    // CSS's prefers-reduced-motion rule can't reach this: it only zeroes CSS
    // animation/transition durations, never a JS Web Animations API call.
    if(!("animate" in panel) || (prefersReducedMotion && prefersReducedMotion.matches)) return;
    panel.animate(
      [{ opacity:0, transform:"translateY(6px)" }, { opacity:1, transform:"translateY(0)" }],
      { duration:220, easing:"cubic-bezier(.33,1,.68,1)" }
    );
  }

  var tabsEl = document.getElementById("tabs");
  tabsEl.addEventListener("click", function(e){
    var btn = e.target.closest("button[data-panel]");
    if(!btn) return;
    document.querySelectorAll("nav.tabs button").forEach(function(b){ b.classList.toggle("active", b===btn); });
    var target = document.getElementById("panel-"+btn.dataset.panel);
    document.querySelectorAll(".panel").forEach(function(p){ p.classList.toggle("active", p === target); });
    if(btn.dataset.panel === "insights") renderInsights();
    playPanelIn(target);
    // All five panels share one scroll container, so switching tabs otherwise
    // keeps whatever scroll position the previous tab was left at, and a short
    // viewport could land mid-page on a tab whose header content was never seen.
    document.querySelector("main").scrollTop = 0;
  });

  /* ---------------- quick exit decoy ---------------- */
  var decoy = document.getElementById("decoy");
  var realAppRegions = [document.querySelector("header.top"), document.querySelector("main"), document.getElementById("tabs")];
  // Quick exit has to hide the real app from assistive tech too, not just visually:
  // otherwise a screen-reader or keyboard user could still reach Marigold's controls
  // while the decoy is shown, defeating the whole point of the feature.
  // Persisted (not just in-memory) so a reload -- which phones trigger on
  // their own via backgrounding, OS memory pressure, or a stray pull-to-
  // refresh, not only a deliberate close -- restores the decoy instead of
  // silently exposing the real app. See the inline script right after the
  // decoy's markup, which reads this same flag before first paint.
  function showDecoy(){
    try{ localStorage.setItem("marigold_decoy_active", "1"); }catch(e){}
    document.title = "Weather";
    decoy.classList.add("active");
    realAppRegions.forEach(function(el){ if(el){ el.setAttribute("aria-hidden","true"); el.inert = true; } });
    document.getElementById("decoyExit").focus();
  }
  function hideDecoy(){
    try{ localStorage.removeItem("marigold_decoy_active"); }catch(e){}
    document.title = "Marigold";
    decoy.classList.remove("active");
    realAppRegions.forEach(function(el){ if(el){ el.removeAttribute("aria-hidden"); el.inert = false; } });
  }
  document.getElementById("exitBtn").addEventListener("click", showDecoy);
  document.getElementById("decoyExit").addEventListener("click", hideDecoy);
  document.getElementById("decoyTemp").textContent = (60 + Math.floor(Math.random()*20)) + "°";
  document.addEventListener("keydown", function(e){ if(e.key === "Escape") showDecoy(); });

  /* ---------------- derived cycle stats ---------------- */
  function sortedCycles(){
    return cycles.slice().sort(function(a,b){ return a.startDate < b.startDate ? -1 : 1; });
  }
  function cycleLengths(){
    var sc = sortedCycles(), out = [];
    for(var i=1;i<sc.length;i++) out.push({ from: sc[i-1].startDate, to: sc[i].startDate, len: daysBetween(sc[i-1].startDate, sc[i].startDate) });
    return out;
  }
  function lastCycleStart(){
    var sc = sortedCycles();
    return sc.length ? sc[sc.length-1].startDate : null;
  }

  // Weighted-trend prediction: recent cycles count more than old ones (exponential
  // weighting), and a least-squares slope across logged cycles catches a cycle that's
  // gradually lengthening or shortening, instead of just averaging everything flat.
  function predictCycleLength(){
    var lens = cycleLengths();
    if(!lens.length) return { length: settings.cycleLength || 28, trend: 0, n: 0 };
    var n = lens.length, alpha = 0.65, weights = [], i;
    for(i=0;i<n;i++) weights.push(Math.pow(alpha, n-1-i));
    var wsum = weights.reduce(function(a,b){ return a+b; }, 0);
    var weightedAvg = 0;
    for(i=0;i<n;i++) weightedAvg += weights[i]*lens[i].len;
    weightedAvg /= wsum;

    var trend = 0;
    if(n >= 3){
      var sumX=0,sumY=0,sumXY=0,sumXX=0;
      for(i=0;i<n;i++){ sumX+=i; sumY+=lens[i].len; sumXY+=i*lens[i].len; sumXX+=i*i; }
      var denom = n*sumXX - sumX*sumX;
      if(denom !== 0) trend = (n*sumXY - sumX*sumY) / denom;
    }

    var predicted = weightedAvg + trend*0.5;
    var observed = lens.map(function(l){ return l.len; });
    var lo = Math.max(15, Math.min.apply(null, observed) - 3);
    var hi = Math.min(60, Math.max.apply(null, observed) + 3);
    predicted = Math.min(hi, Math.max(lo, predicted));
    return { length: Math.round(predicted), trend: trend, n: n };
  }

  /* ---------------- shared: a real marigold petal shape ---------------- */
  // A real Tagetes ray floret is a ruffled, slightly fringed paddle, not a
  // smooth pointed oval -- French-marigold petals especially have a wavy,
  // crested margin. The two bumps flaring out partway up each side (the
  // "ruffle" term) and the wider, two-lobed dimple at the tip are what read
  // as "marigold" instead of "generic daisy icon." `seed` is a stable
  // per-petal number (pass the day/index) that jitters length, width and
  // rotation a few percent so a full ring of these doesn't look
  // machine-stamped -- real petals on the same bloom are never identical.
  // Builds one petal pointing straight up from (cx, cy - innerR) to
  // (cx, cy - innerR - len); the caller rotates it into place with a
  // wrapping <g transform="rotate(angle cx cy)">.
  function petalRand(seed){
    var x = Math.sin(seed * 12.9898 + 4.1414) * 43758.5453;
    return x - Math.floor(x); // deterministic 0..1, stable across re-renders
  }
  function petalJitter(seed){
    var a = petalRand(seed), b = petalRand(seed + 97.13), c = petalRand(seed + 211.7);
    return {
      len: 0.92 + a * 0.16,     // +/-8%
      hw: 0.90 + b * 0.2,       // +/-10%
      rot: (c - 0.5) * 4.5      // +/-2.25deg, applied by the caller
    };
  }
  function petalPath(cx, cy, innerR, len, hw, seed){
    if(seed !== undefined){
      var j = petalJitter(seed);
      len = len * j.len; hw = hw * j.hw;
    }
    var ruffle = hw * 0.16;
    var baseY = cy - innerR, tipY = cy - innerR - len, shoulderY = baseY - len*0.58;
    var bumpY = shoulderY - len*0.2, dimple = hw*0.3;
    return "M "+cx+" "+baseY+
      " C "+(cx-hw*0.52)+" "+(baseY-len*0.18)+" "+(cx-hw*0.92)+" "+(shoulderY+len*0.16)+" "+(cx-hw*0.98)+" "+shoulderY+
      " C "+(cx-hw*1.05)+" "+(shoulderY-len*0.06)+" "+(cx-hw*0.82-ruffle)+" "+(bumpY+len*0.05)+" "+(cx-hw*0.58)+" "+bumpY+
      " C "+(cx-hw*0.4)+" "+(bumpY-len*0.12)+" "+(cx-hw*0.3)+" "+(tipY+dimple*1.4)+" "+cx+" "+(tipY+dimple*0.3)+
      " C "+(cx+hw*0.3)+" "+(tipY+dimple*1.4)+" "+(cx+hw*0.4)+" "+(bumpY-len*0.12)+" "+(cx+hw*0.58)+" "+bumpY+
      " C "+(cx+hw*0.82+ruffle)+" "+(bumpY+len*0.05)+" "+(cx+hw*1.05)+" "+(shoulderY-len*0.06)+" "+(cx+hw*0.98)+" "+shoulderY+
      " C "+(cx+hw*0.92)+" "+(shoulderY+len*0.16)+" "+(cx+hw*0.52)+" "+(baseY-len*0.18)+" "+cx+" "+baseY+" Z";
  }

  // The center cluster is deliberately not a second ring of the same period/
  // fertile data the petals already carry — it's a dense, textured pattern
  // (three concentric rings, like a real disc floret cluster) that tracks a
  // different thing: how many days this cycle you've logged a symptom/mood
  // entry at all, regardless of what it said. A lit dot means "you logged
  // something that day" — never what you logged — so it stays a record of
  // attention, not a mood scoreboard.
  // A real disc-floret cluster packs in a Fibonacci spiral (the golden
  // angle, ~137.5deg), not tidy concentric rings -- that spiral, not a grid
  // of dots, is what makes the center of a real marigold (or sunflower,
  // daisy, anything in Asteraceae) look grown rather than drawn. Logged
  // slots alternate between gold and the deep rust accent (never a flat
  // single color) and vary slightly in size, the way real florets do.
  var GOLDEN_ANGLE = 137.50776 * Math.PI / 180;
  function buildCenterCluster(cx, cy, maxR, loggedDaySet){
    var out = "", n = 33;
    for(var i=0;i<n;i++){
      var day = i + 1;
      var logged = loggedDaySet.indexOf(day) !== -1;
      var frac = Math.sqrt((i + 0.5) / n);
      var r = frac * maxR;
      var a = i * GOLDEN_ANGLE;
      var x = cx + r*Math.sin(a), y = cy - r*Math.cos(a);
      var wobble = 0.85 + petalRand(day*3.3)*0.3;
      var size = (logged ? maxR*0.09 : maxR*0.05) * wobble;
      var fill = logged ? (i % 3 === 0 ? "var(--accent-deep)" : "var(--accent-mid)") : "var(--border)";
      out += '<circle cx="'+x.toFixed(2)+'" cy="'+y.toFixed(2)+'" r="'+size.toFixed(2)+'" fill="'+fill+'"'+
        (logged ? ' class="bloomed" style="animation-delay:'+(i*14)+'ms"' : "") + '/>';
    }
    return out;
  }

  /* ---------------- render: today (cycle flower) ---------------- */
  // One petal per day of the predicted cycle, radiating from a center bud —
  // the same technique as the Safety tab's monthly bloom, reused to read
  // period days, the fertile window, and today's place in the cycle, instead
  // of a dual-arc progress ring unrelated to anything else in the app.
  // Two plain decorative rings, un-tied to any day's data, packed in behind
  // the data ring purely to fill the bloom out. A real marigold has many more
  // rows of overlapping petals than any one ring of "days" could supply --
  // without these, the flower has one sparse ring of 20-some petals around a
  // wide open center, which reads as a daisy/sunflower silhouette, not a
  // dense marigold pompom. Static warm gradients, no data encoded, no title.
  function buildFillerRing(cx, cy, innerR, len, hw, count, gradId, seedBase){
    var out = "";
    for(var i=0;i<count;i++){
      var angle = (i/count)*360 + 360/count/2 + petalJitter(seedBase+i).rot;
      out += '<g transform="rotate('+angle+' '+cx+' '+cy+')"><path d="'+petalPath(cx,cy,innerR,len,hw,seedBase+i)+
        '" fill="url(#'+gradId+')" stroke="var(--ink-soft)" stroke-width="0.8" opacity="0.92"/></g>';
    }
    return out;
  }

  function buildCycleFlowerSVG(cycleTotal, periodLen, fertileStartDay, fertileEndDay, dayOfCycle, hasData, loggedDaySet){
    var petals = "", bloomedCount = 0;
    for(var day = 1; day <= cycleTotal; day++){
      var isPeriod = hasData && day <= periodLen;
      var isFertile = hasData && day >= fertileStartDay && day <= fertileEndDay;
      var isToday = hasData && day === dayOfCycle;
      // A real marigold ray floret isn't one flat color: it fades from a
      // deeper tone near the disc to a brighter one at the tip. Period
      // petals get that base-to-tip blood-red gradient -- the same red used
      // for the symptom chip, the legend swatch, and the period stat, so
      // every period-specific marker in the app reads as one consistent
      // color, distinct from the general marigold orange everything else
      // (check-ins, buttons, chrome) uses. Fertile-window petals get a muted
      // sage green instead of a third shade of the same family — grounded in
      // the plant's own foliage, not an arbitrary new brand color — so
      // period and fertile read as two actually distinct colors.
      var fill = isPeriod ? "url(#cfPeriodGrad)" : isFertile ? "url(#cfFertileGrad)" : "var(--accent-soft)";
      var stroke = isToday ? "var(--ink)" : "var(--ink-soft)";
      var sw = isToday ? 2.2 : 1.1;
      var angle = (day / cycleTotal) * 360 + petalJitter(day).rot;
      var delay = bloomedCount * 18;
      bloomedCount++;
      petals += '<g transform="rotate('+angle+' 111 111)"><path d="'+petalPath(111,111,60,44,15,day)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+
        '" class="bloomed" style="animation-delay:'+delay+'ms"></path></g>';
    }
    var defs = '<defs>' +
      '<linearGradient id="cfPeriodGrad" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="var(--blood-mid)"/><stop offset="0.55" stop-color="var(--blood)"/><stop offset="1" stop-color="var(--blood-deep)"/></linearGradient>' +
      '<linearGradient id="cfFertileGrad" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="var(--sage)"/><stop offset="1" stop-color="var(--sage-deep)"/></linearGradient>' +
      '<linearGradient id="cfFillA" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="var(--accent-mid)"/><stop offset="1" stop-color="var(--accent)"/></linearGradient>' +
      '<linearGradient id="cfFillB" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--accent-deep)"/></linearGradient>' +
      '</defs>';
    var cluster = buildCenterCluster(111, 111, 20, loggedDaySet || []);
    var fillB = buildFillerRing(111, 111, 19, 17, 6.5, 16, "cfFillB", 900);
    var fillA = buildFillerRing(111, 111, 34, 24, 9, 22, "cfFillA", 600);
    return '<svg class="cycle-svg" viewBox="0 0 222 222">' + defs +
      '<circle cx="111" cy="111" r="60" fill="var(--accent-soft)"/>' +
      '<g class="flower-spin-slow">' + fillB + '</g>' + fillA + cluster + petals + '</svg>';
  }

  function renderToday(){
    var last = lastCycleStart();
    var prediction = predictCycleLength();
    var avgLen = prediction.length;
    var periodLen = settings.periodLength || 5;
    setStat("statCycleLen", avgLen);
    setStat("statPeriodLen", periodLen);
    setStat("statCount", cycles.length);

    var pill = document.getElementById("todayPill"), headline = document.getElementById("todayHeadline"), sub = document.getElementById("todaySub");
    var flowerWrap = document.getElementById("cycleFlowerSvg");
    var legend = document.getElementById("ringLegend"), trendNote = document.getElementById("trendNote");

    if(!last){
      pill.textContent = "Cycle tracking";
      headline.textContent = "No periods logged yet";
      sub.textContent = "Once you log one period start date, Marigold can begin estimating your cycle. Two or more and it starts predicting your next one, weighting your most recent cycles more heavily.";
      flowerWrap.innerHTML = buildCycleFlowerSVG(avgLen, periodLen, 0, 0, 0, false);
      legend.style.display = "none";
      trendNote.style.display = "none";
    } else {
      var today = todayISO();
      var dayOfCycle = daysBetween(last, today) + 1;
      var nextPredicted = addDays(last, avgLen);
      var daysUntil = daysBetween(today, nextPredicted);
      var ovulation = addDays(nextPredicted, -14);
      var fertileStart = addDays(ovulation, -5);
      var fertileEnd = addDays(ovulation, 1);

      pill.textContent = "Cycle day " + dayOfCycle;
      if(daysUntil <= 0){
        headline.textContent = "Due now";
        sub.textContent = "Predicted start was " + fmtDate(nextPredicted) + ", weighted toward your " + prediction.n + " most recent logged period" + (prediction.n===1?"":"s") + ".";
      } else {
        headline.textContent = daysUntil + " day" + (daysUntil===1?"":"s") + " to go";
        sub.textContent = "Predicted for " + fmtDate(nextPredicted) + (prediction.n>=2 ? ", fertile window around " + fmtDate(fertileStart) + "–" + fmtDate(fertileEnd) + "." : ". Log one more period to see a fertile window.");
      }

      var cycleTotal = avgLen;
      var fertileStartDay = daysBetween(last, fertileStart) + 1;
      var fertileEndDay = daysBetween(last, fertileEnd) + 1;
      // Which cycle-days have a symptom/mood log at all, regardless of what
      // it says -- this is what the center cluster tracks, not period/fertile.
      var loggedDaySet = logs.filter(function(l){ return l.date >= last && l.date <= today; })
        .map(function(l){ return daysBetween(last, l.date) + 1; });
      flowerWrap.innerHTML = buildCycleFlowerSVG(cycleTotal, periodLen, fertileStartDay, fertileEndDay, dayOfCycle, true, loggedDaySet);
      legend.style.display = "flex";

      if(prediction.n >= 3 && Math.abs(prediction.trend) >= 0.4){
        trendNote.innerHTML = prediction.trend > 0
          ? "Your cycles have been running <b>longer</b> lately, so the prediction leans into that."
          : "Your cycles have been running <b>shorter</b> lately, so the prediction leans into that.";
        trendNote.style.display = "block";
      } else {
        trendNote.style.display = "none";
      }
    }

    var ci = document.getElementById("checkinBtn");
    var didToday = !!checkins[todayISO()];
    ci.innerHTML = didToday
      ? '<svg class="tick" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path pathLength="1" d="M4 13l5 5L20 6"/></svg><span>Checked in for today</span>'
      : "I'm safe today";
    ci.className = "checkin-btn " + (didToday ? "done" : "todo");
  }

  document.getElementById("checkinBtn").addEventListener("click", function(){
    checkins[todayISO()] = true;
    save(KEYS.checkins, checkins);
    renderToday();
    renderBloom();
    var ringWrap = document.querySelector(".ring-wrap");
    if(ringWrap){
      ringWrap.classList.remove("beat");
      void ringWrap.offsetWidth; // restart the animation even on repeat clicks
      ringWrap.classList.add("beat");
    }
  });

  var quickLogDate = makeDatePicker("dpQuick");
  var quickLogBtn = document.getElementById("quickLogBtn");
  quickLogDate.value = todayISO();
  function updateQuickLogBtn(){ quickLogBtn.disabled = !quickLogDate.value; }
  quickLogDate.onChange(updateQuickLogBtn);
  updateQuickLogBtn();
  quickLogBtn.addEventListener("click", function(){
    var v = quickLogDate.value;
    if(!v) return;
    cycles.push({ id: uid(), startDate: v });
    save(KEYS.cycles, cycles);
    renderAll();
    announce("Period start logged.");
  });

  /* ---------------- render: log ---------------- */
  var chipsWrap = document.getElementById("symptomChips");
  var saveLogBtn = document.getElementById("saveLogBtn");
  var symFlow = makeDropdown("ddFlow"), symMood = makeDropdown("ddMood"), symNote = document.getElementById("symNote");
  function updateSaveLogBtn(){
    var hasSymptom = !!chipsWrap.querySelector("input:checked");
    saveLogBtn.disabled = !(hasSymptom || symFlow.value || symMood.value || symNote.value.trim());
  }
  SYMPTOMS.forEach(function(name, i){
    var id = "sym_" + i;
    var label = document.createElement("label");
    label.className = "chip";
    label.innerHTML = '<input type="checkbox" id="'+id+'" name="symptom" autocomplete="off" value="'+name+'"><span>'+name+'</span>';
    chipsWrap.appendChild(label);
    label.querySelector("input").addEventListener("change", function(){ label.classList.toggle("checked", this.checked); updateSaveLogBtn(); });
  });
  symFlow.onChange(updateSaveLogBtn);
  symMood.onChange(updateSaveLogBtn);
  symNote.addEventListener("input", updateSaveLogBtn);
  updateSaveLogBtn();

  var symDate = makeDatePicker("dpSym");
  symDate.value = todayISO();

  saveLogBtn.addEventListener("click", function(){
    var date = symDate.value || todayISO();
    var symptoms = Array.prototype.slice.call(chipsWrap.querySelectorAll("input:checked")).map(function(i){ return i.value; });
    var flow = symFlow.value;
    var mood = symMood.value;
    var note = symNote.value.trim();
    if(!symptoms.length && !flow && !mood && !note) return;
    logs.push({ id: uid(), date: date, symptoms: symptoms, flow: flow, mood: mood, note: note });
    save(KEYS.logs, logs);
    chipsWrap.querySelectorAll("input:checked").forEach(function(i){ i.checked=false; i.closest(".chip").classList.remove("checked"); });
    symFlow.value = "";
    symMood.value = "";
    symNote.value = "";
    updateSaveLogBtn();
    renderAll();
    announce("Entry saved.");
  });

  function renderCycleList(){
    var wrap = document.getElementById("cycleList");
    var sc = sortedCycles().slice().reverse();
    if(!sc.length){ wrap.innerHTML = '<div class="empty">No periods logged yet.</div>'; return; }
    wrap.innerHTML = "";
    sc.forEach(function(c){
      var row = document.createElement("div");
      row.className = "row-item";
      row.innerHTML = '<div class="meta"><b>'+fmtDate(c.startDate)+'</b><span>period start</span></div>';
      var btn = document.createElement("button");
      btn.className = "del"; btn.textContent = "Remove";
      btn.addEventListener("click", function(){
        confirmDialog("Remove this period start? This can't be undone.", "Remove").then(function(ok){
          if(!ok) return;
          cycles = cycles.filter(function(x){ return x.id !== c.id; });
          save(KEYS.cycles, cycles);
          renderAll();
        });
      });
      row.appendChild(btn);
      wrap.appendChild(row);
    });
  }

  function renderSymptomList(){
    var wrap = document.getElementById("symptomList");
    var sl = logs.slice().sort(function(a,b){ return a.date < b.date ? 1 : -1; }).slice(0,12);
    if(!sl.length){ wrap.innerHTML = '<div class="empty">No entries logged yet.</div>'; return; }
    wrap.innerHTML = "";
    sl.forEach(function(l){
      var parts = [];
      if(l.symptoms.length) parts.push(l.symptoms.join(", "));
      if(l.flow) parts.push("flow: " + l.flow);
      if(l.mood) parts.push("mood: " + l.mood);
      var row = document.createElement("div");
      row.className = "row-item";
      row.innerHTML = '<div class="meta"><b>'+fmtDate(l.date)+'</b><span>'+(parts.join(" · ") || "note only")+'</span></div>';
      var btn = document.createElement("button");
      btn.className = "del"; btn.textContent = "Remove";
      btn.addEventListener("click", function(){
        confirmDialog("Remove this entry? This can't be undone.", "Remove").then(function(ok){
          if(!ok) return;
          logs = logs.filter(function(x){ return x.id !== l.id; });
          save(KEYS.logs, logs);
          renderAll();
        });
      });
      row.appendChild(btn);
      wrap.appendChild(row);
    });
  }

  /* ---------------- insights (on-device only) ---------------- */
  function renderInsights(){
    var intro = document.getElementById("insightIntro");
    var barsWrap = document.getElementById("insightBars");
    var histWrap = document.getElementById("cycleLenHistory");

    var sc = sortedCycles();
    if(sc.length < 1 || logs.length < 2){
      intro.textContent = "Log at least one period and a few symptom entries to see patterns here. Everything below is calculated from what you've logged on this device. Nothing is uploaded.";
      barsWrap.innerHTML = '<div class="empty">Not enough data yet.</div>';
    } else {
      intro.textContent = "Based on " + logs.length + " symptom entries and " + sc.length + " logged period" + (sc.length===1?"":"s") + ", calculated entirely on this phone.";
      var counts = {};
      SYMPTOMS.forEach(function(s){ counts[s] = 0; });
      var preWindowEntries = 0;
      logs.forEach(function(l){
        var nextStart = null;
        for(var i=0;i<sc.length;i++){ if(sc[i].startDate >= l.date){ nextStart = sc[i].startDate; break; } }
        if(!nextStart) return;
        var gap = daysBetween(l.date, nextStart);
        if(gap >= 0 && gap <= 5){
          preWindowEntries++;
          l.symptoms.forEach(function(s){ if(counts[s] !== undefined) counts[s]++; });
        }
      });
      var ranked = Object.keys(counts).map(function(k){ return { name:k, n:counts[k] }; }).filter(function(x){ return x.n>0; }).sort(function(a,b){ return b.n-a.n; }).slice(0,6);
      if(!ranked.length || preWindowEntries === 0){
        barsWrap.innerHTML = '<div class="empty">No symptom entries have landed in the 5 days before a logged period yet.</div>';
      } else {
        var max = ranked[0].n;
        barsWrap.innerHTML = "";
        var fills = [];
        ranked.forEach(function(r, idx){
          var row = document.createElement("div");
          row.className = "bar-row";
          row.style.setProperty("--i", idx);
          row.innerHTML = '<div class="label">'+r.name+'</div><div class="bar-track"><div class="bar-fill"></div></div><div class="count">'+r.n+'</div>';
          barsWrap.appendChild(row);
          fills.push({ el: row.querySelector(".bar-fill"), pct: Math.round(r.n/max*100) });
        });
        // Bars are inserted at width:0 (see CSS) so they have something to
        // grow from; wait a frame for that to paint, then set the real
        // widths, which the CSS transition + per-row delay animates in.
        requestAnimationFrame(function(){
          requestAnimationFrame(function(){
            fills.forEach(function(f){ f.el.style.width = f.pct + "%"; });
          });
        });
      }
    }

    var lens = cycleLengths();
    if(!lens.length){
      histWrap.innerHTML = '<div class="empty">Log a second period start to see cycle lengths here.</div>';
    } else {
      histWrap.innerHTML = "";
      lens.slice().reverse().forEach(function(l){
        var row = document.createElement("div");
        row.className = "row-item";
        row.innerHTML = '<div class="meta"><b>'+l.len+' days</b><span>'+fmtDate(l.from)+' → '+fmtDate(l.to)+'</span></div>';
        histWrap.appendChild(row);
      });
    }
  }

  /* ---------------- safety: monthly bloom + journal ---------------- */
  function pad2(n){ return n < 10 ? "0" + n : "" + n; }
  function buildBloomSVG(){
    var now = new Date();
    var year = now.getFullYear(), month = now.getMonth();
    var daysInMonth = new Date(year, month + 1, 0).getDate();
    var todayNum = now.getDate();
    var bloomedCount = 0;
    var outer = "", inner = "", center = "";
    for(var day = 1; day <= daysInMonth; day++){
      var iso = year + "-" + pad2(month + 1) + "-" + pad2(day);
      var bloomed = !!checkins[iso];
      var isToday = day === todayNum;
      var angle = (day / daysInMonth) * 360 + petalJitter(day).rot;
      // Real marigolds are bicolor and double-layered, not a single ring of
      // flat-colored petals: an outer ring that fades golden-to-rust base-to-
      // tip, and a shorter inner ring (offset a half-step) that fades
      // golden-to-orange — reference: a real Tagetes bloom's ray florets are
      // brighter near the disc and deepen toward the outer edge.
      var outerFill = bloomed ? "url(#bmOuterGrad)" : "var(--accent-soft)";
      var innerFill = bloomed ? "url(#bmInnerGrad)" : "var(--accent-soft)";
      // Unbloomed petals keep their pale, non-judgmental fill, but need a visible
      // outline (not just the near-invisible --border) or the whole ring of them
      // never reads as a flower shape until most days are filled in.
      var stroke = isToday ? "var(--accent)" : "var(--ink-soft)";
      var sw = isToday ? 1.6 : 1.1;
      // Staggered by bloom order (not raw day number), so the flower plays a quick
      // building-up sequence on every render instead of waiting out empty gaps.
      var delay = bloomed ? (bloomedCount * 45) : 0;
      if(bloomed) bloomedCount++;
      // The rotation that places each petal around the bud lives on the <g>, a
      // plain SVG attribute the bloom-in animation never touches; the path
      // only ever gets a CSS `transform` (scale) for the animation itself, so
      // the two never fight over the same property.
      outer += '<g transform="rotate('+angle+' 100 100)"><path d="'+petalPath(100,100,16,38,10,day)+'" fill="'+outerFill+'" stroke="'+stroke+'" stroke-width="'+sw+
        '" class="'+(bloomed?"bloomed":"")+'" style="animation-delay:'+delay+'ms"></path></g>';
      inner += '<g transform="rotate('+(angle + 360/daysInMonth/2)+' 100 100)"><path d="'+petalPath(100,100,9,24,6,day+500)+'" fill="'+innerFill+'" stroke="'+stroke+'" stroke-width="'+(sw*0.8)+
        '" class="'+(bloomed?"bloomed":"")+'" style="animation-delay:'+(delay+20)+'ms"></path></g>';
      // The center bud is made of the same days as the petals, just zoomed
      // way in: one tiny disc-floret dot per day, in the same ring order and
      // the same build-up stagger, so the whole flower -- petals and bud --
      // blooms in as one piece instead of the center feeling bolted on.
      var rad = angle * Math.PI / 180;
      var fx = 100 + 8.2 * Math.sin(rad), fy = 100 - 8.2 * Math.cos(rad);
      center += '<circle cx="'+fx+'" cy="'+fy+'" r="'+(bloomed?1.5:0.9)+'" fill="'+(bloomed?"var(--accent-mid)":"var(--border)")+
        '" class="'+(bloomed?"bloomed":"")+'" style="animation-delay:'+(delay+35)+'ms"></circle>';
    }
    var defs = '<defs>' +
      '<linearGradient id="bmOuterGrad" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="var(--accent-mid)"/><stop offset="0.55" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--accent-deep)"/></linearGradient>' +
      '<linearGradient id="bmInnerGrad" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="var(--accent-mid)"/><stop offset="1" stop-color="var(--accent)"/></linearGradient>' +
      '<linearGradient id="bmFillGrad" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--accent-deep)"/></linearGradient>' +
      '</defs>';
    // A plain decorative ring, un-tied to any day, packed between the bud
    // and the two data rings -- without it the center is one bare disc and
    // the whole thing reads as a sparse daisy instead of a dense pompom.
    var fillRing = buildFillerRing(100, 100, 5, 11, 4.5, 14, "bmFillGrad", 300);
    return {
      svg: '<svg class="bloom-svg" viewBox="0 0 200 200" aria-hidden="true">' + defs +
        '<circle cx="100" cy="100" r="13" fill="var(--accent-deep)"/>' +
        '<g class="flower-spin-slow">' + fillRing + '</g>' + inner + outer + center + '</svg>',
      bloomedCount: bloomedCount,
      daysInMonth: daysInMonth,
      monthName: now.toLocaleDateString(undefined, { month: "long" })
    };
  }
  function renderBloom(){
    var built = buildBloomSVG();
    var wrap = document.getElementById("streakGrid");
    if(wrap) wrap.innerHTML = built.svg;
    var caption = document.getElementById("bloomCaption");
    if(caption) caption.textContent = built.bloomedCount + " of " + built.daysInMonth + " days this month, " + built.monthName;
  }

  var journalNote = document.getElementById("journalNote");
  var saveJournalBtn = document.getElementById("saveJournalBtn");
  function updateSaveJournalBtn(){ saveJournalBtn.disabled = !journalNote.value.trim(); }
  journalNote.addEventListener("input", updateSaveJournalBtn);
  updateSaveJournalBtn();
  saveJournalBtn.addEventListener("click", function(){
    var note = journalNote.value.trim();
    if(!note) return;
    journal.push({ id: uid(), ts: new Date().toISOString(), note: note });
    save(KEYS.journal, journal);
    journalNote.value = "";
    updateSaveJournalBtn();
    renderJournal();
    announce("Journal entry added.");
  });

  function renderJournal(){
    var wrap = document.getElementById("journalList");
    var jl = journal.slice().reverse();
    if(!jl.length){ wrap.innerHTML = '<div class="empty">No journal entries yet.</div>'; return; }
    wrap.innerHTML = "";
    jl.forEach(function(j){
      var d = new Date(j.ts);
      var row = document.createElement("div");
      row.className = "row-item";
      row.innerHTML = '<div class="meta"><b>'+d.toLocaleDateString(undefined,{month:"short",day:"numeric"})+'</b><span>'+j.note.slice(0,80)+(j.note.length>80?"…":"")+'</span></div>';
      var btn = document.createElement("button");
      btn.className = "del"; btn.textContent = "Remove";
      btn.addEventListener("click", function(){
        // Unlike cycle/symptom entries, a journal entry may be someone's only
        // record of an incident, so losing one to a stray tap costs more.
        confirmDialog("Remove this journal entry? This can't be undone.", "Remove").then(function(ok){
          if(!ok) return;
          journal = journal.filter(function(x){ return x.id !== j.id; });
          save(KEYS.journal, journal);
          renderJournal();
        });
      });
      row.appendChild(btn);
      wrap.appendChild(row);
    });
  }

  /* ---------------- settings ---------------- */
  document.getElementById("setCycleLen").value = settings.cycleLength || 28;
  document.getElementById("setPeriodLen").value = settings.periodLength || 5;
  // Explicit +/- buttons replace the native number spinner (another classic
  // stock-OS control) with the app's own petal-cornered button language.
  document.querySelectorAll(".step-btn").forEach(function(b){
    b.addEventListener("click", function(){
      var input = document.getElementById(b.dataset.target);
      var step = parseInt(b.dataset.step, 10);
      var min = input.min !== "" ? parseInt(input.min, 10) : -Infinity;
      var max = input.max !== "" ? parseInt(input.max, 10) : Infinity;
      var cur = parseInt(input.value, 10);
      if(isNaN(cur)) cur = min;
      input.value = Math.min(max, Math.max(min, cur + step));
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  });
  document.getElementById("saveSettingsBtn").addEventListener("click", function(){
    var cl = parseInt(document.getElementById("setCycleLen").value, 10);
    var pl = parseInt(document.getElementById("setPeriodLen").value, 10);
    settings.cycleLength = (cl>=15 && cl<=60) ? cl : settings.cycleLength;
    settings.periodLength = (pl>=1 && pl<=14) ? pl : settings.periodLength;
    save(KEYS.settings, settings);
    renderAll();
    announce("Defaults saved.");
  });

  document.getElementById("wipeBtn").addEventListener("click", function(){
    confirmDialog("This permanently erases everything Marigold has stored on this device: cycles, logs, check-ins and your journal. This cannot be undone. Continue?", "Erase everything").then(function(ok){
      if(!ok) return;
      cycles = []; logs = []; checkins = {}; journal = [];
      Object.keys(KEYS).forEach(function(k){ try{ localStorage.removeItem(KEYS[k]); }catch(e){} });
      renderAll();
      announce("All Marigold data erased.");
    });
  });

  function renderAll(){
    renderToday();
    renderCycleList();
    renderSymptomList();
    renderBloom();
    renderJournal();
    if(document.getElementById("panel-insights").classList.contains("active")) renderInsights();
    document.querySelectorAll(".panel").forEach(indexCards);
  }

  renderAll();

  /* ---------------- one-time intro bloom ---------------- */
  var introOverlay = document.getElementById("introOverlay");
  if(introOverlay && introOverlay.classList.contains("show")){
    var petals = "", introPetalCount = 20, introBloomed = 0;
    for(var ip = 0; ip < introPetalCount; ip++){
      var introAngle = (ip / introPetalCount) * 360 + petalJitter(ip).rot;
      var introDelay = introBloomed * 35; introBloomed++;
      petals += '<g transform="rotate('+introAngle+' 90 90)"><path d="'+petalPath(90,90,46,34,11,ip)+
        '" fill="url(#introGrad)" stroke="var(--ink-soft)" stroke-width="1" class="bloomed" style="animation-delay:'+introDelay+'ms"></path></g>';
    }
    var introCluster = buildCenterCluster(90, 90, 24, [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33]);
    var introFill = buildFillerRing(90, 90, 23, 18, 7, 16, "introFillGrad", 1200);
    document.getElementById("introFlowerSvg").innerHTML =
      '<svg viewBox="0 0 180 180"><defs><linearGradient id="introGrad" x1="0" y1="1" x2="0" y2="0">' +
      '<stop offset="0" stop-color="var(--accent-mid)"/><stop offset="0.55" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--accent-deep)"/></linearGradient>' +
      '<linearGradient id="introFillGrad" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--accent-deep)"/></linearGradient></defs>' +
      petals + '<circle cx="90" cy="90" r="24" fill="var(--surface)"/>' +
      '<g class="flower-spin-slow">' + introFill + '</g>' + introCluster + '</svg>';

    var introDismissed = false;
    function dismissIntro(){
      if(introDismissed) return;
      introDismissed = true;
      introOverlay.classList.add("hide");
      try{ localStorage.setItem("marigold_intro_seen", "1"); }catch(e){}
      window.setTimeout(function(){ introOverlay.style.display = "none"; }, 420);
    }
    introOverlay.addEventListener("click", dismissIntro);
    introOverlay.addEventListener("keydown", function(e){
      if(e.key === "Enter" || e.key === " " || e.key === "Escape") dismissIntro();
    });
    introOverlay.focus();
    // Tapping through is instant, but nobody should feel stuck waiting to
    // realize they can -- it dismisses itself once the sequence has played.
    window.setTimeout(dismissIntro, 2600);
  }
})();
