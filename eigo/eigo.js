/* ---------- えいご（アルファベット・たんご・もじを かく・たんごを かく） ----------
   ・えらぶ もんだい（アルファベット・たんご）：1かい 10もん。こたえの ボタンを おす。
   ・もじを かく：アルファベット（おおもじ・こもじ 52もじ）を 4ほん せん の うえで「なぞる → みて かく → みないで かく」。1かい 5もじ。
     かんじ と おなじ く、なぞる は れんしゅう で かぞえず、みて かく・みないで かく を 1かい 1もん と かぞえる（1もじ で 2もん）。
   ・たんごを かく：えもじ の ついた みじかい たんご（こもじ）を、1もじ ずつ「なぞる → みて かく」。1かい 3たんご。
     みて かく の 1もじ を 1もん と かぞえる（cat なら 3もん）。つづり を おぼえて かく のは 1ねんせい には むずかしい ので、みないで かく は ない。
     はんてい は かんじ と おなじ もの（window.WriteJudge）。かきかた が なんとおり か ある もじ は どれ でも よい。
   ・こえ は ださない（ひょうじ した とき に よみあげない・「きく」ボタン も ない）。
     「きいて えらぶ」もんだい と よみあげ（speechSynthesis）は、リスニング を つくる とき の ために のこして あり、LISTEN を true に すると でる。
   ・きょうの もくひょう・シール・なかま・あそぶ じかん・いったん おちつこう は けいさん と おなじ ものを つかう。
   ・こどもに みせる ぶん は ひらがな だけ（えいご の ことば は べつ）。データ は eigo/data.js */
