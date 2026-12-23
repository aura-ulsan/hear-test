/* 「들려요?」 구동 답사 시험판 */
'use strict';
const DATA = window.BEINGS;
const R_SENSE = 1000, R_SEE = 200, R_WAKE = 30;
const EL = {
  '나무': ['#7CC96A', '#3E8E3A'], '불': ['#FF9558', '#D9582B'], '흙': ['#E0AE66', '#A8742F'],
  '쇠': ['#C4CDD6', '#7D8A96'], '물': ['#66BDF2', '#2F7FC1']
};

/* ---------- 저장소 ---------- */
const LS = {
  get(k, d) { try { const v = localStorage.getItem('dy_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('dy_' + k, JSON.stringify(v)); } catch (e) {} }
};
let awake = LS.get('awake', {});        // id -> {time}
let logs = LS.get('logs', []);
let overrides = LS.get('overrides', {}); // id -> {lat,lng}
let heardFirst = LS.get('heardFirst', false);

let db = null;
function openDB() {
  return new Promise(res => {
    try {
      const rq = indexedDB.open('deullyeoyo', 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore('photos');
      rq.onsuccess = () => { db = rq.result; res(); };
      rq.onerror = () => res();
    } catch (e) { res(); }
  });
}
function putPhoto(key, blob) {
  return new Promise(res => { if (!db) return res(); const t = db.transaction('photos', 'readwrite'); t.objectStore('photos').put(blob, key); t.oncomplete = res; t.onerror = res; });
}
function getAllPhotos() {
  return new Promise(res => {
    if (!db) return res([]);
    const out = []; const t = db.transaction('photos'); const st = t.objectStore('photos');
    const c = st.openCursor();
    c.onsuccess = () => { const cur = c.result; if (cur) { out.push([cur.key, cur.value]); cur.continue(); } else res(out); };
    c.onerror = () => res(out);
  });
}

/* ---------- 같은 좌표 펼치기 ---------- */
const groups = {};
DATA.forEach(b => { const k = b.lat.toFixed(6) + ',' + b.lng.toFixed(6); (groups[k] = groups[k] || []).push(b); });
Object.values(groups).forEach(g => {
  g.forEach((b, i) => {
    b.dlat = b.lat; b.dlng = b.lng;
    if (g.length > 1) {
      const a = i / g.length * Math.PI * 2, r = Math.min(20, 4 * g.length);
      b.lat = b.dlat + (r * Math.cos(a)) / 111320;
      b.lng = b.dlng + (r * Math.sin(a)) / (111320 * Math.cos(b.dlat * Math.PI / 180));
    }
  });
});
function pos(b) { const o = overrides[b.id]; return o ? [o.lat, o.lng] : [b.lat, b.lng]; }
function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; }

/* ---------- 임시 모습 ---------- */
function bodyPath(road) {
  if (road === '바다') return 'M60 18 C74 38 92 52 92 74 C92 94 78 106 60 106 C42 106 28 94 28 74 C28 52 46 38 60 18Z';
  if (road === '달의 길') return 'M60 16 C82 16 90 40 90 64 C90 92 78 106 60 106 C42 106 30 92 30 64 C30 40 38 16 60 16Z';
  return 'M60 26 C86 26 98 46 98 70 C98 94 82 106 60 106 C38 106 22 94 22 70 C22 46 34 26 60 26Z';
}
const FEATS = [
  [/바람자루/, (c, d) => `<g transform="rotate(-8 92 40)"><line x1="86" y1="30" x2="86" y2="62" stroke="#555" stroke-width="3"/><path d="M86 32 L114 36 L114 46 L86 50Z" fill="#fff" stroke="#555" stroke-width="1.5"/><path d="M93 33 L100 34 L100 48 L93 49Z M107 35 L114 36 L114 46 L107 47Z" fill="#F05A4A"/></g>`],
  [/뿔나팔/, (c, d) => `<path d="M88 62 Q104 52 110 40 L116 46 Q106 60 92 70Z" fill="#E8D7A8" stroke="#8a7440" stroke-width="2"/><path d="M34 34 Q60 14 86 34 L82 42 Q60 28 38 42Z" fill="${d}"/>`],
  [/껍데기/, (c, d) => `<path d="M36 36 Q60 4 84 36 Q60 30 36 36Z" fill="#F4E3C8" stroke="#B08A5A" stroke-width="2"/><path d="M60 12 L60 34 M48 18 L54 34 M72 18 L66 34" stroke="#B08A5A" stroke-width="1.6"/>`],
  [/반짝/, (c, d) => `<path d="M88 22 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 l10 -4z" fill="#FFF6A8" stroke="#E2C14A"/><path d="M40 30 q8 -8 16 0 q8 -8 16 0" fill="none" stroke="#fff" stroke-width="3" opacity=".8"/>`],
  [/떡잎/, (c, d) => `<path d="M60 24 L60 10" stroke="#3E8E3A" stroke-width="3"/><path d="M60 12 Q44 0 40 12 Q50 18 60 12Z M60 12 Q76 0 80 12 Q70 18 60 12Z" fill="#8FD46F"/>`],
  [/종/, (c, d) => `<path d="M60 6 L60 16" stroke="#7D8A96" stroke-width="3"/><circle cx="60" cy="108" r="6" fill="${d}"/>`],
  [/날개/, (c, d) => `<path d="M24 62 Q4 48 8 74 Q16 72 26 76Z M96 62 Q116 48 112 74 Q104 72 94 76Z" fill="#fff" stroke="${d}" stroke-width="2"/>`],
  [/반창고/, (c, d) => `<rect x="70" y="88" width="18" height="8" rx="3" fill="#F6D2A8" transform="rotate(-20 79 92)"/>`],
  [/무지개/, (c, d) => `<path d="M30 28 Q60 -6 90 28" fill="none" stroke="#F05A4A" stroke-width="4"/><path d="M36 30 Q60 4 84 30" fill="none" stroke="#F7C948" stroke-width="4"/><path d="M42 32 Q60 12 78 32" fill="none" stroke="#4FB3E8" stroke-width="4"/>`],
  [/깃발/, (c, d) => `<line x1="84" y1="20" x2="84" y2="50" stroke="#555" stroke-width="3"/><path d="M84 20 L106 27 L84 34Z" fill="#F05A4A"/>`],
  [/왕관/, (c, d) => `<path d="M42 22 L48 6 L56 18 L60 4 L64 18 L72 6 L78 22Z" fill="#F7C948" stroke="#C99A1E" stroke-width="1.5"/>`],
  [/음표|물방울/, (c, d) => `<circle cx="88" cy="22" r="5" fill="${d}"/><line x1="93" y1="22" x2="93" y2="6" stroke="${d}" stroke-width="3"/><path d="M93 6 q8 3 6 10" fill="none" stroke="${d}" stroke-width="3"/>`],
  [/리본|꼬리/, (c, d) => `<path d="M96 86 q18 -6 14 10 q-6 12 -18 6" fill="none" stroke="#F06AA0" stroke-width="4"/>`],
  [/손바닥|손 |큰 손|커다란 손|편 커다란/, (c, d) => `<g transform="translate(92 66)"><circle r="11" fill="${c}" stroke="${d}" stroke-width="2"/><path d="M-6 -10 v-8 M0 -11 v-10 M6 -10 v-8" stroke="${d}" stroke-width="4" stroke-linecap="round"/></g>`],
  [/팔/, (c, d) => `<path d="M24 70 Q6 56 4 40 M96 70 Q114 56 116 40" stroke="${d}" stroke-width="7" fill="none" stroke-linecap="round"/>`],
  [/발굽|발/, (c, d) => `<ellipse cx="44" cy="108" rx="14" ry="6" fill="${d}"/><ellipse cx="76" cy="108" rx="14" ry="6" fill="${d}"/>`],
  [/그릇|밥상/, (c, d) => `<path d="M42 96 h36 q-2 12 -18 12 q-16 0 -18 -12z" fill="#fff" stroke="${d}" stroke-width="2"/>`],
  [/실/, (c, d) => `<path d="M90 80 q14 -10 6 -24 q-8 -12 6 -22" fill="none" stroke="#F06AA0" stroke-width="2.5"/>`],
  [/이삭|열매/, (c, d) => `<circle cx="60" cy="90" r="8" fill="#F28C38"/><path d="M60 82 q4 -6 8 -6" stroke="#3E8E3A" stroke-width="2" fill="none"/>`],
  [/동그라미|바퀴/, (c, d) => `<circle cx="60" cy="88" r="9" fill="#fff" stroke="${d}" stroke-width="3"/>`],
  [/파도/, (c, d) => `<path d="M30 92 q10 -8 20 0 q10 8 20 0 q10 -8 20 0" fill="none" stroke="#fff" stroke-width="3"/>`],
  [/비늘/, (c, d) => `<path d="M48 90 q6 -6 12 0 q6 -6 12 0" fill="none" stroke="#fff" stroke-width="2.5"/>`],
  [/김/, (c, d) => `<path d="M50 20 q-6 -8 0 -14 M60 18 q-6 -8 0 -14 M70 20 q-6 -8 0 -14" fill="none" stroke="#bbb" stroke-width="2.5"/>`],
  [/계단/, (c, d) => `<path d="M40 102 v-8 h10 v-8 h10 v-8 h10 v-8 h10 v32z" fill="${d}" opacity=".5"/>`],
  [/줄무늬/, (c, d) => `<path d="M36 78 h48" stroke="#fff" stroke-width="5" opacity=".85"/>`],
  [/망원경/, (c, d) => `<rect x="70" y="52" width="26" height="12" rx="4" fill="#556" transform="rotate(-12 70 58)"/>`],
  [/액자/, (c, d) => `<rect x="34" y="50" width="52" height="26" rx="5" fill="none" stroke="#8a6a3a" stroke-width="3"/>`],
  [/솟은/, (c, d) => `<path d="M14 104 Q60 92 106 104 L106 116 L14 116Z" fill="#8a6a3a"/>`]
];
function avatar(b, state, size) {
  const [c, d] = EL[b.el] || EL['물'];
  const s = size || 56;
  if (state === 'silhouette') {
    return `<svg viewBox="0 0 120 120" width="${s}" height="${s}"><path d="${bodyPath(b.road)}" fill="#252a40" opacity=".7"/><text x="60" y="80" text-anchor="middle" font-size="34" fill="#fff" opacity=".8">?</text></svg>`;
  }
  const feat = (FEATS.find(f => f[0].test(b.f1 || '')) || [null, () => ''])[1](c, d);
  const twin = /두 얼굴|몸 둘|두 색/.test(b.f1 || '');
  const sleep = state === 'sleep';
  const eye = (x) => sleep
    ? `<path d="M${x - 7} 64 q7 6 14 0" fill="none" stroke="#2b2b3a" stroke-width="3" stroke-linecap="round"/>`
    : `<circle cx="${x}" cy="62" r="8" fill="#fff"/><circle cx="${x + 1}" cy="63" r="4.5" fill="#2b2b3a"/><circle cx="${x + 2.5}" cy="61" r="1.6" fill="#fff"/>`;
  let eyes = /감은 눈|반쯤/.test(b.f1 || '') && !sleep
    ? `<path d="M41 62 q7 -6 14 0 M65 62 q7 -6 14 0" fill="none" stroke="#2b2b3a" stroke-width="3" stroke-linecap="round"/>`
    : eye(48) + eye(72);
  const mouth = sleep ? '' : `<path d="M52 80 q8 8 16 0" fill="none" stroke="#2b2b3a" stroke-width="3" stroke-linecap="round"/>`;
  const cheeks = `<ellipse cx="38" cy="76" rx="6" ry="3.5" fill="#FF8FA3" opacity=".55"/><ellipse cx="82" cy="76" rx="6" ry="3.5" fill="#FF8FA3" opacity=".55"/>`;
  const zz = sleep ? `<text x="92" y="30" font-size="18" fill="#fff" font-weight="700" opacity=".9">z</text><text x="102" y="18" font-size="12" fill="#fff" opacity=".8">z</text>` : '';
  const glow = b.st.startsWith('원형') ? `<circle cx="60" cy="66" r="56" fill="none" stroke="#FFF3B0" stroke-width="3" opacity=".7" stroke-dasharray="4 6"/>` : '';
  const split = twin ? `<path d="M60 20 V106" stroke="${d}" stroke-width="2" opacity=".5"/>` : '';
  return `<svg viewBox="0 0 120 120" width="${s}" height="${s}" class="${sleep ? 'zz' : 'aw'}">${glow}<path d="${bodyPath(b.road)}" fill="${c}" stroke="${d}" stroke-width="3"/>${split}${feat}${eyes}${cheeks}${mouth}${zz}</svg>`;
}

/* ---------- 지도 ---------- */
let map, meMarker, meCircle, markers = {}, here = null, virtualMode = false, following = true;
function initMap() {
  map = L.map('map', { zoomControl: false, attributionControl: true }).setView([35.538, 129.335], 15);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
  map.on('click', e => { if (virtualMode) setHere(e.latlng.lat, e.latlng.lng, 5, true); });
  map.on('dragstart', () => { following = false; $('#follow').classList.add('on'); });
}
function dist(a, b2) {
  const R = 6371000, t = Math.PI / 180;
  const dLa = (b2[0] - a[0]) * t, dLo = (b2[1] - a[1]) * t;
  const x = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * t) * Math.cos(b2[0] * t) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
function stateOf(b) {
  if (!here) return awake[b.id] ? 'awake' : 'hidden';
  const dm = dist([here.lat, here.lng], pos(b));
  if (awake[b.id]) return 'awake';
  if (dm <= R_WAKE + Math.min(here.acc || 0, 20) && here.acc <= ACC_OK) return 'sleep';
  if (dm <= R_SEE) return 'silhouette';
  if (dm <= R_SENSE) return 'sense';
  return 'hidden';
}
function senseOffset(b) {
  const a = hash(b.id) * Math.PI * 2, r = 40 + hash(b.id + 'r') * 60;
  const p = pos(b);
  return [p[0] + r * Math.cos(a) / 111320, p[1] + r * Math.sin(a) / (111320 * Math.cos(p[0] * Math.PI / 180))];
}
function render() {
  let near = 0;
  DATA.forEach(b => {
    const st = stateOf(b);
    const m = markers[b.id];
    if (m && m._st === st) return;
    if (m) { map.removeLayer(m); delete markers[b.id]; }
    if (st === 'hidden') return;
    let icon, at = pos(b);
    if (st === 'sense') {
      icon = L.divIcon({ className: '', html: '<div class="sense"></div>', iconSize: [70, 70], iconAnchor: [35, 35] });
      at = senseOffset(b);
    } else {
      const sz = st === 'awake' ? 48 : st === 'sleep' ? 50 : 34;
      const label = st === 'awake' ? `<div class="lbl">${b.name}</div>` : '';
      icon = L.divIcon({ className: '', html: `<div class="mk ${st}">${avatar(b, st, sz)}${label}</div>`, iconSize: [sz, sz], iconAnchor: [sz / 2, sz / 2] });
    }
    const mk = L.marker(at, { icon, interactive: st !== 'sense', zIndexOffset: st === 'sleep' ? 1000 : 0 }).addTo(map);
    mk._st = st;
    if (st !== 'sense') mk.on('click', () => openSpot(b));
    markers[b.id] = mk;
  });
  DATA.forEach(b => { const s = stateOf(b); if (s === 'sleep') near++; });
  $('#near').textContent = !here ? '위치를 찾는 중…' : here.acc > ACC_OK ? '위치를 맞추는 중…' : (near ? `깨울 수 있는 존재 ${near}` : '주변을 걸어 보세요');
  $('#count').textContent = `${Object.keys(awake).length} / ${DATA.length}`;
}

/* ---------- 위치 ---------- */
const inside = {}; const seenSpot = {};
let gpsN = 0, gpsLast = 0;
function setHere(lat, lng, acc, manual) {
  if (!manual) { gpsN++; gpsLast = Date.now(); }
  const firstGood = !meMarker || (here && here.acc > ACC_OK && acc <= ACC_OK);
  here = { lat, lng, acc };
  if (!meMarker) {
    meMarker = L.marker([lat, lng], { icon: L.divIcon({ className: '', html: '<div class="me"></div>', iconSize: [22, 22], iconAnchor: [11, 11] }), zIndexOffset: 2000 }).addTo(map);
    meCircle = L.circle([lat, lng], { radius: acc, color: '#4F7DF3', weight: 1, fillOpacity: .08 }).addTo(map);
    map.setView([lat, lng], 17);
  } else { meMarker.setLatLng([lat, lng]); meCircle.setLatLng([lat, lng]).setRadius(acc); if (following && (!manual || firstGood)) map.panTo([lat, lng]); }
  if (manual) { $('#acc').textContent = '가상 위치'; $('#acc').classList.remove('bad'); } else updAcc();
  checkProximity();
  render();
}
/* 칼만 필터: 튀는 값을 누르고, 정확도가 좋은 값에 더 무게를 둠 */
const KF = { lat: null, lng: null, v: 0, t: 0, raw: null, minAcc: Infinity, badSince: 0, tipped: false };
const ACC_OK = 50;      // 이보다 흐린 위치는 알림·깨우기 판단에 쓰지 않음
const Q = 2.0;          // 걷는 속도 반영 (m²/초)
function onFix(p) {
  const c = p.coords, acc = Math.max(c.accuracy, 3), now = p.timestamp || Date.now();
  KF.raw = { lat: c.latitude, lng: c.longitude, acc: c.accuracy };
  KF.minAcc = Math.min(KF.minAcc, c.accuracy);
  if (c.accuracy > 150 && KF.lat != null) { gpsN++; gpsLast = Date.now(); hintBad(c.accuracy); updAcc(); return; } // 너무 흐린 값은 버림
  if (KF.lat == null) { KF.lat = c.latitude; KF.lng = c.longitude; KF.v = acc * acc; KF.t = now; }
  else {
    const dt = Math.max(0, (now - KF.t) / 1000); KF.t = now;
    KF.v += dt * Q;
    const k = KF.v / (KF.v + acc * acc);
    KF.lat += k * (c.latitude - KF.lat); KF.lng += k * (c.longitude - KF.lng);
    KF.v = (1 - k) * KF.v;
  }
  hintBad(c.accuracy);
  setHere(KF.lat, KF.lng, Math.max(Math.sqrt(KF.v), c.accuracy * 0.5, 3), false); // 지나친 자신감 방지
}
function hintBad(acc) {
  if (acc <= ACC_OK) { KF.badSince = 0; return; }
  if (!KF.badSince) KF.badSince = Date.now();
  if (!KF.tipped && Date.now() - KF.badSince > 20000) {
    KF.tipped = true;
    toast("위치가 흐려요 (±" + Math.round(acc) + "m). 실외로 나가거나, 휴대폰 설정에서 이 브라우저의 '정확한 위치'를 켜 주세요.");
  }
}
function updAcc() {
  if (!here) return;
  const e = $('#acc');
  e.textContent = here.acc > ACC_OK ? `맞추는 중 ±${Math.round(here.acc)}m` : `±${Math.round(here.acc)}m`;
  e.classList.toggle('bad', here.acc > ACC_OK);
}
let watchHi = null, watchLo = null, geoTipShown = {};
function geoErr(err) {
  const tip = {
    1: "위치 권한이 꺼져 있어요. 주소창 왼쪽 아이콘 → 권한 → 위치를 '허용'으로 바꾼 뒤 새로고침해 주세요.",
    2: "휴대폰의 위치(GPS)가 꺼져 있거나 위치를 잡을 수 없어요. 빠른 설정에서 '위치'를 켜 주세요.",
    3: "실내라 GPS가 늦게 잡혀요. 계속 찾는 중이니 창가나 실외로 나가 보세요."
  }[err.code] || ('위치 오류: ' + err.message);
  if (!geoTipShown[err.code]) { geoTipShown[err.code] = true; toast(tip); }
  if (err.code === 3) restartHi();          // 시간 초과는 멈추지 않고 다시 찾기
}
function restartHi() {
  if (watchHi != null) navigator.geolocation.clearWatch(watchHi);
  watchHi = navigator.geolocation.watchPosition(p => { if (!virtualMode) { onFix(p); if (p.coords.accuracy <= ACC_OK && watchLo != null) { navigator.geolocation.clearWatch(watchLo); watchLo = null; } } },
    geoErr, { enableHighAccuracy: true, maximumAge: 0, timeout: 45000 });
}
function startGeo() {
  if (!navigator.geolocation) { toast('이 기기에서는 위치를 쓸 수 없어요. 설정에서 가상 위치를 켜 보세요.'); return; }
  // 1) 대략 위치를 빨리: 와이파이·기지국 기반, 예전 위치도 허용
  navigator.geolocation.getCurrentPosition(p => { if (!virtualMode && !here) onFix(p); }, () => {}, { enableHighAccuracy: false, maximumAge: 600000, timeout: 10000 });
  watchLo = navigator.geolocation.watchPosition(p => { if (!virtualMode) onFix(p); }, () => {}, { enableHighAccuracy: false, maximumAge: 30000, timeout: 60000 });
  // 2) 정밀 위치: GPS, 잡히면 대략 위치는 끔
  restartHi();
}
const inCnt = {};
function checkProximity() {
  if (here.acc > ACC_OK) return;
  DATA.forEach(b => {
    const dm = dist([here.lat, here.lng], pos(b));
    const inW = dm <= R_WAKE + Math.min(here.acc || 0, 20);
    inCnt[b.id] = inW ? (inCnt[b.id] || 0) + 1 : 0;
    if (inW && !inside[b.id] && (inCnt[b.id] >= 2 || virtualMode)) {
      inside[b.id] = true;
      if (!awake[b.id]) callOut(b);
    } else if (!inW && dm > R_WAKE + 20) inside[b.id] = false;
    if (dm <= R_SEE && !seenSpot[b.spot] && !awake[b.id]) { seenSpot[b.spot] = true; whisper(b); }
  });
}
function callOut(b) {
  buzz([90, 60, 90]); chime();
  if (!heardFirst) {
    heardFirst = true; LS.set('heardFirst', true);
    speak('저기요… 혹시 내 말 들려요?');
    bubble(b, '저기요… 혹시 내 말 들려요?');
  } else {
    toast(`<span class="ti">${avatar(b, 'sleep', 34)}</span> 누군가 말을 걸고 있어요`, () => openBeing(b));
  }
}
function whisper(b) { toast(`근처 <b>${b.spot}</b> 쪽에서 무언가 속삭여요`); }

/* ---------- 소리·진동 ---------- */
let actx;
function unlockAudio() {
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch (e) {}
  try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) {}
}
function chime() {
  if (!actx) return;
  [880, 1320].forEach((f, i) => {
    const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = f; o.type = 'sine';
    const t = actx.currentTime + i * .14; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.15, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + .6);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + .7);
  });
}
function speak(t) { try { const u = new SpeechSynthesisUtterance(t); u.lang = 'ko-KR'; u.rate = .9; u.pitch = 1.25; speechSynthesis.speak(u); } catch (e) {} }
function buzz(p) { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} }

