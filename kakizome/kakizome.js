/* ---------- ことしの もくひょう（かきぞめ） ----------
   ゆびで 筆の じを かいて、ひとやすみごやの かけじく（本だなの ひだり）に かざる。1ねんに 1まい。
   まいとし 1がつ 2か 9:00 から（2027ねん から）。なんまいか かいて（MAX まい まで）1まいに きめる。きめたら、つぎの としの 1がつ 2か 9:00 まで かえられない。
   じは 絵では なく 筆の うごき（x, y, ふとさ）で のこす：かるく、どの 大きさでも きれいに かける。
   きろく：stats.goals = {"2027":{at:"2027-01-01", s:[[R, x,y,w, dx,dy,w, …], …]}}（この たんまつ だけ。どこにも おくらない）
   きめる まえの かみ：stats.goalDrafts = {y:"2027", list:[s, …], now:かきかけの s}（きめたら けす）
   かく かみは はば 1000・たかさ 2000。かけじくの 絵（scroll.webp）を かえる ときは、絵の しろい かみの 場所 PAPER も かえる（字は そのまま つかえる） */
(function(root){
  "use strict";
  const PW = 1000, PH = 2000;
  const PAPER = {ratio:.386, x:.1528, y:.262, w:.6917, h:.548};     // ratio：絵の はば ÷ たかさ。ほかは 絵に たいする わりあい
  // 字を おく 場所：しろい かみの まんなかに、1:2 の まま はいる いちばん 大きい しかく
  const SHEET = (({ratio:r, x, y, w, h}) => { const W = Math.min(w, h*PW/PH/r), H = W*r*PH/PW; return {ratio:r, x:x + (w-W)/2, y:y + (h-H)/2, w:W, h:H}; })(PAPER);
  const FIRST = 2027, START_H = 33, MAX = 5;                      // START_H：1がつ 1にち 0:00 から 1がつ 2か 9:00 まで の じかん
  // いま どの としの もくひょうか：1がつ 2か 9:00 に つぎの としに かわる（それまでは まえの としの ものを かざって おく）
  const yearOf = d => { const t = new Date(d); t.setHours(t.getHours() - START_H); return t.getFullYear(); };
  const startOf = y => new Date(y, 0, 1, START_H).getTime();
  const INK = "#1E1A18", FUTOSA = [["ふとい",64],["ふつう",44],["ほそい",28]];

  /* ---- 筆 ---- */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // はやさ（1ミリびょうに すすむ ながさ）→ ふとさ：ゆっくりは ふとく、はやいと ほそく
  const byPace = (R, v) => R * clamp(1.18 - .2 * v, .5, 1.12);
  function startStroke(R, x, y, t){ return {R, p:[[x, y, R*.72]], x, y, t, v:0, far:0}; }
  function addPoint(s, x, y, t){
    const l = s.p[s.p.length-1], dt = Math.max(1, t - s.t), dx = x - s.x, dy = y - s.y, d = Math.hypot(dx, dy);
    s.v += (d/dt - s.v) * .35; s.x = x; s.y = y; s.t = t;
    const nx = l[0] + (x - l[0])*.72, ny = l[1] + (y - l[1])*.72, step = Math.hypot(nx - l[0], ny - l[1]);      // ふるえを すこし ならす
    if(step < 6) return;
    s.far += step;
    s.p.push([nx, ny, l[2] + (byPace(s.R, s.v) - l[2]) * clamp(step / (s.R*1.6), .05, .6)]);
  }
  // ゆびを はなした とき：はやければ「はらい」（だんだん ほそく）、とまって いれば「とめ」（すこし おさえる）
  function endStroke(s, t){
    const p = s.p, n = p.length, l = p[n-1];
    if(t - s.t > 60) s.v = 0;
    if(Math.hypot(s.x - l[0], s.y - l[1]) > 2){ p.push([s.x, s.y, l[2]]); s.far += Math.hypot(s.x - l[0], s.y - l[1]); }
    if(s.far < s.R*.5){ s.p = [[p[0][0], p[0][1], s.R*.95]]; }                                                   // てん
    else if(s.v > .9){
      const tip = clamp(.85 - (s.v - .9)*.65, .05, .85);                                                          // すこし はやい だけなら、すこしだけ ほそく
      const len = Math.min(s.far*.5, s.R*(2.5 + 2*Math.min(2, s.v))); let back = 0;
      for(let i = p.length-1; i >= 0 && back < len; i--){ p[i][2] *= tip + (1-tip)*Math.pow(back/len, .75); if(i) back += Math.hypot(p[i][0]-p[i-1][0], p[i][1]-p[i-1][1]); }
    }else{ const e = p[p.length-1]; e[2] = Math.min(s.R*1.12, e[2]*1.14); }
    return pack(s);
  }
  // かるく する：まっすぐな ところの 点を へらして（ふとさも みる）、まえの 点との 差で もつ
  function thin(p, eps){
    if(p.length < 3) return p;
    const a = p[0], b = p[p.length-1], ab = [b[0]-a[0], b[1]-a[1], b[2]-a[2]], L = ab[0]**2 + ab[1]**2 + ab[2]**2 || 1; let far = 0, at = 0;
    for(let i = 1; i < p.length-1; i++){
      const q = [p[i][0]-a[0], p[i][1]-a[1], p[i][2]-a[2]], k = clamp((q[0]*ab[0] + q[1]*ab[1] + q[2]*ab[2]) / L, 0, 1), d = Math.hypot(q[0]-ab[0]*k, q[1]-ab[1]*k, q[2]-ab[2]*k);
      if(d > far){ far = d; at = i; }
    }
    return far <= eps ? [a, b] : [...thin(p.slice(0, at+1), eps).slice(0, -1), ...thin(p.slice(at), eps)];
  }
  function pack(s){
    const out = [s.R]; let x = 0, y = 0;
    thin(s.p, 2).forEach(q => { const X = Math.round(q[0]), Y = Math.round(q[1]); out.push(X - x, Y - y, Math.max(1, Math.round(q[2]))); x = X; y = Y; });
    return out;
  }
  function unpack(a){ const p = []; let x = 0, y = 0; for(let i = 1; i+2 < a.length; i += 3){ x += a[i]; y += a[i+1]; p.push([x, y, a[i+2]]); } return {R:a[0], p}; }
  const okStroke = a => Array.isArray(a) && a.length >= 4 && a.every(Number.isFinite);

  // 1ふでを ぬる：ななめ 45どの 穂先（だえん）を すきまなく ならべる。ほそく なった ところは かすれさせる
  const layer = document.createElement("canvas");
  function paint(cx, s, k){                                     // k：1000 → ピクセル
    const c = cx.canvas; if(layer.width !== c.width || layer.height !== c.height){ layer.width = c.width; layer.height = c.height; }
    const l = layer.getContext("2d"); l.setTransform(1,0,0,1,0,0); l.globalCompositeOperation = "source-over"; l.clearRect(0, 0, c.width, c.height);
    l.setTransform(k,0,0,k,0,0); l.fillStyle = INK; l.beginPath();
    const p = s.p, dab = (x, y, w) => { l.moveTo(x + w*Math.SQRT1_2, y + w*Math.SQRT1_2); l.ellipse(x, y, w, w*.74, Math.PI/4, 0, Math.PI*2); };
    dab(...p[0]);
    for(let i = 1; i < p.length; i++){
      const [x0,y0,w0] = p[i-1], [x1,y1,w1] = p[i], d = Math.hypot(x1-x0, y1-y0), n = Math.ceil(d / Math.max(1.5, Math.min(w0, w1)*.16));
      for(let j = 1; j <= n; j++){ const f = j/n; dab(x0+(x1-x0)*f, y0+(y1-y0)*f, w0+(w1-w0)*f); }
    }
    l.fill("nonzero");
    // かすれ：筆の すじに そって ほそく ぬく（ばしょは 筆の かきはじめで きまるので、いつも おなじ）
    l.globalCompositeOperation = "destination-out"; l.lineCap = "round";
    let seed = (Math.round(p[0][0])*73856093 ^ Math.round(p[0][1])*19349663) >>> 0; const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    for(let b = 0; b < 6; b++){
      const off = (b/5 - .5)*1.3 + (rnd()-.5)*.14, wide = .025 + rnd()*.045, edge = .74 - rnd()*.24; let pen = false, run = rnd()*200, went = 0;
      l.lineWidth = s.R*wide; l.beginPath();
      for(let i = 1; i < p.length; i++){
        const [x0,y0,w0] = p[i-1], [x1,y1,w1] = p[i], d = Math.hypot(x1-x0, y1-y0) || 1, nx = -(y1-y0)/d, ny = (x1-x0)/d, n = Math.max(1, Math.ceil(d/14));
        for(let j = 0; j <= n; j++){
          const f = j/n, w = w0+(w1-w0)*f, dry = w < s.R*edge && w > s.R*.24 && p.length > 2 && went + d*f > s.R*1.5 && ((run + d*f) % 260) < 170;
          const x = x0+(x1-x0)*f + nx*w*off*.8, y = y0+(y1-y0)*f + ny*w*off*.8;
          if(!dry) pen = false; else if(!pen){ l.moveTo(x, y); pen = true; } else l.lineTo(x, y);
        }
        run += d; went += d;
      }
      l.stroke();
    }
    cx.save(); cx.setTransform(1,0,0,1,0,0); cx.drawImage(layer, 0, 0); cx.restore();
  }
  function picture(strokes, width){                             // うしろが とうめいな 絵に する
    const c = document.createElement("canvas"); c.width = width; c.height = Math.round(width*PH/PW);
    const cx = c.getContext("2d"); strokes.filter(okStroke).forEach(a => paint(cx, unpack(a), width/PW)); return c;
  }

  /* ---- がめん ---- */
  function Kakizome(api){                                       // api：{stats, save, today, lock, done}
    const E = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; };
    const box = E(`<div class="nk-modal kz" id="kakizome" hidden>
      <div class="kz-write" role="dialog" aria-modal="true" aria-labelledby="kzT">
        <div class="kz-head"><button type="button" class="kz-b" id="kzQuit">やめる</button><h2 id="kzT" tabindex="-1">ことしの もくひょう</h2></div>
        <div class="kz-say"><img src="chars/mii_normal.webp" alt=""><p>ことしは なにを がんばる？<br>ゆびで おおきく かいてにゃ</p></div>
        <div class="kz-desk"><canvas id="kzC" aria-label="もくひょうを かく かみ"></canvas></div>
        <div class="kz-tools">
          <div class="kz-fude" role="group" aria-label="ふでの ふとさ">${FUTOSA.map(([n, r], i) => `<button type="button" class="kz-b" data-r="${r}" aria-pressed="${i === 1}"><i style="--r:${r}"></i>${n}</button>`).join("")}</div>
          <button type="button" class="kz-b" id="kzUndo">ひとつ<br>もどす</button>
          <button type="button" class="kz-b" id="kzClear">ぜんぶ<br>けす</button>
        </div>
        <button type="button" class="next" id="kzDone">できた！</button>
      </div>
      <div class="kz-pick" role="dialog" aria-modal="true" aria-labelledby="kzP" hidden>
        <div class="kz-head"><button type="button" class="kz-b" id="kzLater">あとで</button><h2 id="kzP" tabindex="-1">どれに する？</h2></div>
        <div class="kz-say"><img src="chars/mii_normal.webp" alt=""><p>なんまいか かいて<br>いちばん すきな じを えらんでにゃ</p></div>
        <div class="kz-kamis"></div>
        <div class="kz-btns"><button type="button" class="kz-b" id="kzToss">すてる</button><button type="button" class="next" id="kzPick">これに きめる</button></div>
      </div>
      <div class="kz-show" role="dialog" aria-modal="true" aria-labelledby="kzS" hidden>
        <div class="kz-t"><h2 id="kzS" tabindex="-1"></h2><p id="kzSub"></p></div>
        <div class="kz-jiku"><img src="kakizome/scroll.webp?v=${Kakizome.VER}" alt=""><img class="kz-ink" alt=""></div>
        <div class="kz-btns"></div>
      </div></div>`);
    document.body.append(box);
    const $ = s => box.querySelector(s), W = $(".kz-write"), S = $(".kz-show"), P = $(".kz-pick"), cv = $("#kzC"), cx = cv.getContext("2d"), base = document.createElement("canvas"), bx = base.getContext("2d");
    $(".kz-ink").style.cssText = `left:${SHEET.x*100}%;top:${SHEET.y*100}%;width:${SHEET.w*100}%;height:${SHEET.h*100}%`; $(".kz-jiku").style.setProperty("--ratio", SHEET.ratio);

    let R = FUTOSA[1][1], back = [], now = [], live = null, pid = null, k = 1, raf = 0;      // now：いまの 筆の ならび。back：もどす ための まえの ようす
    const year = () => yearOf(Date.now()), on = () => year() >= FIRST;
    const goal = () => { const g = (api.stats().goals || {})[year()]; return g && Array.isArray(g.s) && g.s.some(okStroke) ? g : null; };
    const drafts = () => { const s = api.stats(), d = s.goalDrafts; return d && d.y === String(year()) && Array.isArray(d.list) ? d.list : (s.goalDrafts = {y:String(year()), list:[]}).list; };
    let sel = 0;                                                 // えらんで いる かみ
    // かきかけも のこす（iPhone は うらに まわすと よみなおす ことが ある）。とじた とき・がめんが かくれた ときに
    function keep(){
      if(goal() || !on()) return; drafts(); const d = api.stats().goalDrafts;
      if(now.length) d.now = now; else if(d.now) delete d.now; else return;
      api.save();
    }
    function resume(){ drafts(); const d = api.stats().goalDrafts; if(!now.length && Array.isArray(d.now)) now = d.now.filter(okStroke); }
    const hide = () => { if(!box.hidden){ finish(); keep(); } };
    document.addEventListener("visibilitychange", () => { if(document.visibilityState === "hidden") hide(); }); window.addEventListener("pagehide", hide);

    function size(){
      const d = $(".kz-desk"), st = getComputedStyle(d), w = d.clientWidth - parseFloat(st.paddingLeft)*2, h = d.clientHeight - parseFloat(st.paddingTop)*2, cw = Math.floor(Math.min(w, h*PW/PH)); if(cw < 20) return;
      const dpr = Math.min(3, window.devicePixelRatio || 1), pw = Math.round(cw*dpr), ph = Math.round(pw*PH/PW);
      cv.style.width = cw + "px"; cv.style.height = cw*PH/PW + "px";
      if(cv.width !== pw || cv.height !== ph){ cv.width = base.width = pw; cv.height = base.height = ph; k = pw/PW; rebuild(); }
    }
    function rebuild(){ bx.clearRect(0, 0, base.width, base.height); now.forEach(a => paint(bx, unpack(a), k)); draw(); }
    function draw(){ raf = 0; cx.clearRect(0, 0, cv.width, cv.height); cx.drawImage(base, 0, 0); if(live) paint(cx, live, k); tools(); }
    const later = () => { if(!raf) raf = requestAnimationFrame(draw); };
    function tools(){ $("#kzUndo").disabled = !back.length; $("#kzClear").disabled = !now.length; $("#kzDone").disabled = !now.length; }
    const at = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left)/b.width*PW, (e.clientY - b.top)/b.height*PH, e.timeStamp]; };

    cv.addEventListener("pointerdown", e => {
      if(pid !== null || e.button) return;                       // 2ほんめの ゆび・手のひらは かぞえない
      e.preventDefault(); pid = e.pointerId; try{ cv.setPointerCapture(pid); }catch(_){}
      live = startStroke(R, ...at(e)); later();
    });
    cv.addEventListener("pointermove", e => {
      if(e.pointerId !== pid || !live) return;
      const ce = e.getCoalescedEvents ? e.getCoalescedEvents() : []; (ce.length ? ce : [e]).forEach(q => addPoint(live, ...at(q))); later();
    });
    function finish(e){
      if(e && e.pointerId !== pid) return; pid = null; if(!live) return;
      const a = endStroke(live, e ? e.timeStamp : live.t); live = null; back.push(now); now = [...now, a]; paint(bx, unpack(a), k); draw();
    }
    cv.addEventListener("pointerup", finish); cv.addEventListener("pointercancel", finish); cv.addEventListener("lostpointercapture", finish);
    box.querySelectorAll("[data-r]").forEach(b => b.addEventListener("click", () => { R = +b.dataset.r; box.querySelectorAll("[data-r]").forEach(x => x.setAttribute("aria-pressed", x === b)); }));
    $("#kzUndo").addEventListener("click", () => { finish(); if(back.length){ now = back.pop(); rebuild(); } });
    $("#kzClear").addEventListener("click", () => { finish(); if(now.length){ back.push(now); now = []; rebuild(); } });      // まちがえて けしても「ひとつ もどす」で もどる
    $("#kzQuit").addEventListener("click", () => { finish(); drafts().length ? choose() : close(); });                                                                              // かきかけは のこる（つぎに ひらくと つづきから）
    $("#kzDone").addEventListener("click", () => { finish(); if(!now.length || goal()) return; const l = drafts(); if(l.length >= MAX) return; l.push(now); now = []; back = []; sel = l.length-1; delete api.stats().goalDrafts.now; api.save(); choose(); });
    $("#kzLater").addEventListener("click", close);
    $("#kzPick").addEventListener("click", () => show("これに きめる？", drafts()[sel], [["もどる", choose, true], ["きめる", decide]], "きめたら 1ねんかん かざるよ。<br>あとから かえられないよ"));
    $("#kzToss").addEventListener("click", () => show("この かみを すてる？", drafts()[sel], [["もどる", choose, true], ["すてる", () => { drafts().splice(sel, 1); sel = Math.max(0, sel-1); api.save(); drafts().length ? choose() : write(); }]]));
    box.addEventListener("keydown", e => {
      if(e.key === "Escape"){ e.preventDefault(); close(); return; }
      if(e.key !== "Tab") return;
      const f = [...[W, P, S].find(v => !v.hidden).querySelectorAll("button:not(:disabled)")], i = f.indexOf(document.activeElement);      // うしろの がめんに うつらない
      if(e.shiftKey ? i <= 0 : i === f.length-1){ e.preventDefault(); f[e.shiftKey ? f.length-1 : 0].focus(); }
    });
    new ResizeObserver(() => { if(!box.hidden && !W.hidden) size(); }).observe($(".kz-desk"));

    function open(){ if(box.hidden){ box.hidden = false; api.lock(true); } }
    function close(){ finish(); if(box.hidden) return; keep(); box.hidden = true; api.lock(false); }
    const only = v => { open(); [W, P, S].forEach(x => { x.hidden = x !== v; }); };
    function write(){ only(W); $("#kzQuit").textContent = drafts().length ? "もどる" : "やめる"; size(); rebuild(); $("#kzT").focus({preventScroll:true}); }
    // かいた かみを ならべて くらべる。さいごの ますは「もう 1まい かく」
    function choose(){
      only(P); const l = drafts(), left = MAX - l.length, n = l.length + (left > 0), g = $(".kz-kamis");
      g.style.setProperty("--n", n); g.style.setProperty("--c", Math.min(3, n)); g.style.setProperty("--r", Math.ceil(n/3));
      const cell = (cls, f) => { const c = document.createElement("div"), b = document.createElement("button"); b.type = "button"; b.className = cls; b.onclick = f; c.append(b); return [c, b]; };
      const cells = l.map((s, i) => { const [c, b] = cell("kz-kami", () => { sel = i; mark(); }); b.setAttribute("aria-label", `${i+1}まいめ`); b.append(picture(s, 300)); return c; });
      const mark = () => cells.forEach((c, i) => c.firstChild.setAttribute("aria-pressed", i === sel));
      const more = left > 0 ? (() => { const [c, b] = cell("kz-more", write); b.innerHTML = `<i aria-hidden="true">＋</i>もう 1まい<br>かく<small>あと ${left}まい</small>`; return [c]; })() : [];
      g.replaceChildren(...cells, ...more); mark(); $("#kzP").focus({preventScroll:true});
    }
    function show(title, strokes, btns, sub){
      only(S); $("#kzS").textContent = title; $("#kzSub").innerHTML = sub || ""; $("#kzSub").hidden = !sub; $(".kz-ink").src = picture(strokes, 720).toDataURL();
      $(".kz-show .kz-btns").replaceChildren(...btns.map(([t, f, ghost]) => { const b = document.createElement("button"); b.type = "button"; b.className = ghost ? "kz-b" : "next"; b.textContent = t; b.onclick = f; return b; }));
      $("#kzS").focus({preventScroll:true});
    }
    function decide(){
      const s = api.stats(), d = drafts()[sel]; if(goal() || !d) return;                                                        // いちど きめたら かえない
      (s.goals || (s.goals = {}))[year()] = {at:api.today(), s:d}; delete s.goalDrafts; now = []; back = []; sel = 0; memo = null; api.save();
      show("できたね！", d, [["こやに かざる", () => { close(); api.done(); }]]);
    }
    function view(){
      const g = goal();
      if(g) show("ことしの もくひょう", g.s, [["とじる", close]]);
      else if(on()){ resume(); now.length || !drafts().length ? write() : choose(); }
    }

    let memo = null;                                             // へやに わたす 絵（おなじ 字なら つくりなおさない）
    const pic = () => { const g = goal(); if(!g) return ""; if(!memo || memo.g !== g) memo = {g, src:picture(g.s, 260).toDataURL()}; return memo.src; };
    return {view, pic, close, isOpen:() => !box.hidden,
      on, todo:() => on() && !goal(), count:() => on() ? drafts().length : 0,                                                   // todo：まだ きめて いない
      wait:() => { const y = year(), t = startOf(Math.max(FIRST, y + 1)) - Date.now(); return t; }};                            // つぎに はじまる まで の ミリびょう
  }
  Kakizome.VER = "2"; Kakizome.SHEET = SHEET; Kakizome.yearOf = yearOf;
  root.Kakizome = Kakizome;
})(window);
