/* مختبر المحقق الأخضر – عناصر مشتركة: الصوت، والمؤثرات، وشخصية جُذيْر، وأدوات الرسم.
   الخصوصية: لا يجمع أي بيانات. النص الذي ليس له تسجيل جاهز فقط (مثل «حصلت على 7 من 10»)
   يُرسل إلى خدمة «نطق» nutq.online لتوليد صوت جُذيْر، ولا يُرسل معه أي شيء عن التلميذ. */
(function(){
'use strict';
const BASE = (document.currentScript && document.currentScript.src) ? document.currentScript.src.replace(/[^/]*$/, '') : 'assets/';

/* ================= 1) صوت جُذيْر =================
   الترتيب: (أ) تسجيل جاهز من assets/audio (صوت «علي» من نطق، يعمل دون إنترنت)
            (ب) توليد فوري من نطق للجمل المتغيرة (الصوت نفسه)
            (ج) صوت الجهاز احتياطًا أخيرًا فقط. */
const VOICE_CFG = { voice: 'ar-BH-AliNeural', pitch: 20, speed: -5 };
const HAS = 'speechSynthesis' in window;
let VOICE = null;
function pick(){
  if (!HAS) return;
  const ar = speechSynthesis.getVoices().filter(v => /^ar/i.test(v.lang));
  const sc = v => (/natural|neural|online|enhanced|premium/i.test(v.name)?8:0)+(/google/i.test(v.name)?4:0)+(v.localService===false?1:0);
  ar.sort((a,b) => sc(b) - sc(a)); VOICE = ar[0] || null;
}
if (HAS){ pick(); try{ speechSynthesis.addEventListener('voiceschanged', pick); }catch(e){} }

function clean(t){
  return String(t||'')
    .replace(/<br\s*\/?>/gi,' ')
    .replace(/<[^>]+>/g,'')
    .replace(/&nbsp;/g,' ')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}\u{20E3}]/gu,' ')
    .replace(/[«»"“”]/g,'')
    .replace(/[←→⬅➡⬆⬇↩↪⏫⏱✔✅🟠|•]/g,'، ')
    .replace(/—|–/g,'، ')
    .replace(/(\d+)\s*\/\s*(\d+)/g,'$1 من $2')
    .replace(/\s*،\s*(،\s*)+/g,'، ')
    .replace(/\s+/g,' ')
    .replace(/^[\s،.]+|[\s،]+$/g,'')
    .trim();
}
function chunks(t){
  const parts = t.split(/(?<=[.!؟?:؛])\s+/);
  const out = [];
  parts.forEach(p => {
    while (p.length > 170){
      let cut = p.lastIndexOf('،', 170); if (cut < 60) cut = p.lastIndexOf(' ', 170); if (cut < 40) cut = 170;
      out.push(p.slice(0, cut + 1)); p = p.slice(cut + 1).trim();
    }
    if (p) out.push(p);
  });
  return out;
}
/* مفتاح ثابت لكل جملة: بلا تشكيل ولا مسافات ولا علامات ترقيم */
function keyOf(s){
  const n = String(s).replace(/[\u064B-\u0652\u0640\u0670]/g,'').replace(/[\s.,،؛:!؟?'"()\-]/g,'');
  let h = 0x811c9dc5;
  for (let i = 0; i < n.length; i++){ h ^= n.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return ('0000000' + h.toString(16)).slice(-8);
}
/* تسجيلات كل صفحة في ملف واحد: assets/audio/jz-<الصفحة>.json  (مفتاح الجملة ← صوت MP3 بترميز base64) */
function pageId(){
  const root = BASE.replace(/assets\/$/, '');
  let rel = location.href.split(/[?#]/)[0];
  rel = rel.indexOf(root) === 0 ? rel.slice(root.length) : rel.split('/').slice(-2).join('/');
  if (rel === '' || /\/$/.test(rel)) rel += 'index.html';
  return rel.replace(/\.html$/, '').replace(/\//g, '-');
}
let MANIFEST = null;
fetch(BASE + 'audio/jz-' + pageId() + '.json').then(r => r.ok ? r.json() : {}).then(m => { MANIFEST = m || {}; }).catch(() => { MANIFEST = {}; });
const clipCache = new Map();
function clipUrl(k){
  if (!clipCache.has(k)){
    const bin = atob(MANIFEST[k]); const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    clipCache.set(k, URL.createObjectURL(new Blob([u8], {type:'audio/mpeg'})));
  }
  return clipCache.get(k);
}
const liveCache = new Map();
function liveUrl(text){
  if (liveCache.has(text)) return liveCache.get(text);
  const ctl = ('AbortController' in window) ? new AbortController() : null;
  const timer = setTimeout(() => ctl && ctl.abort(), 7000);
  const pr = fetch('https://nutq.online/api/generate', { method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ text, voice: VOICE_CFG.voice, pitch: VOICE_CFG.pitch, speed: VOICE_CFG.speed }), signal: ctl ? ctl.signal : undefined })
    .then(r => { clearTimeout(timer); if (!r.ok) throw new Error(r.status); return r.blob(); })
    .then(b => URL.createObjectURL(b))
    .catch(e => { liveCache.delete(text); throw e; });
  liveCache.set(text, pr);
  return pr;
}
function srcFor(chunk){
  const k = keyOf(chunk);
  if (MANIFEST && MANIFEST[k]) return Promise.resolve(clipUrl(k));
  return liveUrl(chunk);
}

const player = new Audio(); player.preload = 'auto';
let queue = [], token = 0, activeBtn = null;
function mark(btn){
  if (activeBtn) activeBtn.classList.remove('talking');
  activeBtn = btn || null; if (activeBtn) activeBtn.classList.add('talking');
  document.documentElement.classList.toggle('gd-talking', !!btn || queue.length > 0);
}
function stop(){
  token++; queue = [];
  try { player.pause(); } catch(e){}
  if (HAS) speechSynthesis.cancel();
  mark(null); document.documentElement.classList.remove('gd-talking');
}
function synthSay(chunk, my){
  return new Promise(res => {
    if (!HAS || my !== token) return res();
    if (!VOICE) pick();
    const u = new SpeechSynthesisUtterance(chunk); u.lang = VOICE ? VOICE.lang : 'ar-SA'; if (VOICE) u.voice = VOICE;
    u.rate = 0.88; u.pitch = 1.08; u.onend = u.onerror = () => res(); speechSynthesis.speak(u);
  });
}
function playUrl(url, my){
  return new Promise((res, rej) => {
    if (my !== token) return res();
    player.onended = () => res(); player.onerror = () => rej(new Error('audio'));
    player.src = url; player.currentTime = 0;
    const p = player.play(); if (p && p.catch) p.catch(rej);
  });
}
async function run(list, my, btn){
  document.documentElement.classList.add('gd-talking');
  const srcs = list.map(c => srcFor(c).catch(() => null));   // يبدأ التحميل مسبقًا للجمل كلها
  for (let i = 0; i < list.length; i++){
    if (my !== token) return;
    let url = null; try { url = await srcs[i]; } catch(e){ url = null; }
    if (my !== token) return;
    if (url){ try { await playUrl(url, my); continue; } catch(e){} }
    await synthSay(list[i], my);
  }
  if (my === token){ mark(null); document.documentElement.classList.remove('gd-talking'); }
}
function speak(text, btn){
  const t = clean(text); if (!t) return false;
  stop(); const my = token;
  const list = chunks(t); queue = list.slice();
  mark(btn); run(list, my, btn);
  return true;
}
/* فتح الصوت في Safari عند أول لمسة */
let unlocked = false;
function unlock(){
  if (unlocked) return; unlocked = true;
  try { player.muted = true; const p = player.play(); if (p && p.catch) p.catch(()=>{}); player.pause(); player.muted = false; } catch(e){}
  try { if (HAS){ const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch(e){}
  try { ctx(); } catch(e){}
}
document.addEventListener('pointerdown', unlock, {once:true, capture:true});
/* زر السماعة: يتحرك أثناء الكلام، والضغط عليه مرة ثانية يوقفه */
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('.say');
  if (b && b === activeBtn){ e.stopImmediatePropagation(); stop(); }
}, true);
window.addEventListener('pagehide', stop);

/* ================= 1-ب) المؤثرات الصوتية (تُولَّد في المتصفح، بلا ملفات) ================= */
let AC = null;
function ctx(){ AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); return AC; }
function note(f, t0, dur, type, vol, glide){
  const a = ctx(), o = a.createOscillator(), g = a.createGain(), o2 = a.createOscillator(), g2 = a.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0); if (glide) o.frequency.exponentialRampToValueAtTime(glide, t0 + dur);
  o2.type = 'sine'; o2.frequency.setValueAtTime(f * 2, t0);  // نغمة توافقية تعطي صوت «ماريمبا»
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol || 0.22, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  g2.gain.setValueAtTime(0.0001, t0); g2.gain.exponentialRampToValueAtTime((vol || 0.22) * 0.25, t0 + 0.01); g2.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.5);
  o.connect(g).connect(a.destination); o2.connect(g2).connect(a.destination);
  o.start(t0); o2.start(t0); o.stop(t0 + dur + 0.05); o2.stop(t0 + dur + 0.05);
}
function noise(t0, dur, from, to, vol){
  const a = ctx(), n = a.createBufferSource(), b = a.createBuffer(1, a.sampleRate * dur, a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const f = a.createBiquadFilter(), g = a.createGain(); f.type = 'bandpass'; f.Q.value = 1.2;
  f.frequency.setValueAtTime(from, t0); f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol || 0.15, t0 + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  n.buffer = b; n.connect(f).connect(g).connect(a.destination); n.start(t0); n.stop(t0 + dur);
}
const SFX = {
  tap(){ const t = ctx().currentTime; note(880, t, 0.07, 'sine', 0.12, 1200); },
  correct(){ const t = ctx().currentTime; note(784, t, 0.18, 'triangle', 0.2); note(1175, t + 0.09, 0.32, 'triangle', 0.2); },
  wrong(){ const t = ctx().currentTime; note(330, t, 0.16, 'sine', 0.16, 290); note(262, t + 0.13, 0.26, 'sine', 0.16, 233); },
  stamp(){ const t = ctx().currentTime; noise(t, 0.12, 300, 120, 0.25); [523, 659, 784, 1047].forEach((f, i) => note(f, t + 0.08 + i * 0.07, 0.3, 'triangle', 0.16)); },
  sparkle(){ const t = ctx().currentTime; [1568, 1976, 2349, 2637, 3136].forEach((f, i) => note(f, t + i * 0.05, 0.25, 'sine', 0.07)); },
  whoosh(){ const t = ctx().currentTime; noise(t, 0.45, 400, 2800, 0.18); },
  win(){ const t = ctx().currentTime; [[523,0],[659,.12],[784,.24],[1047,.36],[784,.52],[1047,.64]].forEach(([f, d]) => note(f, t + d, d > .6 ? .7 : .22, 'triangle', .2)); [2093, 2637, 3136].forEach((f, i) => note(f, t + .7 + i * .06, .4, 'sine', .06)); },
  pop(){ const t = ctx().currentTime; note(600, t, 0.09, 'sine', 0.18, 1400); },
  water(){ const t = ctx().currentTime; [0, .09, .2].forEach((d, i) => note(500 + i * 180, t + d, 0.12, 'sine', 0.12, 1300 + i * 200)); }
};
function sfx(name){ try { SFX[name] && SFX[name](); } catch(e){} }

const css = document.createElement('style');
css.textContent = '.say{transition:transform .15s}.say.talking{animation:gdTalk .7s ease-in-out infinite alternate;background:#2e8b57!important;color:#fff}' +
 '@keyframes gdTalk{from{transform:scale(1)}to{transform:scale(1.15);box-shadow:0 0 0 6px #2e8b5733}}' +
 '.jz .jz-blink{transform-box:fill-box;transform-origin:center;animation:jzBlink 4.5s infinite}' +
 '@keyframes jzBlink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}' +
 '.jz .jz-glass{transform-box:fill-box;transform-origin:20% 90%;animation:jzGlass 3.2s ease-in-out infinite}' +
 '@keyframes jzGlass{0%,100%{transform:rotate(0)}50%{transform:rotate(-8deg)}}' +
 '@media (prefers-reduced-motion:reduce){.jz *{animation:none!important}}';
document.head.appendChild(css);

window.gdSpeak = speak;
window.gdStop = stop;
window.gdChunks = s => chunks(clean(s));
window.gdKey = keyOf;
window.gdVoiceName = () => 'Nutq: ' + VOICE_CFG.voice + (VOICE ? ' | fallback: ' + VOICE.name : '');
window.gdAudioReady = () => MANIFEST !== null;
window.gdAudioInfo = () => ({ page: pageId(), clips: MANIFEST ? Object.keys(MANIFEST).length : null });
/* ================= 2) شخصية «جُذيْر» =================
   رسوم احترافية مولّدة بـ Google Gemini (7 تعابير) ومفرّغة الخلفية: assets/jz/*.png
   تبقى داخل <svg class="jz"> حتى تعمل كل الأماكن السابقة كما هي (القوالب، ووسام الأكاديمية).
   التعبير يتغير تلقائيًا: إجابة صحيحة ← فرح/اكتشاف، خطأ ← تشجيع، إنجاز ← احتفال. */
const MOODS = ['master','wave','think','celebrate','encourage','investigate','discover'];
const jzSrc = m => BASE + 'jz/' + (MOODS.indexOf(m) >= 0 ? m : 'master') + '.png';
MOODS.forEach(m => { const im = new Image(); im.src = jzSrc(m); });
const JZ = `<svg class="jz jz-pic" viewBox="0 0 88 110" role="img" aria-label="جُذيْر"><image class="jz-img" href="${jzSrc('master')}" x="0" y="0" width="88" height="110" preserveAspectRatio="xMidYMax meet"/></svg>`;
window.GD_JZ = JZ;
const tpl = document.getElementById('jz');
if (tpl) tpl.innerHTML = JZ;
function setMood(svg, m){
  const im = svg && svg.querySelector('.jz-img'); if (!im) return;
  const src = jzSrc(m); if (im.getAttribute('href') === src) return;
  im.setAttribute('href', src);
  svg.classList.remove('jz-pop'); void svg.getBoundingClientRect(); svg.classList.add('jz-pop');
}
let moodTimer = null;
function liveJz(){ return [...document.querySelectorAll('svg.jz-pic')].filter(s => !s.closest('.medal')); }
function homeMood(s){ const slot = s.closest('[data-jz]'); return slot ? slot.getAttribute('data-jz') : 'master'; }
function mood(m, ms){
  clearTimeout(moodTimer);
  liveJz().forEach(s => setMood(s, m));
  if (ms !== 0) moodTimer = setTimeout(() => liveJz().forEach(s => setMood(s, homeMood(s))), ms || 3200);
}
window.gdMood = mood;
const SFX_MOOD = { correct: () => mood(Math.random() < .5 ? 'celebrate' : 'discover'), wrong: () => mood('encourage', 4000), stamp: () => mood('celebrate'), win: () => mood('celebrate', 0) };
const sfx0 = sfx;
window.gdSfx = n => { sfx0(n); try { SFX_MOOD[n] && SFX_MOOD[n](); } catch(e){} };
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-jz]').forEach(sl => sl.querySelectorAll('svg.jz-pic').forEach(s => setMood(s, sl.getAttribute('data-jz'))));
});
const css2 = document.createElement('style');
css2.textContent = 'svg.jz-pic{overflow:visible}svg.jz-pic .jz-img{transform-box:fill-box;transform-origin:50% 100%;animation:jzIdle 3.6s ease-in-out infinite}' +
 '@keyframes jzIdle{0%,100%{transform:translateY(0) scale(1,1)}50%{transform:translateY(-2.5px) scale(1.015,.985)}}' +
 'html.gd-talking svg.jz-pic .jz-img{animation:jzTalk .42s ease-in-out infinite alternate}' +
 '@keyframes jzTalk{from{transform:translateY(0) rotate(-1.2deg)}to{transform:translateY(-3px) rotate(1.2deg)}}' +
 'svg.jz-pic.jz-pop{animation:jzPop .45s cubic-bezier(.3,1.6,.5,1)}@keyframes jzPop{0%{transform:scale(.86)}100%{transform:scale(1)}}' +
 '.medal svg.jz-pic .jz-img,.medal .jz-img{animation:none}' +
 '@media (prefers-reduced-motion:reduce){svg.jz-pic .jz-img,svg.jz-pic{animation:none!important}}';