/* ---------- 화면 도우미 ---------- */
function $(s) { return document.querySelector(s); }
let toastT;
function toast(html, onTap) {
  const el = $('#toast'); el.innerHTML = html; el.classList.add('show');
  el.onclick = () => { el.classList.remove('show'); onTap && onTap(); };
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 5000);
}
function bubble(b, text) {
  const el = $('#bubble'); el.innerHTML = `<div class="bav">${avatar(b, 'sleep', 64)}</div><div class="btx">${text}</div><button class="btn">들려요!</button>`;
  el.classList.add('show'); el.querySelector('button').onclick = () => { el.classList.remove('show'); openBeing(b); };
}
function sheet(html) { if (onSheetClose) { const f = onSheetClose; onSheetClose = null; f(); } const s = $('#sheet'); s.innerHTML = '<div class="grab"></div>' + html; s.classList.add('show'); $('#dim').classList.add('show'); }
let onSheetClose = null;
function closeSheet() { if (onSheetClose) { const f = onSheetClose; onSheetClose = null; f(); } $('#sheet').classList.remove('show'); $('#dim').classList.remove('show'); }

/* ---------- 존재 카드 ---------- */
function distTo(b) { return here ? Math.round(dist([here.lat, here.lng], pos(b))) : null; }
function openBeing(b) {
  $('#bubble').classList.remove('show');
  const st = stateOf(b); const dm = distTo(b);
  if (st === 'awake') {
    sheet(`<div class="card"><div class="av big">${avatar(b, 'awake', 120)}</div>
      <h2>${b.name}</h2><div class="meta">${b.el} · ${b.road} 물길 · ${b.spot}${dm != null ? ` · ${dm}m` : ''}</div>
      <div class="say">“${b.line}”</div>
      <div class="row"><b>성격</b> ${b.trait}</div><div class="row"><b>1단 모습</b> ${b.f1 || '-'}</div>
      ${b.nb ? `<div class="row"><b>이웃</b> ${b.nb}</div>` : ''}
      <div class="row small">${b.st}</div>
      <div class="acts"><button class="btn" id="bPhoto">사진 남기기</button><button class="btn ghost" id="bCheck">확인 기록</button></div></div>`);
    $('#bPhoto').onclick = () => takePhoto(b);
    $('#bCheck').onclick = () => checkForm(b);
    return;
  }
  if (st === 'sleep') {
    sheet(`<div class="card"><div class="av big">${avatar(b, 'sleep', 120)}</div><h2>잠든 존재</h2>
      <div class="meta">${b.spot} · ${dm}m</div>
      <p class="hint">휴대폰을 크게 움직여 문양을 그리면 깨어나요.</p>
      <div class="acts"><button class="btn" id="bWake">깨우기</button><button class="btn ghost" id="bCheck">못 찾겠어요</button></div></div>`);
    $('#bWake').onclick = () => { closeSheet(); startWake(b); };
    $('#bCheck').onclick = () => checkForm(b);
    return;
  }
  sheet(`<div class="card"><div class="av big">${avatar(b, 'silhouette', 100)}</div><h2>무언가 있어요</h2>
    <div class="meta">${b.spot}${dm != null ? ` · 약 ${dm}m` : ''}</div><p class="hint">30m 안으로 다가가면 말을 걸어와요.</p></div>`);
}

