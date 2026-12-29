/*
  みー と ころ の うごき（りったい）
  ------------------------------------------------------------
  ・もとの え（chars/mii_*.webp・koro_*.webp）は そのまま。1まいの えを WebGL で すこしずつ ずらして、
    かおの まんなかほど おおきく うごかす → よこを むいたり、うなずいたり した ように みえる
  ・うごきは ぜんぶ バネの けいさん。とちゅうで つぎの うごきが きても、いまの かたち から つづく（カクッと しない）
  ・ホーム では ゆっくり いきを する・まばたき する。もんだいの がめん では、せいかい・まちがい の ときだけ うごく
  ・WebGL が つかえない とき・「動きを減らす」が オン の とき は、もとの <img> を そのまま だす
  つかいかた：PetMotion.mount(.pet の ようそ, "mii" | "koro")、PetMotion.play(ようそ, "happy" | "wow" | "sad" | null)
*/
(function(root){
  "use strict";

  const TEX = 320;                               // もとの えの 1ぺん
  const VIEW = {x:-40, y:-72, s:400};            // キャンバスに うつす はんい（えの ざひょう）。はねる ぶん うえを ひろく
  const FLOOR = 318;                             // まえあしの した

  // かおの かたち（えの ざひょう）。c：かおの まんなか、r：はんけい、eye：め（x, x, y, たかさの はんぶん, よこの はんぶん, まわりの はんい）
  const SHAPE = {
    mii:  {c:[160,168], r:[142,104], nose:[160,200], eye:[104,218,177,31,30,45], ear:0, dir:1},
    koro: {c:[160,176], r:[100,100], nose:[160,214], eye:[111,208,190,22,20,36], ear:1, dir:-1}
  };
  const FACES = {n:".f-n", happy:".f-h", wow:".f-b", sad:".f-s"};

  const VS = "attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}";
  const FS = `
precision highp float;
varying vec2 v;
uniform sampler2D tA, tB;
uniform float mixB, hop, sq, roll, bob, lid, dog;
uniform vec2 turn, ear, c, r, nose;
uniform vec3 view, eyeP, eyeS;

float headW(float y){ return 1. - smoothstep(246., 280., y); }   // まえあし は うごかさない

// え の q の てんが、どれだけ ずれるか
vec2 shift(vec2 q){
  float w = headW(q.y);
  vec2 n = (q - c) / r;
  float s = clamp(1. - dot(n, n), 0., 1.);
  float z = s * s * (3. - 2. * s);                                // かおの まるみ（まんなか ほど てまえ）
  vec2 m = (q - nose) / 46.;
  z += .22 * exp(-dot(m, m));                                     // はな は もうすこし てまえ
  float side = abs(q.x - 160.);
  float ew = mix(1. - smoothstep(44., 112., q.y), smoothstep(74., 112., side), dog);          // みみ は おく に ある
  z -= .34 * ew;
  vec2 d = turn * z + turn * vec2(.22, .1);
  float tip = mix(1. - smoothstep(30., 105., q.y), smoothstep(74., 104., side) * smoothstep(105., 240., q.y), dog);
  d += ear * tip;                                                 // みみ の さき は おくれて ついて くる
  vec2 p = q - vec2(160., 262.);
  float cs = cos(roll), sn = sin(roll);
  d += vec2(cs * p.x - sn * p.y, sn * p.x + cs * p.y) - p;        // くび を かしげる
  d.y += bob;
  return d * w;
}
// まぶた：め を したの ほうへ つぶす（うえの け が おりて くる。ほっぺ は のばさない）
vec2 blink(vec2 q, float ex){
  float dx = (q.x - ex) / eyeS.y;
  float e = lid * (1. - smoothstep(.95, 1.4, abs(dx)));
  if(e < .002) return q;
  float h = eyeS.x, R = eyeS.z, y = q.y - eyeP.z;
  if(abs(y) >= R) return q;
  float hh = h * (1. - .84 * e), yc = e * (h * .5 + 3. - 6. * dx * dx);   // とじた め は ゆるい カーブ
  float a = yc - hh, b = yc + hh, sy;
  if(y < a) sy = mix(-R, -h, (y + R) / (a + R));
  else if(y > b) sy = mix(h, R, (y - b) / (R - b));
  else sy = (y - yc) * h / hh;
  return vec2(q.x, eyeP.z + sy);
}
vec4 tex(sampler2D t, vec2 q){
  vec2 u = q / 320.;
  vec2 in2 = step(vec2(0.), u) * step(u, vec2(1.));
  return texture2D(t, u, -.6) * in2.x * in2.y;
}
void main(){
  vec2 p = view.xy + v * view.z;
  p.y += hop;
  p = vec2(160., ${FLOOR}.) + (p - vec2(160., ${FLOOR}.)) / vec2(1. + (1. - sq) * .7, sq);   // のびちぢみ
  vec2 q = p;
  for(int i = 0; i < 7; i++) q = p - shift(q);
  vec2 e = blink(blink(q, eyeP.x), eyeP.y);
  vec4 col = mix(tex(tA, e), tex(tB, e), mixB);

  // ひかり：ひだり うえ から。かおの むきが かわっても ひかりの ばしょは かわらない
  vec2 n = (q - c) / (r * vec2(mix(1., 1.45, dog), 1.12));
  float rr = dot(n, n);
  vec3 N = normalize(vec3(n, sqrt(max(.04, 1. - rr))));
  float l = dot(N, normalize(vec3(-.42, -.55, .8)));
  float hw = headW(q.y);
  col.rgb *= 1. - .2 * hw * smoothstep(.72, .02, l);
  col.rgb += .1 * col.a * hw * smoothstep(.86, 1., l) * (1. - col.rgb);
  // あごの した の かげ（からだ と かおの あいだ に おくゆき）
  float chin = smoothstep(252., 264., q.y) * (1. - smoothstep(264., 296., q.y)) * (1. - smoothstep(50., 105., abs(q.x - 160.)));
  col.rgb *= 1. - .22 * chin;
  gl_FragColor = col;
}`;

  let gl = null, glc = null, U = null, broken = false;
  const pets = new Map();                        // .pet の ようそ → うごきの じょうたい
  const calm = root.matchMedia ? root.matchMedia("(prefers-reduced-motion: reduce)") : {matches:false};

  function initGL(){
    if(gl || broken) return !!gl;
    if(!glc){
      glc = document.createElement("canvas");
      glc.addEventListener("webglcontextlost", e=>{ e.preventDefault(); gl = null; pets.forEach(p=>{ p.tex = null; show(p, false); }); });
      glc.addEventListener("webglcontextrestored", ()=>{ pets.forEach(load); });
    }
    const g = glc.getContext("webgl", {alpha:true, premultipliedAlpha:true, antialias:false, depth:false, stencil:false});
    if(!g || g.isContextLost()) { broken = !g; return false; }
    const sh = (t, src) => { const s = g.createShader(t); g.shaderSource(s, src); g.compileShader(s); return s; };
    const pr = g.createProgram();
    g.attachShader(pr, sh(g.VERTEX_SHADER, VS)); g.attachShader(pr, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(pr);
    if(!g.getProgramParameter(pr, g.LINK_STATUS)){ broken = true; return false; }
    g.useProgram(pr);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), g.STATIC_DRAW);
    const a = g.getAttribLocation(pr, "a"); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
    U = {}; ["tA","tB","mixB","hop","sq","roll","bob","lid","dog","turn","ear","c","r","nose","view","eyeP","eyeS"].forEach(k=>U[k] = g.getUniformLocation(pr, k));
    g.uniform1i(U.tA, 0); g.uniform1i(U.tB, 1); g.uniform3f(U.view, VIEW.x, VIEW.y, VIEW.s);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl = g; return true;
  }
  // ちいさく しても きれいに みえる ように、512 に ひろげて から ミップマップ を つくる
  function makeTex(img){
    const c = document.createElement("canvas"); c.width = c.height = 512;
    const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(img, 0, 0, 512, 512);
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  /* ---------- バネ ---------- */
  // x：いま、v：はやさ、t：めあて、k：つよさ、d：とまりやすさ
  const spring = (x, k, d) => ({x, v:0, t:x, k, d});
  const step = (s, dt) => { s.v += ((s.t - s.x) * s.k - s.v * s.d) * dt; s.x += s.v * dt; };
  const still = (s, e) => Math.abs(s.v) < e * 4 && Math.abs(s.t - s.x) < e;
  const G = 2700;                                // おちる はやさ（えの ざひょう / びょう^2）

  function newPet(el, who){
    const face = el.querySelector(".pet-face"), cv = document.createElement("canvas");
    cv.className = "pet-3d"; face.appendChild(cv);
    return {el, face, cv, ctx:cv.getContext("2d"), who, sh:SHAPE[who], tex:null, on:false, seen:true,
      yaw:spring(SHAPE[who].dir * 7, 70, 11), pitch:spring(0, 80, 11), roll:spring(0, 75, 9.5), bob:spring(0, 130, 14),
      sq:spring(1, 330, 19), earX:spring(0, 150, 10), earY:spring(0, 150, 10),
      hop:0, hv:0, air:false, mood:null, plan:[], t:0, from:"n", to:"n", mix:1,
      ph:who === "mii" ? 0 : 2.1, lidT:-1, lidLen:.2, nextLid:1.5 + Math.random() * 3};
  }
  const home = () => !document.body.classList.contains("course");

  /* ---------- うごきの だんどり（びょう, すること） ---------- */
  const crouch = (p, a) => { p.sq.t = a; };
  const jump = (p, h) => { p.sq.t = 1; p.sq.v = 2.2; p.hv = Math.sqrt(2 * G * h); p.air = true; };
  const look = (p, yaw, pitch, roll) => { p.yaw.t = yaw * p.sh.dir; p.pitch.t = pitch; p.roll.t = roll * p.sh.dir; };
  const wink = (p, len) => { p.lidT = 0; p.lidLen = len; };
  const PLAN = {
    happy: p => [
      [0,   ()=>{ crouch(p, .9); look(p, 12, 8, .02); }],
      [.1,  ()=>{ jump(p, 38); look(p, 20, -9, .08); }],
      [.52, ()=>{ jump(p, 26); look(p, -12, -5, -.07); }],
      [.95, ()=>{ look(p, 9, 0, .03); }]
    ],
    wow: p => [
      [0,   ()=>{ crouch(p, .86); look(p, 4, 12, 0); }],
      [.11, ()=>{ jump(p, 50); look(p, 22, -13, .1); }],
      [.58, ()=>{ jump(p, 38); look(p, -20, -11, -.1); }],
      [1.02,()=>{ jump(p, 26); look(p, 16, -8, .07); }],
      [1.45,()=>{ look(p, 8, 0, .03); }]
    ],
    sad: p => [
      [0,   ()=>{ look(p, 12, 14, .09); p.bob.t = 9; crouch(p, .975); }],
      [.42, ()=>{ look(p, -8, 15, -.05); }],
      [.86, ()=>{ look(p, 7, 11, .05); p.bob.t = 6; }]
    ],
    rest: p => [[0, ()=>{ look(p, 7, 0, 0); p.bob.t = 0; p.sq.t = 1; }]]
  };

  function play(el, mood){
    const p = pets.get(el); if(!p) return;
    mood = PLAN[mood] && mood !== "rest" ? mood : null;
    if(!mood && !p.mood) return wake();
    p.mood = mood; p.t = 0; p.bob.t = 0; p.sq.t = 1;
    // ころ は ほんの すこし おくれて うごく（2ひきが ぴったり おなじ だと きかい っぽい）
    const lag = mood && p.who === "koro" ? .06 : 0;
    p.plan = PLAN[mood || "rest"](p).map(([t, f])=>[t + lag, f]);
    setFace(p, mood || "n");
    wake();
  }
  function setFace(p, f){
    if(p.to === f) return;
    if(p.mix > .5) p.from = p.to;                // かわる とちゅう なら、いま よく みえて いる ほう から
    p.to = f; p.mix = 0;
    if(f !== "n") p.lidT = -1;                   // まばたき は いつもの かお の ときだけ
  }

  function update(p, dt){
    p.t += dt;
    while(p.plan.length && p.plan[0][0] <= p.t) p.plan.shift()[1]();
    const idle = home() && !p.mood && !p.plan.length;
    if(idle){
      const t = clock + p.ph;
      p.yaw.t = p.sh.dir * 6 + 9 * Math.sin(t * .62) + 4 * Math.sin(t * 1.37 + 1);
      p.pitch.t = 4 * Math.sin(t * .83 + p.ph);
      p.roll.t = .035 * Math.sin(t * .51 + 2 * p.ph);
      p.sq.t = 1 + .011 * Math.sin(t * 2.1);
      p.nextLid -= dt;
      if(p.nextLid <= 0){ wink(p, .2); p.nextLid = 2.6 + Math.random() * 3.6; }
    }
    if(p.air){
      p.hv -= G * dt; p.hop += p.hv * dt;
      if(p.hop <= 0 && p.hv < 0){ p.hop = 0; p.sq.v = Math.max(-2.6, p.hv / 190); p.hv = 0; p.air = false; }   // ちゃくち で むぎゅっ と つぶれる
    }
    [p.yaw, p.pitch, p.roll, p.bob, p.sq].forEach(s=>step(s, dt));
    p.sq.x = Math.min(1.13, Math.max(.84, p.sq.x));
    const lim = (v, m) => Math.max(-m, Math.min(m, v));
    p.earX.t = lim(-(p.yaw.v * .09 + p.roll.v * 9), 11);
    p.earY.t = lim(p.hv * .028 - p.pitch.v * .05, 13);
    step(p.earX, dt); step(p.earY, dt);
    if(p.mix < 1) p.mix = Math.min(1, p.mix + dt / .13);
    if(p.lidT >= 0){ p.lidT += dt; if(p.lidT > p.lidLen) p.lidT = -1; }
  }
  const settled = p => !p.plan.length && !p.air && p.mix >= 1 && p.lidT < 0 && !(home() && !p.mood) &&
    still(p.yaw, .05) && still(p.pitch, .05) && still(p.bob, .05) && still(p.roll, .0005) && still(p.sq, .0005) && still(p.earX, .05) && still(p.earY, .05);

  function draw(p){
    const w = p.face.clientWidth; if(!w || !p.tex || !gl) return;
    const n = Math.min(512, Math.round(w * VIEW.s / TEX * Math.min(3, root.devicePixelRatio || 1)));
    if(p.cv.width !== n) p.cv.width = p.cv.height = n;
    if(glc.width < n || glc.height < n){ glc.width = glc.height = n; }
    gl.viewport(0, glc.height - n, n, n);         // ひだり うえ に そろえる
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p.tex[p.from]);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, p.tex[p.to]);
    const s = p.sh, m = p.mix, lid = p.lidT < 0 ? 0 : Math.pow(Math.sin(Math.PI * p.lidT / p.lidLen), .7);
    gl.uniform1f(U.mixB, m * m * (3 - 2 * m)); gl.uniform1f(U.hop, p.hop); gl.uniform1f(U.sq, p.sq.x);
    gl.uniform1f(U.roll, p.roll.x); gl.uniform1f(U.bob, p.bob.x); gl.uniform1f(U.lid, lid || 0); gl.uniform1f(U.dog, s.ear);
    gl.uniform2f(U.turn, p.yaw.x, p.pitch.x); gl.uniform2f(U.ear, p.earX.x, p.earY.x);
    gl.uniform2f(U.c, s.c[0], s.c[1]); gl.uniform2f(U.r, s.r[0], s.r[1]); gl.uniform2f(U.nose, s.nose[0], s.nose[1]);
    gl.uniform3f(U.eyeP, s.eye[0], s.eye[1], s.eye[2]); gl.uniform3f(U.eyeS, s.eye[3], s.eye[4], s.eye[5]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    p.ctx.clearRect(0, 0, n, n); p.ctx.drawImage(glc, 0, 0, n, n, 0, 0, n, n);
  }

  /* ---------- まいコマ。みえて いない とき・とまった ときは やすむ ---------- */
  let raf = 0, last = 0, clock = 0;
  function frame(now){
    raf = 0;
    const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
    clock += dt;
    let more = false;
    pets.forEach(p=>{
      if(!p.on || !p.seen) return;
      const k = Math.max(1, Math.ceil(dt * 240));  // こまかく わけて けいさん（コマが おちても うごきが くずれない）
      for(let i = 0; i < k; i++) update(p, dt / k);
      draw(p);
      if(!settled(p)) more = true;
    });
    if(more) raf = requestAnimationFrame(frame);
  }
  function wake(){
    if(raf || document.hidden) return;
    last = performance.now(); raf = requestAnimationFrame(frame);
  }
  function show(p, on){ p.on = on; p.face.classList.toggle("live", on); }

  function load(p){
    if(calm.matches){ show(p, false); return; }
    if(p.tex){ show(p, true); wake(); return; }
    const imgs = Object.entries(FACES).map(([k, q])=>[k, p.face.querySelector(q)]);
    Promise.all(imgs.map(([, im])=>im.decode())).then(()=>{
      if(pets.get(p.el) !== p || p.tex || calm.matches || !initGL()) return;
      const tex = {}; imgs.forEach(([k, im])=>{ tex[k] = makeTex(im); });
      p.tex = tex; draw(p); show(p, true); wake();
    }).catch(()=>{ show(p, false); });            // よみこめない ときは もとの え の まま
  }
  function unmount(el){
    const p = pets.get(el); if(!p) return;
    pets.delete(el); if(io) io.unobserve(el); if(ro) ro.unobserve(p.face);
    if(gl && p.tex) Object.values(p.tex).forEach(t=>gl.deleteTexture(t));
    p.cv.remove(); p.face.classList.remove("live");
  }
  function mount(el, who){
    unmount(el);
    const p = newPet(el, who); pets.set(el, p);
    if(io) io.observe(el); if(ro) ro.observe(p.face);
    load(p);
  }

  const io = root.IntersectionObserver ? new IntersectionObserver(es=>{ es.forEach(e=>{ const p = pets.get(e.target); if(p) p.seen = e.isIntersecting; }); wake(); }) : null;
  const ro = root.ResizeObserver ? new ResizeObserver(()=>wake()) : null;   // おおきさが かわったら かきなおす
  document.addEventListener("visibilitychange", ()=>{ if(!document.hidden) wake(); });
  if(calm.addEventListener) calm.addEventListener("change", ()=>pets.forEach(load));

  root.PetMotion = {mount, unmount, play, wake, _pets:pets, _draw:draw, _update:update};
})(window);