document.head.appendChild(css2);
/* ================= 3) أدوات رسم موحّدة للتقييمات ================= */
const leaf = (x, y, len, ang, fill, stroke) => {
  fill = fill || '#5fae4f'; stroke = stroke || '#2c6b2a';
  return `<g transform="translate(${x} ${y}) rotate(${ang})"><path d="M0 0C${len*.25} ${-len*.36} ${len*.72} ${-len*.34} ${len} 0C${len*.72} ${len*.34} ${len*.25} ${len*.36} 0 0Z" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/><path d="M2 0L${len*.88} 0M${len*.35} 0l${len*.13} ${-len*.13}M${len*.58} 0l${len*.11} ${-len*.1}M${len*.35} 0l${len*.13} ${len*.13}M${len*.58} 0l${len*.11} ${len*.1}" stroke="${stroke}" stroke-width="1" opacity=".5" fill="none"/></g>`;
};
/* نبتة: x موضع الساق، g مستوى سطح التربة، top القمة. o: {fill, stem, droop, pairs, size} */
const plant = (x, g, top, o) => {
  o = o || {};
  const fill = o.fill || '#5fae4f', stem = o.stem || '#3f8a3a', d = o.droop || 0, n = o.pairs || 2, s = o.size || 1;
  let out = `<path d="M${x} ${g}C${x-2} ${g-(g-top)*.4} ${x+3} ${top+(g-top)*.3} ${x} ${top}" stroke="${stem}" stroke-width="${6*s}" fill="none" stroke-linecap="round"/>`;
  for (let i = 0; i < n; i++){
    const y = g - (g - top) * ((i + 1) / (n + 1)), len = (30 - i * 3) * s;
    out += leaf(x + 1, y, len, -28 + d, fill) + leaf(x - 1, y - 4, len * .95, 180 + 28 - d, fill);
  }
  out += leaf(x, top + 1, 16 * s, -65 + d * .9, fill) + leaf(x, top + 1, 15 * s, 180 + 65 - d * .9, fill);
  return out;
};
/* أصيص: x المركز، y حافة الأصيص العليا، soil لون التربة */
const pot = (x, y, soil, o) => {
  o = o || {}; const w = o.w || 44, h = o.h || 52;
  return `<path d="M${x-w+4} ${y+8}L${x+w-4} ${y+8}L${x+w-12} ${y+h}L${x-w+12} ${y+h}Z" fill="#cf6f3c" stroke="#7a3e17" stroke-width="3" stroke-linejoin="round"/>` +
    `<path d="M${x-w+12} ${y+16}L${x-w+18} ${y+h-4}" stroke="#e9925f" stroke-width="5" stroke-linecap="round" opacity=".7"/>` +
    `<rect x="${x-w}" y="${y}" width="${w*2}" height="13" rx="4" fill="#d9773f" stroke="#7a3e17" stroke-width="3"/>` +
    `<ellipse cx="${x}" cy="${y+2}" rx="${w-5}" ry="4.5" fill="${soil}"/>`;
};
const label = (x, y, t, fill, size, halo) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Tajawal,Tahoma" font-weight="900" font-size="${size||15}" fill="${fill||'#1d2b22'}" paint-order="stroke" stroke="${halo||'#fff'}" stroke-width="4" stroke-linejoin="round">${t}</text>`;
const sky = (w, h, sx) => `<rect width="${w}" height="${h}" rx="14" fill="#e3f3ff"/><circle cx="${sx||w-34}" cy="30" r="15" fill="#ffd23f" stroke="#f2a900" stroke-width="2"/><path d="M26 34q9-9 19 0q8-6 15 2q8 0 7 7H18q-5-8 8-9z" fill="#fff"/>`;
const drop = (x, y, s) => { s = s || 1; return `<path d="M${x} ${y-9*s}C${x+6*s} ${y-2*s} ${x+6*s} ${y+5*s} ${x} ${y+5*s}C${x-6*s} ${y+5*s} ${x-6*s} ${y-2*s} ${x} ${y-9*s}Z" fill="#3aa0ff" stroke="#fff" stroke-width="1.4"/>`; };
/* Gemini scene illustrations (assets/art/scenes, 4:3) as the scene background; answer-critical marks stay as vector overlays */
const SCN = ((document.currentScript && document.currentScript.src) ? document.currentScript.src.replace(/[^/]*$/, '') : 'assets/') + 'art/scenes/';
const photo = (name, h) => `<image href="${SCN}${name}.jpg" x="0" y="${(h-225)/2}" width="300" height="225" preserveAspectRatio="xMidYMid slice"/>`;
const tag = (x, y, t, fill, size, bg) => { size = size || 15; const w = t.length*size*0.47 + 18, hh = size + 10;
  return `<rect x="${x-w/2}" y="${y-size-1}" width="${w}" height="${hh}" rx="${hh/2}" fill="${bg||'#fffdf5'}" fill-opacity=".93" stroke="${fill||'#1d2b22'}" stroke-opacity=".35" stroke-width="1.5"/>` + label(x, y+1, t, fill, size, bg||'#fffdf5'); };
const lead = d => `<path d="${d}" stroke="#fff" stroke-width="4.5" fill="none" stroke-linecap="round" opacity=".85"/><path d="${d}" stroke="#9b7400" stroke-width="2" fill="none" stroke-dasharray="4 3" stroke-linecap="round"/>`;
window.GDArt = { leaf, plant, pot, label, sky, drop, photo, tag, lead };
})();