function openSpot(b) {
  const mates = DATA.filter(x => x.dlat === b.dlat && x.dlng === b.dlng && ['sleep', 'awake'].includes(stateOf(x)));
  if (mates.length < 2) return openBeing(b);
  sheet(`<div class="card"><h2>${[...new Set(mates.map(x => x.spot))].join(' · ')}</h2><div class="meta">이 자리의 존재 ${mates.length}</div><div class="dex">${mates.map(x => {
    const s = stateOf(x); return `<div class="dx" data-id="${x.id}">${avatar(x, s, 64)}<div>${s === 'awake' ? x.name : '잠든 존재'}</div></div>`; }).join('')}</div></div>`);
  document.querySelectorAll('.dx').forEach(d => d.onclick = () => openBeing(DATA.find(x => x.id === d.dataset.id)));
}

/* ---------- 깨우기 ---------- */
const PAT = {
  '쇠': Array.from({ length: 9 }, (_, i) => [Math.sin(i / 8 * Math.PI * 2) * .75, -Math.cos(i / 8 * Math.PI * 2) * .75]),
  '물': [[-.85, 0], [-.45, -.6], [0, 0], [.45, .6], [.85, 0]],
  '불': [[0, -.8], [.75, .6], [-.75, .6], [0, -.8]],
  '흙': [[-.7, -.7], [.7, -.7], [.7, .7], [-.7, .7], [-.7, -.7]],
  '나무': [[0, .8], [0, 0], [-.6, -.7], [0, 0], [.6, -.7]]
};
let W = null;
async function startWake(b) {
  const ov = $('#wake'); ov.classList.add('show');
  $('#wName').innerHTML = avatar(b, 'sleep', 64);
  $('#wMsg').textContent = '문양의 첫 점에 빛을 맞춰 보세요';
  const pts = PAT[b.el] || PAT['물'];
  W = { b, pts, i: 0, x: 0, y: 0, trail: [], last: performance.now(), mode: 'none', flip: LS.get('flip', false), got: false, t0: Date.now() };
  // 카메라
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    $('#cam').srcObject = s; W.stream = s;
  } catch (e) { $('#cam').removeAttribute('src'); }
  // 센서
  W.onMotion = ev => {
    const r = ev.rotationRate; if (!r || r.beta == null) return;
    const now = performance.now(), dt = Math.min(.1, (now - W.last) / 1000); W.last = now;
    if (W.mode === 'touch') return;
    W.mode = 'motion';
    const k = W.flip ? -1 : 1;
    W.x += (-(r.gamma || 0) * dt / 32) * k;
    W.y += (-(r.beta || 0) * dt / 28) * k;
    W.x = Math.max(-1.1, Math.min(1.1, W.x)); W.y = Math.max(-1.1, Math.min(1.1, W.y));
  };
  window.addEventListener('devicemotion', W.onMotion);
  setTimeout(() => { if (W && W.mode === 'none') { W.mode = 'touch'; $('#wMsg').textContent = '움직임 센서가 없어 손가락으로 그려요'; } }, 1500);
  const cv = $('#wcv');
  cv.ontouchstart = cv.ontouchmove = cv.onmousemove = e => {
    if (!W || W.mode !== 'touch') return;
    if (e.type === 'mousemove' && !e.buttons) return;
    const p = e.touches ? e.touches[0] : e; const rc = cv.getBoundingClientRect();
    W.x = ((p.clientX - rc.left) / rc.width * 2 - 1) * 1.25; W.y = ((p.clientY - rc.top) / rc.height * 2 - 1) * 1.25;
    e.preventDefault();
  };
  loopWake();
}
function stopWake() {
  if (!W) return;
  window.removeEventListener('devicemotion', W.onMotion);
  if (W.stream) W.stream.getTracks().forEach(t => t.stop());
  $('#wake').classList.remove('show'); W = null;
}
function loopWake() {
  if (!W) return;
  const cv = $('#wcv'), dpr = window.devicePixelRatio || 1;
  const w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== w * dpr) { cv.width = w * dpr; cv.height = h * dpr; }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  const S = Math.min(w, h) * .42, cx = w / 2, cy = h / 2;
  const P = ([x, y]) => [cx + x * S, cy + y * S];
  // 목표 문양
  g.lineWidth = 6; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = 'rgba(255,255,255,.28)'; g.setLineDash([2, 12]);
  g.beginPath(); W.pts.forEach((p, i) => { const q = P(p); i ? g.lineTo(...q) : g.moveTo(...q); }); g.stroke(); g.setLineDash([]);
  // 이은 부분
  g.strokeStyle = (EL[W.b.el] || EL['물'])[0]; g.lineWidth = 8;
  g.beginPath(); for (let i = 0; i < W.i; i++) { const q = P(W.pts[i]); i ? g.lineTo(...q) : g.moveTo(...q); } if (W.i > 0) g.lineTo(...P([W.x, W.y])); g.stroke();
  // 점들
  const t = performance.now() / 1000;
  W.pts.forEach((p, i) => {
    const q = P(p); g.beginPath();
    if (i < W.i) { g.fillStyle = '#FFF3B0'; g.arc(...q, 9, 0, 7); g.fill(); }
    else if (i === W.i) { g.strokeStyle = '#FFF3B0'; g.lineWidth = 3; g.arc(...q, 16 + Math.sin(t * 5) * 4, 0, 7); g.stroke(); }
    else { g.fillStyle = 'rgba(255,255,255,.5)'; g.arc(...q, 5, 0, 7); g.fill(); }
  });
  // 빛 (커서)
  const c = P([W.x, W.y]);
  W.trail.push(c); if (W.trail.length > 24) W.trail.shift();
  W.trail.forEach((p, i) => { g.beginPath(); g.fillStyle = `rgba(255,243,176,${i / 40})`; g.arc(...p, 4 + i / 3, 0, 7); g.fill(); });
  const grd = g.createRadialGradient(...c, 0, ...c, 26); grd.addColorStop(0, 'rgba(255,255,230,1)'); grd.addColorStop(1, 'rgba(255,243,176,0)');
  g.fillStyle = grd; g.beginPath(); g.arc(...c, 26, 0, 7); g.fill();
  // 판정
  const tg = W.pts[W.i];
  if (Math.hypot(W.x - tg[0], W.y - tg[1]) < .2) {
    W.i++; buzz(30);
    if (W.i >= W.pts.length) return wakeDone();
    $('#wMsg').textContent = `${W.i} / ${W.pts.length - 1} — 다음 점으로`;
  }
  requestAnimationFrame(loopWake);
}
function wakeDone() {
  const b = W.b, secs = Math.round((Date.now() - W.t0) / 1000), mode = W.mode;
  stopWake(); chime(); buzz([60, 40, 60, 40, 160]);
  awake[b.id] = { time: new Date().toISOString() }; LS.set('awake', awake);
  addLog(b, '깨움', '성공', `${mode === 'motion' ? '휴대폰 움직임' : '손가락'} · ${secs}초`);
  render();
  const el = $('#born');
  el.innerHTML = `<div class="burst"></div><div class="bav pop">${avatar(b, 'awake', 150)}</div><div class="bn">${b.name}</div><div class="btx">“${b.line}”</div><button class="btn">반가워!</button>`;
  el.classList.add('show');
  el.querySelector('button').onclick = () => { el.classList.remove('show'); openBeing(b); };
}

