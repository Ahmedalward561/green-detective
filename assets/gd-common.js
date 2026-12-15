/* مختبر المحقق الأخضر – عناصر مشتركة: الصوت، وشخصية جُذيْر، وأدوات الرسم.
   لا يجمع أي بيانات، ولا يتصل بأي خدمة خارجية. */
(function(){
'use strict';

/* ================= 1) الصوت (قراءة النص بالعربية) =================
   - يختار أوضح صوت عربي متاح على الجهاز (الأصوات الطبيعية Natural/Online أولًا).
   - يحذف الرموز التعبيرية والأسهم قبل القراءة حتى لا تُقرأ بأسماء غريبة.
   - يقسّم النص الطويل جملًا قصيرة (يمنع توقف Chrome في منتصف القراءة).
   - سرعة أبطأ قليلًا ونبرة أعلى قليلًا لتناسب الأطفال.
   - على iPad/iPhone: أول لمسة على الصفحة تفتح الصوت (قيد من Safari). */
const HAS = 'speechSynthesis' in window;
let VOICE = null;
function score(v){
  let s = 0;
  if (/natural|neural|online|enhanced|premium/i.test(v.name)) s += 8;
  if (/google/i.test(v.name)) s += 4;
  if (/(Zariyah|Salma|Fatima|Amany|Laila|Layla|Mariam|Noura|Hala|Sana|Maged|Hamed|Shakir|Tarik)/i.test(v.name)) s += 2;
  if (/ar[-_](SA|BH|AE|KW|QA|OM|EG|JO)/i.test(v.lang)) s += 1;
  if (v.localService === false) s += 1;
  return s;
}
function pick(){
  if (!HAS) return;
  const ar = speechSynthesis.getVoices().filter(v => /^ar/i.test(v.lang));
  ar.sort((a,b) => score(b) - score(a));
  VOICE = ar[0] || null;
}
if (HAS){ pick(); speechSynthesis.addEventListener ? speechSynthesis.addEventListener('voiceschanged', pick) : (speechSynthesis.onvoiceschanged = pick); }

function clean(t){
  return String(t||'')
    .replace(/<[^>]+>/g,' ')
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
let activeBtn = null;
function mark(btn){ if (activeBtn) activeBtn.classList.remove('talking'); activeBtn = btn || null; if (activeBtn) activeBtn.classList.add('talking'); }
function stop(){ if (HAS) speechSynthesis.cancel(); mark(null); }
function speak(text, btn){
  if (!HAS) return false;
  const t = clean(text); if (!t) return false;
  speechSynthesis.cancel();
  if (!VOICE) pick();
  const list = chunks(t);
  mark(btn);
  list.forEach((c, i) => {
    const u = new SpeechSynthesisUtterance(c);
    u.lang = VOICE ? VOICE.lang : 'ar-SA';
    if (VOICE) u.voice = VOICE;
    u.rate = 0.88; u.pitch = 1.08; u.volume = 1;
    if (i === list.length - 1){ u.onend = () => mark(null); u.onerror = () => mark(null); }
    speechSynthesis.speak(u);
  });
  return true;
}
/* فتح الصوت في Safari عند أول لمسة */
let unlocked = false;
function unlock(){
  if (unlocked || !HAS) return; unlocked = true;
  try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch(e){}
}
document.addEventListener('pointerdown', unlock, {once:true, capture:true});
/* زر السماعة: يُظهر أنه يتكلم، والضغط مرة ثانية يوقف القراءة */
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('.say');
  if (b && b === activeBtn && HAS && speechSynthesis.speaking){ e.stopImmediatePropagation(); stop(); }
}, true);
window.addEventListener('pagehide', stop);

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
window.gdVoiceName = () => VOICE ? VOICE.name + ' (' + VOICE.lang + ')' : null;

/* ================= 2) شخصية «جُذيْر» (نسخة واحدة لكل الصفحات) ================= */
const JZ = `<svg class="jz" viewBox="0 0 88 110" role="img" aria-label="جُذيْر">
 <ellipse cx="44" cy="105" rx="22" ry="3.6" fill="#000" opacity=".13"/>
 <path d="M35 84c-2 8-7 13-13 16M44 87c0 8-1 12-3 17M53 84c3 8 8 12 14 15" stroke="#7a4b20" stroke-width="4.6" fill="none" stroke-linecap="round"/>
 <path d="M27 96l-5 1M40 99l-3 3M63 96l5 1M31 92l-3-2M58 92l3-2" stroke="#b07a46" stroke-width="1.6" stroke-linecap="round"/>
 <path d="M44 17c16 0 26 13 26 30 0 21-11 35-26 41C29 82 18 68 18 47c0-17 10-30 26-30z" fill="#c98f55" stroke="#6b4423" stroke-width="3"/>
 <path d="M44 55c8 0 13 6 13 13 0 6-5 11-13 13-8-2-13-7-13-13 0-7 5-13 13-13z" fill="#e4b680"/>
 <path d="M25 66c3 1 5 1 7-1M63 68c-3 1-5 1-7-1" stroke="#a46d38" stroke-width="1.5" fill="none" stroke-linecap="round"/>
 <path d="M24 64c-5 2-8 6-9 10" stroke="#6b4423" stroke-width="3.6" fill="none" stroke-linecap="round"/>
 <circle cx="15" cy="75" r="3" fill="#c98f55" stroke="#6b4423" stroke-width="1.8"/>
 <g class="jz-glass">
  <path d="M63 62c4 2 6 5 7 8" stroke="#6b4423" stroke-width="3.6" fill="none" stroke-linecap="round"/>
  <path d="M70 70l4-6" stroke="#5a3618" stroke-width="4.6" stroke-linecap="round"/>
  <circle cx="78" cy="57" r="8.5" fill="#dff3ff" fill-opacity=".85" stroke="#b08a00" stroke-width="3.2"/>
  <path d="M73.5 54.5a5.5 5.5 0 0 1 4.5-3.6" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>
  <circle cx="70.5" cy="69.5" r="3" fill="#c98f55" stroke="#6b4423" stroke-width="1.8"/>
 </g>
 <path d="M18 33c4-14 14-21 26-21s22 7 26 21c-8-3-17-4-26-4s-18 1-26 4z" fill="#2e8b57" stroke="#1f5f3a" stroke-width="2.4" stroke-linejoin="round"/>
 <path d="M11 35c10-5 22-7 33-7s23 2 33 7c-2 3-6 4-9 3-7-2-16-3-24-3s-17 1-24 3c-3 1-7 0-9-3z" fill="#1f5f3a"/>
 <path d="M21 29c7-3 15-4 23-4s16 1 23 4" stroke="#f2b705" stroke-width="4" fill="none"/>
 <path d="M30 20c3-3 7-5 11-5" stroke="#5cc28a" stroke-width="2" fill="none" stroke-linecap="round" opacity=".8"/>
 <path d="M44 12V4" stroke="#2f6b2a" stroke-width="2.4" stroke-linecap="round"/>
 <path d="M44 6c-6-5-12-3-13 1 5 3 10 2 13-1z" fill="#7cc576" stroke="#2f6b2a" stroke-width="1.5"/>
 <path d="M44 5c5-6 12-5 13-1-4 4-10 4-13 1z" fill="#8fd86f" stroke="#2f6b2a" stroke-width="1.5"/>
 <path d="M29 37q6-3 11 0M48 37q5-3 11 0" stroke="#5a3618" stroke-width="2.2" fill="none" stroke-linecap="round"/>
 <g class="jz-blink">
  <ellipse cx="35" cy="46" rx="6.4" ry="7.4" fill="#fff" stroke="#6b4423" stroke-width="1.4"/>
  <ellipse cx="53" cy="46" rx="6.4" ry="7.4" fill="#fff" stroke="#6b4423" stroke-width="1.4"/>
  <circle cx="36" cy="47.5" r="3.7" fill="#2b1a0e"/><circle cx="54" cy="47.5" r="3.7" fill="#2b1a0e"/>
  <circle cx="37.4" cy="46" r="1.4" fill="#fff"/><circle cx="55.4" cy="46" r="1.4" fill="#fff"/>
 </g>
 <ellipse cx="27.5" cy="56" rx="4" ry="2.6" fill="#f08f7a" opacity=".6"/><ellipse cx="60.5" cy="56" rx="4" ry="2.6" fill="#f08f7a" opacity=".6"/>
 <path d="M37 57.5q7 1.6 14 0q-1.5 8-7 8t-7-8z" fill="#9c3d2a" stroke="#4a2a12" stroke-width="2.2" stroke-linejoin="round"/>
 <path d="M40.5 62.5q3.5-2 7 0q-1.4 2.2-3.5 2.2t-3.5-2.2z" fill="#f2998a"/>
</svg>`;
window.GD_JZ = JZ;
const tpl = document.getElementById('jz');
if (tpl) tpl.innerHTML = JZ;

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
window.GDArt = { leaf, plant, pot, label, sky, drop };
})();