(function(){
  const WORDS = window.EIGO_WORDS || [], NAMES = window.EIGO_NAMES || {}, LETTERS = window.EIGO_LETTERS || {};
  const AREAS = {
    alpha: {label:"アルファベット", short:"ABC"},
    word:  {label:"たんご",         short:"🍎"},
    write: {label:"もじを かく",     short:"✏️"},
    wwrite:{label:"たんごを かく",   short:"📝"}
  };
  const AREA_KEY = "sansu-drill-eigo-v1";
  const ROUND = 10, W_ROUND = 5, WW_ROUND = 3;
  const UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ", LOWER = UPPER.toLowerCase();
  const W_ORDER = UPPER.split("").flatMap(c=>[c, c.toLowerCase()]);   // まだ かいて いない もじ は A a B b … の じゅん
  // かく たんご：こもじ だけ で 5もじ まで。みじかい じゅん（おなじ ながさ は データ の じゅん）
  const W_WORDS = WORDS.filter(x=>/^[a-z]{2,5}$/.test(x.w)).map((x,i)=>({x,i})).sort((a,b)=>a.x.w.length-b.x.w.length || a.i-b.i).map(o=>o.x);
  // にて いる もじ（まちがい の せんたくし に まぜる）
  const LIKE = ["bdpq","mnuh","ijl","aoec","ft","vwy","gq","EF","MNW","OQCGD","PRB","UV","IJLT","KX"];
  const pick = a => a[Math.floor(Math.random()*a.length)];
  const shuffle = a => { const x=[...a]; for(let i=x.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [x[i],x[j]]=[x[j],x[i]]; } return x; };
  const esc = s => String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");

  /* ---------- こえ（たんまつ の よみあげ）。いまは つかわない（LISTEN） ---------- */
  const LISTEN = false;
  const canSpeak = LISTEN && typeof window.speechSynthesis !== "undefined" && typeof window.SpeechSynthesisUtterance !== "undefined";
  let voice = null;
  function pickVoice(){
    if(!canSpeak) return;
    const vs = speechSynthesis.getVoices() || [];
    voice = vs.find(v=>/^en[-_]US/i.test(v.lang) && /Samantha|Google US|Aaron|Nicky|Jenny|Aria/i.test(v.name))
      || vs.find(v=>/^en[-_]US/i.test(v.lang)) || vs.find(v=>/^en/i.test(v.lang)) || null;
  }
  if(canSpeak){ pickVoice(); try{ speechSynthesis.addEventListener("voiceschanged", pickVoice); }catch(e){} }
  function speak(t){
    if(!canSpeak || !t) return;
    try{
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(t);
      u.lang = "en-US"; if(voice) u.voice = voice; u.rate = 0.8;
      speechSynthesis.speak(u);
    }catch(e){}
  }
  const letterSay = c => (NAMES[c.toUpperCase()] || [c])[0];
  const letterYomi = c => (NAMES[c.toUpperCase()] || ["",""])[1];
  const wordFor = c => WORDS.find(x=>/^[a-z]/.test(x.w) && x.w[0] === c.toLowerCase() && !/^\d/.test(x.e));

  /* ---------- えらぶ もんだい を つくる ---------- */
  // にて いる もじ を おおめ に まぜた まちがい の せんたくし
  function likeOf(c){ const g = LIKE.find(s=>s.includes(c)); return g ? g.split("").filter(x=>x!==c) : []; }
  function letterChoices(ans, set, n){
    const like = shuffle(likeOf(ans)).slice(0, 2);
    const rest = shuffle(set.split("").filter(x=>x!==ans && !like.includes(x)));
    return shuffle([ans, ...like, ...rest].slice(0, n));
  }
  const LETTER_KINDS = ["up2low","low2up","listen","next"];
  function makeAlpha(kind, c){
    const up = c.toUpperCase(), lo = c.toLowerCase();
    if(kind==="up2low") return {kind, key:"l:"+up, tag:"おおもじ と こもじ", q:`<span class="eg-big eg-let">${up}</span>`, ask:"この もじの こもじは どれ？",
      sayText:letterSay(up), choices:letterChoices(lo, LOWER, 4).map(x=>({v:x, label:x, cls:"eg-let"})), ans:lo,
      explain:`<span class="eg-pair"><b>${up}</b><b>${lo}</b></span><span class="eg-yomi">「${letterYomi(up)}」</span>`, item:up};
    if(kind==="low2up") return {kind, key:"l:"+up, tag:"おおもじ と こもじ", q:`<span class="eg-big eg-let">${lo}</span>`, ask:"この もじの おおもじは どれ？",
      sayText:letterSay(up), choices:letterChoices(up, UPPER, 4).map(x=>({v:x, label:x, cls:"eg-let"})), ans:up,
      explain:`<span class="eg-pair"><b>${up}</b><b>${lo}</b></span><span class="eg-yomi">「${letterYomi(up)}」</span>`, item:up};
    if(kind==="listen"){
      const big = Math.random() < 0.5, a = big ? up : lo;
      return {kind, key:"l:"+up, tag:"きいて えらぼう", q:`<span class="eg-ear" aria-hidden="true">👂</span>`, ask:"きこえた もじは どれ？", auto:true,
        sayText:letterSay(up), choices:letterChoices(a, big ? UPPER : LOWER, 4).map(x=>({v:x, label:x, cls:"eg-let"})), ans:a,
        explain:`<span class="eg-pair"><b>${up}</b><b>${lo}</b></span><span class="eg-yomi">「${letterYomi(up)}」</span>`, item:up};
    }
    // つぎの もじ（A B C → D）
    const big = Math.random() < 0.5, S = big ? UPPER : LOWER, i = Math.max(3, S.indexOf(big ? up : lo)), seq = S.slice(i-3, i), a = S[i];
    return {kind, key:"n:"+a.toUpperCase(), tag:"つぎの もじ", q:`<span class="eg-seq eg-let">${seq.split("").join(" ")} <b class="blank">?</b></span>`, ask:"つぎに くる もじは どれ？",
      sayText:letterSay(a), choices:letterChoices(a, S, 4).map(x=>({v:x, label:x, cls:"eg-let"})), ans:a,
      explain:`<span class="eg-seq eg-let">${seq.split("").join(" ")} <b>${a}</b></span>`, item:a.toUpperCase()};
  }
  const WORD_KINDS = ["pic2word","listen2pic","word2pic"];
  function wordOthers(it, n){
    const same = shuffle(WORDS.filter(x=>x.c===it.c && x.w!==it.w && x.j!==it.j));
    const more = shuffle(WORDS.filter(x=>x.c!==it.c && x.w!==it.w && x.j!==it.j && x.e!==it.e));
    return [...same, ...more].slice(0, n);
  }
  function makeWord(kind, it){
    const ex = `<span class="eg-wex"><span class="eg-emo">${it.e}</span><b class="eg-w">${esc(it.w)}</b><small>${it.j}</small></span>`;
    if(kind==="pic2word") return {kind, key:"w:"+it.w, tag:"えを みて えらぼう", q:`<span class="eg-emo eg-big">${it.e}</span>`, ask:"えいごで なんと いう？",
      sayText:it.w, choices:shuffle([it, ...wordOthers(it, 2)]).map(x=>({v:x.w, label:x.w, cls:"eg-word"})), ans:it.w, explain:ex, item:it.w};
    if(kind==="listen2pic") return {kind, key:"w:"+it.w, tag:"きいて えらぼう", q:`<span class="eg-ear" aria-hidden="true">👂</span>`, ask:"きこえた ものは どれ？", auto:true,
      sayText:it.w, choices:shuffle([it, ...wordOthers(it, 3)]).map(x=>({v:x.w, label:x.e, cls:"emoji eg-emo"})), ans:it.w, explain:ex, item:it.w};
    return {kind, key:"w:"+it.w, tag:"よんで えらぼう", q:`<span class="eg-w eg-big2">${esc(it.w)}</span>`, ask:"どれの こと かな？",
      sayText:it.w, choices:shuffle([it, ...wordOthers(it, 3)]).map(x=>({v:x.w, label:x.e, cls:"emoji eg-emo"})), ans:it.w, explain:ex, item:it.w};
  }
  window.EigoCourse = function(api){
    const $ = id => document.getElementById(id);
    const J = window.WriteJudge;
    let area = "alpha"; try{ const v = localStorage.getItem(AREA_KEY); if(AREAS[v]) area = v; }catch(e){}
    const egStat = () => { const s = api.stats(); return s.eg || (s.eg = {it:{}, wr:{}}); };
    const itStat = k => { const t = egStat(); t.it = t.it || {}; return t.it[k] || (t.it[k] = {n:0, miss:0}); };
    const wrStat = k => { const t = egStat(); t.wr = t.wr || {}; return t.wr[k] || (t.wr[k] = {n:0, miss:0}); };

    const top = $("eigoTop"), main = $("eigoMain");
    top.innerHTML = `<div class="levels eg-area" role="group" aria-label="れんしゅう">${Object.keys(AREAS).map(k=>
        `<button class="lv" data-eg="${k}"><span class="eg-as" aria-hidden="true">${AREAS[k].short}</span>${AREAS[k].label}</button>`).join("")}</div>
      <div class="top"><div class="round-label"><b class="num" id="egNo">1</b> / <span id="egTot">${ROUND}</span> <span id="egUnit">もんめ</span></div>
        <div class="kj-steps" id="egSteps" aria-hidden="true" hidden>${["なぞる","みて かく","みないで かく"].map((s,i)=>`<i data-i="${i}">${s}</i>`).join("")}</div>
        <div class="chips" id="egChips"><div class="chip">せいかい <span class="v num" id="egOk">0</span></div></div></div>
      <div class="track eg-track" id="egTrack" aria-hidden="true"></div>`;
    main.innerHTML = `<div class="card eg-card" id="egCard">
        <div class="tags"><span class="ptag" id="egTag"></span></div>
        <div class="eg-q" id="egQ"></div>
        <div class="eg-ask" id="egAsk"></div>
        <button type="button" class="eg-say" id="egSay" aria-label="えいごを きく"><span aria-hidden="true">🔊</span> きく</button>
      </div>
      <div class="choices eg-choices" id="egCh"></div>
      <div class="fb" id="egFb" aria-live="polite"></div>
      <div class="card kj-card eg-wcard" id="egWCard" hidden>
        <div class="tags"><span class="ptag" id="egWTag"></span></div>
        <div class="kj-ex eg-wex2" id="egWEx"></div>
        <div class="kj-row">
          <div class="kj-model" id="egModel" aria-hidden="true"><canvas id="egModelC"></canvas><span>おてほん</span></div>
          <div class="kj-pad"><canvas id="egC" aria-label="もじを かく ところ"></canvas></div>
        </div>
        <div class="kj-fb" id="egWFb" aria-live="polite"></div>
      </div>
      <div class="miss-pop" id="egPop" hidden></div>
      <div class="gresult" id="egResult" hidden>
        <div class="kid">
          <img class="sum-cheer" id="egCheer" alt="" draggable="false">
          <h2 id="egRTitle"></h2>
          <div class="score" id="egRScore"></div>
          <div class="kj-rlist" id="egRList"></div>
        </div>
        <div class="parent"><h3>おうちの方へ</h3><ul class="findings" id="egRFind"></ul></div>
        <button class="next" id="egAgain">もういちど</button>
      </div>`;

    const isW = () => area==="write" || area==="wwrite", isWW = () => area==="wwrite";
    let active = false, round = [], cur = null, shownAt = 0, nextTimer = null, recent = [], rid = "", logged = false;
    function markArea(){ top.querySelectorAll("[data-eg]").forEach(b=>b.setAttribute("aria-pressed", b.dataset.eg===area ? "true" : "false")); }
    top.querySelectorAll("[data-eg]").forEach(b=>b.addEventListener("click", ()=>{
      if(b.dataset.eg===area) return;
      area = b.dataset.eg; try{ localStorage.setItem(AREA_KEY, area); }catch(e){}
      start();
      const w = pick(["cat","dog"]);
      api.say(w, {alpha:"アルファベットの もじを おぼえよう", word:"えを みたり きいたり して えいごの ことばを おぼえよう",
        write:"アルファベットを かいて みよう", wwrite:"えいごの ことばを かいて みよう"}[area] + (w==="cat" ? "にゃ" : " わん"));
    }));

    /* ---------- えらぶ もんだい ---------- */
    // まだ でて いない もの・まちがえた もの を おおめ に。さいきん でた もの は よける
    const itW = k => { const s = (egStat().it||{})[k]; return !s || !s.n ? 3 : 1 + 3*(s.miss/s.n); };
    function wpick(list, keyOf){
      const L = list.filter(x=>!recent.includes(keyOf(x))), P = L.length ? L : list;
      const ws = P.map(x=>itW(keyOf(x))), tot = ws.reduce((a,b)=>a+b, 0);
      let r = Math.random()*tot; for(let i=0;i<P.length;i++){ r -= ws[i]; if(r<=0) return P[i]; } return P[P.length-1];
    }
    function makeQ(){
      for(let t=0;t<30;t++){
        let q;
        if(area==="alpha"){
          const kinds = LETTER_KINDS.filter(k=>canSpeak || k!=="listen");
          q = makeAlpha(pick(kinds), wpick(UPPER.split(""), c=>"l:"+c));
        }else{
          const kinds = WORD_KINDS.filter(k=>canSpeak || k!=="listen2pic");
          q = makeWord(pick(kinds), wpick(WORDS, x=>"w:"+x.w));
        }
        if(!recent.includes(q.key) || t > 20){ recent.push(q.key); if(recent.length > 6) recent.shift(); return q; }
      }
    }
    function track(){
      const t = $("egTrack"), n = isW() ? (wlist.length || W_ROUND) : ROUND;
      t.style.gridTemplateColumns = `repeat(${n},1fr)`; t.innerHTML = "";
      for(let i=0;i<n;i++){ const d = document.createElement("i");
        if(isW()){ if(i<wi) d.className = wres[i] && wres[i].every(x=>x.st===0 || x.ok) ? "ok" : "ng"; else if(i===wi) d.className = "now"; }
        else { if(i<round.length) d.className = round[i].ok ? "ok" : "ng"; else if(i===round.length) d.className = "now"; }
        t.appendChild(d); }
      $("egNo").textContent = isW() ? Math.min(wi+1, n) : Math.min(round.length+1, ROUND);
      $("egOk").textContent = round.filter(r=>r.ok).length;
    }
    function showView(v){   // "q"（えらぶ）・"w"（かく）・"r"（けっか）
      $("egCard").hidden = v!=="q"; $("egCh").hidden = v!=="q"; $("egFb").hidden = v!=="q";
      $("egWCard").hidden = v!=="w"; $("egResult").hidden = v!=="r";
      const wr = isW();
      $("egSteps").hidden = !wr; $("egChips").hidden = wr;
      $("egSteps").children[2].hidden = isWW();   // たんご は「みないで かく」なし
      $("egTot").textContent = wr ? (isWW() ? WW_ROUND : W_ROUND) : ROUND; $("egUnit").textContent = !wr ? "もんめ" : isWW() ? "たんご" : "もじ";
    }
    function nextQ(){
      if(api.tlGate()) return;
      clearTimeout(nextTimer);
      $("egPop").hidden = true; $("egPop").innerHTML = "";
      showView("q");
      const q = cur = makeQ();
      $("egTag").textContent = q.tag;
      $("egQ").innerHTML = q.q; $("egAsk").textContent = q.ask;
      $("egFb").innerHTML = "";
      const ch = $("egCh"); ch.innerHTML = "";
      ch.style.gridTemplateColumns = `repeat(${q.choices.length===3 && !/eg-emo/.test(q.choices[0].cls) ? 1 : q.choices.length===3 ? 3 : 2},1fr)`;
      q.choices.forEach((c,i)=>{
        const b = document.createElement("button"); b.type = "button";
        b.className = "choice " + (c.cls||""); b.textContent = c.label; b.dataset.v = c.v; b.dataset.i = i+1;
        b.addEventListener("click", ()=>answer(c.v, b));
        ch.appendChild(b);
      });
      track();
      $("egSay").hidden = !q.auto;   // 「きく」は きいて えらぶ もんだい だけ（じぶん で おした とき だけ ながす）
      api.setPets(null, null);
      const w = pick(["cat","dog"]);
      api.say(w, api.mcOn() ? (api.mcLine("questionStart") || q.ask)
        : q.auto ? (w==="cat" ? "「きく」を おして よく きいてね" : "「きく」を おして きいてね わん！")
        : (w==="cat" ? "ゆっくりで いいにゃ" : "よく みてね わん"));
      shownAt = performance.now();
    }
    $("egSay").addEventListener("click", ()=>{ if(cur) speak(cur.sayText); });
    function answer(v, btn){
      const q = cur; if(!q) return; cur = null;
      const ok = v === q.ans, ms = performance.now() - shownAt;
      api.calmNote(ok, ms);
      [...$("egCh").children].forEach(b=>{ b.disabled = true; b.classList.add(b.dataset.v===String(q.ans) ? "right" : b===btn ? "wrong" : "dim"); });
      const s = itStat(q.key); s.n++; if(!ok) s.miss++;
      round.push({kind:q.kind, item:q.item, ok, ms, chosen:v, ans:q.ans});
      api.onAnswered(ok); api.stickerStep(); api.saveStats();
      track();
      const w = pick(["cat","dog"]);
      if(ok){
        api.setPets("happy","happy");
        api.say(w, api.mcOn() ? (api.mcLine("correct") || "せいかい！") : pick(w==="cat" ? ["せいかい だにゃ！","すごいにゃ〜！"] : ["やったね わん！","せいかい だわん！"]));
        $("egFb").innerHTML = `<div class="msg ok pop">せいかい！</div>`;
        nextTimer = setTimeout(after, 1300);
      }else{
        api.setPets(w==="cat" ? null : "sad", w==="dog" ? null : "sad");
        api.say(w, api.mcOn() ? (api.mcLine("incorrect") || "おしい！") : (w==="cat" ? "だいじょうぶ だにゃ。こたえを きいて みよう" : "おしい わん！ つぎは できるよ"));
        const pop = $("egPop");
        pop.innerHTML = `<div class="miss-card" role="dialog" aria-modal="true" aria-labelledby="egPopT"><div class="msg ng" id="egPopT">おしい！</div>
          <div class="explain"><div class="say">こたえは</div>${q.explain}</div>
          <button class="next" id="egPopNext">つぎへ</button></div>`;
        $("egPopNext").addEventListener("click", ()=>{ pop.hidden = true; pop.innerHTML = ""; after(); });
        pop.hidden = false;
        $("egPopNext").focus({preventScroll:true});
      }
    }
    function after(){
      clearTimeout(nextTimer);
      if(!active) return;
      if(api.calmGate(after)) return;
      if(round.length >= ROUND){ finishQ(); return; }
      nextQ(); if(api.pendingSticker()) api.showStickerBanner();
    }
    const KIND_NAME = {up2low:"大文字→小文字", low2up:"小文字→大文字", listen:"聞いて文字を選ぶ", next:"次の文字",
      pic2word:"絵→英語", listen2pic:"聞いて絵を選ぶ", word2pic:"英語を読んで絵を選ぶ"};
    const itemText = r => r.item;
    function finishQ(){
      const okN = round.filter(r=>r.ok).length;
      showView("r");
      $("egCheer").src = api.pickCheer();
      $("egRTitle").textContent = okN===ROUND ? "ぜんもん せいかい！" : "10もん おわったよ！";
      $("egRScore").innerHTML = `<b class="num">${okN}</b> / 10 もん せいかい`;
      const miss = round.filter(r=>!r.ok);
      $("egRList").innerHTML = miss.length ? `<p class="eg-rnote">まちがえた もの</p>` + [...new Set(miss.map(itemText))].map(t=>
        `<span class="kj-ri eg-ri"><b class="eg-let">${esc(t)}</b></span>`).join("") : "";
      const by = {}; round.forEach(r=>{ const b = by[r.kind] || (by[r.kind] = [0,0]); b[1]++; if(r.ok) b[0]++; });
      const f = [`えいご（${AREAS[area].label}）10問中${okN}問正解。` + Object.entries(by).map(([k,[o,n]])=>`${KIND_NAME[k]} ${o}/${n}`).join("、") + "。"];
      if(miss.length) f.push(`間違えた問題：${miss.map(r=>`${itemText(r)}`).join("、")}。間違えたものは、次から少し多めに出します。`);
      $("egRFind").innerHTML = f.map(x=>`<li>${x}</li>`).join("");
      api.setPets("happy","happy"); api.say("cat", api.mcOn() ? (api.mcLine("finish") || "おつかれさま！") : "えいご おつかれさまにゃ！");
      const avg = round.reduce((a,r)=>a+r.ms, 0) / round.length;
      logged = true;
      api.pushHistory({rid, lv:`えいご・${AREAS[area].label}`, ok:okN, total:ROUND, eigo:true, avg:(avg/1000).toFixed(1)+"秒", findings:f});
      api.logSession({k:"eigo", a:area, n:ROUND, ok:okN, ms:Math.round(avg)});
      if(api.pendingSticker()) setTimeout(api.showStickerBanner, 600);
      $("egResult").scrollIntoView({behavior:"smooth", block:"start"});
    }

    /* ---------- かく（4ほん せん） ---------- */
    const STAGES = [{key:"trace", tag:"うすい もじを なぞろう"}, {key:"copy", tag:"おてほんを みて かこう"}, {key:"memo", tag:"みないで かこう"}];
    const INK_W = 6, FEW = 4, RECENT = 6;
    const cache = {};
    const varsOf = k => cache[k] || (cache[k] = (LETTERS[k]||[]).map(v=>v.map(J.refOf)));
    // もじ の おおきさ（はんてい の めやす を こもじ では すこし きびしく する）
    const sizeOf = refs => { let x0=1e9, x1=-1e9, y0=1e9, y1=-1e9; refs.forEach(r=>r.pts.forEach(([x,y])=>{ x0=Math.min(x0,x); x1=Math.max(x1,x); y0=Math.min(y0,y); y1=Math.max(y1,y); })); return Math.max(x1-x0, y1-y0); };
    const GR = J.GRADES, GR_ORDER = ["kanpeki","iine","oshii"];
    function gradeOf(d, refs){ const f = Math.max(0.7, Math.min(1, sizeOf(refs)/64)); return d <= 3.5*f ? "kanpeki" : d <= 6.5*f ? "iine" : "oshii"; }
    // ① まだ かいて いない（ORDER の じゅん）→ ② かいた かず が すくない → ③ おしい が おおい → ④ いいね が おおい → ⑤ かんぺき が おおい（かんじ と おなじ）
    function rank(ORDER, wr){
      const key = k => { const s = wr[k] || {n:0}, r = s.r || "";
        if(!s.n) return [0, ORDER.indexOf(k)];
        if(s.n < FEW) return [1, s.n];
        const o = (r.match(/o/g)||[]).length, i = (r.match(/i/g)||[]).length, kp = (r.match(/k/g)||[]).length;
        if(o >= i && o >= kp) return [2, -o]; if(i >= kp) return [3, -i]; return [4, kp]; };
      return ORDER.map(k=>({k, key:key(k), rnd:Math.random()})).sort((a,b)=>a.key[0]-b.key[0] || a.key[1]-b.key[1] || a.rnd-b.rnd).map(x=>x.k);
    }
    const rankLetters = () => rank(W_ORDER, egStat().wr || {});
    const rankWords = () => { const t = egStat(); return rank(W_WORDS.map(x=>x.w), t.ww || (t.ww = {})); };
    const wordOf = w => W_WORDS.find(x=>x.w===w) || {e:"", w, j:""};
    // li：たんご の なんもじめ を かいて いるか（もじ の とき は 0）
    let wlist = [], wi = 0, st = 0, li = 0, wres = [], w = null, ink = null, pid = null, anim = null, wTimer = null, size = 260;
    const cv = $("egC"), cx = cv.getContext("2d"), mv = $("egModelC"), mx = mv.getContext("2d");
    const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || "#000";
    function fit(){
      const pad = cv.parentElement, room = Math.max(160, Math.min(320, pad.clientWidth || 260)), vh = window.innerHeight || 660;
      size = Math.floor(Math.max(170, Math.min(room, vh - 360)));
      const dpr = window.devicePixelRatio || 1;
      [[cv, size], [mv, Math.round(size*0.42)]].forEach(([c, s])=>{ c.style.width = c.style.height = s+"px"; c.width = c.height = Math.round(s*dpr); });
      draw(); drawModel();
    }
    // 4ほん せん（3ばんめ が きじゅん の せん。あかく する）
    function lines(c, s){
      const dpr = window.devicePixelRatio || 1;
      c.setTransform(dpr,0,0,dpr,0,0); c.clearRect(0,0,s,s);
      [6,38,70,102].forEach((y,i)=>{
        const py = Math.round(s*y/109) + 0.5;
        c.strokeStyle = i===2 ? css("--red") : css("--line"); c.globalAlpha = i===2 ? 0.55 : 1;
        c.lineWidth = 1.5; c.setLineDash(i===1 ? [5,5] : []);
        c.beginPath(); c.moveTo(4, py); c.lineTo(s-4, py); c.stroke();
      });
      c.globalAlpha = 1; c.setLineDash([]);
    }
    const unit = (c, s, off=[0,0]) => { const dpr = window.devicePixelRatio || 1, k = s/109*dpr; c.setTransform(k,0,0,k,off[0]*k,off[1]*k); };
    const refsNow = () => w.vars[w.alive[0]];
    function strokePath(c, p, color, wd){ c.strokeStyle = color; c.lineWidth = wd; c.lineCap = "round"; c.lineJoin = "round"; c.stroke(p); }
    function line(u, color){
      unit(cx, size); cx.strokeStyle = color; cx.lineWidth = INK_W; cx.lineCap = "round"; cx.lineJoin = "round";
      cx.beginPath(); cx.moveTo(u[0][0], u[0][1]); u.forEach(q=>cx.lineTo(q[0], q[1]));
      if(u.length===1) cx.lineTo(u[0][0]+0.01, u[0][1]);
      cx.stroke();
    }
    function draw(){
      if(!w) return;
      lines(cx, size);
      const refs = refsNow(), guide = st===0;
      unit(cx, size);
      if(guide){ cx.globalAlpha = 0.28; refs.forEach(r=>strokePath(cx, r.path, css("--muted"), INK_W+2)); cx.globalAlpha = 1; }
      if(w.hint !== null && !anim){ unit(cx, size, w.off); cx.globalAlpha = 0.35; strokePath(cx, refs[w.hint].path, css("--blue"), INK_W+2); cx.globalAlpha = 1; }
      if(guide){ unit(cx, size); w.inks.forEach((_,i)=>strokePath(cx, refs[i].path, css("--ink"), INK_W)); }
      else w.inks.forEach(u=>line(u, css("--ink")));
      if(guide && w.si < refs.length){
        unit(cx, size); const p = refs[w.si].pts[0];
        cx.fillStyle = css("--red"); cx.beginPath(); cx.arc(p[0], p[1], 3.2, 0, Math.PI*2); cx.fill();
      }
      if(ink && ink.length) line(ink, css("--blue"));
    }
    function drawModel(){
      if(!w) return;
      const s = Math.round(size*0.42); lines(mx, s); unit(mx, s);
      refsNow().forEach(r=>strokePath(mx, r.path, css("--ink"), INK_W));
    }
    function playHint(i){
      cancelAnimationFrame(anim); anim = null;
      const r = refsNow()[i], t0 = performance.now(), dur = 600 + r.len*9;
      const tick = t => {
        const f = Math.min(1, (t - t0)/dur);
        anim = f < 1 ? requestAnimationFrame(tick) : null;
        draw(); unit(cx, size, w.off);
        cx.setLineDash([r.len*f, r.len+10]); strokePath(cx, r.path, css("--blue"), INK_W+1); cx.setLineDash([]);
        const p = r.pts[0]; cx.fillStyle = css("--red"); cx.beginPath(); cx.arc(p[0], p[1], 3.2, 0, Math.PI*2); cx.fill();
        if(!anim) draw();
      };
      anim = requestAnimationFrame(tick);
    }
    const toUnit = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left)/b.width*109, (e.clientY - b.top)/b.height*109]; };
    cv.addEventListener("pointerdown", e=>{
      if(!w || w.fin || pid !== null) return;
      e.preventDefault(); pid = e.pointerId; try{ cv.setPointerCapture(pid); }catch(_){}
      if(anim){ cancelAnimationFrame(anim); anim = null; }
      ink = [toUnit(e)]; draw();
    });
    cv.addEventListener("pointermove", e=>{
      if(e.pointerId !== pid || !ink) return;
      const ce = e.getCoalescedEvents ? e.getCoalescedEvents() : [], evs = ce.length ? ce : [e];
      evs.forEach(ev=>{ const q = toUnit(ev), l = ink[ink.length-1]; if(J.dist(q,l) > 0.6) ink.push(q); });
      draw();
    });
    const up = e=>{ if(e.pointerId !== pid) return; pid = null; const u = ink; ink = null; if(u) judge(u); else draw(); };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    const wfb = (t, cls) => { $("egWFb").innerHTML = t ? `<span class="${cls||""} pop">${t}</span>` : ""; };
    // かきかた が なんとおり か ある もじ：いま まで の ふで に あう かきかた だけ のこして、どれか に あえば よい
    function judge(u){
      // ゆるさ：なぞる 14、みて かく・みないで かく 18（かんじ は 12・15）。
      // 4ほん せん の うえ では、もじ の おおきさ・たかさ が こども ごと に ばらつく ので かんじ より ゆるく する。
      // 1かくめ は まだ ずれ（off）が わからない ので、さらに 1.4ばい
      const i = w.si, off = st===0 ? [0,0] : w.off, tol = st===0 ? 14 : i===0 ? 18*1.4 : 18;
      const res = w.alive.map(vi=>({vi, kind: w.vars[vi].length > i ? J.decide(u, w.vars[vi], i, off, tol) : "shape"}));
      const oks = res.filter(x=>x.kind==="ok");
      if(oks.length){
        w.alive = oks.map(x=>x.vi);
        const r = refsNow()[i];
        if(st > 0){
          const U = J.resample(u, J.N); let dx = 0, dy = 0;
          U.forEach((q,j)=>{ dx += q[0]-r.pts[j][0]; dy += q[1]-r.pts[j][1]; });
          const cl = v => Math.max(-14, Math.min(14, v));
          w.off = [cl(w.off[0]*0.5 + dx/J.N*0.5), cl(w.off[1]*0.5 + dy/J.N*0.5)];
        }
        w.inks.push(u); w.si++; w.wrong = 0; w.hint = null; wfb("");
        // かきおわった かきかた が あれば それ に きめる
        const fin = w.alive.find(vi=>w.vars[vi].length === w.si);
        if(fin != null){ w.alive = [fin]; finishWrite(); return; }
        draw(); drawModel(); return;
      }
      const kind = res[0].kind;
      w.miss++; w.wrong++; w.log.push({i, kind});
      if(w.wrong >= 2){ w.hint = i; wfb(`${i+1}かくめ は こう かくよ。みて から かいてね`, "ng"); playHint(i); }
      else { wfb(kind==="order" ? `かく じゅんばんが ちがうよ。${i+1}かくめ を かこう` : "もういちど かいて みよう", "ng"); draw(); }
      api.say(pick(["cat","dog"]), kind==="order" ? "かく じゅんばんに きを つけてね" : "ゆっくりで だいじょうぶ");
    }
    function wEx(k){
      if(isWW()){
        const it = wordOf(wlist[wi]);
        return `<span class="eg-emo">${it.e}</span><span class="eg-ww eg-let">${it.w.split("").map((c,i)=>`<b class="${i<li ? "done" : i===li ? "now" : ""}">${c}</b>`).join("")}</span><span class="eg-wq">${it.j}</span>`;
      }
      const up = k===k.toUpperCase(), wd = wordFor(k), nm = letterYomi(k);
      const kindT = up ? "おおもじ" : "こもじ";
      if(st===2) return `<span class="eg-wq">「${nm}」の ${kindT}</span>${wd ? `<span class="eg-emo">${wd.e}</span>` : ""}`;
      return `<span class="eg-wl eg-let">${k}</span><span class="eg-wq">「${nm}」の ${kindT}</span>${wd ? `<span class="eg-emo">${wd.e}</span><span class="eg-w">${esc(wd.w)}</span>` : ""}`;
    }
    function wSteps(){ $("egSteps").querySelectorAll("i").forEach((el,i)=>{ el.className = i<st ? "done" : i===st ? "now" : ""; }); track(); }
    function startWrite(){
      if(api.tlGate()) return;
      const k = isWW() ? wlist[wi][li] : wlist[wi];
      w = {k, vars:varsOf(k), alive:null, si:0, miss:0, wrong:0, off:[0,0], inks:[], hint:null, t0:performance.now(), log:[], fin:false};
      w.alive = w.vars.map((_,i)=>i);
      showView("w");
      $("egWTag").textContent = STAGES[st].tag;
      $("egWEx").innerHTML = wEx(k);
      $("egModel").hidden = st !== 1;
      wfb(""); wSteps(); fit();
      if(li > 0) return;   // たんご の 2もじめ から は ことば を かえない
      api.setPets(null, null);
      const who = pick(["cat","dog"]);
      api.say(who, api.mcOn() ? (api.mcLine("questionStart") || STAGES[st].tag)
        : st===0 ? (who==="cat" ? "あかい てん から なぞって みるにゃ" : "うすい もじを なぞろう わん！")
        : st===1 ? (who==="cat" ? "おてほんを よく みて かくにゃ" : "こんどは おてほんを みて かこう わん")
        : (who==="cat" ? "おてほんは かくれたにゃ。かけるかにゃ？" : "みないで かけるかな？ わん"));
    }
    function finishWrite(){
      w.fin = true; draw();
      const refs = refsNow(), g = gradeOf(J.tidy(w.inks, refs), refs), ok = g !== "oshii", ms = performance.now() - w.t0;
      wres[wi].push({st, li, k:w.k, g, ok, miss:w.miss, log:w.log, ms});
      if(st > 0){
        const s = wrStat(w.k); s.n++; if(!ok) s.miss++; s.r = ((s.r || "") + GR[g].c).slice(-RECENT);
        if(isWW() && li === wlist[wi].length-1){   // たんご：さいご の もじ まで かいたら、いちばん わるい もじ の けっか を たんご の けっか に する
          const t = egStat(), ws = (t.ww || (t.ww = {}))[wlist[wi]] || (t.ww[wlist[wi]] = {n:0, miss:0});
          const gw = wres[wi].filter(x=>x.st===st).reduce((a,x)=>GR_ORDER.indexOf(x.g) > GR_ORDER.indexOf(a) ? x.g : a, "kanpeki");
          ws.n++; if(gw==="oshii") ws.miss++; ws.r = ((ws.r || "") + GR[gw].c).slice(-RECENT);
        }
        round.push({ok, ms}); api.calmNote(true, 99999);   // かく のは はやさ を みない
        api.onAnswered(ok); api.stickerStep(); api.saveStats();
      }
      const who = pick(["cat","dog"]);
      wfb(GR[g].label, "g-" + g);
      if(g==="kanpeki"){ api.setPets("happy","happy"); api.say(who, api.mcOn() ? (api.mcLine("correct") || "かんぺき！") : (who==="cat" ? "おてほん みたいだにゃ！" : "かんぺき だわん！")); }
      else if(g==="iine"){ api.setPets(who==="cat"?"happy":null, who==="dog"?"happy":null); api.say(who, api.mcOn() ? (api.mcLine("correct") || "いいね！") : (who==="cat" ? "じょうずに かけたにゃ" : "いい かんじ だわん！")); }
      else { api.setPets(null, null); api.say(who, api.mcOn() ? (api.mcLine("incorrect") || "おしい！") : (who==="cat" ? "おしいにゃ。おてほんを よく みてね" : "おしい！ つぎは もっと じょうずに かけるよ わん")); }
      clearTimeout(wTimer); wTimer = setTimeout(wAfter, 1100);
    }
    function wAfter(){
      if(!active || !isW()) return;
      if(isWW() && li < wlist[wi].length-1) li++;
      else { li = 0; if(st < (isWW() ? 1 : 2)) st++; else { st = 0; wi++; } }
      if(wi >= wlist.length){ finishW(); return; }
      startWrite();
      if(api.pendingSticker()) api.showStickerBanner();
    }
    function finishW(){
      w = null; showView("r"); wSteps();
      $("egCheer").src = api.pickCheer();
      const ww = isWW(), done = wres.flat().filter(x=>x.st>0);
      const n = done.length, okN = done.filter(x=>x.ok).length;
      $("egRTitle").textContent = ww ? `${wlist.length}つの たんごを かけたね！` : `${wlist.length}もじ かけたね！`;
      $("egRScore").innerHTML = "";
      // けっか：もじ は みないで かく、たんご は みて かく の いちばん わるい もじ
      const worst = xs => xs.reduce((a,x)=>GR_ORDER.indexOf(x.g) > GR_ORDER.indexOf(a) ? x.g : a, "kanpeki");
      const last = i => { const xs = wres[i].filter(x=>x.st===(ww ? 1 : 2)); return xs.length ? worst(xs) : null; };
      $("egRList").innerHTML = wlist.map((k,i)=>{ const g = last(i); return `<span class="kj-ri ${g ? "g-"+g : ""}"><b class="eg-let">${ww ? `${wordOf(k).e} ${k}` : k}</b><small>${g ? GR[g].short : ""}</small></span>`; }).join("");
      const c = g => done.filter(x=>x.g===g).length;
      const SN = ["なぞる","見て書く","見ないで書く"];
      const f = [ww
        ? `練習した単語：${wlist.join("・")}（1文字ずつ なぞる→見て書く）。見て書く の${n}文字で、かんぺき ${c("kanpeki")}回・いいね ${c("iine")}回・おしい ${c("oshii")}回（1文字ずつ手本と形を比べて判定。なぞる は練習なので数えません）。`
        : `練習した文字：${wlist.join("・")}（1文字ずつ なぞる→見て書く→見ないで書く）。見て書く・見ないで書く の${n}回で、かんぺき ${c("kanpeki")}回・いいね ${c("iine")}回・おしい ${c("oshii")}回（できあがった字の形を手本と比べて判定。なぞる は練習なので数えません）。`];
      const osh = []; wlist.forEach((k,i)=>wres[i].forEach(x=>{ if(x.st>0 && x.g==="oshii") osh.push(ww ? `${k} の ${x.k}` : `${k}（${SN[x.st]}）`); }));
      if(osh.length) f.push(`「おしい」だった文字：${osh.join("、")}。手本と形（線の長さ・曲がり方）を見比べるのがおすすめです。`);
      const ord = [...new Set(wres.flat().filter(x=>x.log.some(l=>l.kind==="order")).map(x=>x.k))];
      if(ord.length) f.push(`書き順のまちがいがあった文字：${ord.join("・")}。`);
      $("egRFind").innerHTML = f.map(x=>`<li>${x}</li>`).join("");
      api.setPets("happy","happy"); api.say("cat", api.mcOn() ? (api.mcLine("finish") || "おつかれさま！") : (ww ? "えいごの ことば おつかれさまにゃ！" : "アルファベット おつかれさまにゃ！"));
      const avg = done.reduce((a,x)=>a+x.ms, 0) / Math.max(1, n);
      logged = true;
      api.pushHistory({rid, lv:`えいご・${AREAS[area].label}`, ok:okN, total:n, eigo:true, write:true, chars:ww ? wlist.join(" ") : wlist.join(""), avg:(avg/1000).toFixed(1)+"秒", findings:f});
      api.logSession({k:"eigo", a:area, n, ok:okN, ms:Math.round(avg)});
      $("egTrack").querySelectorAll("i").forEach((d,i)=>{ d.className = wres[i].every(x=>x.st===0 || x.ok) ? "ok" : "ng"; });
      if(api.pendingSticker()) setTimeout(api.showStickerBanner, 600);
      $("egResult").scrollIntoView({behavior:"smooth", block:"start"});
    }
    window.addEventListener("resize", ()=>{ if(active && w) fit(); });

    /* ---------- はじめる・やめる ---------- */
    function start(){
      savePartial();
      active = true; logged = false; clearTimeout(nextTimer); clearTimeout(wTimer); cancelAnimationFrame(anim); anim = null;
      markArea(); round = []; cur = null; w = null; wlist = []; rid = Date.now().toString(36);
      $("egPop").hidden = true;
      if(isW()){ wlist = isWW() ? rankWords().slice(0, WW_ROUND) : rankLetters().slice(0, W_ROUND); wi = 0; st = 0; li = 0; wres = wlist.map(()=>[]); showView("w"); startWrite(); }
      else { showView("q"); nextQ(); }
    }
    // とちゅう で やめた とき（ほかの コース・ホーム へ／アプリ を とじる）：こたえた ぶん だけ きろく に のこす
    function savePartial(){
      if(!active || logged || !round.length) return;
      logged = true;
      const okN = round.filter(r=>r.ok).length, avg = round.reduce((a,r)=>a+r.ms, 0) / round.length, wr = isW();
      const got = wlist.slice(0, wi + (st > 0 ? 1 : 0)), chars = !wr ? "" : isWW() ? got.join(" ") : got.join("");
      const f = [wr ? `練習した${isWW() ? "単語" : "文字"}：${got.join("・")}（途中でやめました）。${isWW() ? "見て書く" : "見て書く・見ないで書く"} の${round.length}回のうち、いいね以上 ${okN}回。`
        : `えいご（${AREAS[area].label}）を${round.length}問で途中でやめました。${okN}問正解。`];
      api.pushHistory({rid, lv:`えいご・${AREAS[area].label}`, ok:okN, total:round.length, eigo:true, write:wr, chars, avg:(avg/1000).toFixed(1)+"秒", findings:f});
      api.logSession({k:"eigo", a:area, n:round.length, ok:okN, ms:Math.round(avg)});
    }
    window.addEventListener("pagehide", savePartial);
    function stop(){ savePartial(); active = false; clearTimeout(nextTimer); clearTimeout(wTimer); cancelAnimationFrame(anim); anim = null; ink = null; pid = null; cur = null; $("egPop").hidden = true; if(canSpeak) try{ speechSynthesis.cancel(); }catch(e){} }
    $("egAgain").addEventListener("click", ()=>{ start(); window.scrollTo({top:0}); });
    // キーボード：1〜4 で せんたくし、Enter で つぎへ
    function key(d){ if(!active || !cur || isW() || !$("egPop").hidden) return false; const b = $("egCh").querySelector(`[data-i="${d}"]`); if(b && !b.disabled){ b.click(); return true; } return false; }

    /* ---------- おうちの方へ ---------- */
    function renderParent(box){
      if(!box) return;
      const wr = egStat().wr || {}, done = W_ORDER.filter(k=>(wr[k]||{}).n), wdone = W_WORDS.filter(x=>((egStat().ww||{})[x.w]||{}).n).map(x=>x.w);
      box.innerHTML = `<h4>えいご</h4>
        <p>「アルファベット」「たんご」は1回10問の選ぶ問題です。まだ出ていないものや、間違えたものを多めに出します。いまは音声は出しません（聞き取りの練習は、あとで別に作る予定です）。</p>
        <p>「もじを かく」は、アルファベット（大文字・小文字の52文字）を4本線の上で「なぞる→見て書く→見ないで書く」の3回書きます（1回5文字）。まだ書いていない文字を A a B b … の順に出し、そのあとは書いた回数が少ない文字・「おしい」が多い文字を先に出します。なぞる は練習なので数えず、見て書く・見ないで書く の1回を1問として数えます。書き方が何通りかある文字（B・K・M など）は、どれで書いても正解です。</p>
        <p>「たんごを かく」は、絵のついた短い英単語（小文字・5文字まで。cat・dog・sun など${W_WORDS.length}語）を、1文字ずつ「なぞる→見て書く」で書きます（1回3語）。見て書く の1文字を1問として数えます。つづりを覚えて書くのは1年生には難しいので、見ないで書く はありません。まだ書いていない単語を短い順に出し、そのあとは もじを かく と同じ順で出します。</p>
        <p>選ぶ問題も書く練習も、「きょうの もくひょう」・シール・なかま・遊ぶ時間に、ほかのコースと同じように数えます。</p>
        <p>書いたことのある文字：<b class="num">${done.length}</b> / 52${done.length ? `（${done.join(" ")}）` : ""}<br>書いたことのある単語：<b class="num">${wdone.length}</b> / ${W_WORDS.length}${wdone.length ? `（${wdone.join(" ")}）` : ""}</p>`;
    }
    return {start, stop, key, renderParent, speak, _test:{makeAlpha, makeWord, varsOf, gradeOf, rankLetters, rankWords, W_WORDS, LETTERS}};
  };
})();