/* ---------- 기록 ---------- */
function addLog(b, kind, result, memo, photo) {
  const p = b ? pos(b) : null;
  logs.push({
    time: new Date().toLocaleString('sv-SE').replace(' ', ' '), id: b ? b.id : '', name: b ? b.name : '', spot: b ? b.spot : '', work: b ? b.work : '',
    kind, result, memo: memo || '', lat: here ? +here.lat.toFixed(6) : '', lng: here ? +here.lng.toFixed(6) : '', acc: here ? Math.round(here.acc) : '', rawAcc: KF.raw ? Math.round(KF.raw.acc) : '',
    dataLat: b ? b.dlat : '', dataLng: b ? b.dlng : '', dist: b && here ? Math.round(dist([here.lat, here.lng], [b.dlat, b.dlng])) : '',
    photo: photo || '', virtual: virtualMode ? 'Y' : ''
  });
  LS.set('logs', logs);
}
function checkForm(b) {
  sheet(`<div class="card"><h2>확인 기록</h2><div class="meta">${b.spot} · ${b.work}</div>
    <div class="chips" id="chips">${['확인됨', '찾을 수 없음', '위치가 달라요', '실내·사유지', '접근 어려움'].map(x => `<button class="chip">${x}</button>`).join('')}</div>
    <textarea id="memo" placeholder="메모 (예: 버스터미널 정문 왼쪽 화단)"></textarea>
    <button class="btn ghost wide" id="fix">지금 내 위치를 실제 위치로 기록</button>
    <button class="btn wide" id="save">저장</button></div>`);
  let pick = '';
  document.querySelectorAll('.chip').forEach(c => c.onclick = () => { document.querySelectorAll('.chip').forEach(x => x.classList.remove('on')); c.classList.add('on'); pick = c.textContent; });
  $('#fix').onclick = () => {
    if (!here) return toast('위치를 아직 못 찾았어요');
    addLog(b, '위치보정', '실제 위치', $('#memo').value);
    if (b.id.startsWith('T')) { overrides[b.id] = { lat: here.lat, lng: here.lng }; LS.set('overrides', overrides); markers[b.id] && (map.removeLayer(markers[b.id]), delete markers[b.id]); render(); }
    toast('지금 위치를 실제 위치로 기록했어요'); closeSheet();
  };
  $('#save').onclick = () => { if (!pick) return toast('결과를 하나 골라 주세요'); addLog(b, '확인', pick, $('#memo').value); toast('기록했어요'); closeSheet(); };
}
function takePhoto(b) {
  const inp = $('#photoIn'); inp.value = '';
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    const blob = await shrink(f, 1600);
    const key = `${b.id}_${b.name}_${Date.now()}.jpg`;
    await putPhoto(key, blob);
    addLog(b, '사진', '촬영', '', key);
    toast('사진을 남겼어요 (내보내기에 함께 담겨요)');
  };
  inp.click();
}
function shrink(file, max) {
  return new Promise(res => {
    const img = new Image(); const u = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
      c.toBlob(bl => res(bl || file), 'image/jpeg', .85);
    };
    img.onerror = () => res(file); img.src = u;
  });
}
function openLogs() {
  const rows = logs.slice().reverse().map(l => `<div class="lg"><b>${l.kind}</b> ${l.name || ''} <span>${l.result}</span><div class="small">${l.time} · ${l.spot} ${l.dist !== '' ? '· 자료 좌표와 ' + l.dist + 'm' : ''} ${l.memo ? '· ' + l.memo : ''}</div></div>`).join('');
  sheet(`<div class="card"><h2>답사 기록 ${logs.length}건</h2><div class="lgs">${rows || '<p class="hint">아직 기록이 없어요.</p>'}</div>
    <button class="btn wide" id="ex">내보내기 (기록 + 사진 ZIP)</button><button class="btn ghost wide" id="exc">기록만 CSV로 받기</button></div>`);
  $('#ex').onclick = exportZip; $('#exc').onclick = () => download(new Blob([csv()], { type: 'text/csv' }), fname('csv'));
}
const COLS = [['time', '시각'], ['id', 'ID'], ['name', '존재'], ['spot', '거점'], ['work', '대상'], ['kind', '종류'], ['result', '결과'], ['memo', '메모'], ['lat', '위도'], ['lng', '경도'], ['acc', '보정 정확도(m)'], ['rawAcc', '원래 정확도(m)'], ['dataLat', '자료 위도'], ['dataLng', '자료 경도'], ['dist', '자료 좌표와 거리(m)'], ['photo', '사진 파일'], ['virtual', '가상 위치']];
function csv() {
  const esc = v => `"${String(v).replace(/"/g, '""')}"`;
  return '\ufeff' + [COLS.map(c => c[1]).join(','), ...logs.map(l => COLS.map(c => esc(l[c[0]] ?? '')).join(','))].join('\r\n');
}
function fname(ext) { const d = new Date(); const p = n => String(n).padStart(2, '0'); return `들려요_답사기록_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}.${ext}`; }
async function exportZip() {
  if (!window.JSZip) return download(new Blob([csv()], { type: 'text/csv' }), fname('csv'));
  const z = new JSZip(); z.file('답사기록.csv', csv());
  const ph = await getAllPhotos(); const f = z.folder('사진'); ph.forEach(([k, v]) => f.file(k, v));
  const blob = await z.generateAsync({ type: 'blob' }); download(blob, fname('zip'));
}
function download(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}

