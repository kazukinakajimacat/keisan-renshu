/*
  とけい（アナログ時計）の 共通パーツ
  ------------------------------------------------------------
  ・ClockMath … 時刻の計算（0〜719分に変換してから計算する）
  ・ClockFace … 時計の 絵がら（日がわり）
  ・clockSVG  … 時計の絵（表示だけ）
  ・Clock     … 針を動かせる時計（ドラッグ＋ボタン）
  ブラウザでは window.ClockMath / window.clockSVG / window.Clock、
  node（テスト）では require("./clock.js") で ClockMath を使う
*/
(function(root){
  "use strict";

  /* ---------- 時刻の計算 ---------- */
  const ClockMath = {
    // 12時間表記の 時刻 → 0〜719分（12時は0として扱う）
    toTotal(h, m){ return ((h % 12) * 60 + m + 720) % 720; },
    // 0〜719分 → 時刻（0時相当は 12時と表示する）
    fromTotal(t){ t = ((t % 720) + 720) % 720; const h = Math.floor(t / 60); return { h: h === 0 ? 12 : h, m: t % 60 }; },
    add(h, m, delta){ return ClockMath.fromTotal(ClockMath.toTotal(h, m) + delta); },
    // 短針：時だけでなく 分に合わせて 進む
    hourAngle(h, m){ return (h % 12) * 30 + m * 0.5; },
    minuteAngle(m){ return m * 6; },
    same(a, b){ return ClockMath.toTotal(a.h, a.m) === ClockMath.toTotal(b.h, b.m); },
    // ひょうじ：「3じ」「3じ30ぷん」（ぷん／ふん の よみわけ）
    fmt(h, m){ return m === 0 ? `${h}じ` : `${h}じ${m}${ClockMath.funLabel(m)}`; },
    funLabel(m){ const d = m % 10; return (m === 0 || [1,3,4,6,8].includes(d) || d === 0) ? "ぷん" : "ふん"; }
  };

  /* ---------- 1日の 時間帯（なかまの 絵を 切りかえる） ----------
     端末の ローカル時刻を 分単位で 判定する。各区間は 終わりの 分の 59秒までを ふくむ
       6:00〜 9:00 朝寝起き ／ 9:01〜17:00 日中 ／ 17:01〜19:00 お風呂
      19:01〜21:00 眠い    ／ 21:01〜 5:59 布団で 寝ている（日付を またぐ） */
  const TimeSlot = {
    of(h, m){
      const t = h * 60 + m;
      if(t >= 360 && t <= 540) return "morning";
      if(t >= 541 && t <= 1020) return "day";
      if(t >= 1021 && t <= 1140) return "bath";
      if(t >= 1141 && t <= 1260) return "sleepy";
      return "night";
    },
    now(d){ d = d || new Date(); return TimeSlot.of(d.getHours(), d.getMinutes()); }
  };

  /* ---------- 時計の 絵がら（4しゅるい・日がわり） ----------
     4日で 1まわり。まわりごとに じゅんばんを まぜ、おなじ 絵がらが 2日 つづかない ように する。
     日づけだけで きまるので、おなじ日は どの 端末でも おなじ 絵がら */
  const FACES = ["sky", "ring", "alarm", "night"];   // そらいろの ふち・いろの わっか・めざまし・よぞら
  const ClockFace = {
    FACES,
    order(block){
      let x = (Math.imul(block + 1, 0x9E3779B1) ^ 0x5BD1E995) >>> 0;
      const rnd = () => { x = (x + 0x6D2B79F5) >>> 0; let t = Math.imul(x ^ (x >>> 15), x | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      const l = FACES.slice();
      for(let i = l.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
      return l;
    },
    of(d){
      const n = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5), k = FACES.length, b = Math.floor(n / k);
      const l = ClockFace.order(b), prev = ClockFace.order(b - 1);
      if(l[0] === prev[k - 1]) [l[0], l[1]] = [l[1], l[0]];   // 1ばんめ と 2ばんめ だけ 入れかえる（さいごは かわらない）
      return l[n - b * k];
    },
    today(){ return ClockFace.of(new Date()); }
  };

  /* ---------- 時計の絵 ---------- */
  // 数字は 1〜12 を すべて表示。短針は 赤で 太く短い・長針は 青で 細く長い・中心に丸。どの 絵がらも 中心は (100,100)
  const at = (r, deg) => { const a = deg * Math.PI / 180; return [(100 + r * Math.sin(a)).toFixed(2), (100 - r * Math.cos(a)).toFixed(2)]; };
  const disc = (r, fill) => `<circle cx="100" cy="100" r="${r}" fill="${fill}"/>`;
  function ticks(t){
    let s = "";
    for(let i = 0; i < 60; i++){
      const big = i % 5 === 0, p = at(big ? t.r5 : t.r1, i * 6), q = at(t.end, i * 6);
      s += `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="${big ? t.c5 : t.c1}" stroke-width="${big ? 3 : 1.4}" stroke-linecap="round"/>`;
    }
    return s;
  }
  function numbers(r, fill){
    let s = "";
    for(let n = 1; n <= 12; n++){ const p = at(r, n * 30); s += `<text x="${p[0]}" y="${p[1]}" class="ck-num" fill="${fill}">${n}</text>`; }
    return s;
  }
  // はりの まわりに 細い ふち（edge）を つけて、かさなっても 2本に 見える ように する
  function hand(cls, deg, len, tail, w, col, edge){
    const l = `x1="100" y1="${100 + tail}" x2="100" y2="${100 - len}"`;
    return `<g class="${cls}" transform="rotate(${deg} 100 100)" stroke-linecap="round"><line ${l} stroke="${edge}" stroke-width="${w + 2}"/><line ${l} stroke="${col}" stroke-width="${w}"/></g>`;
  }
  const RING = ["#FFD0CB","#FFDDBF","#FFEBB0","#E6F0B4","#C9EBC6","#BDEBDD","#BCE6EE","#C2DBF7","#CFD0F8","#DFCBF5","#F2CBEC","#FFCBDC"];   // 1じ〜12じ
  const ringArt = () => RING.map((c, i) => { const p = at(98, i * 30 + 15), q = at(98, i * 30 + 45);
    return `<path d="M100 100L${p[0]} ${p[1]}A98 98 0 0 1 ${q[0]} ${q[1]}Z" fill="${c}" stroke="#FFFDF6" stroke-width="2"/>`; }).join("") + disc(68, "#FFFDF6");
  const bell = deg => `<g transform="rotate(${deg} 100 100)"><rect x="96" y="-10" width="8" height="14" rx="3" fill="#8A6A1F"/><path d="M74 -9a26 21 0 0 1 52 0z" fill="#F6B51D"/><path d="M82 -14a18 13 0 0 1 11 -11" fill="none" stroke="#FFE39A" stroke-width="4" stroke-linecap="round"/></g>`;
  const foot = s => `<line x1="${100 + s * 58}" y1="176" x2="${100 + s * 74}" y2="204" stroke="#C9473C" stroke-width="13" stroke-linecap="round"/>`;
  const star = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#FFE9A8" opacity=".9"/>`;
  // box：viewBox ／ hl・ml：短針・長針の 長さ ／ red・blue：はりの 色 ／ edge：はりの ふち ／ pin：中心の 丸（外・内）
  const FACE = {
    sky:  { box:[0,0,200], hl:37, ml:77, red:"#E0564A", blue:"#2F7BC9", edge:"#FFFFFF", pin:["#243247","#F6B51D"],
      art:() => disc(99, "#4E9BDD") + disc(89, "#FFFDF6") + disc(48, "#E9F4FC") + ticks({r5:80, r1:82, end:85, c5:"#2F7BC9", c1:"#A9C4DA"}) + numbers(66, "#243247") },
    ring: { box:[0,0,200], hl:34, ml:56, red:"#E0564A", blue:"#2F7BC9", edge:"#FFFDF6", pin:["#243247","#FFFDF6"],
      art:() => ringArt() + ticks({r5:58, r1:61, end:65, c5:"#243247", c1:"#93A1AF"}) + numbers(83.5, "#243247") },
    alarm:{ box:[-17,-24,234], hl:36, ml:75, red:"#E0564A", blue:"#2F7BC9", edge:"#FFFFFF", pin:["#243247","#F6B51D"],
      art:() => foot(-1) + foot(1) + bell(-36) + bell(36) + disc(99, "#EF6C62") + disc(87, "#FFFDF6") + ticks({r5:77, r1:80, end:83, c5:"#243247", c1:"#A9B4BF"}) + numbers(63.5, "#243247") },
    night:{ box:[0,0,200], hl:40, ml:80, red:"#FF8A7D", blue:"#7CCBFF", edge:"#1A2C56", pin:["#FFD063","#22386A"],
      art:() => disc(99, "#F3C556") + disc(92, "#22386A") + disc(53, "#2C4680") + [[74,66,2.4],[128,72,2.8],[82,134,2.6],[130,124,2.2],[60,104,2],[110,142,1.8],[143,98,1.9]].map(a => star(...a)).join("")
        + ticks({r5:82, r1:85, end:88, c5:"#FFD063", c1:"#8FA6D6"}) + numbers(69, "#FFFFFF") }
  };
  // opt.face：絵がら（なければ きょうの 絵がら）
  function clockSVG(h, m, opt){
    opt = opt || {};
    const size = opt.size || 240, cls = opt.cls || "", f = FACE[opt.face || ClockFace.today()], [bx, by, bs] = f.box;
    return `<svg class="ck ${cls}" viewBox="${bx} ${by} ${bs} ${bs}" width="${size}" height="${size}" role="img" aria-label="${ClockMath.fmt(h, m)}">
      ${f.art()}
      ${hand("ck-hand-h", ClockMath.hourAngle(h, m), f.hl, 9, 14, f.red, f.edge)}
      ${hand("ck-hand-m", ClockMath.minuteAngle(m), f.ml, 13, 4.6, f.blue, f.edge)}
      ${disc(8, f.pin[0])}${disc(3.2, f.pin[1])}</svg>`;
  }

  /* ---------- 針を動かせる時計 ---------- */
  // step：長針が とまる きざみ（分）。onChange({h,m}) で 変わるたびに しらせる
  function Clock(el, opt){
    opt = opt || {};
    this.el = el; this.step = opt.step || 10; this.size = opt.size || 260;
    this.h = opt.h || 12; this.m = opt.m || 0; this.onChange = opt.onChange || function(){};
    this.face = opt.face || ClockFace.today();   // とちゅうで 日づけが かわっても、うごかして いる 時計の 絵がらは かえない
    const f = FACE[this.face];
    this.render();
    const svgPoint = ev => {
      const r = this.el.querySelector("svg").getBoundingClientRect();
      return { x: (ev.clientX - r.left) / r.width * f.box[2] + f.box[0] - 100, y: (ev.clientY - r.top) / r.height * f.box[2] + f.box[1] - 100 };
    };
    const angleOf = p => (Math.atan2(p.x, -p.y) * 180 / Math.PI + 360) % 360;
    const diff = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
    let drag = null;
    el.addEventListener("pointerdown", ev => {
      const p = svgPoint(ev), dist = Math.hypot(p.x, p.y);
      if(dist > 100) return;
      const a = angleOf(p);
      // ちかい 針を つかむ（近さが おなじなら 中心から の きょりで えらぶ）
      const dh = diff(a, ClockMath.hourAngle(this.h, this.m)), dm = diff(a, ClockMath.minuteAngle(this.m));
      drag = (dh + (dist > f.hl + 12 ? 25 : 0)) < (dm + (dist < f.hl + 7 ? 25 : 0)) ? "h" : "m";
      el.setPointerCapture(ev.pointerId); ev.preventDefault();
      this.dragTo(drag, a);
    });
    el.addEventListener("pointermove", ev => { if(drag) this.dragTo(drag, angleOf(svgPoint(ev))); });
    const end = () => { drag = null; };
    el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
  }
  Clock.prototype.dragTo = function(which, a){
    if(which === "m"){
      let m = Math.round(a / 6 / this.step) * this.step % 60;
      // 12を こえたら 時も すすむ／もどる（ほんものの 時計と おなじ）
      if(this.m >= 45 && m <= 15 && m !== this.m) this.h = this.h % 12 + 1;
      else if(this.m <= 15 && m >= 45 && m !== this.m) this.h = (this.h + 10) % 12 + 1;
      this.set(this.h, m);
    }else{
      // 短針は 分の ぶんだけ 先に すすんで いるので、その ぶんを ひいてから 時を きめる
      let h = Math.round(((a - this.m * 0.5) + 360) % 360 / 30) % 12; if(h === 0) h = 12;
      this.set(h, this.m);
    }
  };
  Clock.prototype.set = function(h, m){
    if(h === this.h && m === this.m && this.el.firstChild) return;
    this.h = h; this.m = m; this.render(); this.onChange({ h, m });
  };
  Clock.prototype.addHour = function(d){ const t = ClockMath.add(this.h, this.m, d * 60); this.set(t.h, t.m); };
  Clock.prototype.addMinute = function(d){ const t = ClockMath.add(this.h, this.m, d * this.step); this.set(t.h, t.m); };
  Clock.prototype.render = function(){ this.el.innerHTML = clockSVG(this.h, this.m, { size: this.size, cls: "ck-live", face: this.face }); };

  /* ---------- ドラムロール（上下に スワイプして えらぶ） ---------- */
  // values：えらべる かず。まわりつづける ように 同じ ならびを くりかえして ならべる
  function Wheel(el, opt){
    this.el = el; this.values = opt.values; this.fmt = opt.format || (v => String(v));
    this.onChange = opt.onChange || function(){}; this.itemH = opt.itemH || 46;
    const n = this.values.length; this.reps = Math.max(5, Math.ceil(60 / n)); if(this.reps % 2 === 0) this.reps++;
    let html = "";
    for(let r = 0; r < this.reps; r++) this.values.forEach((v, i) => { html += `<div class="wh-item" data-i="${r * n + i}">${this.fmt(v)}</div>`; });
    el.classList.add("wh"); el.style.setProperty("--wh", this.itemH + "px");
    el.innerHTML = `<div class="wh-scroll" tabindex="0">${`<div class="wh-pad"></div>`}${html}<div class="wh-pad"></div></div><div class="wh-band" aria-hidden="true"></div>`;
    this.sc = el.querySelector(".wh-scroll"); this.items = [...el.querySelectorAll(".wh-item")];
    this.idx = -1;
    this.setValue(opt.value != null ? opt.value : this.values[0], false);
    let t = null;
    this.sc.addEventListener("scroll", () => { this.mark(); clearTimeout(t); t = setTimeout(() => this.settle(), 110); }, { passive: true });
    this.items.forEach(it => it.addEventListener("click", () => this.scrollToIndex(+it.dataset.i, true)));
    // ↑↓：キーボードは すぐ うごかす（なめらかに うごかすと、つづけて おした とき に とちゅうで もどされる ことが ある）
    this.sc.addEventListener("keydown", e => {
      if(e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
      e.preventDefault();
      this.scrollToIndex(this.idx + (e.key === "ArrowUp" ? -1 : 1), false);
    });
  }
  Wheel.prototype.centerIndex = function(){ return Math.round(this.sc.scrollTop / this.itemH); };
  Wheel.prototype.mark = function(){
    if(!this.el.isConnected) return;   // つぎの もんだいに かわった あとの ふるい ドラムは なにも しない
    const c = this.centerIndex();
    if(c === this.idx) return;
    this.items.forEach((it, i) => it.classList.toggle("on", i === c));
    this.idx = c;
    this.value = this.values[((c % this.values.length) + this.values.length) % this.values.length];
    this.onChange(this.value);
  };
  Wheel.prototype.scrollToIndex = function(i, smooth){
    i = Math.max(0, Math.min(this.items.length - 1, i));
    this.sc.scrollTo({ top: i * this.itemH, behavior: smooth ? "smooth" : "auto" });
    if(!smooth) this.mark();
  };
  // はしに ちかづいたら まんなかの おなじ かずへ こっそり もどす（ずっと まわせる）
  Wheel.prototype.settle = function(){
    if(!this.el.isConnected) return;
    const n = this.values.length, c = this.centerIndex(), mid = Math.floor(this.reps / 2) * n + (c % n);
    if(Math.abs(c - mid) >= n * 2) this.scrollToIndex(mid, false);
    else if(Math.abs(this.sc.scrollTop - c * this.itemH) > 1) this.scrollToIndex(c, true);
  };
  Wheel.prototype.setValue = function(v, smooth){
    const n = this.values.length, k = Math.max(0, this.values.indexOf(v));
    this.scrollToIndex(Math.floor(this.reps / 2) * n + k, smooth);
  };

  root.ClockMath = ClockMath; root.TimeSlot = TimeSlot; root.ClockFace = ClockFace; root.clockSVG = clockSVG; root.Clock = Clock; root.Wheel = Wheel;
  if(typeof module !== "undefined" && module.exports) module.exports = { ClockMath, TimeSlot, ClockFace, clockSVG };
})(typeof window !== "undefined" ? window : globalThis);