/* ---------- 도감 ---------- */
function openDex() {
  const cells = DATA.map(b => {
    const a = awake[b.id];
    return `<div class="dx ${a ? '' : 'no'}" data-id="${b.id}">${avatar(b, a ? 'awake' : 'silhouette', 64)}<div>${a ? b.name : '???'}</div><span>${b.spot}</span></div>`;
  }).join('');
  sheet(`<div class="card"><h2>도감 ${Object.keys(awake).length} / ${DATA.length}</h2><div class="dex">${cells}</div></div>`);
  document.querySelectorAll('.dx').forEach(d => d.onclick = () => {
    const b = DATA.find(x => x.id === d.dataset.id);
    if (awake[b.id]) openBeing(b); else { closeSheet(); following = false; map.setView(pos(b), 17); }
  });
}

/* ---------- 설정 ---------- */
let wakeLock = null;
function openSettings() {
  sheet(`<div class="card"><h2>설정</h2>
    <label class="sw"><input type="checkbox" id="sV" ${virtualMode ? 'checked' : ''}> 가상 위치 (지도를 눌러 내 위치를 옮기기)</label>
    <label class="sw"><input type="checkbox" id="sL" ${wakeLock ? 'checked' : ''}> 화면 켜 두기 (알림은 화면이 켜져 있을 때만 와요)</label>
    <label class="sw"><input type="checkbox" id="sF" ${LS.get('flip', false) ? 'checked' : ''}> 깨우기 방향 뒤집기</label>
    <button class="btn wide" id="sC">기기 점검 (GPS·센서·카메라·소리)</button>
    <button class="btn ghost wide" id="sM">시험용 '마중'을 지금 내 위치로 옮기기</button>
    <button class="btn ghost wide" id="sA">마중 위치 되돌리기 (공항 기준점)</button>
    <button class="btn ghost wide" id="sG">공항으로 지도 이동</button>
    <button class="btn danger wide" id="sR">도감·기록 모두 지우기</button>
    <p class="small">존재 ${DATA.length}개 · 보이는 거리: 기척 1km, 모습 200m, 깨우기 30m</p></div>`);
  $('#sV').onchange = e => { virtualMode = e.target.checked; toast(virtualMode ? '지도를 눌러 위치를 정하세요' : '실제 GPS로 돌아가요'); };
  $('#sL').onchange = async e => {
    try { if (e.target.checked) { wakeLock = await navigator.wakeLock.request('screen'); } else { wakeLock && wakeLock.release(); wakeLock = null; } }
    catch (er) { toast('이 브라우저는 화면 켜 두기를 지원하지 않아요'); e.target.checked = false; }
  };
  $('#sF').onchange = e => LS.set('flip', e.target.checked);
  $('#sC').onclick = openCheck;
  $('#sM').onclick = () => {
    if (!here) return toast('위치를 아직 못 찾았어요');
    const b = DATA.find(x => x.id === 'T001');
    overrides.T001 = { lat: here.lat, lng: here.lng }; LS.set('overrides', overrides);
    inside.T001 = false; markers.T001 && (map.removeLayer(markers.T001), delete markers.T001);
    addLog(b, '위치보정', '시험 거점 이동', '');
    closeSheet(); checkProximity(); render();
  };
  $('#sA').onclick = () => { delete overrides.T001; LS.set('overrides', overrides); markers.T001 && (map.removeLayer(markers.T001), delete markers.T001); render(); toast('되돌렸어요'); };
  $('#sG').onclick = () => { closeSheet(); following = false; map.setView([35.5933, 129.3517], 16); };
  $('#sR').onclick = () => {
    if (!confirm('도감과 답사 기록을 모두 지울까요? 되돌릴 수 없어요.')) return;
    awake = {}; logs = []; heardFirst = false; LS.set('awake', awake); LS.set('logs', logs); LS.set('heardFirst', false);
    if (db) db.transaction('photos', 'readwrite').objectStore('photos').clear();
    Object.values(markers).forEach(m => map.removeLayer(m)); markers = {}; Object.keys(inside).forEach(k => delete inside[k]);
    closeSheet(); render(); toast('지웠어요');
  };
}
document.addEventListener('visibilitychange', async () => { if (wakeLock && document.visibilityState === 'visible') { try { wakeLock = await navigator.wakeLock.request('screen'); } catch (e) {} } });

/* ---------- 기기 점검 ---------- */
function openCheck() {
  const items = [['gps', 'GPS'], ['motion', '움직임 센서'], ['cam', '카메라'], ['vib', '진동'], ['snd', '효과음'], ['tts', '음성'], ['lock', '화면 켜 두기']];
  const res = {};
  sheet(`<div class="card"><h2>기기 점검</h2><p class="small" style="text-align:center">각 항목을 시험하고 ○/×를 눌러 주세요. 저장하면 답사 기록에 남아요.</p>
    ${items.map(([k, n]) => `<div class="ck" data-k="${k}"><div class="ckh"><b>${n}</b><span class="auto" id="a_${k}">…</span><span class="ox"><button data-v="○">○</button><button data-v="×">×</button></span></div><div class="ckb" id="b_${k}"></div></div>`).join('')}
    <button class="btn wide" id="ckSave">점검 결과 저장</button></div>`);
  const A = (k, t, ok) => { const e = $('#a_' + k); e.textContent = t; e.className = 'auto ' + (ok === true ? 'ok' : ok === false ? 'ng' : ''); };
  document.querySelectorAll('.ck .ox button').forEach(bt => bt.onclick = () => {
    const k = bt.closest('.ck').dataset.k; res[k] = bt.dataset.v;
    bt.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === bt));
  });
  // GPS
  $('#b_gps').innerHTML = '<div class="mono" id="gpsv">위치 기다리는 중…</div>';
  const gT = setInterval(() => {
    if (!here || !gpsN) { A('gps', navigator.geolocation ? '응답 대기' : '지원 안 함', navigator.geolocation ? null : false); return; }
    const age = Math.round((Date.now() - gpsLast) / 1000);
    const rw = KF.raw;
    $('#gpsv').innerHTML = `보정 위치 ${here.lat.toFixed(6)}, ${here.lng.toFixed(6)}<br>보정 정확도 ±${Math.round(here.acc)}m<br>원래 값 ±${rw ? Math.round(rw.acc) : '-'}m · 가장 좋았던 값 ±${isFinite(KF.minAcc) ? Math.round(KF.minAcc) : '-'}m<br>갱신 ${gpsN}회 · ${age}초 전`;
    A('gps', here.acc <= 10 ? `±${Math.round(here.acc)}m 좋음` : here.acc <= ACC_OK ? `±${Math.round(here.acc)}m 쓸 만함` : `±${Math.round(here.acc)}m 흐림`, here.acc <= ACC_OK);
  }, 1000);
  // 움직임
  $('#b_motion').innerHTML = '<div class="mono" id="mv">휴대폰을 돌려 보세요</div><canvas id="mcv" width="240" height="160"></canvas><div class="small">세워 들고 왼쪽·오른쪽·위·아래로 돌렸을 때 빛이 같은 쪽으로 가면 정상. 반대면 설정의 방향 뒤집기.</div><button class="btn ghost" id="mc0">가운데로</button>';
  let mN = 0, mx = 0, my = 0, mlast = performance.now();
  const onM = ev => {
    const r = ev.rotationRate; if (!r || r.beta == null) return;
    mN++; const now = performance.now(), dt = Math.min(.1, (now - mlast) / 1000); mlast = now;
    const k = LS.get('flip', false) ? -1 : 1;
    mx = Math.max(-1, Math.min(1, mx - (r.gamma || 0) * dt / 32 * k)); my = Math.max(-1, Math.min(1, my - (r.beta || 0) * dt / 28 * k));
  };
  window.addEventListener('devicemotion', onM);
  $('#mc0').onclick = () => { mx = my = 0; };
  let mRaf;
  const drawM = () => {
    const c = $('#mcv'); if (!c) return; const g = c.getContext('2d');
    g.fillStyle = '#1d2240'; g.fillRect(0, 0, 240, 160); g.strokeStyle = 'rgba(255,255,255,.2)'; g.strokeRect(40, 20, 160, 120);
    g.fillStyle = '#FFF3B0'; g.beginPath(); g.arc(120 + mx * 80, 80 + my * 60, 9, 0, 7); g.fill();
    $('#mv').textContent = mN ? `신호 ${mN}회 받음` : '아직 신호 없음 (권한 또는 미지원)';
    A('motion', mN ? '신호 받는 중' : (typeof DeviceMotionEvent === 'undefined' ? '지원 안 함' : '신호 없음'), mN ? true : null);
    mRaf = requestAnimationFrame(drawM);
  };
  drawM();
  // 카메라
  $('#b_cam').innerHTML = '<button class="btn ghost" id="camGo">카메라 켜기</button><video id="ckv" autoplay playsinline muted style="width:100%;border-radius:12px;display:none;margin-top:8px"></video>';
  let cs = null;
  A('cam', navigator.mediaDevices ? '시험 전' : '지원 안 함', navigator.mediaDevices ? null : false);
  $('#camGo').onclick = async () => {
    try { cs = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); const v = $('#ckv'); v.srcObject = cs; v.style.display = 'block'; A('cam', '켜짐', true); }
    catch (e) { A('cam', '실패: ' + e.name, false); }
  };
  // 진동·소리·음성
  const hasVib = !!navigator.vibrate;
  $('#b_vib').innerHTML = `<button class="btn ghost" id="vGo">진동 울리기</button>${hasVib ? '' : '<div class="small">이 브라우저는 진동을 지원하지 않아요 (아이폰은 원래 안 됨)</div>'}`;
  A('vib', hasVib ? '지원' : '지원 안 함', hasVib ? null : false);
  $('#vGo').onclick = () => buzz([90, 60, 90, 60, 200]);
  $('#b_snd').innerHTML = '<button class="btn ghost" id="sGo">효과음 내기</button><div class="small">무음 모드면 안 들릴 수 있어요</div>';
  A('snd', actx ? '준비됨' : '준비 안 됨', actx ? null : false);
  $('#sGo').onclick = () => { unlockAudio(); chime(); };
  const hasTts = 'speechSynthesis' in window;
  $('#b_tts').innerHTML = '<button class="btn ghost" id="tGo">첫 부름 듣기</button>';
  A('tts', hasTts ? '지원' : '지원 안 함', hasTts ? null : false);
  $('#tGo').onclick = () => { speak('저기요… 혹시 내 말 들려요?'); setTimeout(() => { try { const v = speechSynthesis.getVoices().filter(x => /ko/i.test(x.lang)); A('tts', v.length ? `한국어 음성 ${v.length}개` : '한국어 음성 없음', v.length > 0); } catch (e) {} }, 400); };
  const hasLock = 'wakeLock' in navigator;
  $('#b_lock').innerHTML = `<div class="small">${hasLock ? '설정에서 켤 수 있어요' : '지원 안 함: 휴대폰 화면 자동 꺼짐 시간을 길게 해 주세요'}</div>`;
  A('lock', hasLock ? '지원' : '지원 안 함', hasLock);
  onSheetClose = () => { clearInterval(gT); cancelAnimationFrame(mRaf); window.removeEventListener('devicemotion', onM); if (cs) cs.getTracks().forEach(t => t.stop()); };
  $('#ckSave').onclick = () => {
    const sum = items.map(([k, n]) => `${n}:${res[k] || '-'}(${$('#a_' + k).textContent})`).join(' / ');
    addLog(null, '기기점검', Object.values(res).includes('×') ? '문제 있음' : '이상 없음', sum + ' / ' + navigator.userAgent);
    toast('점검 결과를 기록했어요'); closeSheet();
  };
}

/* ---------- 시작 ---------- */
async function begin() {
  unlockAudio();
  try { if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) await DeviceMotionEvent.requestPermission(); } catch (e) {}
  $('#intro').classList.add('gone');
  startGeo();
  render();
}
window.addEventListener('load', async () => {
  await openDB();
  initMap(); render();
  $('#start').onclick = begin;
  $('#dim').onclick = closeSheet;
  $('#bDex').onclick = openDex; $('#bLog').onclick = openLogs; $('#bSet').onclick = openSettings;
  $('#follow').onclick = () => { following = true; $('#follow').classList.remove('on'); here && map.setView([here.lat, here.lng], 17); };
  $('#wClose').onclick = stopWake;
  $('#wFlip').onclick = () => { if (!W) return; W.flip = !W.flip; LS.set('flip', W.flip); toast(W.flip ? '방향을 뒤집었어요' : '원래 방향'); };
  $('#wTouch').onclick = () => { if (W) { W.mode = 'touch'; $('#wMsg').textContent = '손가락으로 그려요'; } };
  $('#wCenter').onclick = () => { if (W) { W.x = 0; W.y = 0; } };
});
