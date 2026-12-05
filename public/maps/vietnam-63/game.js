
/* ------------------------------------------------------------------ */
/*                DỮ LIỆU 63 TỈNH – MÀU & VỊ TRÍ (tỉ lệ 0‑1)          */
/* ------------------------------------------------------------------ */
/* ================================================================== */
/*        BẢN ĐỒ 2D VIỆT NAM THUẦN CODE VECTOR (CHUẨN 63 TỈNH THÀNH)  */
/* ================================================================== */
/* INITIAL_PROVINCES moved to map-data.js. */
const provinces = JSON.parse(JSON.stringify(INITIAL_PROVINCES));
const MAX_MARCHING_UNITS = 400;
/* VN_PROVINCE_POLYGONS moved to map-data.js. */

/* VN_ADJACENCY moved to map-data.js. */;

// Bounding Box của từng tỉnh phục vụ hiển thị mực máu từ trên xuống dưới
const PROVINCE_BOUNDS = {};
for(const [pid, rings] of Object.entries(VN_PROVINCE_POLYGONS)){
  let minLon = 999, maxLon = -999, minLat = 999, maxLat = -999;
  for(const ring of rings){
    for(const pt of ring){
      if(pt[0] < minLon) minLon = pt[0];
      if(pt[0] > maxLon) maxLon = pt[0];
      if(pt[1] < minLat) minLat = pt[1];
      if(pt[1] > maxLat) maxLat = pt[1];
    }
  }
  PROVINCE_BOUNDS[pid] = { minLon, maxLon, minLat, maxLat };
}

let conquerBannerGeneration = 0;

function clearConquerBanners(){
  conquerBannerGeneration++;
  const box = document.getElementById('conquer-banner-box');
  if(box) box.replaceChildren();
}

// Hàm xử lý khi tỉnh bị đánh bại và chuyển quyền chiếm giữ
function showConquerBanner(srcProv, tgtProv, conquerorUser){
  const box = document.getElementById('conquer-banner-box');
  if(!box) return;

  const generation = conquerBannerGeneration;
  const banner = document.createElement('div');
  banner.className = 'conquer-banner';
  banner.innerHTML = 
    '<div class="conquer-icon">🚩</div>' +
    '<div class="conquer-content">' +
      '<div class="conquer-desc">' +
        '<span class="conquer-highlight-tgt">' + tgtProv.name + '</span> <span style="color:#cbd5e1;">bị tiêu diệt bởi</span> <span class="conquer-highlight-src">' + srcProv.name + '</span>' +
      '</div>' +
    '</div>';

  box.prepend(banner);

  setTimeout(function(){
    if(generation !== conquerBannerGeneration) return;
    banner.style.animation = 'conquerBannerHide 0.4s forwards';
    setTimeout(function(){
      if(generation !== conquerBannerGeneration) return;
      if(banner.parentNode) banner.parentNode.removeChild(banner);
    }, 400);
  }, 4500);

  while(box.children.length > 2){
    box.removeChild(box.lastChild);
  }
}

// Bảng màu rực rỡ phong phú (64 sắc thái khác biệt cao) để gán cho các tỉnh sau khi thôn tính
// ==================================================================
// HỆ THỐNG ÂM THANH CHIẾN TRƯỜNG & GIỌNG ĐỌC AI BÌNH LUẬN VIÊN (TIẾNG VIỆT)
// ==================================================================
// ==================================================================
// HỆ THỐNG NHẠC NỀN CHIẾN CA "HÀO KHÍ VIỆT NAM" KHÔNG LỜI
// Hỗ trợ cả Audio stream Beat không lời và Web Audio Synth chạy liên tục
// ==================================================================
let bgmAudioEl = null;

function initHaoKhiAudio(){
  if(!bgmAudioEl){
    bgmAudioEl = new Audio('https://commondatastorage.googleapis.com/codeskulptor-demos/riceracer_assets/music/race.ogg'); // High energy march
    bgmAudioEl.loop = true;
    bgmAudioEl.volume = 0.35;
  }
}

// ==================================================================
// HỆ THỐNG NHẠC NỀN CHIẾN CA "HÀO KHÍ VIỆT NAM" KHÔNG LỜI (EPIC MARCH BGM)
// Tự động tổng hợp bằng Web Audio API (Drums dồn dập, Bassline hào hùng, Giai điệu ngũ cung hào khí)
// Không phụ thuộc file ngoài, không lo đứt mạng, phát tức thì & mượt mà
// ==================================================================
let isMusicPlaying = false;
let bgmInterval = null;
let bgmStep = 0;

// Giai điệu Hào Khí Việt Nam (Âm giai ngũ cung Việt Nam C D F G A - Tráng ca lịch sử)
// Giai điệu hào sảng chuẩn khúc ca HÀO KHÍ VIỆT NAM (Điệp khúc: Việt Nam ơi, giống hồng bàng ngàn năm sáng soi...)
const MELODY_NOTES = [
  // Đoạn 1: Việt Nam ơi - Giống Hồng Bàng
  293.66, 349.23, 392.00, 440.00,  // D4, F4, G4, A4
  440.00, 523.25, 587.33, 523.25,  // A4, C5, D5, C5
  440.00, 392.00, 440.00, 349.23,  // A4, G4, A4, F4
  293.66, 349.23, 392.00, 293.66,  // D4, F4, G4, D4

  // Đoạn 2: Ngàn năm sáng soi - Vang danh non sông
  440.00, 523.25, 587.33, 659.25,  // A4, C5, D5, E5
  587.33, 523.25, 440.00, 523.25,  // D5, C5, A4, C5
  587.33, 698.46, 587.33, 523.25,  // D5, F5, D5, C5
  440.00, 392.00, 349.23, 293.66   // A4, G4, F4, D4
];

const BASS_NOTES = [
  146.83, 146.83, 174.61, 196.00,  // D3, D3, F3, G3
  220.00, 220.00, 261.63, 293.66,  // A3, A3, C4, D4
  220.00, 196.00, 174.61, 146.83,  // A3, G3, F3, D3
  196.00, 174.61, 146.83, 146.83   // G3, F3, D3, D3
];

// Hàm phát 1 nốt nhạc tổng hợp với âm sắc kèn đồng & sáo trúc cổ truyền
function playTone(freq, duration, type = 'sawtooth', volume = 0.08, detune = 0){
  if(!audioCtx || !isMusicPlaying) return;
  try {
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if(detune) osc.detune.setValueAtTime(detune, now);

    // Filter làm ấm âm sắc
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 3, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume * 1.5, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now);
    osc.stop(now + duration);
  } catch(e){}
}

// Tiếng trống trận dồn dập (War Drums & Cymbals)
function playWarDrum(isKick = true){
  if(!audioCtx || !isMusicPlaying) return;
  try {
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    if(isKick){
      // Tiếng trống cái dồn dập
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(35, now + 0.18);
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    } else {
      // Tiếng chiêng trận / snare hào khí
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(70, now + 0.12);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    }

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  } catch(e){}
}

// Bắt đầu vòng lặp nhạc nền chiến ca
let battleBgmAudio = null;
let battleBgmTracks = [];
let battleBgmLastTrack = -1;
let battleBgmTimer = null;
let battleBgmStartedAt = 0;
let battleBgmCurrentNumber = null;
let battleBgmNextNumber = null;
let battleBgmNextIndex = null;
let battleBgmPlaybackGeneration = 0;
let battleBgmResumePending = false;
const BATTLE_BGM_MAX_SECONDS = 10 * 60;
const BATTLE_BGM_VOLUME = 0.10;

async function loadBattleBgmTracks(){
  try {
    const url = window.ACTIVE_MAP?.assets?.backgroundMusic || '/background-music.json';
    const response = await fetch(url, { cache: 'no-store' });
    const names = await response.json();
    battleBgmTracks = Array.isArray(names) ? names.filter(name => typeof name === 'string' && name.trim()) : [];
  } catch (error) {
    battleBgmTracks = [];
    console.warn('[BGM] Không tải được danh sách nhạc nền:', error);
  }
  return battleBgmTracks;
}

function pickBattleBgmTrack(){
  if(!battleBgmTracks.length) return null;
  let index = battleBgmNextIndex !== null ? battleBgmNextIndex : Math.floor(Math.random() * battleBgmTracks.length);
  battleBgmNextIndex = null;
  if(battleBgmTracks.length > 1 && index === battleBgmLastTrack){ index = (index + 1) % battleBgmTracks.length; }
  battleBgmLastTrack = index;
  battleBgmCurrentNumber = index + 1;
  if(battleBgmTracks.length > 1){
    let nextIndex = Math.floor(Math.random() * battleBgmTracks.length);
    if(nextIndex === index) nextIndex = (nextIndex + 1) % battleBgmTracks.length;
    battleBgmNextIndex = nextIndex;
    battleBgmNextNumber = nextIndex + 1;
  } else {
    battleBgmNextNumber = null;
  }
  updateBattleBgmTrackLabel();
  const audioRoot = window.ACTIVE_MAP?.assets?.audioRoot || '/music';
  return audioRoot + '/background/' + encodeURIComponent(battleBgmTracks[index]);
}

function updateBattleBgmTrackLabel(){
  const label = document.getElementById('battle-bgm-track-label');
  if(!label) return;
  const current = battleBgmCurrentNumber ? battleBgmTracks[battleBgmCurrentNumber - 1] : '--';
  const next = battleBgmNextNumber ? battleBgmTracks[battleBgmNextNumber - 1] : '--';
  label.textContent = 'Đang phát: ' + (current || '--') + ' | Tiếp theo: ' + (next || '--');
}

function formatBattleBgmTime(seconds){
  const safe = Math.max(0, Math.min(BATTLE_BGM_MAX_SECONDS, Math.floor(seconds || 0)));
  const minutes = String(Math.floor(safe / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return minutes + ':' + secs;
}

function updateBattleBgmTimer(){
  const timer = document.getElementById('battle-bgm-timer');
  if(!timer) return;
  const elapsed = battleBgmStartedAt ? (Date.now() - battleBgmStartedAt) / 1000 : 0;
  timer.textContent = formatBattleBgmTime(elapsed) + ' / 10:00';
}

function updateBattleBgmButton(playing){
  const btn = document.getElementById('btn-music-toggle');
  if(!btn) return;
  btn.innerText = playing ? '🎶' : '🔇';
  btn.style.borderColor = playing ? '#facc15' : 'rgba(56, 189, 248, 0.35)';
  btn.style.boxShadow = playing ? '0 0 12px rgba(250, 204, 21, 0.6)' : 'none';
  btn.title = playing ? 'Đang phát nhạc nền trận đấu (Click để dừng)' : 'Đang tắt nhạc nền trận đấu (Click để bật)';
}

async function startEpicBgm(){
  initAudioContext();
  const tracks = await loadBattleBgmTracks();
  if(!tracks.length){
    isMusicPlaying = false;
    updateBattleBgmButton(false);
    console.warn('[BGM] Chưa có bài trong public/music/background');
    return;
  }
  const playbackGeneration = ++battleBgmPlaybackGeneration;
  if(battleBgmAudio){
    battleBgmAudio.pause();
    battleBgmAudio.src = '';
  }
  const audio = new Audio(pickBattleBgmTrack());
  battleBgmAudio = audio;
  audio.preload = 'auto';
  audio.loop = false;
  audio.volume = BATTLE_BGM_VOLUME;
  audio.onended = () => {
    if(isMusicPlaying && playbackGeneration === battleBgmPlaybackGeneration && battleBgmAudio === audio){
      startEpicBgm();
    }
  };
  audio.onerror = () => {
    console.warn('[BGM] Không phát được bài, tự chuyển bài:', audio.src);
    if(isMusicPlaying && playbackGeneration === battleBgmPlaybackGeneration && battleBgmAudio === audio){
      setTimeout(() => startEpicBgm(), 150);
    }
  };
  isMusicPlaying = true;
  battleBgmResumePending = false;
  battleBgmStartedAt = Date.now();
  if(battleBgmTimer) clearInterval(battleBgmTimer);
  battleBgmTimer = setInterval(updateBattleBgmTimer, 250);
  updateBattleBgmTimer();
  updateBattleBgmButton(true);
  try {
    await audio.play();
  } catch(error) {
    isMusicPlaying = false;
    battleBgmResumePending = true;
    updateBattleBgmButton(false);
    console.warn('[BGM] Trình duyệt chặn phát nhạc:', error);
  }
}

function resumeBattleBgmAfterGesture(){
  if(!battleBgmResumePending || isMusicPlaying || !matchHasStarted || isVictoryTriggered) return;
  const pendingPromise = startEpicBgm();
  if(pendingPromise && typeof pendingPromise.then === 'function'){
    pendingPromise.then(() => {
      if(!isMusicPlaying) battleBgmResumePending = true;
    });
  }
}

function stopEpicBgm(){
  isMusicPlaying = false;
  battleBgmResumePending = false;
  if(battleBgmTimer){ clearInterval(battleBgmTimer); battleBgmTimer = null; }
  battleBgmStartedAt = 0;
  updateBattleBgmTimer();
  if(battleBgmAudio){
    battleBgmAudio.pause();
    battleBgmAudio.currentTime = 0;
    battleBgmAudio.src = '';
    battleBgmAudio = null;
  }
  updateBattleBgmButton(false);
}
/* ------------------------------------------------------------------ */
/*    HỆ THỐNG NHẠC NỀN & NHẠC VINH DANH TỈNH THÀNH (MUSIC SERVICE)   */
/* ------------------------------------------------------------------ */
function toggleEpicBgm(){
  if(isMusicPlaying){
    stopEpicBgm();
  } else {
    startEpicBgm();
  }
}

let isVoiceEnabled = true;
let audioCtx = null;
let viVoice = null;


function initAudioContext(){
  if(!audioCtx){
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if(AudioContext) audioCtx = new AudioContext();
  }
  if(audioCtx && audioCtx.state === 'suspended'){
    audioCtx.resume();
  }
}

// Tìm giọng tiếng Việt tối ưu trong hệ thống
function loadVoices(){
  if(!('speechSynthesis' in window)) return;
  const voices = window.speechSynthesis.getVoices();
  // Ưu tiên giọng tiếng Việt chuẩn (vi-VN)
  viVoice = voices.find(v => v.lang === 'vi-VN' || v.lang.startsWith('vi')) || null;
}
if('speechSynthesis' in window){
  window.speechSynthesis.onvoiceschanged = loadVoices;
  loadVoices();
}

// Hiệu ứng âm thanh tổng hợp (SFX Synthesizer) không cần file ngoài
function playSoundEffect(type){
  if(!isVoiceEnabled) return;
  initAudioContext();
  if(!audioCtx) return;

  const now = audioCtx.currentTime;
  if(type === 'conquer'){
    // Tiếng còi chiến thắng / fanfare hào hùng
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.setValueAtTime(554.37, now + 0.1);
    osc.frequency.setValueAtTime(659.25, now + 0.2);
    osc.frequency.setValueAtTime(880, now + 0.3);
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.7);
  } else if(type === 'airstrike_sfx'){
    // Tiếng tiêm kích phản lực
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(800, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.85);
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.9);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(now); osc.stop(now + 0.9);
  } else if(type === 'navystrike_sfx'){
    // Tiếng pháo hải quân
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.7);
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.75);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(now); osc.stop(now + 0.75);
  } else if(type === 'fanfare' || type === 'trumpet'){
    // Fanfare khi chiếm toàn bộ một quân khu
    const notes = [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sawtooth';
      const t = now + idx * 0.16;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.28, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(t); osc.stop(t + 0.36);
    });
  } else if(type === 'attack'){
    // Tiếng đại bác / laser xuất kích
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(80, now + 0.2);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }
}

// Hàng đợi phát giọng đọc AI độc quyền (Khóa Mutex - Không bao giờ đè tiếng)
let lastSpokenText = '';
let lastSpokenTime = 0;
let lastConquerSpeakTime = 0;
let speechQueue = [];
let isSpeechBusy = false;
let globalVoiceAudio = null;
let speechPlaybackGeneration = 0;

function logAiSpeech(text, channel, priority, status = 'SUCCESS', reason = ''){
  if(!text) return;
  renderWarLogLine(text, 'log-ai-speech', 'AI_SPEECH', status, reason);
  try {
    fetch('/api/log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        matchId: window.currentMatchId || null,
        text,
        className: 'log-ai-speech',
        status,
        eventType: 'AI_SPEECH',
        reason: reason || undefined,
        metadata: {
          voice: 'AI',
          channel: channel || 'battle',
          priority: priority ? 'true' : 'false'
        }
      })
    }).then(response => {
      if(!response.ok) throw new Error('HTTP ' + response.status);
    }).catch(error => console.error('[MATCH_LOG] Không thể ghi thoại AI:', error));
  } catch(error){
    console.error('[MATCH_LOG] Không thể gửi thoại AI:', error);
  }
}

function updateUpcomingSpeechPanel(){
  const state = document.getElementById('next-ai-speech-state');
  const text = document.getElementById('next-ai-speech-text');
  const queue = document.getElementById('next-ai-speech-queue');
  if(!state || !text) return;

  const next = speechQueue[0]?.text || '';
  state.textContent = next ? 'TIẾP THEO' : (isSpeechBusy ? 'ĐANG ĐỌC' : 'CHƯA CÓ THOẠI CHỜ');
  state.classList.toggle('is-speaking', !next && isSpeechBusy);
  state.classList.toggle('has-next', Boolean(next));
  text.textContent = next || (isSpeechBusy ? 'AI đang đọc câu thoại hiện tại...' : 'AI chưa có câu thoại tiếp theo.');
  if(queue){
    queue.textContent = speechQueue.length > 1 ? '+' + (speechQueue.length - 1) + ' thoại đang chờ sau câu này' : '';
  }
}

window.updateUpcomingSpeechPanel = updateUpcomingSpeechPanel;

function stopAllSpeech(){ speechQueue = []; speechSegmentQueue = []; isSpeechBusy = false; stopCurrentSpeech(); updateUpcomingSpeechPanel(); }
window.stopAllSpeech = stopAllSpeech;

function stopCurrentSpeech(){
  speechPlaybackGeneration++;
  if(globalVoiceAudio){
    try {
      globalVoiceAudio.pause();
      globalVoiceAudio.onended = null;
      globalVoiceAudio.onerror = null;
      globalVoiceAudio.src = '';
    } catch(e){}
    globalVoiceAudio = null;
  }
  if('speechSynthesis' in window){
    try { window.speechSynthesis.cancel(); } catch(e){}
  }
}

function speakText(text, priority = false, channel = 'battle'){
  if(!isVoiceEnabled || !text) return;
  const gameStarted = (typeof matchHasStarted !== 'undefined') && matchHasStarted;
  const victoryActive = (typeof isVictoryTriggered !== 'undefined') && isVictoryTriggered;
  if(typeof isMatchPaused !== 'undefined' && isMatchPaused) return;
  // Không phát và không ghi thoại khi trận chưa thực sự bắt đầu.
  if(!gameStarted) return;
  if(victoryActive && channel !== 'victory') return;
  if(channel === 'victory' && (!victoryActive || !window._playingVictorySpeech)) return;
  // Chuẩn hóa từ ngữ: Tuyệt đối không dùng từ biên giới
  text = text.replace(/đường biên giới/gi, 'khu vực giáp ranh').replace(/biên giới/gi, 'khu vực giáp ranh');
  initAudioContext();

  const now = Date.now();

  // Chống lặp câu trong 5 giây nếu không phải priority
  if(!priority && (text === lastSpokenText || speechQueue.some(item => item.text === text)) && (now - lastSpokenTime < 5000)){
    return;
  }

  // Nếu là sự kiện khẩn cấp / ưu tiên (priority: Thống nhất, Quân khu, Hết giờ)
  if(priority){
    stopCurrentSpeech();
    speechQueue = [{ text, priority, channel }];
    isSpeechBusy = false;
    updateUpcomingSpeechPanel();
    processSpeechQueue();
    return;
  }

  // Giữ hàng đợi tối đa 2 câu (nếu đầy, bỏ câu cũ nhất để đọc tin mới nhất)
  if(speechQueue.length >= 2){
    speechQueue.shift();
  }
  if(speechQueue.some(item => item.text === text)) return;
  speechQueue.push({ text, priority, channel });
  updateUpcomingSpeechPanel();

  if(!isSpeechBusy){
    processSpeechQueue();
  }
}

function processSpeechQueue(){
  if(typeof isMatchPaused !== 'undefined' && isMatchPaused) return;
  if((typeof isVictoryTriggered !== 'undefined') && isVictoryTriggered && !window._playingVictorySpeech){ speechQueue = []; isSpeechBusy = false; updateUpcomingSpeechPanel(); return; }
  if(speechQueue.length === 0){
    isSpeechBusy = false;
    updateUpcomingSpeechPanel();
    return;
  }
  if(isSpeechBusy) return;

  isSpeechBusy = true;
  const speechItem = speechQueue.shift();
  const text = speechItem.text;
  const channel = speechItem.channel || 'battle';
  const priority = speechItem.priority === true;
  updateUpcomingSpeechPanel();
  lastSpokenText = text;
  lastSpokenTime = Date.now();

  stopCurrentSpeech();
  const playbackGeneration = speechPlaybackGeneration;

  try {
    const ttsText = text.replace(/\.+$/g, '').trim();
    const ttsUrl = '/api/tts?text=' + encodeURIComponent(ttsText);
    globalVoiceAudio = new Audio(ttsUrl);
    globalVoiceAudio.volume = 0.9;
    globalVoiceAudio.playbackRate = 1.35;

    let hasEnded = false;
    const onFinish = function(){
      if(playbackGeneration !== speechPlaybackGeneration) return;
      if(hasEnded) return;
      hasEnded = true;
      stopCurrentSpeech();
      isSpeechBusy = false;
      updateUpcomingSpeechPanel();
      if(speechQueue.length === 0 && typeof window._onVictorySpeechComplete === 'function'){
        const done = window._onVictorySpeechComplete;
        window._onVictorySpeechComplete = null;
        done();
      }
      setTimeout(processSpeechQueue, 60);
    };

    globalVoiceAudio.onended = onFinish;
    globalVoiceAudio.onerror = function(err){
      if(playbackGeneration !== speechPlaybackGeneration) return;
      logPlaybackFailure(err);
      console.warn('[AUDIO TTS] Error, skipping to next audio item:', err);
      onFinish();
    };

    let speechLogSent = false;
    let speechFailureLogSent = false;
    const logPlaybackStarted = () => {
      if(speechLogSent) return;
      speechLogSent = true;
      logAiSpeech(ttsText, channel, priority, 'SUCCESS');
    };
    const logPlaybackFailure = (error) => {
      if(speechLogSent || speechFailureLogSent) return;
      speechFailureLogSent = true;
      logAiSpeech(ttsText, channel, priority, 'FAIL', error?.message || 'TTS playback failed');
    };

    const playPromise = globalVoiceAudio.play();
    if(playPromise !== undefined){
      playPromise.then(logPlaybackStarted).catch(function(err){
        logPlaybackFailure(err);
        if(playbackGeneration !== speechPlaybackGeneration) return;
        console.warn('[AUDIO TTS] Play rejected:', err);
        onFinish();
      });
    } else {
      logPlaybackStarted();
    }
  } catch(e){
    logAiSpeech(text, channel, priority, 'FAIL', e.message || 'TTS setup failed');
    stopCurrentSpeech();
    isSpeechBusy = false;
    updateUpcomingSpeechPanel();
  }
}

// Biến lưu trữ người dẫn đầu trước đó để tránh đọc lặp
let lastLeaderId = null;
let lastLeaderAnnounceTime = 0;

// Bảng 9 màu chiến lược phân biệt cực cao
const CONQUEST_PALETTE = [
  '#e11d48', '#2563eb', '#16a34a', '#f59e0b', '#9333ea',
  '#06b6d4', '#f97316', '#ec4899', '#84cc16'
];

// ==================================================================
// CƠ CHẾ VÙNG AN TOÀN / HẬU PHƯƠNG BAO VÂY HOÀN TOÀN (ENCLAVE SANCTUARY)
// Nếu một tỉnh T (thuộc đế chế A) mà xung quanh đã được bao bọc kín
// bởi các lãnh thổ của đế chế A (không còn kề cận bất kỳ kẻ thù nào):
// => Lập tức được HỒI FULL 1000 HP và LẤP ĐẦY TOÀN BỘ 100% MÀU RỰC RỠ CỦA ĐẾ CHẾ A!
// ==================================================================

/* ------------------------------------------------------------------ */
/*    HỆ THỐNG THÔNG BÁO CHIẾN THẮNG & ANIMATION ĐẶC TRƯNG TỈNH THẮNG   */
/* ------------------------------------------------------------------ */
const PROVINCE_VICTORY_SPEECH = {
  "lai_chau": "Chúc mừng hai mươi lăm Lai Châu đã giành chiến thắng. Hùng vĩ Ô Quy Hồ, kỳ vĩ đỉnh Pu Si Lung. Đậm đà thịt trâu sấy, chè San Tuyết.",
  "dien_bien": "Chúc mừng hai mươi bảy Điện Biên đã giành chiến thắng. Kiêu hãnh ngọn cờ Cực Tây, lừng lẫy Điện biên phủ. Dẻo thơm nếp nương bùi béo, đậm đà thịt trâu gác bếp.",
  "son_la": "Chúc mừng hai mươi sáu Sơn La đã giành chiến thắng. Đà giang cuộn sóng, Tà Xùa biển mây. Pa pỉnh thơm bùi, nếp nương ngọt say.",
  "hoa_binh": "Chúc mừng hai mươi tám Hòa Bình đã giành chiến thắng. Hùng vĩ thung lũng Mai Châu, rộn rã cồng chiêng Mường. Thơm lừng cơm lam, đậm đà thịt lợn mán.",
  "lao_cai": "Đại thắng non sông! Chúc mừng hai mươi tư Lào Cai đã xuất sắc thống nhất trọn vẹn Việt Nam! Non sông thu về một mối! Vươn tới đỉnh thiêng Đông Dương Fansipan giữa Sa Pa mù sương huyền ảo, đậm đà phong vị núi cao với chảo Thắng cố sôi sục và Mận đỏ Bắc Hà!",
  "yen_bai": "Chúc mừng hai mươi mốt Yên Bái đã giành chiến thắng. Vàng rực sóng lúa Mù Cang Chải, xanh biếc nghìn đảo hồ Thác Bà. Dẻo thơm nếp Tú Lệ trứ danh, cay nồng thịt trâu sấy.",
  "ha_giang": "Chúc mừng hai mươi ba Hà Giang đã giành chiến thắng. Oai nghiêm nơi cực Bắc, hùng vĩ Mã Pí Lèng. Đậm đà bánh tam giác mạch, mật ong bạc hà.",
  "cao_bang": "Chúc mừng mười một Cao Bằng đã giành chiến thắng. Hào khí Pác Bó, cuồn cuộn thác Bản Giốc. Đậm đà vịt quay 7 vị, thạch đen Thạch An.",
  "bac_kan": "Đại thắng non sông! Chúc mừng chín mươi bảy Bắc Kạn đã xuất sắc thống nhất trọn vẹn Việt Nam! Non sông thu về một mối! Hòa mình vào bức tranh thủy mặc ngút ngàn của Vườn quốc gia Hồ Ba Bể, đậm vị thảo thơm từ Miến dong Na Rì và Tôm chua xứ núi!",
  "tuyen_quang": "Đại thắng non sông! Chúc mừng hai mươi hai Tuyên Quang đã xuất sắc thống nhất trọn vẹn Việt Nam! Non sông thu về một mối! Trở về cái nôi cách mạng Tân Trào lịch sử và lòng hồ thủy điện Na Hang thơ mộng, ngọt lịm múi Cam sành Hàm Yên hòa cùng Rượu ngô men lá!",
  "thai_nguyen": "Chúc mừng hai mươi Thái Nguyên đã giành chiến thắng. Đất chè xanh bát ngát, Núi Cốc lộng mây ngàn. Vị trà thơm đượm ngọt, bánh dẻo bùi tình quê.",
  "lang_son": "Chúc mừng mười hai Lạng Sơn đã giành chiến thắng. Đất biên cương ngút ngàn, Tam Thanh bóng núi thiêng. Vịt quay da giòn rụm, khâu nhục béo đậm đà.",
  "bac_giang": "Chúc mừng chín mươi tám Bắc Giang đã giành chiến thắng. Hào khí Yên Thế, xanh ngát rừng Tây Yên Tử. Ngọt thơm vải thiều Lục Ngạn, mì Chũ.",
  "quang_ninh": "Chúc mừng mười bốn Quảng Ninh đã giành chiến thắng. Hạ Long sóng ngọc biếc, Yên Tử đỉnh mây thiêng. Chả mực vàng thơm nức, ngán biển ngọt đậm đà.",
  "phu_tho": "Chúc mừng mười chín Phú Thọ đã giành chiến thắng. Âm vang trống đồng nơi Đất Tổ, rạng rỡ cội nguồn thời Vua Hùng. Thơm lừng xôi nếp gà nhiều cựa, giòn bùi rêu đá xứ Mường.",
  "vinh_phuc": "Chúc mừng tám mươi tám Vĩnh Phúc đã giành chiến thắng. Tam Đảo sương giăng ngàn, Tây Thiên cõi Phật thiêng. Su su xanh giòn rụm, cá thính đậm thơm lừng.",
  "bac_ninh": "Chúc mừng chín mươi chín Bắc Ninh đã giành chiến thắng. Lắng đọng câu quan họ, rạng rỡ đất Kinh Bắc. Đậm đà bánh phu thê, nem bùi Ninh Xá.",
  "ha_noi": "Chúc mừng hai mươi chín Hà Nội đã giành chiến thắng. Ngàn năm Thăng Long, lắng hồn núi sông. Thơm ngon phở Hà Nội, cốm Làng Vòng.",
  "hai_duong": "Chúc mừng ba mươi tư Hải Dương đã giành chiến thắng. Địa linh nhân kiệt, trầm mặc Côn Sơn Kiếp Bạc. Thơm ngon bánh đậu xanh, rươi Tứ Kỳ.",
  "hai_phong": "Chúc mừng mười lăm Hải Phòng đã giành chiến thắng. Rực rỡ hoa phượng đỏ, lộng gió Cát Bà. Đậm đà bánh đa cua, nem cua bể.",
  "hung_yen": "Chúc mừng tám mươi chín Hưng Yên đã giành chiến thắng. Phố Hiến ngàn năm bóng, sông Hồng cuộn phù sa. Nhãn lồng thơm ngọt lịm, gà Đông Tảo đậm đà.",
  "ha_nam": "Chúc mừng chín mươi Hà Nam đã giành chiến thắng. Huyền ảo cảnh sắc chùa Tam Chúc, sừng sững bia đá ngàn năm Núi Đọi. Đậm đà cá kho làng Vũ Đại, thơm ngon món quê nhà.",
  "nam_dinh": "Chúc mừng mười tám Nam Định đã giành chiến thắng. Đền Trần ngời hào khí, Phổ Minh bóng ngàn năm. Cháo lòng thơm nghi ngút, phở bò ngọt đượm đà.",
  "thai_binh": "Chúc mừng mười bảy Thái Bình đã giành chiến thắng. Dập dềnh đoàn thuyền về bến Diêm Điền, ngút ngàn phù sa cửa biển Ba Lạt. Chua cay gỏi cá nhệch đậm vị, nức tiếng ổi Bo.",
  "ninh_binh": "Chúc mừng ba mươi lăm Ninh Bình đã giành chiến thắng. Tràng An non xanh nước biếc, Cố đô dấu chân ngàn năm. Cơm cháy vàng giòn rụm, thịt dê ngọt thơm lừng.",
  "thanh_hoa": "Chúc mừng ba mươi sáu Thanh Hóa đã giành chiến thắng. Hào khí Lam Sơn, uy nghiêm thành nhà Hồ. Đậm đà nem chua, chả tôm nướng.",
  "nghe_an": "Chúc mừng ba mươi bảy Nghệ An đã giành chiến thắng. Tự hào quê Bác, nơi Địa linh nhân kiệt, Đậm đà súp lươn, nhút Thanh Chương.",
  "ha_tinh": "Chúc mừng ba mươi tám Hà Tĩnh đã giành chiến thắng. Hào hùng Ngã ba Đồng Lộc, sừng sững dải Hồng Lĩnh. Đậm đà kẹo cu đơ, mực nhảy Vũng Áng.",
  "quang_binh": "Chúc mừng bảy mươi ba Quảng Bình đã giành chiến thắng. Kỳ vĩ đệ nhất kỳ quan Phong Nha, huyền bí Sơn Đoòng. Cay nồng tô cháo canh cá lóc, đậm đà lẩu cá khoai biển Nhật Lệ.",
  "quang_tri": "Chúc mừng bảy mươi tư Quảng Trị đã giành chiến thắng. Thành Cổ đất anh hùng, Thạch Hãn sáng ngàn năm. Thịt trâu trơng cay nóng, cháo bột ấm thơm lừng.",
  "thua_thien_hue": "Chúc mừng bảy mươi lăm Thừa Thiên Huế đã giành chiến thắng. Cổ kính cố đô, trầm mặc dòng sông Hương. Đậm đà bún bò, bánh bèo chén.",
  "da_nang": "Chúc mừng bốn mươi ba Đà Nẵng đã giành chiến thắng. Tự hào thành phố bên sông Hàn, Rực rỡ Cầu Rồng, xanh mát Sơn Trà, hùng vĩ Hải Vân. Nổi tiếng với mì Quảng.",
  "quang_nam": "Chúc mừng chín mươi hai Quảng Nam đã giành chiến thắng. Mỹ Sơn tháp mây ngàn, phố Hội ánh đèn vàng. Mì Quảng thơm nức tiếng, cao lầu đượm vị quê.",
  "quang_ngai": "Chúc mừng bảy mươi sáu Quảng Ngãi đã giành chiến thắng. Núi Ấn soi bóng ngọc, Lý Sơn sóng biển xanh. Tô don thơm ấm nóng, kẹo gương giòn đậm đà.",
  "binh_dinh": "Chúc mừng bảy mươi bảy Bình Định đã giành chiến thắng. Trời văn rạng danh xứ sở, đất võ hào khí Tây Sơn. Bánh ít lá gai dẻo bùi, nem chua Chợ Huyện đậm đà.",
  "phu_yen": "Chúc mừng bảy mươi tám Phú Yên đã giành chiến thắng. Đá Đĩa vươn trùng khơi, Mũi Điện rạng đất trời. Xứ Nẫu tình đậm đà, cá ngừ nức lòng xa.",
  "khanh_hoa": "Chúc mừng bảy mươi chín Khánh Hòa đã giành chiến thắng. Đầu sóng Cực Đông, rực rỡ biển khơi. Nem nướng giòn rụm, tôm hùm ngọt tươi.",
  "ninh_thuan": "Chúc mừng tám mươi lăm Ninh Thuận đã giành chiến thắng. Tháp Chàm bóng mây ngàn, Ninh Chữ rực nắng vàng. Nho xanh ngọt béo bùi, thịt cừu đượm niềm vui.",
  "binh_thuan": "Chúc mừng tám mươi sáu Bình Thuận đã giành chiến thắng. Cổ Thạch đá rạng ngời, Mũi Né lộng biển khơi. Thanh long vị đậm đà, nước mắm nức lòng xa.",
  "kon_tum": "Chúc mừng tám mươi hai Kon Tum đã giành chiến thắng. Vững vàng ngã ba biên giới Đông Dương, soi bóng cầu treo sông Đăk Bla. Cổ kính Nhà thờ gỗ trăm năm, bùi béo sâm Ngọc Linh đại ngàn.",
  "gia_lai": "Chúc mừng tám mươi mốt Gia Lai đã giành chiến thắng. Âm vang đại ngàn Pleiku, êm đềm sóng nước Biển Hồ chè. Đậm vị cà phê bazan, giòn rụm lụi nướng chấm mắm me.",
  "dak_lak": "Chúc mừng bốn mươi bảy Đắk Lắk đã giành chiến thắng. Vang khúc sử thi đại ngàn, thanh bình sóng nước hồ Lắk. Đậm đà canh thụt đọt mây, thơm bùi sầu riêng Krông Pắc.",
  "dak_nong": "Chúc mừng bốn mươi tám Đắk Nông đã giành chiến thắng. Bồng bềnh đảo ngọc Tà Đùng, đại ngàn lộng gió Krông Nô. Bùi béo sầu riêng Gia Nghĩa, đậm thơm lẩu lá rừng.",
  "lam_dong": "Chúc mừng bốn mươi chín Lâm Đồng đã giành chiến thắng. Đà Lạt ngàn hoa nở, Lang Biang đỉnh mây thiêng. Lẩu gà thơm lá é, kem bơ ngọt đậm đà",
  "binh_phuoc": "Đại thắng non sông! Chúc mừng chín mươi ba Bình Phước đã xuất sắc thống nhất trọn vẹn Việt Nam! Non sông thu về một mối! Băng qua những cánh rừng bạt ngàn Vườn quốc gia Bù Gia Mập và Căn cứ địa Tà Thiết oanh liệt, giòn rụm bùi béo hạt ngọc đất đỏ Hạt điều rang củi trứ danh năm châu!",
  "tay_ninh": "Chúc mừng bảy mươi Tây Ninh đã giành chiến thắng. Bà Đen vờn đỉnh mây, Tòa Thánh ngời cõi thiêng. Bánh tráng phơi sương dẻo, bò tơ ngọt đậm đà.",
  "binh_duong": "Chúc mừng sáu mươi mốt Bình Dương đã giành chiến thắng. Dĩ An ngút mây ngàn, Bến Cát khúc ca vang. Măng cụt ngọt đậm đà, bánh bèo nức lòng xa.",
  "dong_nai": "Chúc mừng sáu mươi Đồng Nai đã giành chiến thắng. Trị An sóng mênh mang, Nam Cát Tiên bạt ngàn. Gỏi bưởi thơm ngọt thanh, gỏi cá ấm lòng người.",
  "ba_ria_vung_tau": "Chúc mừng bảy mươi hai Bà Rịa Vũng Tàu đã giành chiến thắng. Lộng gió Mũi Nghinh Phong, kiên trung Côn Đảo. Giòn rụm bánh khọt, tươi ngon gỏi cá mai.",
  "tp_hcm": "Chúc mừng năm mươi mốt Thành phố Hồ Chí Minh đã giành chiến thắng. Thành phố bên dòng sông Sài Gòn, thiêng liêng Bến Nhà Rồng. Thơm lừng cơm tấm sườn bì, giòn tan bánh mì.",
  "long_an": "Chúc mừng sáu mươi hai Long An đã giành chiến thắng. Xanh mướt rừng tràm Tân Lập, rực rỡ cửa ngõ phương Nam. Say nồng rượu đế Gò Đen, giòn rụm đậu phộng Đức Hòa.",
  "tien_giang": "Chúc mừng sáu mươi ba Tiền Giang đã giành chiến thắng. Bát ngát vườn cây trái Cái Bè, lộng gió biển Gò Công. Giòn rụm chả giò Mỹ Tho, đậm đà mắm còng xứ Gò.",
  "dong_thap": "Chúc mừng sáu mươi sáu Đồng Tháp đã giành chiến thắng! Tự hào đất sen hồng, Tràm Chim, Làng hoa Sa Đéc, Quýt hồng Lai Vung và Hủ tiếu Sa Đéc!",
  "an_giang": "Chúc mừng sáu mươi bảy An Giang đã giành chiến thắng. Mây phủ Thất Sơn đại ngàn, rực rỡ văn hóa làng Chăm. Béo ngậy bò bảy món Núi Sam, thanh ngọt nước thốt nốt.",
  "ben_tre": "Chúc mừng bảy mươi mốt Bến Tre đã giành chiến thắng. Âm vang khí thế Đồng Khởi, gió lộng ba dải xứ Dừa. Đậm đà canh chua cá ngát, giòn ngọt củ hủ dừa tươi.",
  "vinh_long": "Chúc mừng sáu mươi tư Vĩnh Long đã giành chiến thắng. Sừng sững nhịp cầu Mỹ Thuận, trĩu nặng phù sa miệt vườn. Thơm lừng ốc lác hấp lá gừng, bùi dẻo bánh tráng nem.",
  "can_tho": "Chúc mừng sáu mươi lăm Cần Thơ đã giành chiến thắng. Rạng rỡ đất Tây Đô, bến Ninh Kiều gió lộng sông thiêng. Thơm lừng nem nướng Cái Răng, bùi béo bánh tét lá cẩm.",
  "tra_vinh": "Chúc mừng tám mươi tư Trà Vinh đã giành chiến thắng. Giao hòa ba dân tộc, cuối dòng Cửu Long hướng biển khơi. Dẻo thơm bánh tét Trà Cuôn, ngọt lành cốm dẹp Ót Om Bok.",
  "hau_giang": "Chúc mừng chín mươi lăm Hậu Giang đã giành chiến thắng. Tấp nập chợ nổi Ngã Bảy, rộn ràng sông nước phù sa. Ngọt thanh khóm Cầu Đúc, đậm đà chả cá thác lác.",
  "soc_trang": "Chúc mừng tám mươi ba Sóc Trăng đã giành chiến thắng. Oai nghiêm tháp Chùa Sà Lôn, yên ả sông nước Mỹ Xuyên. Hấp dẫn bánh pía kim sa, ngọt thanh bưởi năm roi.",
  "kien_giang": "Chúc mừng sáu mươi tám Kiên Giang đã giành chiến thắng. Bát ngát rừng tràm U Minh Thượng, xanh biếc quần đảo Nam Du. Thơm ngon bún cá Rạch Giá, ngọt dẻo bánh thốt nốt.",
  "bac_lieu": "Chúc mừng chín mươi tư Bạc Liêu đã giành chiến thắng. Đất Cha Diệp điện gió, Cao Văn Lầu Dạ vang. Bún bò cay nóng ấm, bánh tằm béo thơm lừng.",
  "ca_mau": "Chúc mừng sáu mươi chín Cà Mau đã giành chiến thắng. Thiêng liêng Cực Nam Đất Mũi, kiêu hãnh nơi cuối bản đồ. Chắc ngọt cua biển Năm Căn, thơm lừng tôm khô Rạch Gốc."
};

/* PROVINCE_CULTURE moved to map-data.js. */

const victoryFlagAnim = {
  active: false,
  startTime: 0,
  duration: 3800,
  modalLeadTime: 2000,
  progress: 0,
  completed: false,
  modalShown: false,
  winner: null
};

function buildVietnamPath(ctx, offsetX, offsetY) {
  offsetX = offsetX || 0;
  offsetY = offsetY || 0;
  ctx.beginPath();
  for (const p of provinces) {
    const rings = VN_PROVINCE_POLYGONS[p.id];
    if (!rings) continue;
    for (const ring of rings) {
      if (!ring || ring.length < 3) continue;
      const p0 = geoToScreen(ring[0][0], ring[0][1]);
      ctx.moveTo(p0.x + offsetX, p0.y + offsetY);
      for (let i = 1; i < ring.length; i++) {
        const pt = geoToScreen(ring[i][0], ring[i][1]);
        ctx.lineTo(pt.x + offsetX, pt.y + offsetY);
      }
      ctx.closePath();
    }
  }
  if (typeof FIXED_ISLAND_DOTS !== 'undefined') {
    for (const dot of FIXED_ISLAND_DOTS) {
      const s = geoToScreen(dot.lon, dot.lat);
      const r = (dot.r || 3.5) * Math.min(camera.zoom, 1.6);
      ctx.moveTo(s.x + offsetX + r, s.y + offsetY);
      ctx.arc(s.x + offsetX, s.y + offsetY, r, 0, Math.PI * 2);
    }
  }
}

function drawFivePointStar(ctx, cx, cy, spikes, outerRadius, innerRadius) {
  let rot = Math.PI / 2 * 3;
  let x = cx;
  let y = cy;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerRadius);
  for (let i = 0; i < spikes; i++) {
    x = cx + Math.cos(rot) * outerRadius;
    y = cy + Math.sin(rot) * outerRadius;
    ctx.lineTo(x, y);
    rot += step;
    x = cx + Math.cos(rot) * innerRadius;
    y = cy + Math.sin(rot) * innerRadius;
    ctx.lineTo(x, y);
    rot += step;
  }
  ctx.lineTo(cx, cy - outerRadius);
  ctx.closePath();
}

let isVictoryTriggered = false;
let victoryProvince = null;
let victoryAnimationStartTime = 0;
let victoryModalCloseTimer = null;
window.isVictoryActive = function(){ return isVictoryTriggered === true; };

function getEmpireStandings(){
  const standings = {};

  provinces.forEach(p => {
    const empireId = getEmpireId(p);
    const rootProv = provinces.find(pr => pr.id === empireId) || p;
    if(!standings[empireId]){
      standings[empireId] = {
        id: empireId,
        prov: rootProv,
        count: 0,
        totalHp: 0,
        highestHp: 0
      };
    }

    const hp = Number.isFinite(p.hp) ? Math.max(0, p.hp) : 0;
    standings[empireId].count += 1;
    standings[empireId].totalHp += hp;
    standings[empireId].highestHp = Math.max(standings[empireId].highestHp, hp);
  });

  return Object.values(standings).sort((a, b) => {
    const totalHpDiff = b.totalHp - a.totalHp;
    if(totalHpDiff) return totalHpDiff;
    const highestHpDiff = b.highestHp - a.highestHp;
    if(highestHpDiff) return highestHpDiff;
    const countDiff = b.count - a.count;
    if(countDiff) return countDiff;
    return String(a.prov.name || '').localeCompare(String(b.prov.name || ''), 'vi');
  });
}

function finishMatchWithWinner(winnerProv, reason){
  if(isVictoryTriggered || !winnerProv) return;
  const winnerEmpireId = getEmpireId(winnerProv) || winnerProv.id;
  const winnerRoot = provinces.find(p => p.id === winnerEmpireId) || winnerProv;
  if(reason === 'unification'){
    addWarLog('👑 ' + winnerRoot.name + ' đã thống nhất toàn bộ lãnh thổ!', 'log-conquer');
  } else if(reason === 'highest-hp'){
    addWarLog('👑 ' + winnerRoot.name + ' thắng chung cuộc theo tổng HP cao nhất!', 'log-conquer');
  }
  triggerVictory(winnerRoot);
}

function checkUltimateVictory(winnerProv){
  if(isVictoryTriggered) return;
  const winnerEmpireId = getEmpireId(winnerProv) || winnerProv.ownerId || winnerProv.id;
  const conqueredTotal = provinces.filter(p => getEmpireId(p) === winnerEmpireId).length;

  if(provinces.length > 0 && conqueredTotal === provinces.length){
    const rootWinner = provinces.find(p => p.id === winnerEmpireId) || winnerProv;
    finishMatchWithWinner(rootWinner, 'unification');
  }
}

window.triggerVictory = triggerVictory;
function triggerVictory(winnerProv){
  if(isVictoryTriggered) return;
  if(!winnerProv) return;

  const winnerEmpireId = getEmpireId(winnerProv) || winnerProv.id;
  winnerProv = provinces.find(p => p.id === winnerEmpireId) || winnerProv;
  isVictoryTriggered = true;
  if(isMatchPaused){ isMatchPaused = false; window.isMatchPaused = false; pauseStartedAt = 0; }
  updatePauseButton();
  victoryProvince = winnerProv;
  victoryAnimationStartTime = Date.now();

  // DỪNG TOÀN BỘ GIỌNG ĐỌC VÀ BÌNH LUẬN TRẬN ĐẤU CŨ TRÁNH ĐÈ LÊN NHẠC & GIỌNG VINH DANH
  if(typeof window.stopAllSpeech === 'function'){
    window.stopAllSpeech();
  }
  if(window.speechSynthesis){
    try { window.speechSynthesis.cancel(); } catch(e){}
  }

  // Khởi động hoạt cảnh Cờ đỏ sao vàng kéo từ Bắc xuống Nam
  victoryFlagAnim.active = true;
  victoryFlagAnim.startTime = Date.now();
  victoryFlagAnim.progress = 0;
  victoryFlagAnim.completed = false;
  victoryFlagAnim.modalShown = false;
  victoryFlagAnim.winner = winnerProv;

  // Cuối trận luôn trả camera về toàn cảnh để hoạt cảnh thống nhất không bị
  // che bởi góc zoom giao tranh trước đó.
  autoCam.userOverriddenUntil = 0;
  autoCam.active = true;
  autoCam.returning = true;
  autoCam.targetX = 0;
  autoCam.targetY = 0;
  autoCam.targetZoom = DEFAULT_MAP_ZOOM;
  autoCam.holdUntil = Date.now();

  // Clear the live ranking overlays as soon as the victory flag animation starts.
  const mapLeaderboards = document.querySelector('.map-top5-overlay');
  if(mapLeaderboards) mapLeaderboards.classList.add('match-finished-hidden');
  document.querySelectorAll('#strike-unlock-hud, #strike-guide').forEach(el => el.classList.add('match-finished-hidden'));

  const trueOriginProv = winnerProv.originCapitalId ? provinces.find(p => p.id === winnerProv.originCapitalId) : null;
  const winnerName = (trueOriginProv ? trueOriginProv.name : null) || winnerProv.carriedName || winnerProv.originCapitalName || winnerProv.name;
  const winnerPlate = (trueOriginProv ? trueOriginProv.plate : null) || winnerProv.carriedPlate || winnerProv.plate || '';
  const winnerColor = winnerProv.color || '#facc15';
  const speechProvinceId = (trueOriginProv ? trueOriginProv.id : null) || winnerProv.originCapitalId || winnerProv.id;
  const culture = (typeof PROVINCE_CULTURE !== 'undefined' && (PROVINCE_CULTURE[speechProvinceId] || PROVINCE_CULTURE[winnerProv.id])) ? (PROVINCE_CULTURE[speechProvinceId] || PROVINCE_CULTURE[winnerProv.id]) : {
    landmark: 'Danh lam thắng cảnh non sông gấm vóc',
    specialty: 'Đặc sản phong phú đậm đà bản sắc dân tộc',
    icon: '🇻🇳'
  };
  window._activeVictoryCulture = {
    provinceName: winnerName,
    plate: winnerPlate,
    landmark: culture.landmark,
    specialty: culture.specialty,
    icon: culture.icon || '🇻🇳'
  };
  if(typeof window.updateFinishCulturePopup === 'function'){
    window.updateFinishCulturePopup(window._activeVictoryCulture);
  }

  // Chuẩn bị nội dung Victory Modal; modal chỉ mở sau khi cờ chạy hết từ Bắc xuống Nam.
  const modal = document.getElementById('victory-modal');
  const nameEl = document.getElementById('victory-province-name');
  const badgeEl = document.getElementById('victory-province-badge');
  const descEl = document.getElementById('victory-desc');

  if(nameEl){
    nameEl.textContent = winnerName;
    nameEl.style.color = winnerColor;
    nameEl.style.textShadow = '0 0 20px ' + winnerColor;
  }
  if(badgeEl){
    badgeEl.textContent = 'BIỂN SỐ ' + winnerPlate;
    badgeEl.style.color = winnerColor;
    badgeEl.style.borderColor = winnerColor;
  }
  if(descEl){
    descEl.innerHTML = 'Chúc mừng <strong>' + winnerName + '</strong> đã xuất sắc bình định và thống nhất toàn bộ <strong>63 tỉnh thành Việt Nam</strong>!';
  }

  // Cập nhật thông tin văn hóa, địa danh và đặc sản của tỉnh vô địch
  const iconEl = document.getElementById('culture-icon');
  const landmarkEl = document.getElementById('culture-landmark');
  const specialtyEl = document.getElementById('culture-specialty');
  if(iconEl && culture.icon) iconEl.textContent = culture.icon;
  if(landmarkEl && culture.landmark) landmarkEl.textContent = culture.landmark;
  if(specialtyEl && culture.specialty) specialtyEl.textContent = culture.specialty;
  renderVictoryRearSupport(speechProvinceId);
  window._activeVictoryRearSupport = Object.values(rearSupport)
    .filter(item => item && item.provinceId === speechProvinceId && Number(item.hp) > 0)
    .sort((a, b) => (Number(b.hp) || 0) - (Number(a.hp) || 0))
    .map(item => ({
      viewer: item.viewer || 'Khán giả',
      avatar: item.avatar || '',
      hp: Math.round(Number(item.hp) || 0)
    }));

  // Phát một câu thoại độc bản đã lưu cho đúng tỉnh chiến thắng.
  playSoundEffect('conquer');
  const victorySpeech = (typeof PROVINCE_VICTORY_SPEECH !== 'undefined' && PROVINCE_VICTORY_SPEECH[speechProvinceId])
    ? PROVINCE_VICTORY_SPEECH[speechProvinceId]
    : "Đại thắng tối cao! Chúc mừng " + winnerName + " đã xuất sắc thống nhất toàn bộ sáu mươi ba tỉnh thành Việt Nam! Non sông thu về một mối!";
  window._playingVictorySpeech = true;
  window._victorySpeechFinished = false;
  window._onVictorySpeechComplete = () => {
    window._playingVictorySpeech = false;
    window._victorySpeechFinished = true;
    closeVictoryModal();
    if(window._victoryTestMode){
      window._victoryTestMode = false;
      matchHasStarted = false;
      battlePhase = 'idle';
      window.isPreparationPhase = false;
      updateMatchTimerState();
    }
  };
  speakText(victorySpeech, true, 'victory');

  // Phat dung bai nhac cua tinh vo dich.
  if(window.MusicService){
    try {
      if(typeof window.stopEpicBgm === 'function') window.stopEpicBgm();
      const musicStarted = window.MusicService.playProvinceMusic(speechProvinceId);
      console.log('[VICTORY] Nhac vinh danh ' + speechProvinceId + ': ' + (musicStarted ? 'da kich hoat' : 'khong co cau hinh'));
      if(!musicStarted && typeof addWarLog === 'function') addWarLog('⚠️ [LOI NHAC] Khong the kich hoat nhac vinh danh cho ' + winnerName + '.', 'log-alert');
    } catch(err){
      console.error('[VICTORY] Loi phat nhac vinh danh:', err);
      if(typeof addWarLog === 'function') addWarLog('⚠️ [LOI NHAC] ' + winnerName + ': ' + err.message, 'log-alert');
    }
  }


  // Bảng thoại đã bao gồm phần địa danh và đặc sản, nên không đọc thêm câu văn hóa thứ hai.
  const hasCulture = !!victorySpeech;

  // Tự động đẩy âm lượng nhạc lên 90% sau khi đọc xong địa danh & văn hóa
  setTimeout(() => {
    if(window.MusicService && window.MusicService.isPlaying()){
      console.log('[VICTORY] Giọng đọc vinh danh hoàn tất. Tăng âm lượng nhạc vinh danh lên cao trào (90%)!');
      // Âm lượng nhạc local đã được điều khiển cố định theo currentTime; không ghi đè fade.
      console.log('[VICTORY] Giữ nguyên đường cong âm lượng nhạc vinh danh.');
    }
  }, hasCulture ? 9000 : 4500);

  // Hiệu ứng pháo hoa rực rỡ toàn bản đồ
  launchVictoryFireworks(winnerColor);
  if(!window._victoryTestMode) persistMatchState(true);
}

function openVictoryModal(){
  const modal = document.getElementById('victory-modal');
  if(!modal || victoryFlagAnim.modalShown || window._victorySpeechFinished) return;
  if(victoryModalCloseTimer){
    clearTimeout(victoryModalCloseTimer);
    victoryModalCloseTimer = null;
  }
  victoryFlagAnim.modalShown = true;
  modal.classList.remove('closing');
  modal.classList.add('active');
}

function closeVictoryModal(){
  const modal = document.getElementById('victory-modal');
  if(!modal) return;
  if(victoryModalCloseTimer) clearTimeout(victoryModalCloseTimer);
  if(!modal.classList.contains('active')) return;
  modal.classList.add('closing');
  victoryModalCloseTimer = setTimeout(() => {
    modal.classList.remove('active', 'closing');
    victoryModalCloseTimer = null;
  }, 900);
  // Giữ modal ổn định trong lúc đọc; chỉ fade-out sau khi giọng kết thúc.
}

function launchVictoryFireworks(color){
  for(let i = 0; i < 30; i++){
    setTimeout(() => {
      if(!canvas) return;
      const rx = Math.random() * canvasLogicalWidth;
      const ry = Math.random() * (canvasLogicalHeight * 0.8) + 50;
      const randomCol = ['#facc15', '#38bdf8', '#ef4444', '#10b981', '#a855f7', color][Math.floor(Math.random() * 6)];
      effects.push({
        x: rx,
        y: ry,
        radius: 15,
        maxRadius: 85 + Math.random() * 45,
        color: randomCol,
        alpha: 1.0
      });
    }, i * 180);
  }
}

function checkAndHealEnclaves(){
  let healedAny = false;
  provinces.forEach(p => {
    // SỬ DỤNG getEmpireId ĐỂ TRUY VẾT ĐẾ CHẾ GỐC TỐI CAO
    const myEmpireId = getEmpireId(p);
    const neighbors = VN_ADJACENCY[p.id] || [];

    if(neighbors.length > 0){
      // Kiểm tra xem tất cả các tỉnh giáp biên có cùng chung đế chế tối cao không
      const isSurroundedByAllies = neighbors.every(nid => {
        const np = provinces.find(pr => pr.id === nid);
        return np && getEmpireId(np) === myEmpireId;
      });

      if(isSurroundedByAllies){
        p.isEnclaveSafe = true;
        // Đảm bảo đồng bộ màu sắc tuyệt đối với đế chế cai trị
        const empireMaster = getEmpireMaster(p);
        if(empireMaster && p.color !== empireMaster.color){
          p.color = empireMaster.color;
        }
        // Hồi phục ngay lập tức full 1000 HP (đầy máu, đầy màu)
        if(p.hp !== undefined && p.hp < 1000){
          p.hp = 1000;
          healedAny = true;
        }
      } else {
        p.isEnclaveSafe = false;
      }
    }
  });
  return healedAny;
}

function clearRelocatedCapitalMetadata(prov){
  if(!prov) return;
  delete prov.carriedPlate;
  delete prov.carriedName;
  delete prov.isRelocatedCapital;
  delete prov.originCapitalName;
  delete prov.originCapitalId;
  delete prov.previousCapitalName;
}

function serializeProvinceOwnership(prov){
  if(!prov) return null;
  return {
    id: prov.id,
    ownerId: prov.ownerId || prov.id,
    ownerName: prov.ownerName || prov.name,
    color: prov.color || '',
    hp: Number.isFinite(prov.hp) ? prov.hp : 0,
    isEnclaveSafe: Boolean(prov.isEnclaveSafe),
    militaryZone: prov.militaryZone || null,
    zoneUnifiedColor: prov.zoneUnifiedColor || null,
    zoneBadgeLabel: prov.zoneBadgeLabel || null,
    carriedName: prov.carriedName || null,
    carriedPlate: prov.carriedPlate || null,
    isRelocatedCapital: Boolean(prov.isRelocatedCapital),
    originCapitalName: prov.originCapitalName || null,
    originCapitalId: prov.originCapitalId || null,
    previousCapitalName: prov.previousCapitalName || null,
    conqueredColor: prov._conqueredColor || null,
    conqueredAt: Number(prov._conqueredAt) || 0,
    lastConqueredTime: Number(prov._lastConqueredTime) || 0
  };
}

function publishConquestState(targetProvinceId, conquerorEmpireId, changedProvinceIds, timestamp){
  if(!targetProvinceId || !conquerorEmpireId || !changedProvinceIds?.size) return;
  const changedProvinces = [...changedProvinceIds]
    .map(id => provinces.find(province => province.id === id))
    .map(serializeProvinceOwnership)
    .filter(Boolean);
  if(!changedProvinces.length) return;

  fetch('/api/state/conquest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      targetProvinceId,
      conquerorEmpireId,
      changedProvinces,
      conquestId: targetProvinceId + ':' + conquerorEmpireId + ':' + timestamp,
      originClientId: conquestSyncClientId,
      timestamp
    })
  }).catch(() => {});
}

function applyRemoteProvinceStateSync(data){
  const payload = data || {};
  const stateVersion = Number(payload.stateVersion) || 0;
  const matchId = String(payload.matchId || '').trim();
  if(matchId && conquestSyncMatchId && conquestSyncMatchId !== matchId) remoteConquestStateVersion = 0;
  if(matchId) conquestSyncMatchId = matchId;
  if(stateVersion && stateVersion <= remoteConquestStateVersion) return;

  (Array.isArray(payload.changedProvinces) ? payload.changedProvinces : []).forEach(state => {
    const province = provinces.find(item => item.id === state?.id);
    if(!province) return;
    const nextOwnerId = state.ownerId || province.id;
    const ownershipChanged = province.ownerId !== nextOwnerId ||
      (state.color && province.color !== state.color) ||
      Boolean(state.isRelocatedCapital) !== Boolean(province.isRelocatedCapital);
    province.ownerId = nextOwnerId;
    province.ownerName = state.ownerName || province.name;
    province.color = state.color || province.color;
    if(ownershipChanged && Number.isFinite(Number(state.hp))) province.hp = Number(state.hp);
    province.isEnclaveSafe = Boolean(state.isEnclaveSafe);
    if(state.militaryZone) province.militaryZone = state.militaryZone;
    if(state.zoneUnifiedColor) province.zoneUnifiedColor = state.zoneUnifiedColor;
    else delete province.zoneUnifiedColor;
    if(state.zoneBadgeLabel) province.zoneBadgeLabel = state.zoneBadgeLabel;
    else delete province.zoneBadgeLabel;

    clearRelocatedCapitalMetadata(province);
    if(state.isRelocatedCapital){
      province.carriedName = state.carriedName || null;
      province.carriedPlate = state.carriedPlate || null;
      province.isRelocatedCapital = true;
      province.originCapitalName = state.originCapitalName || null;
      province.originCapitalId = state.originCapitalId || null;
      province.previousCapitalName = state.previousCapitalName || null;
    }
    if(state.conqueredColor) province._conqueredColor = state.conqueredColor;
    if(state.conqueredAt) province._conqueredAt = state.conqueredAt;
    if(state.lastConqueredTime) province._lastConqueredTime = state.lastConqueredTime;
  });

  const targetId = payload.targetProvinceId;
  if(targetId){
    units = units.filter(unit => unit.targetProvId !== targetId && unit.attackTargetProvId !== targetId);
    airMissions = airMissions.filter(mission => !mission.tgtProv || mission.tgtProv.id !== targetId);
    navalMissions = navalMissions.filter(mission => !mission.tgtProv || mission.tgtProv.id !== targetId);
  }
  if(stateVersion) remoteConquestStateVersion = stateVersion;
  updateTargetDropdown();
  checkAndHealEnclaves();
  updateProvinceDropdownLabels();
  updateStrikeButtonsVisibility();
  updateLeaderboard();
}

let remoteConquestStateVersion = 0;
let conquestSyncMatchId = null;
const conquestSyncClientId = 'client-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);

function getRelocatedCapitalSourceName(prov){
  if(!prov || !prov.isRelocatedCapital) return '';
  const sourceName = prov.previousCapitalName || prov.originCapitalName || '';
  if(sourceName && sourceName !== prov.name) return sourceName;
  if(!sourceName && prov.carriedPlate && prov.carriedPlate !== prov.plate){
    return 'tỉnh ' + prov.carriedPlate;
  }
  return '';
}

function getProvinceDisplayName(prov){
  if(!prov) return '';
  const capitalIdentity = prov.isRelocatedCapital && (prov.carriedName || prov.originCapitalName);
  if(capitalIdentity && capitalIdentity !== prov.name){
    return prov.name + ' (Trụ sở ' + capitalIdentity + ')';
  }
  return prov.displayName || prov.name || '';
}

function onProvinceConquered(tgtProv, conquerorProv, conquerorUser){
  // 1. Kiểm tra cơ bản
  if(!tgtProv || !conquerorProv || tgtProv.id === conquerorProv.id) return;

  // Bảo vệ trường hợp event đến lệch trạng thái ownerId giữa các client.
  const normalizeProvinceLabel = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  if(normalizeProvinceLabel(conquerorProv.name) === normalizeProvinceLabel(tgtProv.name)){
    addWarLog('[CONQUEST_REJECTED_SELF] Bỏ qua sự kiện tự chiếm: ' + conquerorProv.id + ' -> ' + tgtProv.id + '.', 'log-info');
    return;
  }
  // Xác định Đế chế chủ quyền tối cao của bên công và bên thủ
  const conquerorEmpireId = getEmpireId(conquerorProv);
  const formerEmpireId = getEmpireId(tgtProv);

  // Chặn tuyệt đối cùng phe đánh nhau
  if(conquerorEmpireId === formerEmpireId) return;

  // Chống kích hoạt đúp
  const now = Date.now();
  if(tgtProv._lastConqueredTime && (now - tgtProv._lastConqueredTime < 1500)) return;
  tgtProv._lastConqueredTime = now;

  const conquerorEmpireProv = provinces.find(p => p.id === conquerorEmpireId) || conquerorProv;
  const formerEmpireProv = provinces.find(p => p.id === formerEmpireId) || tgtProv;

  // Lấy tên và biển số gốc chuẩn của Đế chế thất thủ (ví dụ: Quảng Trị - 74)
  const formerEmpireName = formerEmpireProv.carriedName || formerEmpireProv.name;
  const formerEmpirePlate = formerEmpireProv.carriedPlate || formerEmpireProv.plate;
  const formerEmpireColor = formerEmpireProv.color;

  const conquerorEmpireName = conquerorEmpireProv.carriedName || conquerorEmpireProv.name;

  // =========================================================================
  // BƯỚC QUAN TRỌNG NHẤT: BẢO VỆ ĐỊA BÀN VÀ DỜI ĐÔ TRƯỚC KHI BỊ CHUYỂN QUYỀN!
  // =========================================================================
  // Kiểm tra các tỉnh còn lại thuộc quyền cựu thế lực TRƯỚC KHI gán lại tgtProv:
  const survivingLands = provinces.filter(p => p.id !== tgtProv.id && getEmpireId(p) === formerEmpireId);
  const changedProvinceIds = new Set([tgtProv.id]);

  // Nếu tỉnh vừa mất chính là thủ phủ đầu não (formerEmpireId === tgtProv.id):
  // Thế lực KHÔNG HỀ BỊ TIÊU DIỆT nếu vẫn còn ít nhất 1 tỉnh thuộc quyền!
  if(tgtProv.id === formerEmpireId && survivingLands.length > 0){
    const baseOriginName = tgtProv.originCapitalName || tgtProv.carriedName || tgtProv.name;
    const baseOriginId = tgtProv.originCapitalId || tgtProv.id;
    const previousCapitalName = tgtProv.name;

    // Nếu đã tái chiếm được thủ phủ gốc, ưu tiên đưa trụ sở trở về thay vì
    // chọn một tỉnh khác theo thứ tự cố định trong danh sách.
    const newCapital = survivingLands.find(p => p.id === baseOriginId) || survivingLands[0];
    const newCapitalId = newCapital.id;
    const returnedToOrigin = newCapitalId === baseOriginId;

    newCapital.ownerId = newCapitalId;
    newCapital.ownerName = baseOriginName;
    newCapital.color = formerEmpireColor;

    if(returnedToOrigin){
      clearRelocatedCapitalMetadata(newCapital);
    } else {
      newCapital.carriedName = baseOriginName;
      newCapital.carriedPlate = formerEmpirePlate;
      newCapital.isRelocatedCapital = true;
      newCapital.originCapitalName = baseOriginName;
      newCapital.originCapitalId = baseOriginId;
      newCapital.previousCapitalName = previousCapitalName;
    }

    // Chuyển toàn bộ các tỉnh còn lại về quy phục dưới trướng căn cứ mới (giữ trọn tên gốc)
    survivingLands.forEach(p => {
      p.ownerId = newCapitalId;
      p.ownerName = baseOriginName;
      p.color = formerEmpireColor;
      changedProvinceIds.add(p.id);
    });

    if(returnedToOrigin){
      addWarLog('⚡ [' + formerEmpireName + '] mất thành chính [' + tgtProv.name + '] nhưng đã đưa trụ sở trở về [' + newCapital.name + '], bảo toàn toàn bộ ' + survivingLands.length + ' địa bàn còn lại!', 'log-alert');
      speakText(formerEmpireName + ' đưa trụ sở trở về ' + newCapital.name + '!');
    } else {
      addWarLog('⚡ [' + formerEmpireName + '] mất thành chính [' + tgtProv.name + '] nhưng đã dời trụ sở kèm biển số [' + formerEmpirePlate + '] về [' + newCapital.name + '], bảo toàn toàn bộ ' + survivingLands.length + ' địa bàn còn lại!', 'log-alert');
      speakText(formerEmpireName + ' chuyển căn cứ về ' + newCapital.name + '!');
    }
  }

  // =========================================================================
  // BÂY GIỜ MỚI CHUYỂN GIAO DUY NHẤT TỈNH tgtProv CHO BÊN THẮNG
  // =========================================================================
  tgtProv.ownerId = conquerorEmpireId;
  tgtProv.ownerName = conquerorEmpireName;
  // TP. HCM giữ màu đỏ khi mở rộng ra ngoài QK7; màu hồng chỉ dành cho lãnh thổ QK7.
  const conquerorMajorColor = conquerorEmpireId === 'tp_hcm' ? '#ef4444' : conquerorEmpireProv.color;
  tgtProv.color = conquerorMajorColor;
  tgtProv._conqueredColor = conquerorMajorColor;
  tgtProv._conqueredAt = now;
  tgtProv._lastConqueredTime = now;
  tgtProv.hp = (tgtProv.id === "ha_noi" || tgtProv.id === "tp_hcm") ? 1500 : 1000; // Khôi phục HP chuẩn theo tỉnh

  // Hủy ngay mọi đạo quân và đòn đánh đang nhắm vào tỉnh vừa đổi chủ.
  units = units.filter(u => u.targetProvId !== tgtProv.id && u.attackTargetProvId !== tgtProv.id);
  airMissions = airMissions.filter(m => !m.tgtProv || m.tgtProv.id !== tgtProv.id);
  navalMissions = navalMissions.filter(m => !m.tgtProv || m.tgtProv.id !== tgtProv.id);
  clearRelocatedCapitalMetadata(tgtProv);

  // Kiểm tra cựu chủ quyền (Đế chế A) còn tỉnh nào trên bản đồ không:
  const remainingFormerLands = provinces.filter(p => getEmpireId(p) === formerEmpireId);

  // Hiển thị thông báo chi tiết
  showConquerBanner(conquerorEmpireProv, tgtProv, conquerorUser);

  let conquerMsg = "";
  if(formerEmpireId !== tgtProv.id){
    conquerMsg = "user=" + (conquerorUser || "Hệ thống") + " 🚩 [" + conquerorEmpireName + "] ĐÃ GIÀNH ĐƯỢC [" + tgtProv.name + "] TỪ TAY [" + formerEmpireName + "]!";
    addChat("HỆ THỐNG", "🚩 " + conquerorEmpireName + " đã đoạt " + tgtProv.name + " từ " + formerEmpireName + "!");
  } else {
    conquerMsg = "user=" + (conquerorUser || "Hệ thống") + " 🚩 [" + conquerorEmpireName + "] ĐÃ ĐÁNH BẠI VÀ THÔN TÍNH THÀNH CÔNG [" + tgtProv.name + "]!";
    addChat("HỆ THỐNG", "🚩 " + conquerorEmpireName + " đã chiếm trọn " + tgtProv.name + "!");
  }
  addWarLog(conquerMsg, "log-conquer");

  // LUÔN LUÔN KIỂM TRA QUÂN KHU NGAY KHI CHIẾM ĐẤT:
  // 1 tỉnh có thể chiếm và trở thành Tư Lệnh của nhiều Quân khu khác nhau!
  const newlyCompletedZones = checkZoneCompletion(conquerorEmpireProv);

  if(newlyCompletedZones && newlyCompletedZones.length > 0){
    // Bất cứ khi nào làm chủ trọn vẹn 1 quân khu thì thông báo danh hiệu Tư Lệnh Quân Khu
    newlyCompletedZones.forEach(z => {
      const qkPhrases = [
        z.commander + " làm chủ " + z.name + "!",
        z.commander + " trở thành Tư lệnh " + z.name + "!",
        z.name + " đã đổi chủ!",
        conquerorEmpireName + " thống nhất " + z.name + "!"
      ];
      speakText(qkPhrases[Math.floor(Math.random() * qkPhrases.length)], true);
    });
    lastConquerSpeakTime = now;
    triggerSmartAutoZoom(tgtProv, "conquer");
  } else if(survivingLands.length === 0){
    // Nếu cựu thế lực thực sự không còn bất kỳ tỉnh nào (0 tỉnh) => Mới công bố tiêu diệt hoàn toàn
    const wipedMsg = "💀 [" + formerEmpireName + "] ĐÃ BỊ TIÊU DIỆT HOÀN TOÀN TRÊN BẢN ĐỒ!";
    addWarLog(wipedMsg, "log-alert");
    addChat("HỆ THỐNG", "💀 " + formerEmpireName + " đã chính thức bị loại khỏi cuộc chiến!");
    const activeEmpireSet = new Set(provinces.map(p => getEmpireId(p)));
    const remainingCount = activeEmpireSet.size;
    const eliminatedPhrases = [
      formerEmpireName + ' đã bị loại!',
      formerEmpireName + ' rời khỏi cuộc chiến!',
      formerEmpireName + ' mất toàn bộ lãnh thổ!',
      'Một thế lực đã sụp đổ!'
    ];
    speakText(eliminatedPhrases[Math.floor(Math.random() * eliminatedPhrases.length)]);
    triggerSmartAutoZoom(tgtProv, "conquer");
  } else {
    playSoundEffect("conquer");
    // Khi căn cứ đã dời và tái chiếm tỉnh gốc, đọc rõ đây là tái chiếm lãnh thổ gốc.
    const recapturedOrigin = conquerorEmpireProv.isRelocatedCapital === true &&
      conquerorEmpireProv.originCapitalId === tgtProv.id &&
      conquerorEmpireProv.id !== tgtProv.id;
    if(recapturedOrigin){
      lastConquerSpeakTime = now;
      speakText(conquerorEmpireName + ' đã chiếm lại lãnh thổ gốc!', true);
    } else if(now - lastConquerSpeakTime >= 2000){
      lastConquerSpeakTime = now;
      const conquerPhrases = [
        conquerorEmpireName + " đã chiếm " + tgtProv.name + "!",
        conquerorEmpireName + " kiểm soát " + tgtProv.name + "!",
        conquerorEmpireName + " mở rộng lãnh thổ!",
        conquerorEmpireName + " giành thắng lợi tại " + tgtProv.name + "!"
      ];
      speakText(conquerPhrases[Math.floor(Math.random() * conquerPhrases.length)]);
    }
    triggerSmartAutoZoom(tgtProv, "conquer");
  }

  // Pháo hoa ăn mừng tại tỉnh vừa chiếm
  if(tgtProv.center){
    const scr = geoToScreen(tgtProv.center[0], tgtProv.center[1]);
    for(let k = 0; k < 3; k++){
      setTimeout(function(){
        effects.push({ x: scr.x + (Math.random()-0.5)*20, y: scr.y + (Math.random()-0.5)*20, radius: 10, maxRadius: 55, color: tgtProv.color, alpha: 1.0 });
      }, k * 120);
    }
  }

  updateTargetDropdown();
  checkAndHealEnclaves();
  updateProvinceDropdownLabels();
  updateStrikeButtonsVisibility();
  publishConquestState(tgtProv.id, conquerorEmpireId, changedProvinceIds, now);
  checkUltimateVictory(conquerorEmpireProv);
}



/* BẢNG MÀU CHIẾN LƯỢC VÀ TÊN CHÍNH THỨC CỦA CÁC ĐẠI QUÂN KHU */
/* MILITARY_ZONE_CONFIG moved to map-data.js. */

/* ================= QUÂN KHU, AIR-STRIKE & NAVY-STRIKE SYSTEM ================= */
let lastAirStrike = 0;            // timestamp (ms)
let lastNavyStrike = 0;
const STRIKE_COOLDOWN_MS = 30 * 1000;
const strikeCooldowns = {
  ha_noi: { MB: 0, TC: 0 },
  tp_hcm: { MB: 0, TC: 0 }
};
const completedZones = new Set();   // global

/* coastalProvinces moved to map-data.js. */

// =========================================================================
// HỆ THỐNG MÁY BAY TIÊM KÍCH & TÀU CHIẾN HẢI QUÂN DI CHUYỂN CÓ QUỸ ĐẠO
// =========================================================================


function popupDamage(lon, lat, text, color = '#ef4444', isCritical = false){
  floatingDamages.push({
    lon: lon,
    lat: lat,
    text: text,
    color: color,
    isCritical: isCritical,
    alpha: 1.0,
    offsetY: 0,
    created: Date.now()
  });
}

function spawnAirMission(srcProv, tgtProv, commanderName, zoneName, customDmg = 350, announceVoice = false){
  if(!srcProv || !tgtProv || !srcProv.center || !tgtProv.center) return;
  const s = srcProv.center;
  const t = tgtProv.center;

  // Tính điểm uốn cong parabol (Control Point) trên không trung
  const midLon = (s[0] + t[0]) / 2;
  const midLat = (s[1] + t[1]) / 2;
  const dist = Math.hypot(t[0] - s[0], t[1] - s[1]);
  // Đường cong lệch về phía Đông (biển) tạo vòng cung lượn cánh đẹp mắt
  const perpLon = -(t[1] - s[1]) * 0.28;
  const perpLat = (t[0] - s[0]) * 0.28;

  if(announceVoice && !isVictoryTriggered){
    const airPhrases = [
      "Không quân xuất kích!",
      (zoneName || "Không quân") + " oanh tạc " + tgtProv.name + "!",
      "Máy bay " + (zoneName || "Không quân") + " đang đánh vào " + tgtProv.name + "!"
    ];
    // Strike announcements join the normal queue so concurrent missions never cut each other off.
    speakText(airPhrases[Math.floor(Math.random() * airPhrases.length)]);
  }

  airMissions.push({
    id: "air_" + Date.now() + "_" + Math.random().toString(36).substr(2, 4),
    srcProv: srcProv,
    tgtProv: tgtProv,
    commanderName: commanderName || srcProv.name,
    zoneName: zoneName || "KHÔNG QUÂN",
    damage: customDmg,
    startLon: s[0],
    startLat: s[1],
    ctrlLon: midLon + perpLon,
    ctrlLat: midLat + perpLat,
    targetLon: t[0],
    targetLat: t[1],
    progress: 0,
    speed: 1 / 2.4, // Progress per second; the flight takes roughly 2.4 seconds.
    smokeTrail: [],
    color: srcProv.color || "#38bdf8",
    created: Date.now()
  });
}

// HÀM TÍNH TỌA ĐỘ NGOÀI BIỂN CHUẨN XÁC DỰA VÀO ĐƯỜNG ĐÔNG CÙNG CỦA ĐA GIÁC (TUYỆT ĐỐI KHÔNG NẰM TRÊN ĐẤT LIỀN)
function getCoastSeaCoord(prov){
  if(!prov) return { lon: 109.5, lat: 15.0 };
  const pRings = (typeof VN_PROVINCE_POLYGONS !== 'undefined') ? VN_PROVINCE_POLYGONS[prov.id] : null;
  if(pRings && pRings.length > 0){
    let eastMostLon = -Infinity;
    let eastMostLat = prov.center ? prov.center[1] : 16.0;
    for(const ring of pRings){
      for(const pt of ring){
        if(pt[0] > eastMostLon && pt[0] < 112.0){ // loại trừ quần đảo xa nếu có
          eastMostLon = pt[0];
          eastMostLat = pt[1];
        }
      }
    }
    // Đẩy hẳn ra ngoài khơi phía Đông 0.45 - 0.65 độ kinh Đông để đảm bảo nổi trên mặt biển
    let sLon = eastMostLon + 0.55;
    let sLat = eastMostLat;
    // Khu vực vịnh Bắc Bộ: không để đâm vào đảo Hải Nam (giới hạn lon <= 107.9 ở vĩ độ > 18.2)
    if(sLat > 18.2){
      sLon = Math.min(107.9, eastMostLon + 0.45);
    }
    return { lon: sLon, lat: sLat };
  }
  const c = prov.center || [106.0, 16.0];
  return { lon: c[0] + 1.2, lat: c[1] };
}

function spawnNavalMission(srcProv, tgtProv, commanderName, zoneName, customDmg = 350, announceVoice = true){
  if(!tgtProv || !tgtProv.center) return;
  const t = tgtProv.center;
  const s = (srcProv && srcProv.center) ? srcProv.center : t;

  // Tính tọa độ ngoài biển chuẩn xác cho cả điểm xuất phát và điểm đích ngoài khơi:
  const startSea = getCoastSeaCoord(srcProv || tgtProv);
  const targetSea = getCoastSeaCoord(tgtProv);

  let seaStartLon = startSea.lon;
  let seaStartLat = startSea.lat;
  let seaTargetLon = targetSea.lon;
  let seaTargetLat = targetSea.lat;

  const zName = zoneName || "HẢI QUÂN";
  const cName = commanderName || (srcProv ? (srcProv.carriedName || srcProv.name) : "Hải quân");

  // Giọng đọc thông báo xuất kích tàu chiến (ưu tiên cao, phát ngay lập tức)
  if(announceVoice){
    const navalPhrases = [
      "Hải quân xuất kích!",
      "Tàu chiến tiến vào " + tgtProv.name + "!",
      zName + " pháo kích " + tgtProv.name + "!"
    ];
    // Keep naval and air announcements sequential instead of interrupting active speech.
    speakText(navalPhrases[Math.floor(Math.random() * navalPhrases.length)]);
  }

  navalMissions.push({
    id: "navy_" + Date.now() + "_" + Math.random().toString(36).substr(2, 4),
    srcProv: srcProv || tgtProv,
    tgtProv: tgtProv,
    commanderName: cName,
    zoneName: zName,
    damage: customDmg,
    startLon: seaStartLon,
    startLat: seaStartLat,
    shipLon: seaStartLon,
    shipLat: seaStartLat,
    patrolLon: seaTargetLon,
    patrolLat: seaTargetLat,
    ctrlLon: Math.max(seaStartLon, seaTargetLon) + 1.15,
    ctrlLat: (seaStartLat + seaTargetLat) / 2,
    progress: 0,
    speed: 1 / 4, // Progress per second while sailing offshore.
    shellSpeed: 1 / 1.2, // Progress per second for the shell travelling to land.
    state: "sailing", // sailing -> shelling -> done
    shellProgress: 0,
    wakeTrail: [],
    color: "#2dd4bf",
    created: Date.now()
  });
}

function isLongRangeStrikeUnlocked(){ return matchHasStarted && battlePhase === 'battle' && (10 * 60 - matchTimeRemaining) >= 180; }
window.getLongRangeStrikeRemainingSeconds = function(){
  if(isLongRangeStrikeUnlocked()) return 0;
  if(!matchHasStarted || battlePhase === 'idle') return 180;
  return Math.max(0, 180 - Math.max(0, (10 * 60) - matchTimeRemaining));
};

function getLongRangePermissions(srcProv){
  if(!srcProv) return { canAir: false, canNavy: false, empireProvs: [] };
  const empireId = getEmpireId(srcProv);
  const empireProvs = getEmpireProvinces(empireId);
  const canAir = empireProvs.some(p => p.id === 'ha_noi' || p.id === 'tp_hcm') || isEmpireCompletedAnyZone(empireId);
  const canNavy = empireProvs.some(p => p.id === 'tp_hcm');
  return { canAir, canNavy, empireProvs };
}

function getNavyStrikeBase(empireProvs){
  return empireProvs.find(p => p.id === 'tp_hcm')
    || empireProvs.find(p => coastalProvinces.has(p.id));
}

function getStrikeBaseId(province, mode){
  if(!province) return null;
  if(province.id === 'ha_noi' || province.id === 'tp_hcm') return province.id;
  const empireProvs = getEmpireProvinces(getEmpireId(province));
  if(mode === 'TC') return getNavyStrikeBase(empireProvs)?.id || null;
  return empireProvs.find(p => p.id === 'ha_noi')?.id
    || empireProvs.find(p => p.id === 'tp_hcm')?.id
    || null;
}

function getStrikeCooldownSeconds(baseId, mode, now = Date.now()){
  const startedAt = Number(strikeCooldowns[baseId]?.[mode]) || 0;
  return Math.max(0, Math.ceil((STRIKE_COOLDOWN_MS - (now - startedAt)) / 1000));
}

function markStrikeCooldown(baseId, mode, now = Date.now()){
  if(strikeCooldowns[baseId] && (mode === 'MB' || mode === 'TC')) strikeCooldowns[baseId][mode] = now;
}

window.getMajorStrikeCooldownStatus = function(){
  return {
    unlocked: isLongRangeStrikeUnlocked(),
    unlockSeconds: window.getLongRangeStrikeRemainingSeconds(),
    rows: [
      { id: 'tp_hcm', label: 'HCM', MB: getStrikeCooldownSeconds('tp_hcm', 'MB'), TC: getStrikeCooldownSeconds('tp_hcm', 'TC') },
      { id: 'ha_noi', label: 'HN', MB: getStrikeCooldownSeconds('ha_noi', 'MB'), TC: getStrikeCooldownSeconds('ha_noi', 'TC') }
    ]
  };
};

// A captured national base keeps its capability, but its force must bear the
// name of the province currently controlling it rather than the old base name.
function getMajorBaseForceIdentity(baseProv, forceType, defaultLabel){
  const controller = getEmpireMaster(baseProv);
  const controllerName = (controller && (controller.carriedName || controller.name)) || (baseProv && baseProv.name) || 'Không rõ';
  const isMajorBase = baseProv && (baseProv.id === 'ha_noi' || baseProv.id === 'tp_hcm');
  const isCaptured = isMajorBase && controller && controller.id !== baseProv.id;

  if(!isCaptured){
    return { commanderName: controllerName, forceLabel: defaultLabel, isCaptured: false };
  }

  const forceLabel = (forceType === 'navy' ? 'HẢI QUÂN' : 'KHÔNG QUÂN')
    + ' ' + controllerName.toUpperCase()
    + ' (KIỂM SOÁT ' + baseProv.name.toUpperCase() + ')';
  return { commanderName: controllerName, forceLabel, isCaptured: true };
}

function updateStrikeButtonsVisibility(){
  const srcSelect = document.getElementById("select-source-prov");
  const airBtn = document.getElementById("btn-air-strike");
  const navyBtn = document.getElementById("btn-navy-strike");
  if(!srcSelect || !airBtn || !navyBtn) return;

  const srcId = srcSelect.value;
  const currentSrc = provinces.find(p => p.id === srcId);
  if(!currentSrc) return;

  const permissions = getLongRangePermissions(currentSrc);

  // Privileges belong to the controlling empire, including inherited Hà Nội/TP. HCM bases.
  const hasAirBase = permissions.canAir;
  const hasCoastalBase = permissions.canNavy;
  const unlocked = isLongRangeStrikeUnlocked();
  airBtn.style.display = hasAirBase ? 'inline-block' : 'none';
  navyBtn.style.display = hasCoastalBase ? 'inline-block' : 'none';
  airBtn.disabled = !unlocked;
  navyBtn.disabled = !unlocked;
  const lockTitle = unlocked ? "" : "Mở khóa sau 3 phút giao tranh";
  if(lockTitle){ airBtn.title=lockTitle; navyBtn.title=lockTitle; }
}

function triggerAirStrikeOrder(){
  if(!isLongRangeStrikeUnlocked()){ alert('✈️ Không quân mở khóa sau 3 phút giao tranh.'); return; }
  const now = Date.now();
  const srcSelect = document.getElementById("select-source-prov");
  const srcId = srcSelect ? srcSelect.value : "";
  let airSrc = provinces.find(p => p.id === srcId);
  const selectedEmpireId = getEmpireId(airSrc);
  const selectedEmpireProvs = getEmpireProvinces(selectedEmpireId);
  if(!airSrc || (!airSrc.isCapital && airSrc.id !== "ha_noi" && airSrc.id !== "tp_hcm" && airSrc.militaryZone !== "btl_thu_do")){
    // Use this empire's captured national base, never an unrelated Hà Nội/TP.HCM.
    airSrc = selectedEmpireProvs.find(p => p.id === "ha_noi" || p.id === "tp_hcm") || airSrc;
  }
  if(!airSrc){ alert('Vui lòng chọn tỉnh phát động lệnh!'); return; }
  const airBaseId = getStrikeBaseId(airSrc, 'MB');
  const airCooldown = getStrikeCooldownSeconds(airBaseId, 'MB', now);
  if(airCooldown > 0){
    alert('✈️ ' + (airSrc.name || 'Căn cứ') + ' còn hồi chiêu ' + airCooldown + 's');
    return;
  }
  const empireId = getEmpireId(airSrc);
  const targets = provinces.filter(p => getEmpireId(p) !== empireId);
  if(targets.length === 0){ alert('Không còn tỉnh để tấn công!'); return; }
  const tgt = targets[Math.floor(Math.random() * targets.length)];

  playSoundEffect('airstrike_sfx');
  const airMaster = getEmpireMaster(airSrc);
  const airMz = airSrc.militaryZone || (airMaster && airMaster.militaryZone);
  const defaultAirZoneName = (airMz && completedZones && completedZones.has(airMz) && MILITARY_ZONE_CONFIG[airMz])
    ? MILITARY_ZONE_CONFIG[airMz].name
    : (airSrc.id === "tp_hcm" ? "ĐẠI ĐÔ THỊ TP. HCM" : "BỘ TƯ LỆNH THỦ ĐÔ");
  const airIdentity = getMajorBaseForceIdentity(airSrc, 'air', defaultAirZoneName);
  const airZoneName = airIdentity.forceLabel;
  const airCommanderName = airIdentity.commanderName;

  // Khởi động phi đội máy bay bay có quỹ đạo parabol và phát nổ gây sát thương khi chạm đất
  spawnAirMission(airSrc, tgt, airCommanderName, airZoneName, 350, false);

  speakText("Máy bay " + airZoneName + " đang đánh vào " + tgt.name + "!", true);
  const airLogLabel = airIdentity.isCaptured ? airZoneName : (airZoneName + ' (' + airCommanderName + ')');
  addWarLog('✈️ Phi đội tiêm kích ' + airLogLabel + ' xuất kích oanh tạc ' + tgt.name + ' (-350 HP)!', 'log-airstrike');
  lastAirStrike = now;
  markStrikeCooldown(airBaseId, 'MB', now);
}

function triggerNavyStrikeOrder(){
  if(!isLongRangeStrikeUnlocked()){ alert('⚓ Hải quân mở khóa sau 3 phút giao tranh.'); return; }
  const now = Date.now();
  // Xác định tỉnh / phe đang phát động lệnh
  const srcSelect = document.getElementById("select-source-prov");
  const srcId = srcSelect ? srcSelect.value : "";
  const currentSrc = provinces.find(p => p.id === srcId);
  if(!currentSrc){
    alert("Vui lòng chọn tỉnh phát động lệnh!");
    return;
  }

  const empireId = getEmpireId(currentSrc);
  const myEmpireProvinces = getEmpireProvinces(empireId);

  // Kiểm tra phe này có tỉnh nào giáp biển không (Hà Nội là nội địa, không có biển)
  const coastalBase = getNavyStrikeBase(myEmpireProvinces);
  if(!coastalBase){
    alert("⚓ [" + (currentSrc.carriedName || currentSrc.name) + "] không giáp biển và chưa kiểm soát căn cứ ven biển nào để điều động pháo hạm hải quân!");
    return;
  }
  const navyBaseId = getStrikeBaseId(coastalBase, 'TC');
  const navyCooldown = getStrikeCooldownSeconds(navyBaseId, 'TC', now);
  if(navyCooldown > 0){
    alert('⚓ ' + (coastalBase.name || 'Căn cứ') + ' còn hồi chiêu ' + navyCooldown + 's');
    return;
  }

  // Tỉnh ven biển đối phương
  const possible = provinces.filter(p => coastalProvinces.has(p.id) && getEmpireId(p) !== empireId);
  if(possible.length === 0){ alert("Không có tỉnh ven biển đối phương để tấn công!"); return; }
  const tgt = possible[Math.floor(Math.random() * possible.length)];

  playSoundEffect("navystrike_sfx");
  const coastalMaster = getEmpireMaster(currentSrc);
  const coastalMz = currentSrc.militaryZone || (coastalMaster && coastalMaster.militaryZone);
  const defaultNavyZoneName = (coastalMz && completedZones && completedZones.has(coastalMz) && MILITARY_ZONE_CONFIG[coastalMz])
    ? MILITARY_ZONE_CONFIG[coastalMz].name
    : ("Hạm đội " + (currentSrc.carriedName || currentSrc.name));
  const navyIdentity = getMajorBaseForceIdentity(coastalBase, 'navy', defaultNavyZoneName);
  const navyZoneName = navyIdentity.forceLabel;
  const navyCommanderName = navyIdentity.commanderName;

  // Xuất kích hạm đội tàu chiến lướt sóng ngoài khơi pháo kích vào bờ biển mục tiêu
  spawnNavalMission(coastalBase, tgt, navyCommanderName, navyZoneName, 350, true);
  const navyLogLabel = navyIdentity.isCaptured ? navyZoneName : ('[' + navyZoneName + '] (' + navyCommanderName + ')');
  addWarLog("⚓ Hạm đội thiết giáp " + navyLogLabel + " xuất kích pháo kích ven biển [" + tgt.name + "] (-350 HP)!", "log-navystrike");
  lastNavyStrike = now;
  markStrikeCooldown(navyBaseId, 'TC', now);
}

// Kiểm tra xem phe hiện tại đã chiếm trọn toàn bộ một Quân khu hay chưa
function isEmpireCompletedAnyZone(empireId){
  if(!completedZones || completedZones.size === 0) return false;
  for(const zone of completedZones){
    const zoneProvs = provinces.filter(p => p.militaryZone === zone);
    if(zoneProvs.length > 0 && zoneProvs.every(p => getEmpireId(p) === empireId)){
      return true;
    }
  }
  return false;
}

function checkZoneCompletion(empireProv){
  if(!empireProv) return [];
  const empireId = getEmpireId(empireProv);
  const myMaster = getEmpireMaster(empireProv);
  const newlyCompleted = [];

  // 1 tỉnh hoặc 1 phe có thể chiếm và trở thành Tư Lệnh của nhiều Quân khu!
  const allZones = ['qk1', 'qk2', 'qk3', 'qk4', 'qk5', 'qk7', 'qk9'];
  for(const zone of allZones){
    if(completedZones.has(zone)) continue;

    const provincesInZone = provinces.filter(p => p.militaryZone === zone);
    if(provincesInZone.length === 0) continue;

    // Nếu toàn bộ tỉnh trong Quân khu này đều đã thuộc về phe empireId:
    const allBelongToMe = provincesInZone.every(p => getEmpireId(p) === empireId);
    if(allBelongToMe){
      completedZones.add(zone);
      const conf = MILITARY_ZONE_CONFIG[zone] || { name: 'QUÂN KHU ' + zone.replace('qk',''), color: myMaster.color, short: zone.toUpperCase() };

      // Đổi màu và gán nhãn Quân khu cho toàn bộ lãnh thổ thuộc quân khu đó
      provincesInZone.forEach(p => {
        p.zoneUnifiedColor = conf.color;
        p.zoneBadgeLabel = conf.short;
        p.color = conf.color;
      });
      if(myMaster){
        myMaster.color = conf.color;
        myMaster.zoneBadgeLabel = conf.short;
      }

      const commanderName = (myMaster.carriedName || myMaster.name || conquerorEmpireName);
      addWarLog('🎖️ ' + commanderName.toUpperCase() + ' ĐÃ THỐNG NHẤT VÀ TRỞ THÀNH TƯ LỆNH ' + conf.name + '!', 'log-qk-upgrade');
      playSoundEffect('fanfare');
      newlyCompleted.push({
        zone: zone,
        name: conf.name,
        commander: commanderName
      });
    }
  }

  return newlyCompleted;
}

const canvas = document.getElementById('battle-canvas');
const ctx    = canvas.getContext('2d');
const CANVAS_RENDER_SCALE = Math.min(2, Math.max(1.75, window.devicePixelRatio || 1));
let canvasLogicalWidth = 0;
let canvasLogicalHeight = 0;
const tooltip = document.getElementById('map-tooltip');

/* ----------------- CAMERA ZOOM & PAN 2D SYSTEM ----------------- */
/* ----------------- CAMERA ZOOM & PAN 2D SYSTEM ----------------- */
const DEFAULT_MAP_ZOOM = 1.05;
const camera = {
  x: 0,
  y: 0,
  zoom: DEFAULT_MAP_ZOOM,
  minZoom: 1.0,  // Không cho thu nhỏ nhỏ hơn 1.0 để bản đồ luôn hiển thị trọn vẹn màn hình
  maxZoom: 4.5,
  isDragging: false,
  dragStartX: 0,
  dragStartY: 0,
  camStartX: 0,
  camStartY: 0
};

// Hàm giới hạn phạm vi dịch chuyển (Clamp Camera Pan Bounds):
function clampCamera(){
  const cy = canvasLogicalHeight / 2;
  const zoomMargin = Math.max(0, camera.zoom - 1.0);
  const maxPanX = (zoomMargin > 0.05) ? (canvasLogicalWidth * zoomMargin) / (1.6 * camera.zoom) + 40 : 30;

  // KHÓA TUYỆT ĐỐI MÉP PHÍA BẮC: Vết cắt Trung Quốc luôn dính chặt mép trên (y <= 0)
  // Khi zoom = 1.0: camera.y tối đa = 0 (tuyệt đối không cho kéo lộ khoảng trống phía trên)
  // Khi zoom > 1.0: camera.y tối đa cho phép mép cắt chạm đúng đỉnh màn hình (y = 0), không bao giờ lọt khoảng trống
  const maxPanUp = (camera.zoom > 1.001) ? Math.max(0, cy * (1 - 1 / camera.zoom)) : 0;
  // Giới hạn kéo lên phía Nam
  const maxPanDown = (zoomMargin > 0.05) ? (canvasLogicalHeight * zoomMargin) / (1.1 * camera.zoom) + 60 : 40;

  camera.x = Math.max(-maxPanX, Math.min(maxPanX, camera.x));
  camera.y = Math.max(-maxPanDown, Math.min(maxPanUp, camera.y));
}

// HE THONG TU DONG ZOOM (SMART AUTO-DIRECTOR CAMERA)
const autoCam = {
  active: false,
  targetX: 0,
  targetY: 0,
  targetZoom: DEFAULT_MAP_ZOOM,
  holdUntil: 0,
  returning: false,
  lastTriggerTime: 0,
  lastRegion: '',
  userOverriddenUntil: 0,
  eventCounter: 0
};

function triggerSmartAutoZoom(targetProv, reason = 'attack'){
  if(!targetProv || !targetProv.center) return;
  const now = Date.now();

  if(now < autoCam.userOverriddenUntil || camera.isDragging) return;
  if(now - autoCam.lastTriggerTime < 3800) return;

  autoCam.eventCounter++;
  const isConquer = (reason === 'conquer');
  const targetRegion = targetProv.region || 'trung';

  // Đa dạng hóa vùng zoom: Luân phiên ngẫu nhiên đồng đều giữa Bắc - Trung - Nam, không thiên vị
  if(!isConquer && targetRegion === autoCam.lastRegion && Math.random() < 0.5){
    return;
  }

  if(!isConquer && Math.random() > 0.82){
    return;
  }

  const normX = (targetProv.center[0] - GEO_BOUNDS.minLon) / (GEO_BOUNDS.maxLon - GEO_BOUNDS.minLon);
  const normY = (GEO_BOUNDS.maxLat - targetProv.center[1]) / (GEO_BOUNDS.maxLat - GEO_BOUNDS.minLat);
  const worldX = baseOffsetX + normX * ((GEO_BOUNDS.maxLon - GEO_BOUNDS.minLon) * 1.02 * baseScale);
  const worldY = baseOffsetY + normY * ((GEO_BOUNDS.maxLat - GEO_BOUNDS.minLat) * baseScale);

  const cx = canvasLogicalWidth / 2;
  const cy = canvasLogicalHeight / 2;

  const targetZ = isConquer ? 1.70 : 1.58;
  let desiredCamX = cx - worldX;
  let desiredCamY = cy - worldY;

  const cyA = canvasLogicalHeight / 2;
  const zoomMargin = Math.max(0, targetZ - 1.0);
  const maxPanX = (canvasLogicalWidth * zoomMargin) / (1.6 * targetZ) + 40;
  const maxPanUp = Math.max(0, cyA * (1 - 1 / targetZ));
  const maxPanDown = (canvasLogicalHeight * zoomMargin) / (1.1 * targetZ) + 60;
  desiredCamX = Math.max(-maxPanX, Math.min(maxPanX, desiredCamX));
  desiredCamY = Math.max(-maxPanDown, Math.min(maxPanUp, desiredCamY));

  autoCam.active = true;
  autoCam.returning = false;
  autoCam.targetX = desiredCamX;
  autoCam.targetY = desiredCamY;
  autoCam.targetZoom = targetZ;
  autoCam.holdUntil = now + (isConquer ? 3800 : 3200);
  autoCam.lastTriggerTime = now;
  autoCam.lastRegion = targetRegion;
}

function updateAutoCamera(){
  if(!autoCam.active) return;
  const now = Date.now();

  // Nhường quyền ngay khi người dùng chạm chuột
  if(camera.isDragging || now < autoCam.userOverriddenUntil){
    autoCam.active = false;
    return;
  }

  // Hết thời gian ngắm -> nhẹ nhàng lướt trở về toàn cảnh
  if(!autoCam.returning && now >= autoCam.holdUntil){
    autoCam.returning = true;
    autoCam.targetX = 0;
    autoCam.targetY = 0;
    autoCam.targetZoom = DEFAULT_MAP_ZOOM;
  }

  // Chuyển động lướt êm ái (Smooth Easing ~0.06)
  const easeSpeed = autoCam.returning ? 0.09 : 0.12;
  camera.x += (autoCam.targetX - camera.x) * easeSpeed;
  camera.y += (autoCam.targetY - camera.y) * easeSpeed;
  camera.zoom += (autoCam.targetZoom - camera.zoom) * easeSpeed;

  clampCamera();

  // Trở về toàn cảnh hoàn tất
  if(autoCam.returning && Math.abs(camera.zoom - DEFAULT_MAP_ZOOM) < 0.02 && Math.abs(camera.x) < 3 && Math.abs(camera.y) < 3){
    camera.zoom = DEFAULT_MAP_ZOOM;
    camera.x = 0;
    camera.y = 0;
    autoCam.active = false;
    autoCam.returning = false;
  }
}
/* GEO_BOUNDS moved to map-data.js. */

// Dữ liệu 2 quần đảo Hoàng Sa & Trường Sa được hiển thị sắc nét ngoài biển Đông song hành cùng dải đất liền
// Dữ liệu chuẩn tọa độ địa lý quốc gia (WGS-84) của 2 quần đảo Hoàng Sa và Trường Sa
// Dữ liệu các chấm tròn biểu thị 2 quần đảo Hoàng Sa và Trường Sa gắn cố định vào tọa độ bản đồ
// Tọa độ gắn liền với không gian bản đồ thế giới, di chuyển và phóng to/thu nhỏ đồng bộ khi pan/zoom


/* NEIGHBOR_COUNTRIES moved to map-data.js. */

/* FIXED_ISLAND_DOTS moved to map-data.js. */

let baseScale = 1;
let baseOffsetX = 0;
let baseOffsetY = 0;

function updateBaseProjection(){
  const pad = 12;
  const availW = canvasLogicalWidth - pad * 2;
  // Giữ trọn chiều cao bản đồ sát đỉnh màn hình, không để khoảng trống thừa phía trên
  const availH = canvasLogicalHeight - pad;

  const geoW = (GEO_BOUNDS.maxLon - GEO_BOUNDS.minLon) * 1.02;
  const geoH = (GEO_BOUNDS.maxLat - GEO_BOUNDS.minLat);

  const scaleX = availW / geoW;
  const scaleY = availH / (geoH + 0.85); // Tính bù phần biên giới giáp ranh phía Bắc
  baseScale = Math.min(scaleX, scaleY);

  const drawW = geoW * baseScale;
  baseOffsetX = (canvasLogicalWidth - drawW) / 2;
  // Đẩy đỉnh biên giới phía Bắc chạm sát mép đỉnh canvas (y = 0), triệt tiêu hoàn toàn khoảng đen trên đầu
  baseOffsetY = 0.85 * baseScale;
}

// Chuyển đổi Kinh độ/Vĩ độ (Lon, Lat) thành Tọa độ Màn hình (Canvas Screen X, Y)
function geoToScreen(lon, lat){
  const normX = (lon - GEO_BOUNDS.minLon) / (GEO_BOUNDS.maxLon - GEO_BOUNDS.minLon);
  const normY = (GEO_BOUNDS.maxLat - lat) / (GEO_BOUNDS.maxLat - GEO_BOUNDS.minLat);

  const worldX = baseOffsetX + normX * ((GEO_BOUNDS.maxLon - GEO_BOUNDS.minLon) * 1.02 * baseScale);
  const worldY = baseOffsetY + normY * ((GEO_BOUNDS.maxLat - GEO_BOUNDS.minLat) * baseScale);

  // Áp dụng Camera Zoom & Pan quanh tâm màn hình
  const cx = canvasLogicalWidth / 2;
  const cy = canvasLogicalHeight / 2;

  const screenX = cx + (worldX - cx + camera.x) * camera.zoom;
  const screenY = cy + (worldY - cy + camera.y) * camera.zoom;

  return { x: screenX, y: screenY };
}

// Chuyển đổi Tọa độ Màn hình về Tọa độ Thế giới
function screenToWorld(sx, sy){
  const cx = canvasLogicalWidth / 2;
  const cy = canvasLogicalHeight / 2;
  const wx = (sx - cx) / camera.zoom + cx - camera.x;
  const wy = (sy - cy) / camera.zoom + cy - camera.y;
  return { x: wx, y: wy };
}

function screenToGeo(sx, sy){
  const world = screenToWorld(sx, sy);
  const geoSpanX = (GEO_BOUNDS.maxLon - GEO_BOUNDS.minLon) * 1.02;
  const geoSpanY = GEO_BOUNDS.maxLat - GEO_BOUNDS.minLat;
  const normX = (world.x - baseOffsetX) / (geoSpanX * baseScale);
  const normY = (world.y - baseOffsetY) / (geoSpanY * baseScale);
  const lon = GEO_BOUNDS.minLon + normX * (GEO_BOUNDS.maxLon - GEO_BOUNDS.minLon);
  const lat = GEO_BOUNDS.maxLat - normY * geoSpanY;
  return { lon, lat };
}

function isPointInPolygon(px, py, ring){
  let inside = false;
  for(let i = 0, j = ring.length - 1; i < ring.length; j = i++){
    const xi = ring[i][0], yi = ring[i][1];
    const xj = ring[j][0], yj = ring[j][1];
    const intersect = ((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / (yj - yi) + xi);
    if(intersect) inside = !inside;
  }
  return inside;
}

let hoveredProv = null;

function resizeCanvas(){
  canvasLogicalWidth = canvas.clientWidth || canvas.parentElement.clientWidth;
  canvasLogicalHeight = canvas.clientHeight || (canvas.parentElement.clientHeight - 90);

  // Render above CSS resolution so OBS/TikTok Live receives a crisp canvas.
  canvas.width = Math.round(canvasLogicalWidth * CANVAS_RENDER_SCALE);
  canvas.height = Math.round(canvasLogicalHeight * CANVAS_RENDER_SCALE);
  ctx.setTransform(CANVAS_RENDER_SCALE, 0, 0, CANVAS_RENDER_SCALE, 0, 0);
  ctx.imageSmoothingEnabled = true;
  updateBaseProjection();
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

/* ---------------- TƯƠNG TÁC CHUỘT: PAN & ZOOM ---------------- */
function getProvinceAtScreenPos(sx, sy){
  // Kiểm tra trỏ chuột vào các chấm đảo cố định Hoàng Sa / Trường Sa
  for(const dot of FIXED_ISLAND_DOTS){
    const pos = geoToScreen(dot.lon, dot.lat);
    if(Math.hypot(pos.x - sx, pos.y - sy) <= Math.max(12, dot.r * camera.zoom + 6)){
      const prov = provinces.find(p => p.id === dot.provinceId);
      if(prov){ const isConDao = (dot.name === 'Con Dao'); return { ...prov, displayName: isConDao ? 'Côn Đảo (' + prov.name + ')' : 'Quần đảo ' + dot.name + ' (' + prov.name + ')' }; }
    }
  }

  const geo = screenToGeo(sx, sy);
  for(const p of provinces){
    const rings = VN_PROVINCE_POLYGONS[p.id];
    if(rings){
      for(const ring of rings){
        if(ring.length >= 3 && isPointInPolygon(geo.lon, geo.lat, ring)){
          return p;
        }
      }
    }
  }
  let best = null;
  let minDist = 30 * Math.min(camera.zoom, 2.0);
  for(const p of provinces){
    if(p._cx && p._cy){
      const d = Math.hypot(p._cx - sx, p._cy - sy);
      if(d < minDist){
        minDist = d;
        best = p;
      }
    }
  }
  return best;
}

function zoomAt(factor, sx, sy){
  const cx = canvasLogicalWidth / 2;
  const cy = canvasLogicalHeight / 2;
  const newZoom = Math.min(camera.maxZoom, Math.max(camera.minZoom, camera.zoom * factor));
  if(newZoom === camera.zoom) return;

  // Giữ điểm tọa độ dưới con trỏ chuột cố định, không làm trôi bản đồ
  camera.x += (sx - cx) * (1 / newZoom - 1 / camera.zoom);
  camera.y += (sy - cy) * (1 / newZoom - 1 / camera.zoom);
  camera.zoom = newZoom;

  // Khóa bản đồ trong khung nhìn an toàn
  clampCamera();
}

canvas.addEventListener('wheel', (e) => {
  autoCam.userOverriddenUntil = Date.now() + 8000; autoCam.active = false;
  e.preventDefault();
  const zoomFactor = e.deltaY < 0 ? 1.30 : (1 / 1.30);
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;
  zoomAt(zoomFactor, mx, my);
}, { passive: false });

canvas.addEventListener('mousedown', (e) => {
  if(e.button !== 0) return;
  autoCam.userOverriddenUntil = Date.now() + 8000; autoCam.active = false;
  camera.isDragging = true;
  camera.dragStartX = e.clientX;
  camera.dragStartY = e.clientY;
  camera.camStartX = camera.x;
  camera.camStartY = camera.y;
});

window.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;

  if(!camera.isDragging) {
    if(mx >= 0 && mx <= canvasLogicalWidth && my >= 0 && my <= canvasLogicalHeight){
      hoveredProv = getProvinceAtScreenPos(mx, my);
      if(hoveredProv && tooltip){
        const master = getEmpireMaster(hoveredProv);
        const isUnderOther = (master && master.id !== hoveredProv.id && (!hoveredProv.ownerId || hoveredProv.ownerId !== hoveredProv.id));
        const provinceDisplayName = getProvinceDisplayName(hoveredProv);
        let ownerTag = '';
        if(isUnderOther){
          const masterDisplayName = master.carriedName || master.name;
          if(masterDisplayName === hoveredProv.name){ ownerTag = ' <span style="color:#10b981;font-size:10px;">[Độc lập]</span>'; } else { ownerTag = ' <span style="color:#f59e0b;font-size:10px;">[Thuộc: ' + masterDisplayName + ']</span>'; }
        } else if(hoveredProv.isRelocatedCapital){
          // The capital identity is already part of the province display name.
          ownerTag = '';
        } else {
          ownerTag = ' <span style="color:#10b981;font-size:10px;">[Độc lập]</span>';
        }
        const zoneTag = (hoveredProv.militaryZone && hoveredProv.militaryZone !== 'btl_thu_do')
              ? ('<span class="qk-badge">QK' + hoveredProv.militaryZone.replace('qk', '') + '</span>')
              : '<span class="qk-badge qk-badge-hanoi">THỦ ĐÔ</span>';
        tooltip.innerHTML = '<strong>' + provinceDisplayName + '</strong> ' + ownerTag + ' ' + zoneTag + '<br><span style="color:#38bdf8;">Quân lực: ' + Math.round(Number.isFinite(hoveredProv.hp) ? hoveredProv.hp : 0) + ' HP</span>';
        
        // Tự động tính toán vị trí tooltip để luôn nằm gọn trong khung bản đồ:
        // Nếu gần cạnh phải thì lật tooltip sang bên trái con trỏ chuột
        const tw = tooltip.offsetWidth || 160;
        const th = tooltip.offsetHeight || 50;
        let left = mx + 14;
        let top = my - 28;

        if (left + tw > canvasLogicalWidth - 12) {
          left = mx - tw - 14;
        }
        if (left < 10) left = 10;

        // Nếu gần cạnh trên thì đẩy tooltip xuống dưới con trỏ chuột
        if (top < 10) {
          top = my + 20;
        } else if (top + th > canvasLogicalHeight - 10) {
          top = canvasLogicalHeight - th - 10;
        }

        tooltip.style.left = left + 'px';
        tooltip.style.top = top + 'px';
        tooltip.style.opacity = '1';
      } else if(tooltip) {
        tooltip.style.opacity = '0';
      }
    } else {
      hoveredProv = null;
      if(tooltip) tooltip.style.opacity = '0';
    }
    return;
  }
  const dx = (e.clientX - camera.dragStartX) / camera.zoom;
  const dy = (e.clientY - camera.dragStartY) / camera.zoom;
  camera.x = camera.camStartX + dx;
  camera.y = camera.camStartY + dy;
  clampCamera(); // Khóa ranh giới kéo bản đồ
});

window.addEventListener('mouseup', () => {
  camera.isDragging = false;
});

canvas.addEventListener('mouseleave', () => {
  hoveredProv = null;
  if(tooltip) tooltip.style.opacity = '0';
});

// Nút zoom trên UI

// Mở khóa âm thanh trình duyệt ngay khi người dùng chạm chuột lần đầu
window.addEventListener('click', function unlockAllAudio(){
  initAudioContext();
  if(audioCtx && audioCtx.state === 'suspended'){
    audioCtx.resume();
  }
  loadVoices();
  resumeBattleBgmAfterGesture();
}, { once: false });

document.getElementById('btn-music-toggle')?.addEventListener('click', () => {
  toggleEpicBgm();
});

// Tự động kích hoạt nhạc nền khi người dùng tương tác bất kỳ lần đầu tiên
window.addEventListener('click', function autoStartMusicOnce(){
  if(!isMusicPlaying && audioCtx && audioCtx.state === 'running'){
    // nếu chưa bật thì có thể tự bật hoặc người dùng bấm nút
  }
}, { once: true });

document.getElementById('btn-audio-toggle')?.addEventListener('click', () => {
  isVoiceEnabled = !isVoiceEnabled;
  initAudioContext();
  const btn = document.getElementById('btn-audio-toggle');
  if(btn){
    btn.innerText = isVoiceEnabled ? '🔊' : '🔇';
    btn.title = isVoiceEnabled ? 'Đang BẬT Giọng đọc AI (Click để Tắt)' : 'Đang TẮT Giọng đọc AI (Click để Bật)';
  }
  if(!isVoiceEnabled && 'speechSynthesis' in window){
    window.speechSynthesis.cancel();
    speechQueue = [];
    isSpeaking = false;
  } else if(isVoiceEnabled){
    speakText('Đã bật giọng đọc AI bình luận viên chiến trường!', true);
  }
});

document.getElementById('btn-zoom-in')?.addEventListener('click', () => {
  zoomAt(1.45, canvasLogicalWidth / 2, canvasLogicalHeight / 2);
});
document.getElementById('btn-zoom-out')?.addEventListener('click', () => {
  zoomAt(1 / 1.45, canvasLogicalWidth / 2, canvasLogicalHeight / 2);
});
document.getElementById('btn-zoom-reset')?.addEventListener('click', () => {
  camera.zoom = DEFAULT_MAP_ZOOM;
  camera.x = 0;
  camera.y = 0;
  autoCam.active = false; autoCam.returning = false;
});

/* ------------------------------------------------------------------ */
/*                     Game data & helpers                           */
/* ------------------------------------------------------------------ */
let units   = [];
let airMissions = [];
let navalMissions = [];
let effects = [];
let floatingDamages = [];
let combatUnitSequence = 0;
let totalCoins = 0;
let mvp = {name:'',coins:0};
let rearSupport = {};
// Live viewers are bound to the province they last selected in this match.
let userProvinceMap = new Map();
let pendingGiftEvents = new Map();
let processedGiftEvents = new Set();
let localGiftSequence = 0;
const PROVINCE_PLATE_ALIASES = Object.freeze({
  ha_noi: new Set(['29', '30', '31', '32', '33'])
});

function getCombatUnitId(unit){
  if(!unit) return 'unknown-unit';
  if(!unit.unitId){
    combatUnitSequence += 1;
    unit.unitId = 'unit-' + (window.currentMatchId || 'local') + '-' + combatUnitSequence;
  }
  return unit.unitId;
}

function getActiveCombatUnitCount(){
  return units.filter(unit => unit && (unit.isMarching || unit.isSieging) && Number(unit.hp) > 0).length;
}

function provinceMatchesPlate(province, plate){
  if(!province) return false;
  const value = String(plate || '').trim();
  return String(province.carriedPlate || '').trim() === value ||
    String(province.plate || '').trim() === value ||
    Boolean(PROVINCE_PLATE_ALIASES[province.id]?.has(value));
}

function provinceByPlate(plate){
  const value = String(plate || '').trim();
  // After a capital moves, its original plate identifies the active HQ, not
  // the captured province that originally carried that plate.
  return provinces.find(province => province.isRelocatedCapital && String(province.carriedPlate || '').trim() === value) ||
    provinces.find(province => provinceMatchesPlate(province, value)) || null;
}

function areProvincesAdjacent(first, second){
  if(!first || !second || first.id === second.id) return false;
  return (VN_ADJACENCY[first.id] || []).includes(second.id) ||
    (VN_ADJACENCY[second.id] || []).includes(first.id);
}

function getDisplayedProvinceColor(province){
  if(!province) return '';

  // A completed military zone changes the rendered fill color. Once a tile
  // is conquered again, its owner color wins over the stale zone marker.
  const zoneConf = province.militaryZone && completedZones.has(province.militaryZone)
    ? MILITARY_ZONE_CONFIG[province.militaryZone]
    : null;
  const hasActiveZoneFill = Boolean(zoneConf &&
    String(province.zoneUnifiedColor || '').trim().toLowerCase() === String(zoneConf.color || '').trim().toLowerCase() &&
    String(province.color || '').trim().toLowerCase() === String(zoneConf.color || '').trim().toLowerCase());
  return String((hasActiveZoneFill ? zoneConf.color : province.color) || '').trim().toLowerCase();
}

function shareDisplayedFactionColor(first, second){
  const firstColor = getDisplayedProvinceColor(first);
  const secondColor = getDisplayedProvinceColor(second);
  if(!firstColor || !secondColor || firstColor !== secondColor) return false;

  // A stale viewer can receive the new fill color before its ownerId chain.
  // When both provinces carry a zone marker, keep the marker consistent too.
  const firstZoneColor = String(first?.zoneUnifiedColor || '').trim().toLowerCase();
  const secondZoneColor = String(second?.zoneUnifiedColor || '').trim().toLowerCase();
  return !firstZoneColor || !secondZoneColor || firstZoneColor === secondZoneColor;
}

function getFrontlineRoute(srcProv, tgtProv){
  const empireId = getEmpireId(srcProv);
  const empireProvs = getEmpireProvinces(empireId);
  const targetEmpireId = getEmpireId(tgtProv);
  let borderSources = targetEmpireId === empireId ? [] : empireProvs.filter(province =>
    areProvincesAdjacent(province, tgtProv)
  );

  // Prefer canonical ownership. If this client is one conquest event behind,
  // use the already-rendered faction color only for an adjacent launch tile.
  if(!borderSources.length && targetEmpireId !== empireId){
    borderSources = provinces.filter(province =>
      province.id !== tgtProv.id &&
      areProvincesAdjacent(province, tgtProv) &&
      getEmpireId(province) !== targetEmpireId &&
      shareDisplayedFactionColor(province, srcProv)
    );
  }

  return {
    empireId,
    empireProvs,
    borderSources,
    launchSource: borderSources.includes(srcProv) ? srcProv : (borderSources[0] || null)
  };
}

function resolveFactionTargetProvince(srcProv, requestedTargetProv){
  if(!srcProv || !requestedTargetProv) return requestedTargetProv || null;

  const sourceEmpireId = getEmpireId(srcProv);
  const targetEmpireId = getEmpireId(requestedTargetProv);
  if(!sourceEmpireId || !targetEmpireId || sourceEmpireId === targetEmpireId){
    return requestedTargetProv;
  }

  const sourceEmpireProvs = getEmpireProvinces(sourceEmpireId);
  const targetEmpireProvs = getEmpireProvinces(targetEmpireId);
  let borderingTargets = targetEmpireProvs.filter(target =>
    sourceEmpireProvs.some(source => areProvincesAdjacent(source, target))
  );

  // A remote viewer can receive the conquest color before its ownerId chain.
  // In that short window, resolve a faction command through the visible color
  // border instead of rejecting the command against the old capital only.
  if(!borderingTargets.length){
    const sourceColor = getDisplayedProvinceColor(srcProv);
    const targetColor = getDisplayedProvinceColor(requestedTargetProv);
    if(sourceColor && targetColor && sourceColor !== targetColor){
      const visualSourceProvs = provinces.filter(province =>
        getDisplayedProvinceColor(province) === sourceColor &&
        getEmpireId(province) !== targetEmpireId
      );
      const visualTargetProvs = provinces.filter(province =>
        getDisplayedProvinceColor(province) === targetColor &&
        getEmpireId(province) !== sourceEmpireId
      );
      borderingTargets = visualTargetProvs.filter(target =>
        visualSourceProvs.some(source => areProvincesAdjacent(source, target))
      );
    }
  }

  // Keep an explicitly requested capital when it is already on the frontline;
  // otherwise redirect the faction-level command to its first border province.
  return borderingTargets.includes(requestedTargetProv)
    ? requestedTargetProv
    : (borderingTargets[0] || requestedTargetProv);
}

/* WebSocket – nhận sự kiện từ server */
const battleSessionId = location.hash.startsWith('#/pentest/') ? 'pentest' : 'main-battle';
const ws = new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host);
ws.onopen    = ()=> updateStats('WebSocket kết nối OK');
ws.onmessage = e=> { try{ const msg = JSON.parse(e.data);
                      // Pentest là phiên mô phỏng độc lập, không nhận live event từ trận chính.
                      if(document.body.classList.contains('pentest-mode')) return;
                      if(msg.event === 'province_state_sync' && msg.data?.originClientId !== conquestSyncClientId){
                        applyRemoteProvinceStateSync(msg.data);
                      }
                      if(msg.event === 'match_started'){
                        remoteConquestStateVersion = 0;
                        conquestSyncMatchId = msg.matchId || null;
                      }
                      if(msg.event==='action' && !(msg.data && msg.data.sessionId === 'pentest')) handleAction(msg.data);
                    }catch(err){} };

/* --------------------------------------------------------------- */
// Danh sách đường kết nối hành quân (March Lines)
let marchLines = [];


/* ------------------------------------------------------------------ */
/*    HỆ THỐNG BÌNH LUẬN GIAO TRANH TÓM LƯỢC & ĐẠI CHIẾN CHUNG KẾT 2 TỈNH */
/* ------------------------------------------------------------------ */
let lastGeneralCommentTime = 0;
let lastAttackReportTime = 0;
let lastHpReportTime = 0;
let lastDuelAnnounceTime = 0;
let provinceAttackTimes = {};

function reportAttackStart(srcProv, tgtProv, empireIdOverride = null){
  const now = Date.now();
  const activeProvincesCount = window._lastActiveCount || 63;

  // Tối ưu nhịp độ bình luận liên tục, sôi nổi suốt trận đấu
  const attackCooldown = activeProvincesCount <= 3 ? 2200 : 3000;
  const generalCooldown = activeProvincesCount <= 3 ? 1800 : 2500;

  if(now - lastGeneralCommentTime < generalCooldown || now - lastAttackReportTime < attackCooldown) return;

  const pairKey = srcProv.id + '->' + tgtProv.id;
  const pairCooldown = activeProvincesCount <= 3 ? 4500 : 6000;
  if(provinceAttackTimes[pairKey] && (now - provinceAttackTimes[pairKey] < pairCooldown)) return;
  provinceAttackTimes[pairKey] = now;

  lastGeneralCommentTime = now;
  lastAttackReportTime = now;

  // Lấy tên chủ quyền cai quản thực sự
  const srcMaster = empireIdOverride
    ? (provinces.find(province => province.id === empireIdOverride) || getEmpireMaster(srcProv))
    : getEmpireMaster(srcProv);
  const tgtMaster = getEmpireMaster(tgtProv);
  const srcMasterName = (srcMaster && (srcMaster.carriedName || srcMaster.name)) || srcProv.ownerName || srcProv.name;
  const tgtMasterName = (tgtMaster && (tgtMaster.carriedName || tgtMaster.name)) || tgtProv.ownerName || tgtProv.name;
  const srcName = srcProv.name;
  const tgtName = tgtProv.name;

  // CHỈ KHI NÀO PHE NÀY ĐÃ CHIẾM TRỌN VẸN 1 ĐẠI QUÂN KHU (nằm trong completedZones) MỚI ĐƯỢC XƯỚNG DANH QUÂN KHU!
  const srcMz = srcProv.militaryZone || (srcMaster && srcMaster.militaryZone);
  let completedZoneName = "";
  if(srcMz && typeof completedZones !== "undefined" && completedZones.has(srcMz) && typeof MILITARY_ZONE_CONFIG !== "undefined" && MILITARY_ZONE_CONFIG[srcMz]){
    completedZoneName = MILITARY_ZONE_CONFIG[srcMz].name; // Ví dụ "QUÂN KHU 5"
  }

  const attackPhrases = [
    srcMasterName + " tấn công " + tgtName + "!",
    srcMasterName + " mở đợt tiến công!",
    "Giao tranh nổ ra tại " + tgtName + "!",
    srcMasterName + " đột kích " + tgtName + "!",
    "Phòng tuyến " + tgtName + " đang rung chuyển!",
    tgtName + " chống trả quyết liệt!",
    "Chiến sự tại " + tgtName + " rất căng thẳng!",
    srcMasterName + " đang dồn ép đối thủ!"
  ];

  const phrase = attackPhrases[Math.floor(Math.random() * attackPhrases.length)];
  speakText(phrase);
  // Tự động zoom vừa phải ngẫu nhiên vào vùng giao tranh có giọng đọc
  triggerSmartAutoZoom(tgtProv, "attack");
}

function reportHpStatus(tgtProv, currentHp){
  const now = Date.now();
  if(now - lastGeneralCommentTime < 5000 || now - lastHpReportTime < 7500) return;
  lastGeneralCommentTime = now;
  lastHpReportTime = now;

  const tgtName = tgtProv.name;
  const hpRounded = Math.round(currentHp);
  const activeCount = window._lastActiveCount || 63;

  if(currentHp <= 400 && currentHp > 0){
    const lowHpPhrases = [
      tgtName + ' chỉ còn ' + hpRounded + ' máu!',
      tgtName + ' đang nguy cấp!',
      'Phòng tuyến ' + tgtName + ' sắp tan vỡ!',
      tgtName + ' chịu tổn thất nặng!',
      'Cảnh báo! ' + tgtName + ' đang rất yếu!'
    ];
    speakText(lowHpPhrases[Math.floor(Math.random() * lowHpPhrases.length)]);
    triggerSmartAutoZoom(tgtProv, "attack");
  } else if(currentHp > 400 && currentHp < 950){
    speakText(tgtName + ' chỉ còn ' + hpRounded + ' máu!');
  }
}

// Định kỳ kiểm tra tình hình bảo toàn lãnh thổ của các tỉnh
function reportTerritoryIntegrity(){
  if(typeof isMatchPaused !== 'undefined' && isMatchPaused) return;
  if(window.isPreparationPhase === true || battlePhase === 'preparation') return;
  const now = Date.now();
  if(now - lastGeneralCommentTime < 22000) return;

  const untouchedProvinces = provinces.filter(p => (p.hp === undefined || p.hp >= 1000) && (!p.ownerId || p.ownerId === p.id));
  if(untouchedProvinces.length > 0 && Math.random() < 0.6){
    lastGeneralCommentTime = now;
    const luckyProv = untouchedProvinces[Math.floor(Math.random() * untouchedProvinces.length)];
    const untouchedPhrases = [
      luckyProv.name + ' vẫn giữ vững lãnh thổ!',
      luckyProv.name + ' phòng thủ kiên cố!',
      luckyProv.name + ' vẫn an toàn!'
    ];
    speakText(untouchedPhrases[Math.floor(Math.random() * untouchedPhrases.length)]);
  }
}
setInterval(reportTerritoryIntegrity, 12000);

function launchMarchTroops(srcProv, tgtProv, count = 4, userName = '', empireIdOverride = null){
  if(!srcProv || !tgtProv || srcProv.id === tgtProv.id){
    return { accepted: false, spawned: 0, reason: 'invalid-route', unitIds: [] };
  }

  // Reserve the complete command before creating any unit. The old code only
  // counted isMarching units, so siege units disappeared from the cap and a
  // burst of comments could be logged as accepted while spawn silently failed.
  const troopDots = count >= 8 ? 2 : 1;
  const activeCombat = getActiveCombatUnitCount();
  if(activeCombat + troopDots > MAX_MARCHING_UNITS){
    const reason = 'rate limit quân';
    addWarLog('[FAIL] Lệnh điều quân từ ' + srcProv.name + ' đến ' + tgtProv.name +
      ' bị từ chối. reason=' + reason + '; activeCombat=' + activeCombat +
      '; requested=' + troopDots + '; limit=' + MAX_MARCHING_UNITS, 'log-info');
    return { accepted: false, spawned: 0, reason, unitIds: [] };
  }

  const spawnedUnits = [];
  for(let i = 0; i < troopDots; i++){
    const unit = spawnMarchingTroop(srcProv, tgtProv, userName || srcProv.name, empireIdOverride);
    if(unit) spawnedUnits.push(unit);
  }

  // Do not leave a route line or announce an attack when no soldier exists.
  if(spawnedUnits.length !== troopDots){
    const spawnedIds = new Set(spawnedUnits.map(unit => unit.unitId));
    units = units.filter(unit => !spawnedIds.has(unit.unitId));
    const reason = 'spawn thất bại';
    addWarLog('[FAIL] Lệnh điều quân từ ' + srcProv.name + ' đến ' + tgtProv.name +
      ' bị hủy. reason=' + reason + '; spawned=' + spawnedUnits.length + '/' + troopDots, 'log-info');
    return { accepted: false, spawned: 0, reason, unitIds: [] };
  }

  // Tóm lược âm thanh và đường hành quân chỉ xuất hiện sau khi quân thật đã tồn tại.
  reportAttackStart(srcProv, tgtProv, empireIdOverride);
  marchLines.push({
    srcProv,
    tgtProv,
    color: srcProv.color,
    alpha: 1.0,
    created: Date.now()
  });

  return {
    accepted: true,
    spawned: spawnedUnits.length,
    reason: 'spawned',
    unitIds: spawnedUnits.map(unit => unit.unitId)
  };
}

function spawnMarchingTroop(srcProv, tgtProv, user, empireIdOverride = null){
  const activeCombat = getActiveCombatUnitCount();
  if(activeCombat >= MAX_MARCHING_UNITS){
    return null;
  }
  const sCenter = srcProv.center || [105.8, 21.0];
  const tCenter = tgtProv.center || [105.8, 21.0];
  const startPos = geoToScreen(sCenter[0], sCenter[1]);

  const dist = Math.hypot(tCenter[0] - sCenter[0], tCenter[1] - sCenter[1]);
  // TĂNG TỐC KHI CHỈ CÒN 2 THẾ LỰC (SUDDEN DEATH)
  const speedMultiplier = window._isSuddenDeathActive ? 2.8 : 1.5;
  const baseSpeed = 0.035 * speedMultiplier;
  const dynamicSpeed = Math.max(baseSpeed, (dist / 40) * speedMultiplier);

  // Xác định Đế chế chủ quản của đạo quân này
  const empireId = empireIdOverride || getEmpireId(srcProv);
  const master = empireIdOverride
    ? (provinces.find(province => province.id === empireId) || srcProv)
    : getEmpireMaster(srcProv);

  // Sát thương: Đòn đánh thường tỉnh là 100 HP. Chỉ khi phe chiếm trọn toàn bộ Quân khu (hoàn thành QK) mới kích hoạt sức mạnh 200 HP!
    const hasCompletedZonePower = isEmpireCompletedAnyZone(empireId);
    const baseHp = hasCompletedZonePower ? 200 : 100;
    const dotHp = window._isSuddenDeathActive ? (baseHp * 2) : baseHp;
  
  const unit = {
    unitId: 'unit-' + (window.currentMatchId || 'local') + '-' + (++combatUnitSequence),
    isMarching: true,
    empireId: empireId,
    originProvinceId: srcProv.id,
    attackTargetProvId: tgtProv.id,
    provinceId: srcProv.id,
    targetProvId: tgtProv.id,
    user: user || srcProv.name,
    color: master.color || srcProv.color,
    lon: sCenter[0],
    lat: sCenter[1],
    targetLon: tCenter[0],
    targetLat: tCenter[1],
    x: startPos.x,
    y: startPos.y,
    radius: window._isSuddenDeathActive ? 5.8 : 4.8,
    hp: dotHp,
    maxHp: dotHp,
    speed: dynamicSpeed,
    attack: Math.max(1, dotHp),
    attackDmg: dotHp
  };
  units.push(unit);
  return unit;
}

function recordRearSupport(data, province, hpAmount){
  const amount = Math.round(Number(hpAmount) || 0);
  if(!province || amount <= 0) return;

  const payload = data || {};
  const viewer = String(payload.user || 'Khán giả').trim() || 'Khán giả';
  const key = viewer + '|' + province.id;
  const avatar = String(payload.avatar || payload.userAvatar || payload.avatarUrl || '').trim();

  if(!rearSupport[key]){
    rearSupport[key] = {
      viewer,
      provinceId: province.id,
      provinceName: province.name,
      plate: province.plate || '--',
      hp: 0,
      avatar
    };
  }

  rearSupport[key].hp += amount;
  if(avatar) rearSupport[key].avatar = avatar;
  if(typeof updateLeaderboard === 'function') updateLeaderboard();
}

function renderVictoryRearSupport(provinceId){
  const box = document.querySelector('#victory-modal .victory-box');
  if(!box || !provinceId) return;
  let panel = box.querySelector('.victory-rear-support');
  if(!panel){
    panel = document.createElement('div');
    panel.className = 'victory-rear-support';
    const cultureBox = box.querySelector('.victory-culture-box');
    if(cultureBox) cultureBox.insertAdjacentElement('afterend', panel);
    else box.appendChild(panel);
  }

  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
  const supporters = Object.values(rearSupport)
    .filter(item => item && item.provinceId === provinceId && Number(item.hp) > 0)
    .sort((a, b) => (Number(b.hp) || 0) - (Number(a.hp) || 0));

  if(!supporters.length){
    panel.innerHTML = '<div class="victory-rear-support-title">🛡️ HẬU PHƯƠNG VỮNG CHẮC</div><div class="victory-rear-support-empty">Chưa ghi nhận đóng góp hậu phương.</div>';
    return;
  }
  panel.innerHTML = '<div class="victory-rear-support-title">🛡️ HẬU PHƯƠNG VỮNG CHẮC:</div><div class="victory-rear-support-list">' + supporters.map(item => {
    const viewer = escapeHtml(item.viewer || 'Khán giả');
    const initial = escapeHtml(String(item.viewer || 'K').trim().slice(0, 1).toUpperCase() || 'K');
    const avatarUrl = String(item.avatar || '').trim();
    const hasSafeAvatar = /^(https?:\/\/|data:image\/|\/)/i.test(avatarUrl);
    const avatar = hasSafeAvatar
      ? '<img class="victory-rear-support-avatar" src="' + escapeHtml(avatarUrl) + '" alt="">'
      : '<span class="victory-rear-support-avatar">' + initial + '</span>';
    return '<div class="victory-rear-support-item"><span>' + avatar + '</span><strong>' + viewer + '</strong><b>+' + Math.round(Number(item.hp) || 0) + ' HP</b></div>';
  }).join('') + '</div>';
}

function showMvpBanner(mvpWinner){
  if(!mvpWinner) return;
  let banner = document.getElementById('mvp-banner');
  if(!banner){
    banner = document.createElement('div');
    banner.id = 'mvp-banner';
    banner.setAttribute('role', 'status');
    banner.style.cssText = 'position:absolute;z-index:9;top:72px;left:50%;transform:translateX(-50%);padding:2px 4px;border:0;border-radius:0;background:transparent;color:#e0f2fe;font:800 11px Chakra Petch,sans-serif;box-shadow:none;pointer-events:none;';
    (document.getElementById('live') || document.body).appendChild(banner);
  }
  // Reapply the non-gold style even when an older banner node already exists.
  banner.style.border = '0';
  banner.style.borderRadius = '0';
  banner.style.background = 'transparent';
  banner.style.color = '#e0f2fe';
  banner.style.boxShadow = 'none';
  banner.textContent = '👑 MVP: ' + mvpWinner.name + ' (' + mvpWinner.coins + ' xu)';
}

function isGameActionWindowOpen(){
  const started = typeof matchHasStarted !== 'undefined' && matchHasStarted === true;
  const activePhase = typeof battlePhase !== 'undefined' && (battlePhase === 'preparation' || battlePhase === 'battle');
  const endedByVictory = typeof isVictoryTriggered !== 'undefined' && isVictoryTriggered === true;
  const endedByTimer = typeof matchTimeRemaining !== 'undefined' && matchTimeRemaining <= 0;
  return started && activePhase && !endedByVictory && !endedByTimer;
}

function isGameControlComment(data, comment){
  const payload = data || {};
  const normalized = String(comment || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  const plateOrAttack = /(?:^|\s)\d{1,3}\s*-\s*\d{1,3}(?:\s*(MB|TC))?/i.test(comment || '');
  const provinceMention = normalized && provinces.some(p => {
    const name = String(p.name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
    return normalized === name || normalized.includes(name) || provinceMatchesPlate(p, String(comment || '').trim().replace(/^\+/, ''));
  });
  return Boolean(payload.type === 'gift' || payload.provinceId || payload.sourceProvinceId || plateOrAttack || provinceMention);
}

function rejectInactiveGameAction(){
  const ended = (typeof isVictoryTriggered !== 'undefined' && isVictoryTriggered === true) || (typeof matchTimeRemaining !== 'undefined' && matchTimeRemaining <= 0);
  const message = ended
    ? '⛔ Trận chiến đã kết thúc! Comment điều khiển và quà tặng không còn được tiếp nhận.'
    : '⏳ Trận chiến chưa bắt đầu đếm ngược! Comment điều khiển chưa được tiếp nhận.';
  addWarLog(message, 'log-info');
  return { accepted: false, reason: ended ? 'match-ended' : 'match-not-started' };
}

function getActionUserKey(data){
  const payload = data || {};
  return String(payload.userId || payload.uniqueId || payload.user || 'anonymous').trim() || 'anonymous';
}

function normalizeGiftLabel(data){
  const payload = data || {};
  return String(payload.giftName || payload.comment || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

function getGiftSupportAmount(data){
  const payload = data || {};
  const label = normalizeGiftLabel(payload);
  const giftCount = Math.max(1, Number(payload.giftCount) || 1);
  let unitAmount = 0;

  if(/hoa\s*hong|rose/.test(label)) unitAmount = 100;
  if(/tha\s*tim|heart/.test(label)) unitAmount = 150;

  // Keep old local simulator/E2E payloads working, but never infer a real
  // TikTok gift from its coin value when the gift name is unknown.
  if(!unitAmount && payload.source !== 'tiktok-live' && !payload.giftName){
    const value = Number(payload.giftValue) || 0;
    if(value >= 200) unitAmount = 300;
    else if(value >= 50) unitAmount = 150;
    else unitAmount = 100;
  }
  return unitAmount * giftCount;
}

function getGiftEventId(data){
  const payload = data || {};
  return String(payload.giftEventId || payload.eventId || payload.msgId || ('local-gift-' + Date.now() + '-' + (++localGiftSequence))).trim();
}

function isIncompleteGiftStreak(data){
  const payload = data || {};
  return payload.type === 'gift' && Number(payload.giftType) === 1 && payload.repeatEnd !== true;
}

function applyGiftSupport(data, province, amount, options){
  if(!province || amount <= 0) return;
  const payload = data || {};
  const supportData = { ...payload, avatar: payload.avatar || payload.userAvatar || '' };
  const beforeHp = Number.isFinite(province.hp) ? province.hp : 0;
  province.hp = beforeHp + amount;
  recordRearSupport(supportData, province, amount);
  popupDamage(province.center[0], province.center[1], '+' + amount + ' HP', '#f59e0b', false);
  const eventId = payload.giftEventId || 'gift-unknown';
  const giftLabel = payload.giftName || 'quà không xác định';
  const route = options?.pending ? ' route=pending' : '';
  addWarLog('[GIFT_APPLIED] event=' + eventId + ' user=' + (payload.user || 'Khán giả') + ' gift=' + giftLabel + route + ' provinceId=' + province.id + ' province=' + province.name + ' amount=' + amount + ' hpBefore=' + beforeHp + ' hpAfter=' + province.hp + ' +' + amount + ' HP (' + beforeHp + ' -> ' + province.hp + ' HP).', 'log-reinforce');

  // Preserve legacy local test behavior only for old payloads. Real TikTok
  // gifts currently provide HP support only, without spawning combat units.
  if(payload.source !== 'tiktok-live' && !payload.giftName && options?.legacySpawn){
    if((Number(payload.giftValue) || 0) >= 2000){
      province.ownerId = province.id;
      province.ownerName = province.name;
      createShockwave(province.center[0], province.center[1], province.color);
      createShockwave(province.center[0], province.center[1], province.color);
    }
    spawnUnit(province, payload.user, amount >= 150 ? 'cavalry' : 'soldier');
  }
}

function queuePendingGift(data, amount, giftEventId){
  const userKey = getActionUserKey(data);
  const queue = pendingGiftEvents.get(userKey) || [];
  queue.push({ data: { ...data }, amount, giftEventId });
  pendingGiftEvents.set(userKey, queue);
  addWarLog('[GIFT_PENDING] event=' + giftEventId + ' user=' + (data.user || 'Khán giả') + ' gift=' + (data.giftName || 'quà không xác định') + ' amount=' + amount + ' HP; chưa chọn tỉnh.', 'log-info');
  return { accepted: true, pending: true, reason: 'province-not-selected' };
}

function applyPendingGifts(userKey, province){
  const queue = pendingGiftEvents.get(userKey) || [];
  if(!queue.length || !province) return 0;
  let applied = 0;
  queue.forEach(item => {
    applyGiftSupport(item.data, province, item.amount, { legacySpawn: false, pending: true });
    applied += item.amount;
    addWarLog('[GIFT_PENDING_RESOLVED] event=' + item.giftEventId + ' user=' + (item.data.user || 'Khán giả') + ' province=' + province.name + '.', 'log-info');
  });
  pendingGiftEvents.delete(userKey);
  return applied;
}

function handleAction(data){
  data = { ...(data || {}) };
  if(typeof isMatchPaused !== 'undefined' && isMatchPaused){ return { accepted: false, reason: 'match-paused' }; }
  const comment = String(data.comment || '').trim();
  if(isGameControlComment(data, comment) && !isGameActionWindowOpen()) return rejectInactiveGameAction();
  if(isIncompleteGiftStreak(data)){
    addWarLog('[GIFT_STREAK_PENDING] event=' + (data.giftEventId || data.eventId || data.msgId || 'unknown') + ' user=' + (data.user || 'Khán giả') + ' gift=' + (data.giftName || 'quà không xác định') + ' repeatEnd=false; chưa áp dụng.', 'log-info');
    return { accepted: true, pending: true, reason: 'gift-streak-in-progress' };
  }
  const commentSource = data.source === 'auto' || data.origin === 'auto' ? 'auto' : 'viewer';
  addChat(data.user, comment, commentSource);
  const userKey = getActionUserKey(data);
  const isGift = data.type === 'gift';
  const giftAmount = isGift ? getGiftSupportAmount(data) : 0;
  const giftEventId = isGift ? getGiftEventId(data) : null;
  if(isGift) data.giftEventId = giftEventId;
  if(isGift){
    addWarLog('[GIFT_RECEIVED] event=' + giftEventId + ' user=' + (data.user || 'Khán giả') + ' gift=' + (data.giftName || 'quà không xác định') + ' amount=' + giftAmount + ' HP.', 'log-info');
    if(processedGiftEvents.has(giftEventId)){
      addWarLog('[GIFT_DUPLICATE] event=' + giftEventId + ' user=' + (data.user || 'Khán giả') + ' đã xử lý; bỏ qua cộng trùng.', 'log-info');
      return { accepted: true, duplicate: true };
    }
    processedGiftEvents.add(giftEventId);
    if(giftAmount <= 0){
      addWarLog('[GIFT_REJECTED] event=' + giftEventId + ' gift=' + (data.giftName || 'không xác định') + '; không cộng HP.', 'log-info');
      return { accepted: false, reason: 'unsupported-gift' };
    }
  }

  const boundProvinceId = isGift && !data.provinceId ? userProvinceMap.get(userKey) : null;
  const targetById = data.provinceId
    ? provinces.find(p => p.id === data.provinceId)
    : (boundProvinceId ? provinces.find(p => p.id === boundProvinceId) : null);
  const match = comment.match(/(?:^|\s)(\d{1,3})\s*-\s*(\d{1,3})(?:\s*(MB|TC))?/i);
  const srcProv = (data.sourceProvinceId && provinces.find(p => p.id === data.sourceProvinceId)) || (match && provinceByPlate(match[1]));
  const fold = value => String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  let tgtProv = targetById || (match && provinceByPlate(match[2]));
  if(!tgtProv && !match && comment){
    const plainValue = comment.replace(/^\+/, '').trim();
    const needle = fold(plainValue);
    // A plate-only comment must resolve through the active relocated HQ first.
    tgtProv = provinceByPlate(plainValue) || provinces.find(p => fold(p.name) === needle || fold(comment).includes(fold(p.name)));
  }
  if(!tgtProv){
    if(isGift) return queuePendingGift(data, giftAmount, giftEventId);
    addWarLog('⚠️ Không tìm thấy tỉnh hoặc biển số hợp lệ trong comment: ' + comment, 'log-info'); popupDamage(105.8,21.0,'SAI TÊN TỈNH / BIỂN SỐ','#ef4444',true); return;
  }
  const isPreparation = window.isPreparationPhase === true || battlePhase === 'preparation';
  const giftValue = Number(data.giftValue) || 0;

  if(!isGift && !match && !data.sourceProvinceId){
    const previousProvinceId = userProvinceMap.get(userKey) || null;
    userProvinceMap.set(userKey, tgtProv.id);
    if(previousProvinceId !== tgtProv.id){
      const previousProvince = previousProvinceId && provinces.find(p => p.id === previousProvinceId);
      addWarLog('[USER_PROVINCE_CHANGED] ' + (data.user || 'Khán giả') + ' chuyển ủng hộ từ ' + (previousProvince?.name || 'chưa chọn') + ' sang ' + tgtProv.name + '.', 'log-info');
    }
    applyPendingGifts(userKey, tgtProv);
  }

  if((match || (data.sourceProvinceId && data.type !== 'gift')) && srcProv && tgtProv && srcProv.id !== tgtProv.id){
    const mode = (match ? (match[3] || '') : '').toUpperCase();
    const requestedTargetProv = tgtProv;
    if(!mode && match){
      tgtProv = resolveFactionTargetProvince(srcProv, tgtProv);
    }
    if(isPreparation){ addWarLog('⏳ Đang trong 1 phút 30 giây chuẩn bị! Chưa được xuất quân tấn công!','log-info'); popupDamage(tgtProv.center[0],tgtProv.center[1],'ĐANG TRONG GIAI ĐOẠN CHUẨN BỊ','#f59e0b',true); return; }
    if(mode === 'MB' || mode === 'TC'){
      const permissions = getLongRangePermissions(srcProv);
      const canAir = permissions.canAir;
      const empireProvs = permissions.empireProvs;
      const canNavy = permissions.canNavy;
      if((mode === 'MB' || mode === 'TC') && !isLongRangeStrikeUnlocked()){ addWarLog('⏳ Đang trong 1 phút 30 giây chuẩn bị! Chưa được xuất quân tấn công!','log-info'); popupDamage(tgtProv.center[0],tgtProv.center[1],'CHƯA ĐỦ 3 PHÚT GIAO TRANH','#f59e0b',true); return; }
      const strikeNow = Date.now();
      if(mode === 'MB' && !canAir){ popupDamage(tgtProv.center[0], tgtProv.center[1], 'CHƯA CÓ QUYỀN MB!', '#ef4444', true); addWarLog(srcProv.name + ' chưa có quyền điều động máy bay.', 'log-alert'); return; }
      if(mode === 'TC' && !canNavy){ popupDamage(tgtProv.center[0], tgtProv.center[1], 'CHƯA CÓ QUYỀN TC!', '#ef4444', true); addWarLog(srcProv.name + ' chưa có quyền điều động tàu chiến.', 'log-alert'); return; }
      if(mode === 'MB'){
        const airBaseId = getStrikeBaseId(srcProv, 'MB');
        const airCooldown = getStrikeCooldownSeconds(airBaseId, 'MB', strikeNow);
        if(airCooldown > 0){ addWarLog('Không quân ' + (srcProv.name || '') + ' đang hồi chiêu, còn ' + airCooldown + ' giây.','log-info'); return; }
        const airIdentity = getMajorBaseForceIdentity(srcProv, 'air', 'KHÔNG QUÂN');
        spawnAirMission(srcProv, tgtProv, airIdentity.commanderName, airIdentity.forceLabel, 350, true);
        lastAirStrike = strikeNow;
        markStrikeCooldown(airBaseId, 'MB', strikeNow);
        addWarLog('✈️ ' + airIdentity.forceLabel + ' điều động máy bay oanh tạc ' + tgtProv.name + '.', 'log-airstrike');
      } else {
        let navalTarget = tgtProv;
        if(!coastalProvinces.has(navalTarget.id)){
          const targetEmpireId = getEmpireId(tgtProv);
          navalTarget = provinces.find(p => getEmpireId(p) === targetEmpireId && coastalProvinces.has(p.id)) || navalTarget;
        }
        const coastalBase = getNavyStrikeBase(empireProvs);
        const navyBaseId = getStrikeBaseId(coastalBase, 'TC');
        const navyCooldown = getStrikeCooldownSeconds(navyBaseId, 'TC', strikeNow);
        if(navyCooldown > 0){ addWarLog('Hải quân ' + (coastalBase?.name || '') + ' đang hồi chiêu, còn ' + navyCooldown + ' giây.','log-info'); return; }
        const navyIdentity = getMajorBaseForceIdentity(coastalBase, 'navy', 'HẢI QUÂN');
        spawnNavalMission(coastalBase, navalTarget, navyIdentity.commanderName, navyIdentity.forceLabel, 350, true);
        lastNavyStrike = strikeNow;
        markStrikeCooldown(navyBaseId, 'TC', strikeNow);
        addWarLog('⚓ ' + navyIdentity.forceLabel + ' điều động tàu chiến pháo kích ' + navalTarget.name + '.', 'log-navystrike');
      }
      updateStats(); return;
    }
    const frontlineRoute = getFrontlineRoute(srcProv, tgtProv);
    const empireId = frontlineRoute.empireId;
    const empireProvs = frontlineRoute.empireProvs;
    if(getEmpireId(tgtProv) === empireId){
      popupDamage(tgtProv.center[0], tgtProv.center[1], 'CÙNG PHE!', '#ef4444', true);
      addWarLog(tgtProv.name + ' đã thuộc cùng phe với ' + srcProv.name + '.', 'log-alert'); return;
    }

    let launchSource = frontlineRoute.launchSource;
    let resolvedEmpireId = empireId;
    let usedResolvedRoute = false;

    // A second connected battle view can lag behind a conquest by one event.
    // Trust the originating view's already-resolved bridge province when it
    // proves that the target is adjacent; this prevents a false out-of-range
    // rejection while preserving the border rule for ordinary comments.
    const resolvedLaunch = data.resolvedLaunchProvinceId
      ? provinces.find(province => province.id === data.resolvedLaunchProvinceId)
      : null;
    const resolvedEmpire = String(data.resolvedEmpireId || '').trim();
    if(!launchSource && resolvedLaunch && resolvedEmpire === empireId &&
      areProvincesAdjacent(resolvedLaunch, tgtProv) &&
      getEmpireId(tgtProv) !== resolvedEmpire){
      launchSource = resolvedLaunch;
      resolvedEmpireId = resolvedEmpire;
      usedResolvedRoute = true;
    }

    if(!launchSource){
      popupDamage(tgtProv.center[0], tgtProv.center[1], 'NGOÀI PHẠM VI!', '#ef4444', true);
      addWarLog(tgtProv.name + ' không nằm trong phạm vi tấn công của bộ binh ' + srcProv.name + '.', 'log-alert'); return;
    }

    const launchResult = launchMarchTroops(launchSource, tgtProv, giftValue >= 50 ? 6 : 4, data.user, resolvedEmpireId);
    if(!launchResult.accepted){
      popupDamage(tgtProv.center[0], tgtProv.center[1], 'KHÔNG TẠO ĐƯỢC QUÂN!', '#ef4444', true);
      updateStats();
      return launchResult;
    }
    const redirectedTargetNote = requestedTargetProv.id !== tgtProv.id
      ? ' (đánh lãnh thổ giáp ranh của phe ' + (requestedTargetProv.carriedPlate || requestedTargetProv.plate) + ').'
      : '.';
    addWarLog('user=' + (data.user || 'Khán giả') + ' Phe ' + (srcProv.carriedPlate || srcProv.plate) + ' điều quân từ ' + launchSource.name +
      ' tiến công [' + tgtProv.name + ']' + (usedResolvedRoute ? ' (đã đồng bộ tuyến giáp ranh)' : '') +
      redirectedTargetNote + ' unitCount=' + launchResult.spawned + ' unitIds=' + launchResult.unitIds.join(','), 'log-atk');
    updateStats(); return launchResult;
  }

  const p = targetById || tgtProv;
  if(isPreparation){ const prepAmount = isGift ? giftAmount : 50; if(isGift){ applyGiftSupport(data, p, prepAmount, { legacySpawn: false }); } else { const beforeHp = Number.isFinite(p.hp) ? p.hp : 0; p.hp=beforeHp+prepAmount; recordRearSupport(data, p, prepAmount); addWarLog('[COMMENT_HP] event=' + (data.id || 'comment-' + Date.now()) + ' user=' + (data.user || 'Khán giả') + ' comment="' + comment + '" provinceId=' + p.id + ' province=' + p.name + ' amount=' + prepAmount + ' hpBefore=' + beforeHp + ' hpAfter=' + p.hp + ' +' + prepAmount + ' HP (' + beforeHp + ' -> ' + p.hp + ' HP).', 'log-reinforce'); popupDamage(p.center[0],p.center[1],'+' + prepAmount + ' HP','#f59e0b',false); } if((p.isCapital || p.isMajor || p.hp >= 1200) && Date.now() - lastPreparationSupportVoiceAt >= 5000){ lastPreparationSupportVoiceAt=Date.now(); const supportPhrases = [
        p.name + ' nhận tiếp viện!',
        p.name + ' được tăng cường lực lượng!',
        p.name + ' củng cố phòng tuyến!',
        p.name + ' có hậu phương vững chắc!'
      ];
      speakText(supportPhrases[Math.floor(Math.random() * supportPhrases.length)], false); } updateStats(); return; }
  if(isGift){
    totalCoins += giftValue;
    if(giftValue > mvp.coins){ mvp = {name:data.user, coins:giftValue}; showMvpBanner(mvp); }
    applyGiftSupport(data, p, giftAmount, { legacySpawn: true });
  } else {
    const beforeHp = Number.isFinite(p.hp) ? p.hp : 0;
    p.hp=beforeHp+50; recordRearSupport(data, p, 50); addWarLog('[COMMENT_HP] event=' + (data.id || 'comment-' + Date.now()) + ' user=' + (data.user || 'Khán giả') + ' comment="' + comment + '" provinceId=' + p.id + ' province=' + p.name + ' amount=50 hpBefore=' + beforeHp + ' hpAfter=' + p.hp + ' +50 HP (' + beforeHp + ' -> ' + p.hp + ' HP).', 'log-reinforce'); popupDamage(p.center[0],p.center[1],'+50 HP','#22c55e',false);
}

}
  updateStats();
function provinceColor(p){ return p.color || regionColor(p.region); }
function regionColor(r){ return {bac:'#ff4d4f',trung:'#faad14',nam:'#13c2c2'}[r]; }

/* --------------------------------------------------------------- */
function spawnUnit(prov, user, type){
  const conf = {
    soldier:{hp:30,spd:1.4,atk:1,r:6},
    cavalry:{hp:80,spd:2.2,atk:2,r:9},
  }[type] || {hp:30,spd:1.4,atk:1,r:6};

  // Spawn tại tọa độ địa lý của tỉnh
  const c = (prov && prov.center) ? prov.center : [105.8, 21.0];
  const screenPos = geoToScreen(c[0], c[1]);

  units.push({
    provinceId: prov ? prov.id : 'ha_noi',
    user: user || 'Quân đoàn',
    // Lưu tọa độ địa lý cố định để camera pan/zoom chính xác
    lon: c[0] + (Math.random() - 0.5) * 0.15,
    lat: c[1] + (Math.random() - 0.5) * 0.15,
    x: screenPos.x,
    y: screenPos.y,
    radius: conf.r,
    hp: conf.hp,
    maxHp: conf.hp,
    speed: conf.spd,
    attack: conf.atk,
    attackDmg: conf.atk,
    type: type || 'soldier'
  });
}

function createShockwave(x,y,color){
  // Hiệu ứng sóng chấn động gọn gàng quanh tâm, không lan rộng che khuất bản đồ
  effects.push({x,y,radius:6,maxRadius:36,color,alpha:0.9});
}

/* --------------------------------------------------------------- */
function addChat(user,msg,source = 'viewer'){
  const feedId = source === 'auto' ? 'auto-comment-stream' : 'viewer-comment-stream';
  const c = document.getElementById(feedId) || document.getElementById('chat-stream');
  if(!c) return;
  const d = document.createElement('div');
  d.className = 'msg intel-comment-item';
  const name = document.createElement('span');
  name.className = 'chat-name';
  name.textContent = String(user || 'Khách Ẩn Danh') + ':';
  const text = document.createElement('span');
  text.className = 'chat-text';
  text.textContent = String(msg || '');
  d.append(name, document.createTextNode(' '), text);
  c.appendChild(d);

  // Comment mới xuất hiện ở dưới và đẩy các comment cũ lên.
  requestAnimationFrame(() => {
    while(c.children.length > 18){
      c.removeChild(c.firstElementChild);
    }
    c.scrollTop = c.scrollHeight;
  });
}
/* --------------------------------------------------------------- */
function update(deltaSeconds = 1 / 60){
  if(typeof isMatchPaused !== 'undefined' && isMatchPaused) return;
  const frameDelta = Math.max(0, Number(deltaSeconds) || (1 / 60));
  // CẬP NHẬT CHUYỂN ĐỘNG QUỸ ĐẠO CỦA MÁY BAY TIÊM KÍCH (AIR MISSIONS)
  for(let i = airMissions.length - 1; i >= 0; i--){
    const m = airMissions[i];
    m.progress += m.speed * frameDelta;

    // Tính tọa độ hiện tại theo đường cong Bezier bậc 2 (Quadratic Bezier Curve)
    const t = Math.min(1.0, m.progress);
    const oneMinusT = 1.0 - t;
    const curLon = oneMinusT * oneMinusT * m.startLon + 2 * oneMinusT * t * m.ctrlLon + t * t * m.targetLon;
    const curLat = oneMinusT * oneMinusT * m.startLat + 2 * oneMinusT * t * m.ctrlLat + t * t * m.targetLat;

    // Lưu vệt khói phản lực (Smoke trail)
    const curPos = geoToScreen(curLon, curLat);
    m.smokeTrail.push({ x: curPos.x, y: curPos.y, alpha: 1.0, radius: 3.5 });
    if(m.smokeTrail.length > 22) m.smokeTrail.shift();

    // Làm mờ dần các điểm khói cũ
    for(const pt of m.smokeTrail){
      pt.alpha *= 0.91;
      pt.radius += 0.18;
    }

    // Khi máy bay chạm đích: Thả bom phát nổ dữ dội vào tỉnh mục tiêu
    if(m.progress >= 1.0){
      const tgt = m.tgtProv;
      if(tgt){
        const curHp = Number.isFinite(tgt.hp) ? tgt.hp : 0;
        const dmg = Number.isFinite(m.damage) ? m.damage : 350;
        const newHp = curHp - dmg;
        if(newHp <= 0){
          tgt.hp = 0;
          onProvinceConquered(tgt, m.srcProv, "✈️ " + m.commanderName);
          if(!Number.isFinite(tgt.hp) || tgt.hp <= 0){
            tgt.hp = (tgt.id === "ha_noi" || tgt.id === "tp_hcm") ? 1500 : 1000;
          }
        } else {
          tgt.hp = newHp;
          reportHpStatus(tgt, newHp);
        }
      }
      const hitScr = geoToScreen(m.targetLon, m.targetLat);
      // Số sát thương -350 HP bay lên
      popupDamage(m.targetLon, m.targetLat, "-" + (m.damage || 350) + " HP", "#facc15", true);
      // Hiệu ứng bom nổ liên hoàn
      effects.push({ x: hitScr.x, y: hitScr.y, radius: 14, maxRadius: 65, color: '#facc15', alpha: 1.0 });
      effects.push({ x: hitScr.x + 8, y: hitScr.y - 6, radius: 8, maxRadius: 48, color: '#ef4444', alpha: 0.95 });
      effects.push({ x: hitScr.x - 7, y: hitScr.y + 7, radius: 6, maxRadius: 42, color: '#fb923c', alpha: 0.9 });
      playSoundEffect('airstrike_sfx');
      airMissions.splice(i, 1);
    }
  }

  // CẬP NHẬT CHUYỂN ĐỘNG LƯỚT SÓNG & PHÁO KÍCH CỦA TÀU CHIẾN HẢI QUÂN (NAVAL MISSIONS)
  for(let i = navalMissions.length - 1; i >= 0; i--){
    const nav = navalMissions[i];

    if(nav.state === "sailing"){
      nav.progress += (nav.speed || (1 / 4)) * frameDelta;
      // Di chuyển tàu ngoài khơi theo đường bờ biển
      const t = Math.min(1.0, nav.progress);
      const oneMinusT = 1 - t;
      nav.shipLon = oneMinusT * oneMinusT * nav.startLon + 2 * oneMinusT * t * nav.ctrlLon + t * t * nav.patrolLon;
      nav.shipLat = oneMinusT * oneMinusT * nav.startLat + 2 * oneMinusT * t * nav.ctrlLat + t * t * nav.patrolLat;

      const sPos = geoToScreen(nav.shipLon, nav.shipLat);
      nav.wakeTrail.push({ x: sPos.x, y: sPos.y, alpha: 0.85, radius: 4 });
      if(nav.wakeTrail.length > 18) nav.wakeTrail.shift();
      for(const pt of nav.wakeTrail){
        pt.alpha *= 0.92;
        pt.radius += 0.15;
      }

      if(nav.progress >= 1.0){
        nav.state = "shelling";
        nav.shellProgress = 0;
        // Bắn pháo hạm từ ngoài khơi vào đất liền
        playSoundEffect('navystrike_sfx');
      }
    } else if(nav.state === "shelling"){
      nav.shellProgress += (nav.shellSpeed || (1 / 1.2)) * frameDelta;

      // Khi đạn pháo chạm bờ biển: Nổ tung đất liền đối phương
      if(nav.shellProgress >= 1.0){
        const tgt = nav.tgtProv;
        if(tgt){
          const curHp = Number.isFinite(tgt.hp) ? tgt.hp : 0;
          const dmg = Number.isFinite(nav.damage) ? nav.damage : 350;
          const newHp = curHp - dmg;
          if(newHp <= 0){
            tgt.hp = 0;
            onProvinceConquered(tgt, nav.srcProv, "⚓ " + nav.commanderName);
            if(!Number.isFinite(tgt.hp) || tgt.hp <= 0){
              tgt.hp = (tgt.id === "ha_noi" || tgt.id === "tp_hcm") ? 1500 : 1000;
            }
          } else {
            tgt.hp = newHp;
            reportHpStatus(tgt, newHp);
          }
        }
        const hitScr = geoToScreen(tgt.center[0], tgt.center[1]);
        // Số sát thương pháo hạm -350 HP bay lên
        popupDamage(tgt.center[0], tgt.center[1], "-" + (nav.damage || 350) + " HP", "#2dd4bf", true);
        effects.push({ x: hitScr.x, y: hitScr.y, radius: 16, maxRadius: 70, color: '#2dd4bf', alpha: 1.0 });
        effects.push({ x: hitScr.x, y: hitScr.y, radius: 10, maxRadius: 50, color: '#38bdf8', alpha: 0.9 });
        navalMissions.splice(i, 1);
      }
    }
  }

  // Cập nhật camera tự động chuyển động mượt mà
  updateAutoCamera();

  // Cập nhật đường hành quân
  const now = Date.now();
  marchLines = marchLines.filter(m => (now - m.created) < 2500);
  for(const m of marchLines){
    m.alpha = Math.max(0, 1 - (now - m.created) / 2500);
  }

  // Di chuyển & giao tranh theo tọa độ địa lý
  for(let i=0;i<units.length;i++){
    const u = units[i];
    if(u.isMarching){
      // Mục tiêu có thể đã bị một đạo quân khác chiếm trước khi chấm quân này tới nơi.
      // Khi hai tỉnh đã cùng đế chế, đạo quân còn lại phải biến mất, không được trừ HP lần nữa.
      const liveTarget = provinces.find(p => p.id === u.targetProvId);
      const liveSource = provinces.find(p => p.id === u.provinceId);
      if(liveTarget && liveSource && getEmpireId(liveTarget) === getEmpireId(liveSource)){
        u.hp = 0;
        continue;
      }
      // 1. CƠ CHẾ ĐỤNG ĐỘ TẠI ĐIỂM GIAO BIÊN GIỚI (MID-AIR CLASH):
      // Nếu quân tỉnh A đi sang B mà B cũng điều quân sang A (hoặc 2 chấm quân khác đế chế gặp nhau trên đường):
      // 2 đội quân sẽ đánh nhau trực tiếp tại điểm giao!
      let clashedTroop = null;
      let minClashDist = 1e9;

      for(let j = 0; j < units.length; j++){
        const v = units[j];
        if(!v.isMarching || v === u || v.hp <= 0) continue;

        // Chỉ giao chiến nếu thuộc 2 đế chế đối nghịch nhau
        const uEmpire = u.empireId || u.provinceId;
        const vEmpire = v.empireId || v.provinceId;
        if(uEmpire === vEmpire) continue;

        // Khoảng cách giữa 2 chấm quân trên bản đồ
        const d = Math.hypot(v.lon - u.lon, v.lat - u.lat);
        if(d < 0.22 && d < minClashDist){
          minClashDist = d;
          clashedTroop = v;
        }
      }

      if(clashedTroop){
        // GIAO TRANH TRỰC TIẾP TẠI ĐIỂM GIAO ĐƯỜNG QUÂN:
        const scrU = geoToScreen(u.lon, u.lat);
        const scrV = geoToScreen(clashedTroop.lon, clashedTroop.lat);
        const midX = (scrU.x + scrV.x) / 2;
        const midY = (scrU.y + scrV.y) / 2;

        // Hiệu ứng tia lửa va chạm chiến trận dữ dội
        effects.push({ x: midX, y: midY, radius: 5, maxRadius: 26, color: '#facc15', alpha: 1.0 });
        effects.push({ x: midX, y: midY, radius: 2, maxRadius: 18, color: '#ef4444', alpha: 0.9 });

        // Đọ điểm quân lực:
        const uHp = Number.isFinite(u.hp) ? u.hp : 0;
        const vHp = Number.isFinite(clashedTroop.hp) ? clashedTroop.hp : 0;

        if(uHp > vHp){
          // Quân u nhiều điểm hơn: tiêu diệt hoàn toàn v, u còn phần máu chênh lệch và TIẾP TỤC TIẾN VÀO LÃNH THỔ B!
          u.hp = Math.max(0, uHp - vHp);
          u.attackDmg = Math.max(1, u.hp);
          u.attack = Math.max(1, u.hp);
          clashedTroop.hp = 0;
          addWarLog('💥 Chạm trán giáp ranh: [' + (u.user || 'Quân đoàn') + '] đánh tan quân địch (' + Math.round(u.hp) + ' HP tiếp tục tiến công)!', 'log-alert');
        } else if(vHp > uHp){
          // Quân v nhiều điểm hơn: tiêu diệt hoàn toàn u, v tiếp tục tiến vào lãnh thổ A!
          clashedTroop.hp = Math.max(0, vHp - uHp);
          clashedTroop.attackDmg = Math.max(1, clashedTroop.hp);
          clashedTroop.attack = Math.max(1, clashedTroop.hp);
          u.hp = 0;
          addWarLog('💥 Chạm trán giáp ranh: [' + (clashedTroop.user || 'Quân đoàn') + '] bẻ gãy đợt công kích đối phương!', 'log-alert');
        } else {
          // NẾU CẢ 2 BẰNG NHAU (HOẶC CẢ 2 ĐỀU BỊ TIÊU DIỆT):
          // Huề nhau! Cả 2 cùng hy sinh tại điểm giao, KHÔNG BÊN NÀO MẤT MÁU LÃNH THỔ!
          u.hp = 0;
          clashedTroop.hp = 0;
          addWarLog('⚔️ Giao chiến giằng co: Hai đạo quân chạm trán và tiêu diệt lẫn nhau tại điểm giao, không bên nào mất máu lãnh thổ!', 'log-atk');
        }
        continue;
      }

      // 2. NẾU KHÔNG GẶP QUÂN ĐỊCH CẢN ĐƯỜNG: ĐÁNH THẲNG VÀO TÂM TỈNH ĐÍCH
      const dx = u.targetLon - u.lon;
      const dy = u.targetLat - u.lat;
      const dist = Math.hypot(dx, dy);

      if(dist < Math.max(0.12, u.speed * 1.5)){
        const tgt = provinces.find(p => p.id === u.targetProvId);
        const src = provinces.find(p => p.id === u.originProvinceId) || provinces.find(p => p.id === u.provinceId) || provinces.find(p => getEmpireId(p) === u.empireId);
        if(tgt && src){
          const currentHp = Number.isFinite(tgt.hp) ? tgt.hp : 0;
          const rawDmg = (u.attackDmg !== undefined ? u.attackDmg : u.hp);
          const dmg = Math.max(1, Math.min(Number.isFinite(u.hp) ? u.hp : 100, Number.isFinite(rawDmg) ? rawDmg : 100));
          const newHp = currentHp - dmg;
          const hitScreen = geoToScreen(u.lon, u.lat);
          effects.push({ x: hitScreen.x, y: hitScreen.y, radius: 4, maxRadius: 22, color: u.color, alpha: 0.95 });
          popupDamage(tgt.center[0], tgt.center[1], '-' + Math.round(dmg) + ' HP', '#ef4444', false);
          addWarLog('[MARCH_HIT] unitId=' + getCombatUnitId(u) + ' sourceProvinceId=' + src.id +
            ' targetProvinceId=' + tgt.id + ' attacker=' + src.name + ' target=' + tgt.name +
            ' amount=' + Math.round(dmg) + ' hpBefore=' + Math.round(currentHp) +
            ' hpAfter=' + Math.max(0, Math.round(newHp)) +
            ' result=' + (newHp <= 0 && getEmpireId(src) !== getEmpireId(tgt) ? 'CONQUEST' : 'SIEGE'), 'log-atk');
          if(newHp <= 0 && getEmpireId(src) !== getEmpireId(tgt)){
            tgt.hp = 0;
            onProvinceConquered(tgt, src, u.user);
            if(!Number.isFinite(tgt.hp) || tgt.hp <= 0){
              tgt.hp = (tgt.id === "ha_noi" || tgt.id === "tp_hcm") ? 1500 : 1000;
            }
            u.isMarching = false;
            u.isSieging = false;
            u.isDefending = true;
            u.type = u.type || 'soldier';
            u.attack = Math.max(1, Number.isFinite(u.attack) ? u.attack : (Number.isFinite(u.hp) ? u.hp : 1));
            u.speed = u.speed || 1.4;
            u.radius = u.radius || 6;
            u.maxHp = Math.max(1, Number.isFinite(u.maxHp) ? u.maxHp : (u.hp || 30));
            u.hp = Math.max(1, Number.isFinite(u.hp) ? u.hp : 30);
            u.provinceId = tgt.id;
            u.targetProvId = null;
            u.empireId = getEmpireId(tgt);
            u.color = tgt.color;
            u.lon = tgt.center[0];
            u.lat = tgt.center[1];
            u.attackDmg = Math.max(1, u.hp);
          } else {
            tgt.hp = Math.max(0, Number.isFinite(newHp) ? newHp : 0);
            reportHpStatus(tgt, tgt.hp);
            u.isMarching = false;
            u.isSieging = true;
            u.provinceId = tgt.id;
            u.targetProvId = null;
            u.siegeCooldownAt = Date.now() + 900;
            u.lon = tgt.center[0];
            u.lat = tgt.center[1];
          }
        }
      } else {
        const step = Math.min(dist, u.speed);
        u.lon += (dx / dist) * step;
        u.lat += (dy / dist) * step;
      }

      const scr = geoToScreen(u.lon, u.lat);
      u.x = scr.x;
      u.y = scr.y;
      continue;
    }
    if(u.isSieging){
      const tgt = provinces.find(p => p.id === u.provinceId);
      const src = provinces.find(p => p.id === u.originProvinceId) || provinces.find(p => getEmpireId(p) === u.empireId);
      if(!tgt || !src || getEmpireId(tgt) === getEmpireId(src)){
        u.isSieging = false;
        u.isDefending = true;
      } else if(Date.now() >= (u.siegeCooldownAt || 0)){
        const rawDmg = (u.attackDmg || u.hp || 10);
        const dmg = Math.max(1, Math.min(Number.isFinite(u.hp) ? u.hp : 10, Number.isFinite(rawDmg) ? rawDmg : 10));
        const curHp = Number.isFinite(tgt.hp) ? tgt.hp : 0;
        const newHp = Math.max(0, curHp - dmg);
        tgt.hp = newHp;
        popupDamage(tgt.center[0], tgt.center[1], '-' + Math.round(dmg) + ' HP', '#ef4444', false);
        addWarLog('[SIEGE_DAMAGE] unitId=' + getCombatUnitId(u) + ' sourceProvinceId=' + src.id +
          ' targetProvinceId=' + tgt.id + ' attacker=' + src.name + ' target=' + tgt.name +
          ' amount=' + Math.round(dmg) + ' hpBefore=' + Math.round(curHp) +
          ' hpAfter=' + Math.round(newHp) + ' result=' + (newHp <= 0 ? 'CONQUEST' : 'SUCCESS'), 'log-atk');
        if(newHp <= 0){
          onProvinceConquered(tgt, src, u.user);
          if(!Number.isFinite(tgt.hp) || tgt.hp <= 0){
            tgt.hp = (tgt.id === "ha_noi" || tgt.id === "tp_hcm") ? 1500 : 1000;
          }
          u.isSieging = false;
          u.isDefending = true;
          u.type = u.type || 'soldier';
          u.attack = Math.max(1, Number.isFinite(u.attack) ? u.attack : (u.hp || 1));
          u.speed = u.speed || 1.4;
          u.radius = u.radius || 6;
          u.maxHp = Math.max(1, Number.isFinite(u.maxHp) ? u.maxHp : (u.hp || 30));
          u.hp = Math.max(1, Number.isFinite(u.hp) ? u.hp : 30);
          u.empireId = getEmpireId(tgt);
          u.color = tgt.color;
        } else {
          reportHpStatus(tgt, newHp);
          u.siegeCooldownAt = Date.now() + 900;
        }
      }
      const siegePos = geoToScreen(u.lon, u.lat);
      u.x = siegePos.x;
      u.y = siegePos.y;
      continue;
    }
    let nearest=null, mind=1e9;
    for(const v of units){
      if(v===u) continue;
      if(v.type && u.type && v.type===u.type && v.provinceId===u.provinceId) continue;
      const d = Math.hypot(v.lon - u.lon, v.lat - u.lat);
      if(d < mind){ mind = d; nearest = v; }
    }
    if(nearest && mind < 1.5){
      const a = Math.atan2(nearest.lat - u.lat, nearest.lon - u.lon);
      u.lon += Math.cos(a) * (u.speed * 0.003);
      u.lat += Math.sin(a) * (u.speed * 0.003);
      if(mind < 0.2){
        const atkVal = Math.max(1, Number.isFinite(u.attack) ? u.attack : 1);
        nearest.hp = Math.max(0, (Number.isFinite(nearest.hp) ? nearest.hp : 30) - atkVal);
        if(Math.random()<0.2){
          const p = geoToScreen(u.lon, u.lat);
          effects.push({x:p.x, y:p.y, radius:3, maxRadius:12, color:'#fff', alpha:1});
        }
      }
    }else{
      // Di chuyển tuần tra nhẹ quanh tỉnh
      const prov = provinces.find(p=>p.id===u.provinceId);
      if(prov && prov.center){
        const a = Math.atan2(prov.center[1] - u.lat, prov.center[0] - u.lon);
        u.lon += Math.cos(a) * (u.speed * 0.001);
        u.lat += Math.sin(a) * (u.speed * 0.001);
      }
    }
    // Cập nhật vị trí màn hình theo camera hiện tại
    const screenPos = geoToScreen(u.lon, u.lat);
    u.x = screenPos.x;
    u.y = screenPos.y;
  }

  // Loại bỏ đơn vị hy sinh
  units = units.filter(u=>{
    if(u.hp<=0){
      return false;
    }
    return true;
  });

  // Hiệu ứng sóng lan tinh gọn, tan biến nhanh chóng trong ~0.3s
  for(const e of effects){ e.radius += 2.5; e.alpha -= 0.08; }
  effects = effects.filter(e=>e.alpha>0 && e.radius < (e.maxRadius || 36));

  // Cập nhật vị trí và độ mờ của số sát thương nhảy lên
  for(let i = floatingDamages.length - 1; i >= 0; i--){
    const fd = floatingDamages[i];
    fd.offsetY += 0.9;
    fd.alpha -= 0.018;
    if(fd.alpha <= 0){
      floatingDamages.splice(i, 1);
    }
  }


  // Tự động kiểm tra và hồi phục các tỉnh được bao bọc an toàn trong hậu phương (chạy đều đặn mỗi frame)
  checkAndHealEnclaves();

  // Thanh máu 3 miền
  const regionHp = {bac:0,trung:0,nam:0};
  const regionMax = {bac:0,trung:0,nam:0};
  for(const p of provinces){
    const max = 1000;
    regionHp[p.region] += (Number.isFinite(p.hp) ? Math.max(0, p.hp) : max);
    regionMax[p.region] += max;
  }
  for(const r in regionHp){
    const bar = document.getElementById('hp-bar-'+r);
    const txt = document.getElementById('hp-txt-'+r);
    const regionProvinceTotal = { bac: 25, trung: 19, nam: 19 };
    const winnerRegion = (typeof isVictoryTriggered !== 'undefined' && isVictoryTriggered && victoryProvince) ? victoryProvince.region : null;
    const remainingInRegion = winnerRegion ? (r === winnerRegion ? 1 : 0) : new Set(provinces.filter(p => p.region === r).map(p => getEmpireId(p) || p.id)).size;
    const provinceRatio = Math.round((remainingInRegion / (regionProvinceTotal[r] || 1)) * 100);
    if(bar) bar.style.width = Math.max(0, Math.min(100, provinceRatio)) + '%';
    if(txt) txt.innerText = remainingInRegion + '/' + (regionProvinceTotal[r] || 0);
  }
}

/* ----------------- HÀM VẼ HUY HIỆU BIỂN SỐ ----------------- */
function drawBadgeBox(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/* ------------------------------------------------------------------ */
/*                      RENDER VẼ BẢN ĐỒ 2D CHÍNH                     */
/* ------------------------------------------------------------------ */
function draw(){
  ctx.clearRect(0, 0, canvasLogicalWidth, canvasLogicalHeight);

  // 1. NỀN HẢI HẢI ĐỒ 2D ĐẲNG CẤP & ĐƯỜNG KINH VĨ TUYẾN
  ctx.save();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.04)';
  ctx.lineWidth = 1;
  const gridStep = 40;
  for(let gx = 0; gx < canvasLogicalWidth; gx += gridStep){
    ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, canvasLogicalHeight); ctx.stroke();
  }
  for(let gy = 0; gy < canvasLogicalHeight; gy += gridStep){
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(canvasLogicalWidth, gy); ctx.stroke();
  }
  ctx.restore();

  // 1.5. VẼ LÃNH THỔ CÁC NƯỚC LÁNG GIỀNG VỚI MÀU CỜ QUỐC GIA MỜ TRÊN TOÀN BỘ VÙNG ĐẤT
  if(typeof NEIGHBOR_COUNTRIES !== 'undefined'){
    function drawFlagStar(c, cx, cy, spikes, outerRadius, innerRadius, rotOffset){
      let rot = (rotOffset !== undefined) ? rotOffset : -Math.PI / 2;
      const step = Math.PI / spikes;
      c.beginPath();
      c.moveTo(cx + Math.cos(rot) * outerRadius, cy + Math.sin(rot) * outerRadius);
      for(let i = 0; i < spikes; i++){
        c.lineTo(cx + Math.cos(rot) * outerRadius, cy + Math.sin(rot) * outerRadius);
        rot += step;
        c.lineTo(cx + Math.cos(rot) * innerRadius, cy + Math.sin(rot) * innerRadius);
        rot += step;
      }
      c.closePath();
      c.fill();
    }

    for(const country of NEIGHBOR_COUNTRIES){
      if(!country.polygons || country.polygons.length === 0) continue;

      // Giới hạn chiều cao phía Bắc của Trung Quốc tại vĩ độ ~24.35° để không kéo quá dài lên phía Bắc
      const cutLat = (country.flagType === 'china') ? 24.25 : null;

      let sMinX = Infinity, sMaxX = -Infinity, sMinY = Infinity, sMaxY = -Infinity;
      for(const ring of country.polygons){
        for(let i = 0; i < ring.length; i += 2){
          const ptLat = (cutLat !== null) ? Math.min(cutLat, ring[i][1]) : ring[i][1];
          const p = geoToScreen(ring[i][0], ptLat);
          if(p.x < sMinX) sMinX = p.x;
          if(p.x > sMaxX) sMaxX = p.x;
          if(p.y < sMinY) sMinY = p.y;
          if(p.y > sMaxY) sMaxY = p.y;
        }
      }

      if(sMaxX < -150 || sMinX > canvasLogicalWidth + 150 || sMaxY < -150 || sMinY > canvasLogicalHeight + 150){
        continue;
      }

      const cW = sMaxX - sMinX;
      const cH = sMaxY - sMinY;

      ctx.save();

      // BƯỚC 1: TẠO CLIP MẶT NẠ THEO TOÀN BỘ ĐA GIÁC LÃNH THỔ QUỐC GIA (CẮT GỌN PHÍA BẮC CHO TRUNG QUỐC)
      ctx.beginPath();
      for(const ring of country.polygons){
        if(!ring || ring.length < 3) continue;
        const p0Lat = (cutLat !== null) ? Math.min(cutLat, ring[0][1]) : ring[0][1];
        const p0 = geoToScreen(ring[0][0], p0Lat);
        ctx.moveTo(p0.x, p0.y);
        for(let i = 1; i < ring.length; i++){
          const ptLat = (cutLat !== null) ? Math.min(cutLat, ring[i][1]) : ring[i][1];
          const pt = geoToScreen(ring[i][0], ptLat);
          ctx.lineTo(pt.x, pt.y);
        }
        ctx.closePath();
      }
      ctx.clip();

      // BƯỚC 2: TÔ HOA VĂN MÀU CỜ QUỐC GIA MỜ HÒA HỢP TRÊN TOÀN VÙNG LÃNH THỔ
      if(country.flagType === 'china'){
        ctx.fillStyle = 'rgba(204, 0, 0, 0.28)';
        ctx.fillRect(sMinX - 20, sMinY - 20, cW + 40, cH + 40);

        // Đưa các ngôi sao Trung Quốc sang hẳn góc trái phía Tây Bắc (trên Lai Châu/Điện Biên)
        const starAnchor = geoToScreen(100.3, 23.35);
        const starBaseScale = Math.max(12, 16 * Math.min(camera.zoom, 1.8));

        ctx.fillStyle = 'rgba(255, 222, 0, 0.70)';
        const bigR = starBaseScale * 1.5;
        drawFlagStar(ctx, starAnchor.x, starAnchor.y, 5, bigR, bigR * 0.38, -Math.PI / 2);

        // 4 ngôi sao nhỏ theo đúng chuẩn tỷ lệ lưới hình học quốc kỳ Trung Quốc
        const smR = bigR / 3;
        const smallStarOffsets = [
          { dx: 1.67 * bigR, dy: -1.00 * bigR },
          { dx: 2.33 * bigR, dy: -0.33 * bigR },
          { dx: 2.33 * bigR, dy:  0.67 * bigR },
          { dx: 1.67 * bigR, dy:  1.33 * bigR }
        ];

        for(const pos of smallStarOffsets){
          const sx = starAnchor.x + pos.dx;
          const sy = starAnchor.y + pos.dy;
          const pointAngle = Math.atan2(starAnchor.y - sy, starAnchor.x - sx) - Math.PI / 2;
          drawFlagStar(ctx, sx, sy, 5, smR, smR * 0.38, pointAngle);
        }

      } else if(country.flagType === 'laos'){
        const topY = sMinY;
        const hLaos = cH;

        ctx.fillStyle = 'rgba(206, 17, 38, 0.28)';
        ctx.fillRect(sMinX - 20, topY, cW + 40, hLaos * 0.25);
        ctx.fillStyle = 'rgba(0, 40, 104, 0.32)';
        ctx.fillRect(sMinX - 20, topY + hLaos * 0.25, cW + 40, hLaos * 0.50);
        ctx.fillStyle = 'rgba(206, 17, 38, 0.28)';
        ctx.fillRect(sMinX - 20, topY + hLaos * 0.75, cW + 40, hLaos * 0.25);

        const laosCenter = geoToScreen(103.8, 18.2);
        const moonRadius = Math.max(16, Math.min(cW, cH) * 0.16);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.beginPath();
        ctx.arc(laosCenter.x, laosCenter.y, moonRadius, 0, Math.PI * 2);
        ctx.fill();

      } else if(country.flagType === 'cambodia'){
        const topY = sMinY;
        const hCam = cH;
        ctx.fillStyle = 'rgba(3, 46, 161, 0.28)';
        ctx.fillRect(sMinX - 20, topY, cW + 40, hCam * 0.25);
        ctx.fillStyle = 'rgba(224, 0, 37, 0.32)';
        ctx.fillRect(sMinX - 20, topY + hCam * 0.25, cW + 40, hCam * 0.50);
        ctx.fillStyle = 'rgba(3, 46, 161, 0.28)';
        ctx.fillRect(sMinX - 20, topY + hCam * 0.75, cW + 40, hCam * 0.25);

        const camCenter = geoToScreen(104.9, 12.5);
        const templeW = Math.max(28, Math.min(cW, cH) * 0.26);
        const templeH = templeW * 0.65;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.beginPath();
        ctx.rect(camCenter.x - templeW/2, camCenter.y + templeH * 0.15, templeW, templeH * 0.35);
        ctx.rect(camCenter.x - templeW * 0.42, camCenter.y, templeW * 0.84, templeH * 0.20);
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(camCenter.x, camCenter.y - templeH * 0.55);
        ctx.lineTo(camCenter.x - templeW * 0.12, camCenter.y);
        ctx.lineTo(camCenter.x + templeW * 0.12, camCenter.y);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(camCenter.x - templeW * 0.26, camCenter.y - templeH * 0.35);
        ctx.lineTo(camCenter.x - templeW * 0.36, camCenter.y);
        ctx.lineTo(camCenter.x - templeW * 0.16, camCenter.y);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(camCenter.x + templeW * 0.26, camCenter.y - templeH * 0.35);
        ctx.lineTo(camCenter.x + templeW * 0.16, camCenter.y);
        ctx.lineTo(camCenter.x + templeW * 0.36, camCenter.y);
        ctx.closePath();
        ctx.fill();

      } else if(country.flagType === 'thailand'){
        const sH = cH / 6;
        ctx.fillStyle = 'rgba(165, 25, 49, 0.24)';
        ctx.fillRect(sMinX - 20, sMinY, cW + 40, sH);
        ctx.fillStyle = 'rgba(240, 240, 240, 0.24)';
        ctx.fillRect(sMinX - 20, sMinY + sH, cW + 40, sH);
        ctx.fillStyle = 'rgba(45, 42, 74, 0.30)';
        ctx.fillRect(sMinX - 20, sMinY + sH * 2, cW + 40, sH * 2);
        ctx.fillStyle = 'rgba(240, 240, 240, 0.24)';
        ctx.fillRect(sMinX - 20, sMinY + sH * 4, cW + 40, sH);
        ctx.fillStyle = 'rgba(165, 25, 49, 0.24)';
        ctx.fillRect(sMinX - 20, sMinY + sH * 5, cW + 40, sH);

      } else if(country.flagType === 'myanmar'){
        const sH = cH / 3;
        ctx.fillStyle = 'rgba(254, 203, 0, 0.24)';
        ctx.fillRect(sMinX - 20, sMinY, cW + 40, sH);
        ctx.fillStyle = 'rgba(52, 178, 51, 0.24)';
        ctx.fillRect(sMinX - 20, sMinY + sH, cW + 40, sH);
        ctx.fillStyle = 'rgba(234, 40, 57, 0.24)';
        ctx.fillRect(sMinX - 20, sMinY + sH * 2, cW + 40, sH);

        const mmCenter = geoToScreen(96.0, 19.5);
        const mmR = Math.max(16, Math.min(cW, cH) * 0.18);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
        drawFlagStar(ctx, mmCenter.x, mmCenter.y, 5, mmR, mmR * 0.38, -Math.PI / 2);
      }

      ctx.restore();

      // BƯỚC 3: ĐƯỜNG RANH GIỚI BIÊN GIỚI QUỐC GIA NÉT ĐỨT TINH TẾ
      ctx.save();
      ctx.strokeStyle = country.strokeColor || 'rgba(148, 163, 184, 0.36)';
      ctx.lineWidth = Math.max(1.0, 1.3 * Math.min(camera.zoom, 1.5));
      ctx.setLineDash([4, 4]);

      for(const ring of country.polygons){
        if(!ring || ring.length < 3) continue;
        ctx.beginPath();
        let inPath = false;
        for(let i = 0; i < ring.length; i++){
          const pt = ring[i];
          if(cutLat !== null && pt[1] >= cutLat - 0.02){
            inPath = false;
            continue;
          }
          const scr = geoToScreen(pt[0], pt[1]);
          if(!inPath){
            ctx.moveTo(scr.x, scr.y);
            inPath = true;
          } else {
            ctx.lineTo(scr.x, scr.y);
          }
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }

// 2. VẼ 63 TỈNH THÀNH BẰNG ĐA GIÁC VECTOR 2D CHUẨN
  // TÍCH HỢP HIỆU ỨNG MỰC MÁU GIẢM DẦN TỪ TRÊN XUỐNG DƯỚI & NỔI LÊN KHI HOVER
  for(const p of provinces){
    try {
      const rings = VN_PROVINCE_POLYGONS[p.id];
      if(!rings || rings.length === 0) continue;

      const isHovered = (hoveredProv && hoveredProv.id === p.id);
      // Luôn lấy màu chuẩn xác nhất từ Đế chế cai trị tối cao
      const empireMaster = getEmpireMaster(p);
      const zoneCandidate = (p.militaryZone && completedZones.has(p.militaryZone)) ? MILITARY_ZONE_CONFIG[p.militaryZone] : null;
      const zoneConf = zoneCandidate &&
        String(p.zoneUnifiedColor || '').trim().toLowerCase() === String(zoneCandidate.color || '').trim().toLowerCase() &&
        String(p.color || '').trim().toLowerCase() === String(zoneCandidate.color || '').trim().toLowerCase()
        ? zoneCandidate
        : null;
      const ownerLabelForColor = String(p.ownerName || p.owner || '');
      const ownerNameNormalized = ownerLabelForColor.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
      const isHcmControlled = (empireMaster && empireMaster.id === 'tp_hcm') || p.ownerId === 'tp_hcm' || ownerNameNormalized === 'tp hcm' || ownerNameNormalized === 'tp. hcm' || ownerNameNormalized.includes('thanh pho ho chi minh');
      const isHanoiControlled = (empireMaster && empireMaster.id === 'ha_noi') || p.ownerId === 'ha_noi' || ownerNameNormalized === 'ha noi' || ownerNameNormalized.includes('thu do ha noi');
      const nationalMajorColor = '#ef4444';
      const hanoiMajorColor = '#facc15';
      const recentConquestColor = (p._conqueredColor && p._conqueredAt && (Date.now() - p._conqueredAt < 8000)) ? p._conqueredColor : null;
      // Màu Quân khu chỉ áp dụng trong chính lãnh thổ Quân khu đã hoàn thành.
      // Lãnh thổ HCM bên ngoài QK7 phải hiển thị đỏ ngay, không chờ hiệu ứng 8 giây.
      const rawBaseColor = zoneConf ? zoneConf.color : (isHanoiControlled ? hanoiMajorColor : (isHcmControlled ? nationalMajorColor : (recentConquestColor || ((empireMaster && empireMaster.color) ? empireMaster.color : (p.color || '#334155')))));
      const baseColor = (typeof rawBaseColor === 'string' && rawBaseColor.trim()) ? rawBaseColor : (p.color || '#334155');
      const isSafe = p.isEnclaveSafe || false;

      // Bảo vệ tuyệt đối HP không bao giờ bị NaN / null / undefined / âm
      const displayBaseHp = (p.id === 'ha_noi' || p.id === 'tp_hcm') ? 1500 : 1000;
      const safeHp = Number.isFinite(p.hp) ? Math.max(0, p.hp) : 0;
      p.hp = safeHp; // Tự phục hồi
      const hpRatio = isSafe ? 1.0 : Math.max(0, Math.min(1.0, safeHp / displayBaseHp));

      // Lấy tọa độ màn hình đỉnh trên (topY) và đáy dưới (bottomY) của tỉnh
      const b = PROVINCE_BOUNDS[p.id];
      let topY, bottomY;
      if(b){
        topY = geoToScreen(b.minLon, b.maxLat).y;
        bottomY = geoToScreen(b.minLon, b.minLat).y;
      } else {
        topY = (p._cy || 300) - 40;
        bottomY = (p._cy || 300) + 40;
      }
      if(!Number.isFinite(topY)) topY = 200;
      if(!Number.isFinite(bottomY)) bottomY = 300;
      if(bottomY <= topY) bottomY = topY + 1;

      // Tạo Fill Style:
      let fillStyle = baseColor;
      if(hpRatio >= 0.99 || isSafe){
        fillStyle = baseColor;
      } else if(hpRatio <= 0.01){
        // Tỉnh đã thất thủ vẫn giữ màu phe thắng; chỉ phủ tối nhẹ để báo trạng thái
        const defeatedGrad = ctx.createLinearGradient(0, topY, 0, bottomY);
        defeatedGrad.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
        defeatedGrad.addColorStop(0.42, 'rgba(30, 41, 59, 0.20)');
        defeatedGrad.addColorStop(0.72, baseColor);
        defeatedGrad.addColorStop(1, baseColor);
        fillStyle = defeatedGrad;
      } else {
        const lostRatio = Math.max(0.01, Math.min(0.99, 1.0 - hpRatio));
        const grad = ctx.createLinearGradient(0, topY, 0, bottomY);
        const stop1 = Math.max(0, Math.min(1, lostRatio - 0.04));
        const stop2 = Math.max(0, Math.min(1, lostRatio));
        const stop3 = Math.max(0, Math.min(1, lostRatio + 0.04));
        grad.addColorStop(0, '#0f172a');
        grad.addColorStop(stop1, '#1e293b');
        grad.addColorStop(stop2, '#ef4444');
        grad.addColorStop(stop3, baseColor);
        grad.addColorStop(1, baseColor);
        fillStyle = grad;
      }

      ctx.save();
      if(isHovered){
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 18;
      }
      for(const ring of rings){
        if(ring.length < 3) continue;

        ctx.beginPath();
        const p0 = geoToScreen(ring[0][0], ring[0][1]);
        ctx.moveTo(p0.x, p0.y);
        for(let i = 1; i < ring.length; i++){
          const pt = geoToScreen(ring[i][0], ring[i][1]);
          ctx.lineTo(pt.x, pt.y);
        }
        ctx.closePath();

        if(isHovered){
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = 0.85;
          ctx.fill();
          ctx.fillStyle = fillStyle;
          ctx.globalAlpha = 0.9;
          ctx.fill();
          ctx.globalAlpha = 1.0;
        } else {
          ctx.fillStyle = fillStyle;
          ctx.fill();
        }

        // Viền ranh giới tỉnh sắc nét
        if(isHovered){
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = Math.max(2.2, 2.8 * Math.min(camera.zoom, 2.0));
        } else if(hpRatio < 0.5){
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
          ctx.lineWidth = Math.max(1.0, 1.4 * Math.min(camera.zoom, 1.8));
        } else {
          ctx.strokeStyle = 'rgba(10, 15, 30, 0.95)';
          ctx.lineWidth = Math.max(0.9, 1.3 * Math.min(camera.zoom, 1.8));
        }
        ctx.stroke();
      }
      ctx.restore();
    } catch(drawErr){
      console.error('Lỗi khi vẽ tỉnh:', p ? p.id : 'unknown', drawErr);
      try { ctx.restore(); } catch(_) {}
    }
  }

  // 3. VẼ ĐƯỜNG BIÊN GIỚI QUỐC GIA & VIỀN BỜ BIỂN VIỆT NAM (NEON GLOW)
  try {
    ctx.save();
    ctx.shadowColor = 'rgba(56, 189, 248, 0.4)';
    ctx.shadowBlur = 10 * camera.zoom;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = Math.max(1.0, 1.4 * Math.min(camera.zoom, 2.0));

    for(const p of provinces){
      const rings = VN_PROVINCE_POLYGONS[p.id];
      if(!rings) continue;
      for(const ring of rings){
        if(ring.length < 3) continue;
        ctx.beginPath();
        const p0 = geoToScreen(ring[0][0], ring[0][1]);
        ctx.moveTo(p0.x, p0.y);
        for(let i = 1; i < ring.length; i++){
          const pt = geoToScreen(ring[i][0], ring[i][1]);
          ctx.lineTo(pt.x, pt.y);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.restore();
  } catch(sec3Err) {
    console.error('Section 3 border render error:', sec3Err);
    try { ctx.restore(); } catch(_) {}
  }



  // 3.5. VẼ CÁC CHẤM BIỂU THỊ HOÀNG SA & TRƯỜNG SA (CỐ ĐỊNH TRÊN MAP, KHÔNG CÓ CHỮ)

  for(const dot of FIXED_ISLAND_DOTS){

    const pos = geoToScreen(dot.lon, dot.lat);

    const ownerProv = provinces.find(p => p.id === dot.provinceId) || { color: '#38bdf8' };

    const dotColor = ownerProv.color || '#38bdf8';

    const isHovered = (hoveredProv && hoveredProv.id === dot.provinceId);

    const r = Math.max(2.5, dot.r * Math.min(camera.zoom, 2.0));



    ctx.save();

    if(isHovered){

      ctx.shadowColor = '#38bdf8';

      ctx.shadowBlur = 12;

    }



    // Vòng phát sáng nhẹ bên ngoài

    ctx.beginPath();

    ctx.arc(pos.x, pos.y, r + 2.0, 0, Math.PI * 2);

    ctx.fillStyle = isHovered ? 'rgba(56, 189, 248, 0.45)' : 'rgba(56, 189, 248, 0.2)';

    ctx.fill();



    // Chấm tròn biểu thị đảo (cố định trên map theo tọa độ địa lý)

    ctx.beginPath();

    ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);

    ctx.fillStyle = isHovered ? '#ffffff' : dotColor;

    ctx.fill();

    ctx.strokeStyle = isHovered ? '#38bdf8' : 'rgba(255, 255, 255, 0.75)';

    ctx.lineWidth = 1.0;

    ctx.stroke();



    ctx.restore();

  }



  // 4. VẼ BIỂN SỐ XE 2D GỌN GÀNG & NHÃN QUÂN KHU (QK1..QK9)
  try {

  // QUY TẮC RÕ RÀNG VÀ CHÍNH XÁC:
  // 1. Thủ phủ độc lập của đế chế (getEmpireId(p) === p.id): hiển thị biển số xe đại diện đế chế.
  // 2. Mọi Quân khu đã hoàn thành (trong completedZones): LUÔN hiển thị nhãn Quân khu (QK1, QK2, QK3, QK4, QK5, QK7, QK9...)
  //    tại vị trí thủ phủ/trung tâm của Quân khu đó, cho phép người xem nhận biết rõ từng đại Quân khu trên toàn bản đồ.

  const renderedBadgeLocations = [];

  // A. VẼ NHÃN QUÂN KHU CHO TOÀN BỘ CÁC QUÂN KHU ĐÃ HOÀN THÀNH
  if(typeof completedZones !== "undefined" && completedZones.size > 0){
    completedZones.forEach(zoneKey => {
      const conf = MILITARY_ZONE_CONFIG[zoneKey];
      if(!conf) return;

      // Tìm tỉnh trung tâm / bộ tư lệnh để đặt nhãn
      let repProv = conf.hqId ? provinces.find(p => p.id === conf.hqId) : null;
      if(!repProv || !repProv.center){
        repProv = provinces.find(p => p.militaryZone === zoneKey && p.center);
      }
      if(!repProv || !repProv.center) return;

      const pos = geoToScreen(repProv.center[0], repProv.center[1]);
      if(pos.x < -30 || pos.x > canvasLogicalWidth + 30 || pos.y < -30 || pos.y > canvasLogicalHeight + 30) return;

      renderedBadgeLocations.push({ id: repProv.id, zone: zoneKey });

      const scaleFactor = Math.min(1.4, Math.max(0.85, 0.75 + camera.zoom * 0.25));
      const bw = 32 * scaleFactor;
      const bh = 18 * scaleFactor;
      const rad = 5 * scaleFactor;
      const bx = pos.x - bw / 2;
      const by = pos.y - bh / 2;

      ctx.save();
      ctx.shadowColor = conf.color || "#f59e0b";
      ctx.shadowBlur = 12;

      const bgGrad = ctx.createLinearGradient(bx, by, bx, by + bh);
      bgGrad.addColorStop(0, "rgba(15, 23, 42, 0.98)");
      bgGrad.addColorStop(1, "rgba(2, 6, 23, 0.99)");
      ctx.fillStyle = bgGrad;
      drawBadgeBox(ctx, bx, by, bw, bh, rad);
      ctx.fill();

      // Viền phát sáng rực rỡ theo màu đặc trưng Quân khu
      ctx.strokeStyle = conf.color || "#facc15";
      ctx.lineWidth = 2.0;
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.fillStyle = conf.color || "#fef08a";
      const fontSize = Math.round(11 * scaleFactor);
      ctx.font = "900 " + fontSize + "px \"Plus Jakarta Sans\", sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(conf.short, pos.x, pos.y + 0.5);
      ctx.restore();

      // VẼ ICON TƯỢNG TRƯNG CHO MÁY BAY VÀ TÀU CHIẾN CỦA QUÂN KHU
      // 1. Icon Máy bay chiến đấu (Không quân): Tất cả Quân khu hoàn thành đều có phi đội Không quân
      // 2. Icon Tàu chiến pháo hạm (Hải quân): Hiển thị nếu Quân khu có căn cứ ven biển
      const zoneProvs = provinces.filter(pr => pr.militaryZone === zoneKey);
      const zoneHasCoast = zoneProvs.some(pr => coastalProvinces && coastalProvinces.has(pr.id));

      const iconY = by - 12 * scaleFactor;
      const iconFontSize = Math.round(10 * scaleFactor);
      ctx.save();
      ctx.font = iconFontSize + "px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0, 0, 0, 0.9)";
      ctx.shadowBlur = 4;

      if(zoneHasCoast){
        // Hiển thị cả 2 icon: Máy bay + Tàu chiến
        ctx.fillText("✈️", pos.x - 9 * scaleFactor, iconY);
        ctx.fillText("⚓", pos.x + 9 * scaleFactor, iconY);
      } else {
        // Chỉ có Không quân (nội địa)
        ctx.fillText("✈️", pos.x, iconY);
      }
      ctx.restore();
    });
  }

  // B. VẼ BIỂN SỐ XE CHO CÁC THỦ PHỦ ĐẾ CHẾ (KHÔNG TRÙNG VỚI NHÃN QUÂN KHU ĐÃ VẼ)
  // Khi đã thống nhất toàn bản đồ, ẩn toàn bộ biển số còn sót lại.
  if(!isVictoryTriggered) for(const p of provinces){
    if(!p.center) continue;
    const pos = geoToScreen(p.center[0], p.center[1]);
    p._cx = pos.x;
    p._cy = pos.y;

    // Chỉ thủ phủ độc lập của đế chế mới được giữ biển số xe
    if(getEmpireId(p) !== p.id){
      continue;
    }

    // Nếu tỉnh này đã vẽ nhãn Quân khu hoàn thành ở trên thì bỏ qua tránh đè nhau
    if(renderedBadgeLocations.some(b => b.id === p.id)){
      continue;
    }

    if(pos.x < -30 || pos.x > canvasLogicalWidth + 30 || pos.y < -30 || pos.y > canvasLogicalHeight + 30) continue;

    const isHanoi = p.plate === "30";
    const isHCM = p.plate === "51";
    const isBig = isHanoi || isHCM;

    const scaleFactor = Math.min(1.4, Math.max(0.85, 0.75 + camera.zoom * 0.25));
    const bw = (isBig ? 24 : 20) * scaleFactor;
    const bh = (isBig ? 17 : 14) * scaleFactor;
    const rad = 4 * scaleFactor;
    const bx = pos.x - bw / 2;
    const by = pos.y - bh / 2;

    ctx.save();
    ctx.shadowColor = (isHanoi || isHCM) ? "#ff3838" : (p.color || "#38bdf8");
    ctx.shadowBlur = isBig ? 12 : 5;

    const bgGrad = ctx.createLinearGradient(bx, by, bx, by + bh);
    if(isHanoi || isHCM){
      bgGrad.addColorStop(0, "#991b1b");
      bgGrad.addColorStop(1, "#450a0a");
    } else {
      bgGrad.addColorStop(0, "rgba(15, 23, 42, 0.95)");
      bgGrad.addColorStop(1, "rgba(2, 6, 23, 0.98)");
    }
    ctx.fillStyle = bgGrad;
    drawBadgeBox(ctx, bx, by, bw, bh, rad);
    ctx.fill();

    ctx.strokeStyle = (isHanoi || isHCM) ? "#facc15" : "rgba(255,255,255,0.7)";
    ctx.lineWidth = isBig ? 1.8 : 1.2;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.fillStyle = (isHanoi || isHCM) ? "#fef08a" : "#ffffff";
    const fontSize = Math.round((isBig ? 11 : 9.5) * scaleFactor);
    ctx.font = "900 " + fontSize + "px \"Plus Jakarta Sans\", sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const displayText = (p.carriedPlate || p.plate);
    ctx.fillText(displayText, pos.x, pos.y + 0.5);
    ctx.restore();
  }


  } catch(sec4Err) {
    console.error('Section 4 plate render error:', sec4Err);
    try { ctx.restore(); } catch(_) {}
  }
  // 4.5. ĐƯỜNG KẾT NỐI HÀNH QUÂN TỪ TÂM TỈNH NGUỒN SANG TÂM TỈNH ĐÍCH

  for(const m of marchLines){

    if(!m.srcProv.center || !m.tgtProv.center) continue;

    const p1 = geoToScreen(m.srcProv.center[0], m.srcProv.center[1]);

    const p2 = geoToScreen(m.tgtProv.center[0], m.tgtProv.center[1]);



    ctx.save();

    ctx.strokeStyle = m.color;

    ctx.globalAlpha = m.alpha * 0.45; // Mờ nhẹ thanh lịch

    ctx.lineWidth = Math.max(1.0, 1.4 * Math.min(camera.zoom, 1.5));

    ctx.setLineDash([4, 5]);

    ctx.beginPath();

    ctx.moveTo(p1.x, p1.y);

    ctx.lineTo(p2.x, p2.y);

    ctx.stroke();



    // Điểm chỉ hướng nhẹ nhàng

    const midX = (p1.x + p2.x) / 2;

    const midY = (p1.y + p2.y) / 2;

    ctx.setLineDash([]);

    ctx.beginPath();

    ctx.arc(midX, midY, 2.2, 0, Math.PI * 2);

    ctx.fillStyle = m.color;

    ctx.fill();

    ctx.restore();

  }



  // 5. HIỆU ỨNG SÓNG CHẤN ĐỘNG & TIA SÁNG

  for(const e of effects){

    ctx.save();

    ctx.beginPath();

    ctx.arc(e.x, e.y, e.radius * camera.zoom, 0, Math.PI*2);

    ctx.strokeStyle = e.color;

    ctx.globalAlpha = Math.max(0, e.alpha * 0.6);

    ctx.lineWidth = 1.2;

    ctx.stroke();

    ctx.restore();

  }



  // 6. CÁC ĐƠN VỊ CHIẾN ĐẤU (LÍNH, KỴ BINH)
  try {
  const siegeSlots = new Map();

  for(const u of units){
    const prov = provinces.find(p=>p.id===u.provinceId) || provinces[0];
    const factionCol = provinceColor(prov);
    ctx.save();
    ctx.shadowColor = factionCol;
    ctx.shadowBlur = u.type === 'cavalry' ? 11 : 8;
    const uRadius = u.radius * Math.min(1.4, Math.max(0.7, camera.zoom * 0.8));

    if(u.isMarching){
      const r = Math.max(4.2, u.radius * Math.min(camera.zoom, 1.5));
      ctx.shadowColor = u.color || factionCol;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(u.x, u.y, r + 1.8, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.fill();
      ctx.beginPath();
      if(u.type === 'cavalry'){
        ctx.moveTo(u.x, u.y - r);
        ctx.lineTo(u.x + r * 0.92, u.y + r * 0.78);
        ctx.lineTo(u.x - r * 0.92, u.y + r * 0.78);
        ctx.closePath();
      } else {
        ctx.arc(u.x, u.y, r, 0, Math.PI * 2);
      }
      ctx.fillStyle = u.color || factionCol;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = '800 8.5px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.9)';
      ctx.shadowBlur = 3;
      ctx.fillText(Math.round(u.hp), u.x, u.y - r - 2.5);
      ctx.restore();
      continue;
    }

    if(u.isSieging){
      const siegeKey = u.provinceId || 'unknown';
      const siegeSlot = siegeSlots.get(siegeKey) || 0;
      siegeSlots.set(siegeKey, siegeSlot + 1);
      const siegeAngle = siegeSlot * 2.35;
      const siegeOffset = Math.min(16, 7 + siegeSlot * 2.5);
      const drawX = u.x + Math.cos(siegeAngle) * siegeOffset;
      const drawY = u.y + Math.sin(siegeAngle) * siegeOffset;
      const siegeRadius = Math.max(7, u.radius * Math.min(1.6, Math.max(0.9, camera.zoom)));
      const pulse = 0.65 + ((Math.sin(Date.now() / 180 + siegeSlot) + 1) * 0.18);

      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 14;
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(drawX, drawY, siegeRadius + 4, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(drawX, drawY - siegeRadius);
      ctx.lineTo(drawX + siegeRadius, drawY);
      ctx.lineTo(drawX, drawY + siegeRadius);
      ctx.lineTo(drawX - siegeRadius, drawY);
      ctx.closePath();
      ctx.fillStyle = u.color || factionCol;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.95)';
      ctx.shadowBlur = 4;
      ctx.fillText('⚔', drawX, drawY);
      ctx.fillStyle = '#fef08a';
      ctx.font = '800 8.5px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(Math.round(u.hp), drawX, drawY - siegeRadius - 5);
      ctx.restore();
      continue;
    }

    ctx.beginPath();
    if(u.type === 'cavalry'){
      ctx.moveTo(u.x, u.y - uRadius);
      ctx.lineTo(u.x + uRadius * 0.92, u.y + uRadius * 0.78);
      ctx.lineTo(u.x - uRadius * 0.92, u.y + uRadius * 0.78);
      ctx.closePath();
    } else {
      ctx.arc(u.x, u.y, uRadius, 0, Math.PI * 2);
    }
    const unitGrad = ctx.createRadialGradient(u.x - uRadius*0.3, u.y - uRadius*0.3, 1, u.x, u.y, uRadius);
    unitGrad.addColorStop(0, '#ffffff');
    unitGrad.addColorStop(u.type === 'cavalry' ? 0.6 : 0.7, factionCol);
    unitGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = unitGrad;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = u.type === 'cavalry' ? 1.8 : 1.5;
    ctx.stroke();
    ctx.restore();

    if(camera.zoom >= 1.6){
      const hpPct = Math.max(0, u.hp / (u.maxHp || 1));
      const hpBarW = Math.max(16, uRadius * 2.0);
      const hpBarH = 2.5;
      const hpBarX = u.x - hpBarW / 2;
      const hpBarY = u.y - uRadius - 5;
      ctx.fillStyle = 'rgba(15,23,42,0.8)';
      ctx.fillRect(hpBarX, hpBarY, hpBarW, hpBarH);
      ctx.fillStyle = hpPct > 0.5 ? '#10b981' : (hpPct > 0.25 ? '#f59e0b' : '#ef4444');
      ctx.fillRect(hpBarX, hpBarY, hpBarW * hpPct, hpBarH);
    }
  }

  } catch(sec6Err) {
    console.error('Section 6 units render error:', sec6Err);
    try { ctx.restore(); } catch(_) {}
  }
  // 6.5. VẼ MÁY BAY TIÊM KÍCH & VỆT KHÓI PHẢN LỰC BAY THEO QUỸ ĐẠO PARABOL
  for(const m of airMissions){
    // Vẽ vệt khói phản lực phía sau máy bay
    ctx.save();
    for(const pt of m.smokeTrail){
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(226, 232, 240, " + (pt.alpha * 0.45) + ")";
      ctx.fill();
    }
    ctx.restore();

    // Tính vị trí máy bay hiện tại trên màn hình
    const t = Math.min(1.0, m.progress);
    const oneMinusT = 1.0 - t;
    const curLon = oneMinusT * oneMinusT * m.startLon + 2 * oneMinusT * t * m.ctrlLon + t * t * m.targetLon;
    const curLat = oneMinusT * oneMinusT * m.startLat + 2 * oneMinusT * t * m.ctrlLat + t * t * m.targetLat;
    const curScr = geoToScreen(curLon, curLat);

    // Tính góc nghiêng hướng bay của máy bay (tangent vector)
    const nextT = Math.min(1.0, t + 0.02);
    const n1 = 1.0 - nextT;
    const nLon = n1 * n1 * m.startLon + 2 * n1 * nextT * m.ctrlLon + nextT * nextT * m.targetLon;
    const nLat = n1 * n1 * m.startLat + 2 * n1 * nextT * m.ctrlLat + nextT * nextT * m.targetLat;
    const nextScr = geoToScreen(nLon, nLat);
    const angle = Math.atan2(nextScr.y - curScr.y, nextScr.x - curScr.x);

    ctx.save();
    ctx.translate(curScr.x, curScr.y);
    ctx.rotate(angle);

    // Hào quang năng lượng máy bay
    ctx.shadowColor = m.color || "#38bdf8";
    ctx.shadowBlur = 14;

    // Vẽ thân máy bay chiến đấu phản lực
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 20px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("✈️", 0, 0);

    // Lửa phản lực đuôi
    ctx.beginPath();
    ctx.arc(-11, 0, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = "#f97316";
    ctx.fill();

    ctx.restore();

    // Nhãn Quân đoàn không quân trên đầu máy bay
    ctx.save();
    ctx.fillStyle = "#fef08a";
    ctx.font = "800 9px 'Plus Jakarta Sans', sans-serif";
    ctx.textAlign = "center";
    ctx.shadowColor = "rgba(0,0,0,0.95)";
    ctx.shadowBlur = 4;
    ctx.fillText("✈️ " + m.zoneName, curScr.x, curScr.y - 14);
    ctx.restore();
  }

  // 6.6. VẼ TÀU CHIẾN HẢI QUÂN LƯỚT SÓNG & ĐẠN PHÁO KÍCH BỜ BIỂN
  
  // VẼ SỐ SÁT THƯƠNG BAY LÊN TRÊN BẢN ĐỒ (-350 HP, -200 HP)
  for(const fd of floatingDamages){
    const pos = geoToScreen(fd.lon, fd.lat);
    ctx.save();
    ctx.globalAlpha = Math.max(0, fd.alpha);
    ctx.shadowColor = fd.color;
    ctx.shadowBlur = fd.isCritical ? 12 : 6;
    ctx.fillStyle = fd.color;
    const fontSize = fd.isCritical ? Math.round(15 * Math.min(1.5, Math.max(0.9, camera.zoom))) : Math.round(12 * camera.zoom);
    ctx.font = "900 " + fontSize + "px 'Plus Jakarta Sans', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(fd.text, pos.x, pos.y - 25 - fd.offsetY);
    ctx.restore();
  }

  for(const nav of navalMissions){
    // Tuyến tàu luôn bẻ về phía Đông, giữ toàn bộ hành trình ngoài khơi.
    const routeStart = geoToScreen(nav.startLon, nav.startLat);
    const routeCtrl = geoToScreen(nav.ctrlLon, nav.ctrlLat);
    const routeEnd = geoToScreen(nav.patrolLon, nav.patrolLat);
    const routeT = Math.min(1, Math.max(0.08, nav.progress || 0));
    ctx.save();
    ctx.strokeStyle = "rgba(59, 130, 246, 0.95)";
    ctx.lineWidth = Math.max(2.2, 2.8 * camera.zoom);
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -((Date.now() / 35) % 24);
    ctx.beginPath();
    ctx.moveTo(routeStart.x, routeStart.y);
    for(let routeI = 1; routeI <= 28; routeI++) {
      const routeU = routeT * routeI / 28;
      const routeM = 1 - routeU;
      ctx.lineTo(routeM * routeM * routeStart.x + 2 * routeM * routeU * routeCtrl.x + routeU * routeU * routeEnd.x, routeM * routeM * routeStart.y + 2 * routeM * routeU * routeCtrl.y + routeU * routeU * routeEnd.y);
    }
    ctx.stroke();
    ctx.restore();

    // Vẽ vệt sóng rẽ nước phía sau đuôi tàu
    ctx.save();
    for(const pt of nav.wakeTrail){
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(45, 212, 191, " + (pt.alpha * 0.4) + ")";
      ctx.fill();
    }
    ctx.restore();

    // Vị trí tàu chiến ngoài khơi biển Đông
    const shipScr = geoToScreen(nav.shipLon, nav.shipLat);

    ctx.save();
    ctx.translate(shipScr.x, shipScr.y);
    ctx.shadowColor = "#2dd4bf";
    ctx.shadowBlur = 15;

    // Biểu tượng thiết giáp hạm hải quân
    ctx.font = "bold 22px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("⚓", 0, 0);
    ctx.restore();

    // Nhãn hạm đội tàu chiến
    ctx.save();
    ctx.fillStyle = "#2dd4bf";
    ctx.font = "800 9px 'Plus Jakarta Sans', sans-serif";
    ctx.textAlign = "center";
    ctx.shadowColor = "rgba(0,0,0,0.95)";
    ctx.shadowBlur = 4;
    ctx.fillText("⚓ " + nav.zoneName, shipScr.x, shipScr.y - 16);
    ctx.restore();

    // Nếu đang pháo kích: Vẽ đạn pháo bay vòng cung từ tàu chiến vào bờ biển đất liền
    if(nav.state === "shelling"){
      const tgtScr = geoToScreen(nav.tgtProv.center[0], nav.tgtProv.center[1]);
      const st = nav.shellProgress;
      // Đường đạn bay vồng lên cao
      const shellX = (1 - st) * shipScr.x + st * tgtScr.x;
      const arcHeight = Math.sin(st * Math.PI) * 45;
      const shellY = (1 - st) * shipScr.y + st * tgtScr.y - arcHeight;

      // Tia sáng lửa đạn
      ctx.save();
      ctx.shadowColor = "#f59e0b";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(shellX, shellY, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = "#fbbf24";
      ctx.fill();

      // Đuôi lửa đạn pháo
      ctx.beginPath();
      ctx.moveTo(shellX, shellY);
      ctx.lineTo(shellX + 8, shellY + 4);
      ctx.strokeStyle = "rgba(239, 68, 68, 0.8)";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }
  }

    // 8. ANIMATION CHUYỂN ĐỘNG ĐẶC TRƯNG CỦA TỈNH CHIẾN THẮNG (VICTORY PULSE & GOLDEN AURA)

  if(isVictoryTriggered && victoryProvince && (!victoryFlagAnim || !victoryFlagAnim.active)){

    const vElapsed = (Date.now() - victoryAnimationStartTime) / 1000;

    const vPulse = (Math.sin(vElapsed * 4) + 1) / 2; // 0 -> 1

    const vWave = (vElapsed * 90) % 200; // sóng lan tỏa

    const vCol = victoryProvince.color || '#facc15';



    ctx.save();

    // Vòng sóng vàng lan tỏa từ trung tâm tỉnh chiến thắng

    if(victoryProvince.center){

      const pCenter = geoToScreen(victoryProvince.center[0], victoryProvince.center[1]);

      ctx.beginPath();

      ctx.arc(pCenter.x, pCenter.y, 40 + vWave * 1.5, 0, Math.PI * 2);

      ctx.strokeStyle = vCol;

      ctx.lineWidth = 3;

      ctx.globalAlpha = Math.max(0, 1 - (vWave / 200));

      ctx.stroke();



      // Vương miện hoàng gia vàng rực rỡ trên thủ phủ

      ctx.font = '28px serif';

      ctx.textAlign = 'center';

      ctx.textBaseline = 'middle';

      ctx.shadowColor = '#facc15';

      ctx.shadowBlur = 18;

      ctx.fillText('👑', pCenter.x, pCenter.y - 28 - (vPulse * 6));

    }



    // Viền ánh hào quang toàn màn hình cho tỉnh chiến thắng

    ctx.globalAlpha = 0.15 + vPulse * 0.15;

    ctx.strokeStyle = vCol;

    ctx.lineWidth = 8;

    ctx.strokeRect(4, 4, canvasLogicalWidth - 8, canvasLogicalHeight - 8);

    ctx.restore();

  }



  // ---- 5. HOẠT CẢNH CỜ ĐỎ SAO VÀNG KÉO TỪ BẮC XUỐNG NAM KHI THỐNG NHẤT BẢN ĐỒ (CHUẨN POSTER QUỐC GIA) ----
  if (victoryFlagAnim && victoryFlagAnim.active) {
    const elapsed = Date.now() - victoryFlagAnim.startTime;
    const progress = Math.min(1.0, elapsed / victoryFlagAnim.duration);
    victoryFlagAnim.progress = progress;

    const easeProg = 1 - Math.pow(1 - progress, 2.2);
    const northPt = geoToScreen(105.3, GEO_BOUNDS.maxLat);
    const southPt = geoToScreen(104.8, GEO_BOUNDS.minLat);
    const flagStartY = northPt.y - 12;
    const flagEndY = southPt.y + 24;
    const curtainY = flagStartY + (flagEndY - flagStartY) * easeProg;

    const mapCenterPt = geoToScreen(107.8, 16.05);
    const starCenterX = mapCenterPt.x;
    const starCenterY = mapCenterPt.y;

    // A. HÀO QUANG KIM QUANG TỎA TIA (SUNBURST RAYS) TỪ TÂM SAO RA KHẮP BIỂN ĐÔNG NHƯ POSTER
    if (progress > 0.35) {
      const rayAlpha = Math.min(0.85, (progress - 0.35) / 0.45);
      const rayCount = 32;
      const maxRayLen = Math.max(canvasLogicalWidth, canvasLogicalHeight) * 1.35;
      const rotAngle = elapsed * 0.00035;

      ctx.save();
      ctx.globalAlpha = rayAlpha;
      for (let i = 0; i < rayCount; i++) {
        if (i % 2 === 0) continue;
        const a1 = rotAngle + (i * 2 * Math.PI) / rayCount;
        const a2 = rotAngle + ((i + 0.72) * 2 * Math.PI) / rayCount;

        const rayGrad = ctx.createRadialGradient(starCenterX, starCenterY, 30, starCenterX, starCenterY, maxRayLen);
        rayGrad.addColorStop(0, 'rgba(255, 230, 80, 0.32)');
        rayGrad.addColorStop(0.35, 'rgba(250, 204, 21, 0.16)');
        rayGrad.addColorStop(0.75, 'rgba(245, 158, 11, 0.05)');
        rayGrad.addColorStop(1, 'rgba(218, 37, 29, 0)');

        ctx.fillStyle = rayGrad;
        ctx.beginPath();
        ctx.moveTo(starCenterX, starCenterY);
        ctx.arc(starCenterX, starCenterY, maxRayLen, a1, a2);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // B. ĐỔ BÓNG NỔI KHỐI 3D (3D EXTRUSION / RELIEF SHADOW) MÀU ĐỎ THẪM ĐẬM GÓC ĐÔNG NAM THEO POSTER
    ctx.save();
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, canvasLogicalWidth, curtainY + 5);
    ctx.clip();

    ctx.fillStyle = '#6b0000';
    buildVietnamPath(ctx, 3.5, 4.5);
    ctx.fill();
    ctx.fillStyle = '#8a0000';
    buildVietnamPath(ctx, 1.8, 2.2);
    ctx.fill();
    ctx.restore();

    // C. MẶT SƠN ĐỎ QUỐC KỲ & NGÔI SAO VÀNG NẰM TRỌN TRONG LÃNH THỔ VIỆT NAM (CHUẨN 100% POSTER MẪU)
    ctx.save();
    buildVietnamPath(ctx, 0, 0);
    ctx.clip(); // KHÓA VÙNG VẼ TRỌN VẸN TRONG LÃNH THỔ HÌNH CHỮ S & HẢI ĐẢO VIỆT NAM

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, canvasLogicalWidth, curtainY);
    ctx.clip();

    // 1. Nền đỏ thắm đồng nhất toàn cõi non sông
    const flagGrad = ctx.createLinearGradient(0, flagStartY, 0, flagEndY);
    flagGrad.addColorStop(0, "#c70000");
    flagGrad.addColorStop(0.25, "#da251d");
    flagGrad.addColorStop(0.65, "#da251d");
    flagGrad.addColorStop(1, "#c70000");
    ctx.fillStyle = flagGrad;
    ctx.fillRect(0, 0, canvasLogicalWidth, canvasLogicalHeight);

    // 2. NGÔI SAO VÀNG TRUNG TÂM NẰM TRỌN TRONG LÃNH THỔ MIỀN TRUNG THEO MẪU POSTER (KHÔNG CÓ ÁNH HÀO QUANG VÀNG XUNG QUANH)
    const starProgress = Math.max(0, Math.min(1.0, (curtainY - (starCenterY - 70)) / 140));
    if (starProgress > 0) {
      ctx.save();
      const starScale = Math.min(1.0, starProgress * 1.08);
      // Bán kính đủ rộng để các cánh của ngôi sao phủ trọn bề ngang dải Miền Trung
      const outerR = Math.min(88, Math.min(canvasLogicalWidth, canvasLogicalHeight) * 0.16) * starScale;
      const innerR = outerR * 0.382;

      // Vẽ hình ngôi sao vàng năm cánh thuần túy (Tuyệt đối không vẽ hào quang / blur xung quanh)
      const starFillGrad = ctx.createLinearGradient(starCenterX - outerR, starCenterY - outerR, starCenterX + outerR, starCenterY + outerR);
      starFillGrad.addColorStop(0, "#fff066");
      starFillGrad.addColorStop(0.45, "#ffde00");
      starFillGrad.addColorStop(1, "#f59e0b");
      ctx.fillStyle = starFillGrad;
      drawFivePointStar(ctx, starCenterX, starCenterY, 5, outerR, innerR);
      ctx.fill();

      // Viền vàng cam sắc nét cho ngôi sao
      ctx.strokeStyle = "#d97706";
      ctx.lineWidth = 2.0;
      ctx.stroke();
      ctx.restore();
    }

    // 3. NGÔI SAO VÀNG THỦ ĐÔ HÀ NỘI TRÊN NỀN CỜ ĐỎ
    const hanoiPt = geoToScreen(105.85, 21.03);
    const hanoiProgress = Math.max(0, Math.min(1.0, (curtainY - (hanoiPt.y - 20)) / 40));
    if (hanoiProgress > 0) {
      ctx.save();
      const hStarScale = Math.min(1.0, hanoiProgress);
      const hOuterR = 12 * hStarScale;
      const hInnerR = hOuterR * 0.382;

      ctx.shadowColor = "#facc15";
      ctx.shadowBlur = 12;
      ctx.fillStyle = "#ffde00";
      drawFivePointStar(ctx, hanoiPt.x, hanoiPt.y, 5, hOuterR, hInnerR);
      ctx.fill();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(hanoiPt.x, hanoiPt.y, hOuterR + 4, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255, 222, 0, 0.6)";
      ctx.lineWidth = 1.0;
      ctx.stroke();
      ctx.restore();
    }

    // 4. Làn sóng ánh kim kéo từ Bắc xuống Nam
    if (progress < 0.99) {
      const waveGlow = ctx.createLinearGradient(0, Math.max(0, curtainY - 26), 0, curtainY);
      waveGlow.addColorStop(0, "rgba(254, 240, 138, 0)");
      waveGlow.addColorStop(1, "rgba(254, 240, 138, 0.85)");
      ctx.fillStyle = waveGlow;
      ctx.fillRect(0, Math.max(0, curtainY - 26), canvasLogicalWidth, 26);

      ctx.strokeStyle = "#fffbeb";
      ctx.lineWidth = 3.5;
      ctx.shadowColor = "#facc15";
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(0, curtainY);
      ctx.lineTo(canvasLogicalWidth, curtainY);
      ctx.stroke();
    }

    ctx.restore(); // Kết thúc Clip curtainY
    ctx.restore(); // Kết thúc Clip buildVietnamPath

    // D. DÒNG CHỮ VINH DANH NON SÔNG THỐNG NHẤT (CÂN ĐỐI CHUẨN XÁC GIỮA MÀN HÌNH - KHÔNG BỊ LỆCH HAY TRÀN BẢN ĐỒ)
    if (progress > 0.55 && victoryFlagAnim.winner) {
      const textAlpha = Math.min(1.0, (progress - 0.55) / 0.3);
      ctx.save();
      ctx.globalAlpha = textAlpha;

      // Tọa độ canh giữa hoàn hảo theo trục ngang của khung nhìn canvas
      const bannerX = canvasLogicalWidth / 2;
      // Chiều cao y: đặt ngay dưới ngôi sao vàng, có giới hạn an toàn để không bị chìm xuống đáy màn hình
      let bannerY = starCenterY + 80;
      if (bannerY > canvasLogicalHeight - 110) {
        bannerY = canvasLogicalHeight - 110;
      }
      if (bannerY < starCenterY + 45) {
        bannerY = starCenterY + 45;
      }

      const bannerW = Math.min(canvasLogicalWidth * 0.92, 480);
      const bannerH = 74;

      // Khung nền ribbon sang trọng làm nổi bật thông báo chúc mừng
      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 2.0;
      ctx.shadowColor = "rgba(0, 0, 0, 0.75)";
      ctx.shadowBlur = 16;
      if (ctx.roundRect) {
        ctx.beginPath();
        ctx.roundRect(bannerX - bannerW / 2, bannerY - 14, bannerW, bannerH, 14);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillRect(bannerX - bannerW / 2, bannerY - 14, bannerW, bannerH);
        ctx.strokeRect(bannerX - bannerW / 2, bannerY - 14, bannerW, bannerH);
      }
      ctx.restore();

      // Chữ dòng 1: Khẩu hiệu thống nhất non sông
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = "rgba(0, 0, 0, 0.95)";
      ctx.shadowBlur = 8;
      ctx.font = "bold 13.5px sans-serif";
      ctx.fillText("★ NON SÔNG THU VỀ MỘT MỐI ★", bannerX, bannerY + 12);

      // Chữ dòng 2: Tên tỉnh thành vô địch với màu vàng rực rỡ
      ctx.font = "bold 23px sans-serif";
      ctx.fillStyle = "#fef08a";
      ctx.shadowColor = "#facc15";
      ctx.shadowBlur = 16;
      const winnerTitle = (victoryFlagAnim.winner.name || "").toUpperCase();
      ctx.fillText("🏆 " + winnerTitle + " VÔ ĐỊCH 🏆", bannerX, bannerY + 42);
      ctx.restore();
    }

    // G. VẼ TRUNG TÂM TỈNH CHIẾN THẮNG & VƯƠNG MIỆN CHIẾN THẮNG
    if (victoryProvince) {
      const vElapsed = (Date.now() - victoryAnimationStartTime) / 1000;
      const vPulse = (Math.sin(vElapsed * 4) + 1) / 2;
      const vCol = victoryProvince.color || "#facc15";

      ctx.save();
      if (victoryProvince.center) {
        const pCenter = geoToScreen(victoryProvince.center[0], victoryProvince.center[1]);

        // Điểm đánh dấu trung tâm tỉnh chiến thắng tinh tế
        ctx.beginPath();
        ctx.arc(pCenter.x, pCenter.y, 6.5, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 2.0;
        ctx.stroke();

        // Vương miện hoàng gia vàng rực rỡ trên thủ phủ tỉnh chiến thắng
        ctx.font = '30px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 20;
        ctx.fillText('👑', pCenter.x, pCenter.y - 32 - (vPulse * 6));
      }

      // Viền ánh hào quang màn hình cho tỉnh chiến thắng
      ctx.globalAlpha = 0.2 + vPulse * 0.2;
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, canvasLogicalWidth - 8, canvasLogicalHeight - 8);
      ctx.restore();
    }

    // Mở popup sớm 2 giây trước khi dải cờ chạy hết xuống phía Nam.
    const modalProgress = Math.max(0, (victoryFlagAnim.duration - victoryFlagAnim.modalLeadTime) / victoryFlagAnim.duration);
    if (progress >= modalProgress) {
      openVictoryModal();
    }
    if (progress >= 1.0) {
      victoryFlagAnim.completed = true;
    }
  }

}

// VÒNG LẶP RENDER CHUẨN ĐỘC LẬP - ĐẢM BẢO 60 FPS MƯỢT MÀ
let isGameLoopRunning = true;
let lastGameLoopTime = null;
function mainGameLoop(timestamp){
  if(isGameLoopRunning){
    try {
      const currentTime = Number.isFinite(timestamp) ? timestamp : performance.now();
      const elapsedSeconds = lastGameLoopTime === null ? (1 / 60) : (currentTime - lastGameLoopTime) / 1000;
      lastGameLoopTime = currentTime;
      // Avoid a background-tab resume from completing a mission in one frame.
      update(Math.min(0.1, Math.max(0, elapsedSeconds)));
    } catch(uErr) {
      console.error('[GAME LOOP] Update error:', uErr);
    }
    try {
      draw();
    } catch(dErr) {
      console.error('[GAME LOOP] Draw error:', dErr);
    }
    requestAnimationFrame(mainGameLoop);
  }
}
requestAnimationFrame(mainGameLoop);







/* ------------------------------------------------------------------ */

/*                         UI – Gửi hành động                         */

/* ------------------------------------------------------------------ */



/* ------------------------------------------------------------------ */



/* ------------------------------------------------------------------ */



/* ------------------------------------------------------------------ */



/* ------------------------------------------------------------------ */

/*          TÍNH NĂNG CHIẾN THUẬT RISK & COMMAND CENTER MỚI            */

/* ------------------------------------------------------------------ */



// Hàm lấy ID của Chủ quyền thực sự (Đế chế đang cai quản)

function getEmpireId(prov){

  if(!prov) return null;

  // Truy vết gốc rễ đến tận cùng để không bao giờ bị lồng trung gian (A -> B -> C => C)

  let cur = prov;

  let visited = new Set();

  while(cur && cur.ownerId && cur.ownerId !== cur.id && !visited.has(cur.id)){

    visited.add(cur.id);

    const parent = provinces.find(p => p.id === cur.ownerId);

    if(!parent) break;

    cur = parent;

  }

  return cur ? cur.id : prov.id;

}



function getEmpireMaster(prov){

  const empireId = getEmpireId(prov);

  return provinces.find(p => p.id === empireId) || prov;

}



// Lấy danh sách tất cả các tỉnh thuộc cùng 1 đế chế

function getEmpireProvinces(empireId){

  return provinces.filter(p => getEmpireId(p) === empireId);

}



// Hàm cập nhật nhãn Dropdown khi có biến động lãnh thổ

function updateProvinceDropdownLabels(){

  const src = document.getElementById('select-source-prov');

  if(!src) return;

  const currentVal = src.value;

  src.innerHTML = '';



  provinces.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.id;
    const isUnder = (p.ownerId && p.ownerId !== p.id);
    const plateShow = p.carriedPlate || p.plate;
    const relocatedDisplayName = getProvinceDisplayName(p);
    let label = relocatedDisplayName !== p.name ? relocatedDisplayName : (p.name + ' (' + plateShow + ')');
    if(isUnder){
      label += ' [Dưới trướng ' + (p.ownerName || p.name) + ']';
    } else {
      // Relocated capitals already include their identity in the main label.
    }
    if(p.militaryZone && p.militaryZone !== 'btl_thu_do'){
      const num = p.militaryZone.replace('qk', '');
      label += ' [QK' + num + ']';
    } else {
      label += ' [THỦ ĐÔ]';
    }
    opt.textContent = label;
    src.appendChild(opt);
  });



  if(currentVal && provinces.some(p => p.id === currentVal)){

    src.value = currentVal;

  } else {

    src.value = 'ha_noi';

  }

}



// 1. Khởi tạo danh sách tỉnh vào Dropdown

function initProvinceDropdowns(){

  updateProvinceDropdownLabels();

  updateTargetDropdown();

}



// 2. CẬP NHẬT MỤC TIÊU TẤN CÔNG: 

// - CHỈ CHO PHÉP TẤN CÔNG TỈNH GIÁP ĐƯỜNG BIÊN VỚI TOÀN BỘ LÃNH THỔ CỦA ĐẾ CHẾ

// - TUYỆT ĐỐI KHÔNG TỰ ĐÁNH ĐỒNG MINH / TỈNH CÙNG THUỘC MỘT PHE

function updateTargetDropdown(){

  updateStrikeButtonsVisibility();

  const src = document.getElementById('select-source-prov');
  const tgt = document.getElementById('select-target-prov');
  if(!src || !tgt) return;

  const srcVal = src.value;

  if(!tgt) return;

  tgt.innerHTML = '';

  

  const currentSrc = provinces.find(p => p.id === srcVal);

  if(!currentSrc) return;



  const empireId = getEmpireId(currentSrc);

  const myEmpireProvs = getEmpireProvinces(empireId);



  // Tập hợp tất cả các tỉnh tiếp giáp biên giới với bất kỳ tỉnh nào thuộc đế chế

  const validNeighborSet = new Set();

  myEmpireProvs.forEach(p => {

    const neighbors = VN_ADJACENCY[p.id] || [];

    neighbors.forEach(nid => {

      const neighborProv = provinces.find(pr => pr.id === nid);

      if(neighborProv && getEmpireId(neighborProv) !== empireId && areProvincesAdjacent(p, neighborProv)){

        validNeighborSet.add(nid);

      }

    });

  });



  const validNeighbors = Array.from(validNeighborSet);



  if(validNeighbors.length === 0){

    const opt = document.createElement('option');

    opt.value = '';

    opt.textContent = '👑 ĐÃ THỐNG NHẤT TOÀN DIỆN!';

    tgt.appendChild(opt);

    return;

  }



  validNeighbors.forEach(nid => {

    const p = provinces.find(pr => pr.id === nid);

    if(p){

      const opt = document.createElement('option');

      opt.value = p.id;

      const ownerLabel = (p.ownerId && p.ownerId !== p.id) ? ' (' + p.ownerName + ')' : '';

      opt.textContent = '⚔️ ' + p.name + ' [' + p.plate + ']' + ownerLabel;

      tgt.appendChild(opt);

    }

  });

}



// 3. Gửi lệnh công phá biên giới (Frontline Attack)

function sendFrontlineAttack(){
  if(isMatchPaused){ addWarLog('⏸️ Trận đấu đang tạm dừng; chưa tiếp nhận lệnh điều quân.', 'log-info'); return; }
  if(window.isPreparationPhase === true || battlePhase === 'preparation'){ addWarLog('⏳ Đang trong 1 phút 30 giây chuẩn bị! Chưa được xuất quân tấn công!','log-info'); return; }

  const srcId = document.getElementById('select-source-prov').value;

  const tgtId = document.getElementById('select-target-prov').value;

  const user = document.getElementById('sim-user').value || 'Đại Tướng';

  

  const src = provinces.find(p => p.id === srcId);

  const tgt = provinces.find(p => p.id === tgtId);

  if(!src || !tgt) return;



  const empireId = getEmpireId(src);



  // Kiểm tra không được đánh quân phe mình

  if(getEmpireId(tgt) === empireId){

    alert('🚫 KHÔNG THỂ TẤN CÔNG!\n\nTỉnh ' + tgt.name + ' đã thuộc quyền kiểm soát của phe bạn!');

    return;

  }



  // Kiểm tra tính giáp ranh với toàn bộ đế chế

  const frontlineRoute = getFrontlineRoute(src, tgt);
  const launchingFromProv = frontlineRoute.launchSource;

  if(!launchingFromProv){

    alert('🚫 VI PHẠM ĐƯỜNG BIÊN!\n\nTỉnh ' + tgt.name + ' không giáp ranh với bất kỳ tỉnh nào thuộc quyền kiểm soát của bạn.\nTheo luật RISK, bạn chỉ được đánh các tỉnh kề cận đường biên giới!');

    return;

  }



  addWarLog('⚔️ [' + src.name + '] mở chiến dịch tiến công khu vực giáp ranh [' + tgt.name + ']!', 'log-atk');



  // Mang danh nghĩa tỉnh đã chiếm mình

  const rulingEmpireName = src.ownerName || src.name;

  const marchUserName = (src.ownerName && src.ownerName !== src.name) 

    ? '[' + rulingEmpireName + ' - Binh đoàn ' + src.name + '] ' + user

    : '[' + rulingEmpireName + '] ' + user;



  fetch('/api/action', {

    method: 'POST',

    headers: { 'Content-Type': 'application/json' },

    body: JSON.stringify({

      user: marchUserName,

      provinceId: tgt.id,

      sourceProvinceId: launchingFromProv.id,

      type: 'gift',

      giftValue: 20,
      resolvedLaunchProvinceId: launchingFromProv.id,
      resolvedEmpireId: empireId,

      comment: '⚔️ [' + rulingEmpireName + '] xuất quân công phá ' + tgt.name + '!'

    })

  }).catch(()=>{});

}



// 4. Nhật ký chiến sự (War Feed)

// Nhat ky chien su toan tran
const matchWarHistory = [];
const MAX_CLIENT_WAR_HISTORY = 80;

const CLIENT_LOG_PRESENTATION = {
  ATTACK: '\u2694\uFE0F',
  GIFT: '\uD83C\uDF81',
  COMMENT_HP: '\uD83D\uDCAC',
  CONQUEST: '\uD83C\uDFF3\uFE0F',
  AI_SPEECH: '\uD83D\uDD0A',
  AIR_STRIKE: '\u2708\uFE0F',
  NAVY_STRIKE: '\u2693',
  SUPPORT: '\uD83D\uDEE1\uFE0F',
  ALERT: '\u26A0\uFE0F',
  INFO: '\uD83D\uDEF0\uFE0F'
};

function inferClientLogType(text, className, explicitType){
  const raw = String(text || '');
  const source = String(className || '').toLowerCase();
  if(explicitType) return String(explicitType).toUpperCase();
  if(/^\[COMMENT_HP\]/i.test(raw)) return 'COMMENT_HP';
  if(/^\[GIFT_/i.test(raw)) return 'GIFT';
  if(source.includes('ai-speech')) return 'AI_SPEECH';
  if(source.includes('conquer')) return 'CONQUEST';
  if(source.includes('air')) return 'AIR_STRIKE';
  if(source.includes('navy')) return 'NAVY_STRIKE';
  if(source.includes('atk') || /dieu quan|tien cong|tan cong|rate limit quan|\u0111i\u1EC1u qu\u00E2n|ti\u1EBFn c\u00F4ng|t\u1EA5n c\u00F4ng|qu\u00E2n h\u00E0nh qu\u00E2n/i.test(raw)) return 'ATTACK';
  if(source.includes('reinforce')) return 'SUPPORT';
  if(source.includes('alert')) return 'ALERT';
  if(/comment|plate|bien so/i.test(raw)) return 'COMMENT_HP';
  return 'INFO';
}

function inferClientLogStatus(text, explicitStatus){
  const requested = String(explicitStatus || '').toUpperCase();
  if(requested === 'FAIL' || requested === 'SUCCESS') return requested;
  return /\[FAIL\]|rejected|cannot|invalid|out of range|rate limit|b\u1ECB t\u1EEB ch\u1ED1i|kh\u00F4ng th\u1EC3|ngo\u00E0i ph\u1EA1m vi|kh\u00F4ng n\u1EB1m trong ph\u1EA1m vi|kh\u00F4ng c\u00F3 quy\u1EC1n|kh\u00F4ng h\u1EE3p l\u1EC7|ch\u01B0a \u0111\u01B0\u1EE3c/i.test(String(text || '')) ? 'FAIL' : 'SUCCESS';
}

function extractClientLogReason(text){
  const match = String(text || '').match(/(?:^|\s)reason=([^;|]+)/i);
  return match ? match[1].trim().replace(/[.]+$/, '') : '';
}

function inferClientFailAt(text){
  const raw = String(text || '');
  if(/rate limit|spawn|qu\u00E2n h\u00E0nh qu\u00E2n/i.test(raw)) return 'spawn';
  if(/timeout/i.test(raw)) return 'timeout';
  if(/chu\u1EA9n b\u1ECB|ch\u01B0a \u0111\u01B0\u1EE3c|ch\u01B0a b\u1EAFt \u0111\u1EA7u|\u0111\u00E3 k\u1EBFt th\u00FAc/i.test(raw)) return 'phase';
  if(/gi\u00E1p ranh|ph\u1EA1m vi|out of range|validation/i.test(raw)) return 'validation';
  if(/tts|audio|playback/i.test(raw)) return 'tts_playback';
  return '';
}

function formatClientRealTime(timestamp){
  const parts = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: 'numeric',
    month: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(new Date(timestamp));
  const get = type => parts.find(part => part.type === type)?.value || '00';
  return get('hour') + ':' + get('minute') + ' ' + get('day') + '/' + get('month');
}

function formatClientBattleTime(timestamp){
  const startTime = Number(window.currentMatchStartTime);
  if(!Number.isFinite(startTime) || startTime <= 0) return '0p00';
  const seconds = Math.max(0, Math.floor((timestamp - startTime) / 1000));
  return Math.floor(seconds / 60) + 'p' + String(seconds % 60).padStart(2, '0');
}

function cleanClientLogText(text){
  return String(text || '')
    .replace(/^(?:\u2694\uFE0F|\uD83C\uDF81|\uD83D\uDCAC|\uD83C\uDFF3\uFE0F|\uD83D\uDEA9|\uD83D\uDD0A|\u2708\uFE0F|\u2693|\uD83D\uDEE1\uFE0F|\u26A0\uFE0F|\uD83D\uDEF0\uFE0F)\s*/u, '')
    .replace(/^\[(?:FAIL|SUCCESS)\]\s*/i, '')
    .trim();
}

function renderWarLogLine(text, className = '', eventType = '', status = '', reason = ''){
  const box = document.getElementById("war-log-stream");
  const timestamp = Date.now();
  const time = formatClientRealTime(timestamp);
  const resolvedType = inferClientLogType(text, className, eventType);
  const resolvedStatus = inferClientLogStatus(text, status);
  const icon = CLIENT_LOG_PRESENTATION[resolvedType] || CLIENT_LOG_PRESENTATION.INFO;
  const failureReason = reason || extractClientLogReason(text);
  const cleanText = cleanClientLogText(text);
  const failureAt = resolvedStatus === 'FAIL' ? inferClientFailAt(text) : '';
  const suffixParts = [];
  if(resolvedStatus === 'FAIL' && failureAt && !/\bfailAt=/i.test(cleanText)) suffixParts.push('failAt=' + failureAt);
  if(resolvedStatus === 'FAIL' && failureReason && !/\breason=/i.test(cleanText)) suffixParts.push('reason=' + failureReason);
  const suffix = suffixParts.length ? ' ' + suffixParts.join(' ') : '';
  const fullLog = '[' + time + ' | ' + formatClientBattleTime(timestamp) + '] ' + icon + ' [' + resolvedType + '] [' + resolvedStatus + ']' + suffix + ' ' + cleanText;

  matchWarHistory.push({ time, text: fullLog, className, eventType: resolvedType, status: resolvedStatus, timestamp });
  if(matchWarHistory.length > MAX_CLIENT_WAR_HISTORY) matchWarHistory.splice(0, matchWarHistory.length - MAX_CLIENT_WAR_HISTORY);

  if(!box) return;
  const div = document.createElement("div");
  div.className = "log-item " + className + " log-event-" + resolvedType.toLowerCase() + " log-status-" + resolvedStatus.toLowerCase();
  div.textContent = fullLog;
  box.prepend(div);
  if(box.children.length > 80) box.removeChild(box.lastChild);
}

function addWarLog(text, className = ""){
  const eventType = inferClientLogType(text, className);
  const status = inferClientLogStatus(text);
  const reason = extractClientLogReason(text);
  renderWarLogLine(text, className, eventType, status, reason);
  // Đồng bộ lên Server
  try {
    const time = formatClientRealTime(Date.now());
    fetch('/api/log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ matchId: window.currentMatchId || null, time, text, className, eventType, status, reason: reason || undefined })
    }).then(response => {
      if(!response.ok) throw new Error('HTTP ' + response.status);
      return response.json();
    }).catch(error => console.error('[MATCH_LOG] Không thể ghi log trận đấu:', error));
  } catch(e){}

}

function exportMatchLog(){
  if(matchWarHistory.length === 0){
    alert("Chưa có lịch sử giao tranh nào được ghi lại!");
    return;
  }
  const lines = matchWarHistory.map((l, i) => "#" + (i + 1) + ' ' + l.text).join("\n");
  const win = window.open("", "_blank", "width=650,height=600");
  if(win){
    const pre = win.document.createElement('pre');
    pre.style.cssText = 'background:#0f172a;color:#38bdf8;padding:16px;font-family:monospace;white-space:pre-wrap;';
    pre.textContent = lines;
    win.document.body.appendChild(pre);
    win.document.title = "NHẬT KÝ CHIẾN ĐẤU TOÀN TRẬN";
  } else {
    alert(lines.slice(-1000));
  }
}

function updateLeaderboard(){
  if(typeof isMatchPaused !== 'undefined' && isMatchPaused) return;

  const mapRear5Body = document.getElementById('map-rear5-body');
  if(mapRear5Body){
    const rearTitle = document.querySelector('.map-rear5-title span');
    if(rearTitle) rearTitle.textContent = '🛡️ TOP 5 HẬU PHƯƠNG';
    const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[char]));
    const rearTop5 = Object.values(rearSupport)
      .filter(item => item && Number(item.hp) > 0)
      .sort((a, b) => (Number(b.hp) || 0) - (Number(a.hp) || 0))
      .slice(0, 5);

    const rows = rearTop5.map(item => {
        const viewer = escapeHtml(item.viewer || 'Khán giả');
        const provinceName = escapeHtml(item.provinceName || '--');
        const plate = escapeHtml(item.plate || '--');
        const initial = escapeHtml(String(item.viewer || 'K').trim().slice(0, 1).toUpperCase() || 'K');
        const avatarUrl = String(item.avatar || '').trim();
        const hasSafeAvatar = /^(https?:\/\/|data:image\/|\/)/i.test(avatarUrl);
        const avatar = hasSafeAvatar
          ? '<img class="map-rear5-avatar" src="' + escapeHtml(avatarUrl) + '" alt="">'
          : '<span class="map-rear5-avatar">' + initial + '</span>';

        return '<div class="map-rear5-row" title="' + viewer + ' · ' + provinceName + ' · +' + Math.round(Number(item.hp) || 0) + ' HP">' +
          '<span>' + avatar + '</span>' +
          '<span class="map-rear5-main"><span class="map-rear5-province">' + provinceName + ' <span class="map-rear5-plate">(' + plate + ')</span></span></span>' +
          '<span class="map-rear5-hp">+' + Math.round(Number(item.hp) || 0) + ' HP</span>' +
        '</div>';
      });
    while(rows.length < 5){
      rows.push('<div class="map-rear5-row map-rear5-placeholder"><span class="map-rear5-avatar">·</span><span class="map-rear5-main"><span class="map-rear5-province">Chờ đóng góp <span class="map-rear5-plate">(—)</span></span></span><span class="map-rear5-hp">--</span></div>');
    }
    mapRear5Body.innerHTML = rows.join('');
  }

  const tbody = document.getElementById('top-provinces-body');

  if(!tbody) return;

  const mapTop5Body = document.getElementById('map-top5-body');
  const matchStarted = typeof matchHasStarted !== 'undefined' && matchHasStarted === true;
  const compareEmpireRanks = (a, b) => {
    const countDiff = (Number(b.count) || 0) - (Number(a.count) || 0);
    if(countDiff) return countDiff;
    const hpDiff = (Number(b.totalHp) || 0) - (Number(a.totalHp) || 0);
    if(hpDiff) return hpDiff;
    const nameDiff = String(a.name || '').localeCompare(String(b.name || ''), 'vi');
    if(nameDiff) return nameDiff;
    return String(a.id || '').localeCompare(String(b.id || ''));
  };

  // Before the first action, keep the capitals first and randomize the remaining three once.
  if(!matchStarted && (!Array.isArray(window._preMatchTop5Ids) || window._preMatchTop5Ids.length !== 5)){
    const fixedIds = ['ha_noi', 'tp_hcm'];
    const randomPool = provinces.filter(p => !fixedIds.includes(p.id));
    for(let i = randomPool.length - 1; i > 0; i--){
      const j = Math.floor(Math.random() * (i + 1));
      [randomPool[i], randomPool[j]] = [randomPool[j], randomPool[i]];
    }
    window._preMatchTop5Ids = fixedIds.concat(randomPool.slice(0, 3).map(p => p.id));
  }

  const mapTop5 = matchStarted
    ? (() => {
        const grouped = new Map();
        provinces.forEach(p => {
          const empireId = getEmpireId(p);
          const master = provinces.find(pr => pr.id === empireId) || p;
          if(!grouped.has(empireId)){
            grouped.set(empireId, {
              id: empireId,
              name: master.carriedName || master.name,
              plate: master.carriedPlate || master.plate,
              totalHp: 0,
              count: 0
            });
          }
          const empire = grouped.get(empireId);
          empire.totalHp += Number.isFinite(p.hp) ? Math.max(0, p.hp) : 0;
          empire.count += 1;
        });
        return Array.from(grouped.values())
          .sort(compareEmpireRanks)
          .slice(0, 5);
      })()
    : (window._preMatchTop5Ids || []).map(id => provinces.find(p => p.id === id)).filter(Boolean).map(p => ({
        name: p.name,
        plate: p.plate,
        totalHp: Number.isFinite(p.hp) ? Math.max(0, p.hp) : 0,
        count: 1
      }));

  if(mapTop5Body){
    mapTop5Body.innerHTML = mapTop5.map((p, idx) => {
      const hp = Math.round(p.totalHp);
      return '<div class="map-top5-row" title="' + p.name + ' · ' + p.count + ' tỉnh · ' + hp + ' HP">' +
        '<span class="rank">#' + (idx + 1) + '</span>' +
        '<span class="province">' + p.name + '</span>' +
        '<span class="plate">' + p.plate + '</span>' +
        '<span class="territory">' + p.count + '</span>' +
        '<span class="hp">' + hp + ' HP</span>' +
      '</div>';
    }).join('');
  }



  // Gom nhóm thống kê theo từng Đế chế (Empire) qua getEmpireId

  const empires = {};



  provinces.forEach(p => {

    const empireId = getEmpireId(p);

    if(!empires[empireId]){

      const rootProv = provinces.find(pr => pr.id === empireId) || p;

      empires[empireId] = {

        id: empireId,

        name: rootProv.carriedName || rootProv.name,

        plate: rootProv.carriedPlate || rootProv.plate,

        color: rootProv.color,

        count: 0,

        totalHp: 0

      };

    }

    empires[empireId].count += 1;

    const curHpVal = Number.isFinite(p.hp) ? Math.max(0, p.hp) : 0;
    empires[empireId].totalHp += Math.round(curHpVal);

  });



  // Cập nhật số thế lực độc lập còn lại trên bản đồ

  const remainingActiveCount = Object.keys(empires).length;

  const remCountEl = document.getElementById('remaining-provinces-count');

  if(remCountEl){

    remCountEl.textContent = remainingActiveCount;

  }

  window._lastActiveCount = remainingActiveCount;

  // TỰ ĐỘNG KÍCH HOẠT ĐẠI THẮNG KHI CHỈ CÒN ĐÚNG 1 ĐẾ CHẾ THỐNG NHẤT BẢN ĐỒ!
  if(remainingActiveCount === 1 && !isVictoryTriggered && provinces.length >= 63){
    const winnerEid = Object.keys(empires)[0];
    const winnerRoot = provinces.find(p => p.id === winnerEid) || provinces[0];
    finishMatchWithWinner(winnerRoot, 'unification');
  }



  // CƠ CHẾ SUDDEN DEATH: KHI CHỈ CÒN ĐÚNG 2 THẾ LỰC TRANH BÁ

  const sdEl = document.getElementById('sudden-death-banner');

  if(remainingActiveCount === 2){

    if(!window._isSuddenDeathActive){

      window._isSuddenDeathActive = true;

      if(sdEl) sdEl.classList.add('active');

      addWarLog('🔥 TỬ CHIẾN SONG HÙNG KÍCH HOẠT! Tốc độ x2.4 và Sát thương chấm quân x2 (200 HP - 400 HP)!', 'log-alert');

      playSoundEffect('conquer');

    }

  } else {

    window._isSuddenDeathActive = false;

    if(sdEl) sdEl.classList.remove('active');

  }



  const sortedEmpires = Object.values(empires).sort(compareEmpireRanks).slice(0, 5);



  tbody.innerHTML = sortedEmpires.map((emp, idx) => {
    const root = provinces.find(p => p.id === emp.id);
    const badge = (root && root.militaryZone !== 'btl_thu_do')
                  ? ('<span class="qk-badge">QK' + (root && root.militaryZone ? root.militaryZone.replace('qk','') : '') + '</span>')
                  : '<span class="qk-badge qk-badge-hanoi">THỦ ĐÔ</span>';
    return '<tr><td class="rank-num">#' + (idx + 1) + '</td>' +
      '<td>' + badge + ' <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:' + emp.color + ';margin-right:6px;"></span><strong>' + emp.name + '</strong> (' + emp.plate + ')</td>' +
      '<td style="color:#38bdf8;font-family:sans-serif;font-weight:700;">' + emp.count + ' Tỉnh <span style="color:#facc15;font-size:11px;">(' + Math.round(emp.totalHp) + ' HP)</span></td></tr>';
  }).join('');



  // Giọng đọc AI bình luận cục diện (Đặc biệt kịch tính khi chỉ còn 2 tỉnh đấu sinh tử)
  // Tuyệt đối không đọc bình luận nếu trận đấu đã kết thúc/chiến thắng!
  if(isVictoryTriggered) return;
  if(window.isPreparationPhase === true || battlePhase === 'preparation') return;

  if(sortedEmpires.length > 0){

    const topLeader = sortedEmpires[0];

    const nowTime = Date.now();

    const activeTotal = remainingActiveCount;



    if(activeTotal === 2 && sortedEmpires.length >= 2){

      if(nowTime - lastDuelAnnounceTime > 16000 && nowTime - lastGeneralCommentTime > 5000){

        lastDuelAnnounceTime = nowTime;

        lastGeneralCommentTime = nowTime;

        const emp1 = sortedEmpires[0];

        const emp2 = sortedEmpires[1];

        const duelPhrases = [

          'Trận quyết chiến bắt đầu!',

          'Hai thế lực đối đầu!',

          'Cuộc chiến bước vào chung kết!',

          'Ai sẽ thống nhất Việt Nam?'

        ];

        speakText(duelPhrases[Math.floor(Math.random() * duelPhrases.length)]);

      }

    } else {

      if(topLeader.id !== lastLeaderId && topLeader.count >= 2){

        lastLeaderId = topLeader.id;

        lastLeaderAnnounceTime = nowTime;

        speakText(topLeader.name + ' đang dẫn đầu!');

      } else if(nowTime - lastLeaderAnnounceTime > 25000 && topLeader.count >= 3){

        lastLeaderAnnounceTime = nowTime;

        speakText('Cục diện đang nghiêng về ' + topLeader.name + '!');

      }

    }

  }

}

setInterval(updateLeaderboard, 1200);



// ==================================================================

// ĐỒNG HỒ ĐẾM NGƯỢC CHIẾN DỊCH 15 PHÚT (15:00 -> 00:00) & KẾT THÚC

// ==================================================================

let matchTimeRemaining = 10 * 60; // 10 phút = 600 giây

let matchTimerInterval = null;
let matchHasStarted = false;
let battlePhase = 'idle';
let prepSecondsRemaining = 90;
let prepCueTimer = null;
let lastPreparationSupportVoiceAt = 0;
window.isPreparationPhase = false;
let isMatchPaused = false;
let pauseStartedAt = 0;
let preparationEngagementDueAt = [];
let preparationEngagementRemaining = [];
window.isMatchPaused = false;

function updatePauseButton(){
  const button = document.getElementById('btnPauseMatch');
  if(!button) return;
  const canPause = matchHasStarted && battlePhase !== 'idle' && !isVictoryTriggered;
  button.disabled = !canPause;
  button.textContent = isMatchPaused ? '▶️ TIẾP TỤC' : '⏸️ TẠM DỪNG';
  button.classList.toggle('is-paused', isMatchPaused);
  button.setAttribute('aria-pressed', isMatchPaused ? 'true' : 'false');
  button.title = isMatchPaused ? 'Tiếp tục trận đấu từ đúng trạng thái hiện tại' : 'Tạm dừng trận đấu và giữ nguyên toàn bộ trạng thái';
}

// Reuse the reset slot for pause control so the compact simulator has one status action.
function movePauseButtonToResetSlot(){
  const pauseButton = document.getElementById('btnPauseMatch');
  const resetButton = document.getElementById('btnResetMatch');
  if(!pauseButton || !resetButton) return;

  pauseButton.remove();
  resetButton.removeAttribute('onclick');
  resetButton.id = 'btnPauseMatch';
  resetButton.className = 'btn-pause-match';
  resetButton.textContent = '⏸️ TẠM DỪNG';
  resetButton.disabled = true;
  resetButton.setAttribute('aria-pressed', 'false');
  resetButton.addEventListener('click', toggleMatchPause);
}

setTimeout(movePauseButtonToResetSlot, 0);

function pausePreparationEngagementVoices(){
  const now = Date.now();
  preparationEngagementRemaining = preparationEngagementDueAt.map((dueAt, index) => {
    if(dueAt === null || dueAt === undefined) return null;
    const timer = window.preparationEngagementTimers?.[index];
    if(timer) clearTimeout(timer);
    return Math.max(0, dueAt - now);
  });
  window.preparationEngagementTimers = [];
}

function resumePreparationEngagementVoices(){
  const remaining = preparationEngagementRemaining;
  preparationEngagementRemaining = [];
  remaining.forEach((delay, index) => {
    if(delay === null || delay === undefined) return;
    preparationEngagementDueAt[index] = Date.now() + delay;
    window.preparationEngagementTimers[index] = setTimeout(() => {
      window.preparationEngagementTimers[index] = null;
      preparationEngagementDueAt[index] = null;
      if(window.isPreparationPhase === true && battlePhase === 'preparation' && !isVictoryTriggered && !isMatchPaused){
        speakText([
          'Hãy comment tên tỉnh để củng cố 50 lực lượng.',
          'Comment biển số quê bạn để ủng hộ tỉnh.',
          'Ủng hộ tỉnh bạn bằng cách comment biển số hoặc tên tỉnh.'
        ][index], false);
      }
    }, Math.max(0, delay));
  });
}

function toggleMatchPause(){
  if(!matchHasStarted || battlePhase === 'idle' || isVictoryTriggered){
    updatePauseButton();
    return;
  }
  isMatchPaused = !isMatchPaused;
  window.isMatchPaused = isMatchPaused;
  if(isMatchPaused){
    pauseStartedAt = Date.now();
    pausePreparationEngagementVoices();
    if(battleBgmTimer){ clearInterval(battleBgmTimer); battleBgmTimer = null; }
    if(battleBgmAudio) battleBgmAudio.pause();
    if(globalVoiceAudio) globalVoiceAudio.pause();
    addWarLog('⏸️ Trận đấu đã tạm dừng. Toàn bộ HP, lãnh thổ, quân và bộ đếm được giữ nguyên.', 'log-info');
  } else {
    const pausedDuration = pauseStartedAt ? Date.now() - pauseStartedAt : 0;
    if(battleBgmStartedAt) battleBgmStartedAt += pausedDuration;
    pauseStartedAt = 0;
    resumePreparationEngagementVoices();
    if(isMusicPlaying && battleBgmAudio){
      battleBgmTimer = setInterval(updateBattleBgmTimer, 250);
      battleBgmAudio.play().catch(() => {});
    }
    if(globalVoiceAudio) globalVoiceAudio.play().catch(() => {});
    addWarLog('▶️ Trận đấu tiếp tục từ đúng trạng thái đã tạm dừng.', 'log-info');
    setTimeout(processSpeechQueue, 0);
  }
  updatePauseButton();
  persistMatchState(true);
}
window.toggleMatchPause = toggleMatchPause;

function startMatchTimer(){

  if(matchTimerInterval) clearInterval(matchTimerInterval);

  matchTimerInterval = setInterval(() => {

    if(isMatchPaused || isVictoryTriggered || !matchHasStarted || battlePhase !== 'battle') return;

    matchTimeRemaining--;

    if(matchTimeRemaining <= 0){

      matchTimeRemaining = 0;

      clearInterval(matchTimerInterval);

      onMatchTimeExpired();

    }

    updateMatchTimerDisplay();
    updatePhaseDisplay('⚔️ GIAI ĐOẠN: TỔNG TẤN CÔNG','phase-attack');
    updateStrikeButtonsVisibility();

  }, 1000);

}



function schedulePreparationEngagementVoices(remainingSeconds = 90){
  stopPreparationEngagementVoices();
  const phrases = [
    'Hãy comment tên tỉnh để củng cố 50 lực lượng.',
    'Comment biển số quê bạn để ủng hộ tỉnh.',
    'Ủng hộ tỉnh bạn bằng cách comment biển số hoặc tên tỉnh.'
  ];
  const elapsedSeconds = Math.max(0, 90 - Math.max(0, Number(remainingSeconds) || 0));
  const delays = [20, 45, 70]
    .map((delay, index) => ({ delay: delay - elapsedSeconds, index }))
    .filter(item => item.delay > 0);
  preparationEngagementDueAt = delays.map(item => Date.now() + item.delay * 1000);
  preparationEngagementRemaining = [];
  window.preparationEngagementTimers = delays.map((item, timerIndex) => setTimeout(() => {
    window.preparationEngagementTimers[timerIndex] = null;
    preparationEngagementDueAt[timerIndex] = null;
    if(window.isPreparationPhase === true && battlePhase === 'preparation' && !isVictoryTriggered && !isMatchPaused){
      speakText(phrases[item.index], false);
    }
  }, item.delay * 1000));
}
function stopPreparationEngagementVoices(){
  (window.preparationEngagementTimers || []).forEach(timer => clearTimeout(timer));
  window.preparationEngagementTimers = [];
  preparationEngagementDueAt = [];
  preparationEngagementRemaining = [];
}
function stopPreparationTimer(){ if(prepCueTimer){ clearInterval(prepCueTimer); prepCueTimer=null; } if(prepAutoSupportTimer){ clearInterval(prepAutoSupportTimer); prepAutoSupportTimer=null; } stopPreparationEngagementVoices(); }
function updateMatchTimerState(){ const badge=document.getElementById('match-timer-badge'); if(!badge) return; badge.classList.remove('state-idle','state-preparation','state-battle','state-paused'); const state=isMatchPaused?'state-paused':(!matchHasStarted?'state-idle':(battlePhase==='battle'?'state-battle':'state-preparation')); badge.classList.add(state); }
function updateMatchIdBadge(matchId, startTime){
  if(matchId){
    window.currentMatchId = matchId;
    if(startTime !== undefined && startTime !== null) window.currentMatchStartTime = Number(startTime) || 0;
  }
  const title = document.querySelector('#live .title');
  if(!title || !matchId) return;
  let badge = document.getElementById('match-id-badge');
  if(!badge){
    badge = document.createElement('span');
    badge.id = 'match-id-badge';
    badge.className = 'match-id-badge';
    const titleText = title.querySelector('.title-text');
    if(titleText) titleText.insertAdjacentElement('afterend', badge);
    else title.prepend(badge);
  }
  badge.textContent = 'TRẬN ' + matchId;
}
const MATCH_STATE_SCHEMA_VERSION = 1;
let matchStatePersistInFlight = false;
let matchStatePersistQueued = false;
let matchLifecycleRestorePromise = null;

function getDynamicProvinceState(province){
  const fields = [
    'ownerId', 'ownerName', 'hp', 'color', 'militaryZone', 'zoneUnifiedColor',
    'zoneBadgeLabel', 'carriedName', 'carriedPlate', 'isRelocatedCapital',
    'originCapitalName', 'originCapitalId', 'previousCapitalName',
    'conqueredColor', 'conqueredAt', 'lastConqueredTime', 'isEnclaveSafe'
  ];
  const state = { id: province.id };
  fields.forEach(field => {
    if(province[field] !== undefined) state[field] = province[field];
  });
  return state;
}

function getPersistedAirMission(mission){
  const copy = { ...mission };
  copy.srcProvId = mission.srcProv?.id || null;
  copy.tgtProvId = mission.tgtProv?.id || null;
  delete copy.srcProv;
  delete copy.tgtProv;
  if(Array.isArray(copy.smokeTrail)) copy.smokeTrail = copy.smokeTrail.slice(-30);
  return copy;
}

function getPersistedNavalMission(mission){
  const copy = { ...mission };
  copy.srcProvId = mission.srcProv?.id || null;
  copy.tgtProvId = mission.tgtProv?.id || null;
  delete copy.srcProv;
  delete copy.tgtProv;
  if(Array.isArray(copy.wakeTrail)) copy.wakeTrail = copy.wakeTrail.slice(-30);
  return copy;
}

function serializeMatchState(){
  return {
    schemaVersion: MATCH_STATE_SCHEMA_VERSION,
    savedAt: Date.now(),
    matchHasStarted: window._victoryTestMode ? false : matchHasStarted,
    battlePhase,
    matchTimeRemaining,
    prepSecondsRemaining,
    isMatchPaused,
    isVictoryTriggered: window._victoryTestMode ? false : isVictoryTriggered,
    victoryProvinceId: window._victoryTestMode ? null : (victoryProvince?.id || null),
    completedZones: Array.from(completedZones),
    provinces: provinces.map(getDynamicProvinceState),
    units: units.map(unit => ({ ...unit })),
    airMissions: airMissions.map(getPersistedAirMission),
    navalMissions: navalMissions.map(getPersistedNavalMission),
    effects: effects.slice(-120).map(effect => ({ ...effect })),
    floatingDamages: floatingDamages.slice(-80).map(damage => ({ ...damage })),
    marchLines: marchLines.map(line => ({
      srcProvId: line.srcProv?.id || null,
      tgtProvId: line.tgtProv?.id || null,
      color: line.color,
      alpha: line.alpha,
      created: line.created
    })),
    rearSupport: { ...rearSupport },
    userProvinceMap: Array.from(userProvinceMap.entries()),
    pendingGiftEvents: Array.from(pendingGiftEvents.entries()),
    processedGiftEvents: Array.from(processedGiftEvents),
    totalCoins,
    mvp: { ...mvp },
    combatUnitSequence,
    localGiftSequence,
    lastAirStrike,
    lastNavyStrike,
    strikeCooldowns: JSON.parse(JSON.stringify(strikeCooldowns)),
    autoRunning: Boolean(autoTimer || prepAutoSupportTimer),
    musicEnabled: Boolean(isMusicPlaying || battleBgmResumePending)
  };
}

function buildMatchStateRequest(){
  return {
    matchId: window.currentMatchId || null,
    state: serializeMatchState()
  };
}

function persistMatchState(force = false){
  if(window._victoryTestMode || !window.currentMatchId || !matchHasStarted) return Promise.resolve(false);
  if(!force && isMatchPaused && !isVictoryTriggered) return Promise.resolve(false);
  if(matchStatePersistInFlight){
    matchStatePersistQueued = true;
    return Promise.resolve(false);
  }
  matchStatePersistInFlight = true;
  return fetch('/api/match/state', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(buildMatchStateRequest())
  }).then(response => {
    if(!response.ok) throw new Error('HTTP ' + response.status);
    return response.json();
  }).catch(error => {
    console.warn('[MATCH_STATE] Không thể lưu snapshot:', error.message);
    return false;
  }).finally(() => {
    matchStatePersistInFlight = false;
    if(matchStatePersistQueued){
      matchStatePersistQueued = false;
      setTimeout(() => persistMatchState(), 50);
    }
  });
}

function persistMatchStateOnPageHide(){
  if(window._victoryTestMode || !window.currentMatchId || !matchHasStarted) return;
  const body = JSON.stringify(buildMatchStateRequest());
  try {
    if(navigator.sendBeacon){
      const queued = navigator.sendBeacon('/api/match/state', new Blob([body], { type: 'application/json' }));
      if(queued) return;
    }
  } catch(error) {
    console.warn('[MATCH_STATE] sendBeacon thất bại:', error.message);
  }
  fetch('/api/match/state', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: true
  }).catch(() => {});
}

function restoreWarLogLines(lines){
  if(!Array.isArray(lines)) return;
  const box = document.getElementById('war-log-stream');
  matchWarHistory.length = 0;
  if(box) box.replaceChildren();
  lines.slice(-MAX_CLIENT_WAR_HISTORY).forEach(line => {
    const text = String(line || '');
    if(!text) return;
    const type = text.match(/eventType=([^\s|]+)/i)?.[1] || '';
    const status = text.match(/status=(SUCCESS|FAIL)/i)?.[1] || '';
    const item = { time: '', text, className: '', eventType: type, status, timestamp: Date.now() };
    matchWarHistory.push(item);
    if(box){
      const row = document.createElement('div');
      row.className = 'log-item ' + (status === 'FAIL' ? 'log-info' : '');
      row.textContent = text;
      box.appendChild(row);
    }
  });
  if(box) box.scrollTop = box.scrollHeight;
}

function loadMatchLogs(matchId){
  if(!matchId) return Promise.resolve(false);
  return fetch('/api/match/' + encodeURIComponent(matchId) + '/logs')
    .then(response => response.ok ? response.json() : null)
    .then(data => {
      if(data?.lines) restoreWarLogLines(data.lines);
      return data;
    })
    .catch(() => null);
}

function restoreMatchSnapshot(snapshot, serverStatus, serverUpdatedAt){
  if(!snapshot || typeof snapshot !== 'object') return;
  const shouldResumeAuto = snapshot.autoRunning === true;
  const hasMusicState = Object.prototype.hasOwnProperty.call(snapshot, 'musicEnabled');
  const shouldResumeMusic = snapshot.musicEnabled === true || (!hasMusicState && shouldResumeAuto);
  const byId = new Map(provinces.map(province => [province.id, province]));
  (snapshot.provinces || []).forEach(saved => {
    const province = byId.get(saved?.id);
    if(!province) return;
    const fields = [
      'ownerId', 'ownerName', 'hp', 'color', 'militaryZone', 'zoneUnifiedColor',
      'zoneBadgeLabel', 'carriedName', 'carriedPlate', 'isRelocatedCapital',
      'originCapitalName', 'originCapitalId', 'previousCapitalName',
      'conqueredColor', 'conqueredAt', 'lastConqueredTime', 'isEnclaveSafe'
    ];
    fields.forEach(field => {
      if(Object.prototype.hasOwnProperty.call(saved, field)) province[field] = saved[field];
      else if(['zoneUnifiedColor', 'zoneBadgeLabel', 'carriedName', 'carriedPlate', 'originCapitalName', 'originCapitalId', 'previousCapitalName', 'conqueredColor'].includes(field)) delete province[field];
    });
  });

  units.length = 0;
  (snapshot.units || []).forEach(saved => {
    if(!saved || typeof saved !== 'object') return;
    const unit = { ...saved };
    const province = byId.get(unit.provinceId);
    const point = province?.center || [unit.lon, unit.lat];
    if(Number.isFinite(point?.[0]) && Number.isFinite(point?.[1])){
      const screen = geoToScreen(point[0], point[1]);
      unit.x = Number.isFinite(unit.x) ? unit.x : screen.x;
      unit.y = Number.isFinite(unit.y) ? unit.y : screen.y;
    }
    units.push(unit);
  });

  airMissions.length = 0;
  (snapshot.airMissions || []).forEach(saved => {
    const mission = { ...saved };
    mission.srcProv = byId.get(saved.srcProvId) || null;
    mission.tgtProv = byId.get(saved.tgtProvId) || null;
    if(mission.tgtProv) airMissions.push(mission);
  });
  navalMissions.length = 0;
  (snapshot.navalMissions || []).forEach(saved => {
    const mission = { ...saved };
    mission.srcProv = byId.get(saved.srcProvId) || mission.tgtProv || null;
    mission.tgtProv = byId.get(saved.tgtProvId) || null;
    if(mission.tgtProv) navalMissions.push(mission);
  });
  effects.length = 0;
  (snapshot.effects || []).forEach(effect => effects.push({ ...effect }));
  floatingDamages.length = 0;
  (snapshot.floatingDamages || []).forEach(damage => floatingDamages.push({ ...damage }));
  marchLines.length = 0;
  (snapshot.marchLines || []).forEach(saved => {
    const srcProv = byId.get(saved.srcProvId);
    const tgtProv = byId.get(saved.tgtProvId);
    if(srcProv && tgtProv) marchLines.push({ ...saved, srcProv, tgtProv });
  });

  rearSupport = snapshot.rearSupport && typeof snapshot.rearSupport === 'object' ? { ...snapshot.rearSupport } : {};
  userProvinceMap = new Map(Array.isArray(snapshot.userProvinceMap) ? snapshot.userProvinceMap : []);
  pendingGiftEvents = new Map(Array.isArray(snapshot.pendingGiftEvents) ? snapshot.pendingGiftEvents : []);
  processedGiftEvents = new Set(Array.isArray(snapshot.processedGiftEvents) ? snapshot.processedGiftEvents : []);
  totalCoins = Number(snapshot.totalCoins) || 0;
  mvp = snapshot.mvp && typeof snapshot.mvp === 'object' ? { ...snapshot.mvp } : { name: '', coins: 0 };
  combatUnitSequence = Number(snapshot.combatUnitSequence) || units.length;
  localGiftSequence = Number(snapshot.localGiftSequence) || 0;
  lastAirStrike = Number(snapshot.lastAirStrike) || 0;
  lastNavyStrike = Number(snapshot.lastNavyStrike) || 0;
  if(snapshot.strikeCooldowns && typeof snapshot.strikeCooldowns === 'object'){
    Object.keys(strikeCooldowns).forEach(baseId => {
      Object.keys(strikeCooldowns[baseId]).forEach(mode => {
        strikeCooldowns[baseId][mode] = Number(snapshot.strikeCooldowns?.[baseId]?.[mode]) || 0;
      });
    });
  }
  completedZones.clear();
  (snapshot.completedZones || []).forEach(zone => completedZones.add(zone));

  matchHasStarted = snapshot.matchHasStarted === true;
  battlePhase = snapshot.battlePhase || (matchHasStarted ? 'battle' : 'idle');
  window.isPreparationPhase = battlePhase === 'preparation';
  isMatchPaused = snapshot.isMatchPaused === true;
  window.isMatchPaused = isMatchPaused;
  pauseStartedAt = 0;
  matchTimeRemaining = Math.max(0, Number(snapshot.matchTimeRemaining) || 0);
  prepSecondsRemaining = Math.max(0, Number(snapshot.prepSecondsRemaining) || 0);

  const savedAt = Number(snapshot.savedAt || serverUpdatedAt) || Date.now();
  if(serverStatus === 'running' && matchHasStarted && !isMatchPaused){
    const elapsed = Math.max(0, Math.floor((Date.now() - savedAt) / 1000));
    matchTimeRemaining = Math.max(0, matchTimeRemaining - elapsed);
    if(battlePhase === 'preparation') prepSecondsRemaining = Math.max(0, prepSecondsRemaining - elapsed);
  }

  isVictoryTriggered = false;
  victoryProvince = null;
  battleBgmResumePending = shouldResumeMusic && matchHasStarted && !snapshot.isVictoryTriggered;
  updateMatchTimerDisplay();
  updatePhaseDisplay(battlePhase === 'battle' ? '⚔️ GIAI ĐOẠN: TỔNG TẤN CÔNG' : '🛡️ GIAI ĐOẠN: CHUẨN BỊ (1P30S)', battlePhase === 'battle' ? 'phase-attack' : 'phase-reinforce');
  updatePauseButton();
  updateLeaderboard();
  updateTargetDropdown();

  if(snapshot.isVictoryTriggered && snapshot.victoryProvinceId){
    const winner = byId.get(snapshot.victoryProvinceId);
    if(winner) setTimeout(() => triggerVictory(winner), 0);
  } else if(matchHasStarted && matchTimeRemaining <= 0){
    setTimeout(onMatchTimeExpired, 0);
  } else if(matchHasStarted && battlePhase === 'preparation'){
    stopPreparationTimer();
    schedulePreparationEngagementVoices(prepSecondsRemaining);
    runPreparationCountdown();
  } else if(matchHasStarted && battlePhase === 'battle'){
    stopPreparationTimer();
    startMatchTimer();
  }
  if(shouldResumeAuto && matchHasStarted && !isMatchPaused && !snapshot.isVictoryTriggered && matchTimeRemaining > 0){
    setTimeout(() => {
      toggleAuto({ restore: true });
      persistMatchState(true);
    }, 0);
  }
}

function loadCurrentMatchId(options = {}){
  const query = options.renewIfIdle ? '?renewIfIdle=1' : '';
  return fetch('/api/match/current' + query)
    .then(response => response.ok ? response.json() : Promise.reject(new Error('match id unavailable')))
    .then(data => {
      updateMatchIdBadge(data.matchId, data.startTime);
      if(data.status === 'pending'){
        if(options.resetPending) resetNewMatch(true, { skipServer: true, silent: true });
        return data;
      }
      if(data.state){
        restoreMatchSnapshot(data.state, data.status, data.updatedAt);
        matchLifecycleRestorePromise = loadMatchLogs(data.matchId);
      } else {
        matchHasStarted = data.started === true;
      }
      return data;
    })
    .catch(error => {
      console.warn('[MATCH] Không thể tải trạng thái trận:', error.message);
      return null;
    });
}

function startServerMatch(){
  const matchId = window.currentMatchId || '';
  return fetch('/api/match/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ matchId })
  })
    .then(response => response.ok ? response.json() : Promise.reject(new Error('match start failed')))
    .then(data => {
      updateMatchIdBadge(data.matchId, data.startTime);
      return data;
    });
}

window.syncCurrentMatchRoute = function(options = {}){
  return loadCurrentMatchId({ renewIfIdle: options.renewIfIdle === true, resetPending: options.resetPending !== false });
};

window.addEventListener('pagehide', persistMatchStateOnPageHide);
window.addEventListener('beforeunload', persistMatchStateOnPageHide);
document.addEventListener('visibilitychange', () => {
  if(document.visibilityState === 'hidden') persistMatchStateOnPageHide();
});
setInterval(() => {
  if(matchHasStarted && !isVictoryTriggered) persistMatchState();
}, 1500);

function updatePhaseDisplay(name,className){ const b=document.getElementById('current-phase-badge'); if(b){b.textContent=name;b.className='phase-badge '+className+(isMatchPaused?' phase-paused':'');} const t=document.getElementById('phase-countdown'); if(t){const total=(battlePhase==='preparation'||name.indexOf('CHUẨN BỊ')>=0)?Math.max(0,Number(prepSecondsRemaining)||0):Math.max(0,Number(matchTimeRemaining)||0);const minutes=Math.floor(total/60);const seconds=total%60;t.textContent=String(minutes).padStart(2,'0')+':'+String(seconds).padStart(2,'0');} updateMatchTimerState(); }
function transitionToBattlePhase(){
  if(battlePhase === 'battle') return;
  stopPreparationTimer();
  battlePhase = 'battle';
  window.isPreparationPhase = false;
  addWarLog('⚔️ Giai đoạn giao tranh bắt đầu.', 'log-alert');
  speakText('Hết 90 giây chuẩn bị! chuyển sang giai đoạn giao tranh!', true);
  updatePhaseDisplay('⚔️ GIAI ĐOẠN: TỔNG TẤN CÔNG', 'phase-attack');
  startMatchTimer();
  persistMatchState(true);
}

function runPreparationCountdown(){
  if(prepCueTimer) clearInterval(prepCueTimer);
  prepCueTimer = setInterval(() => {
    if(isMatchPaused) return;
    if(isVictoryTriggered){ stopPreparationTimer(); return; }
    prepSecondsRemaining = Math.max(0, prepSecondsRemaining - 1);
    matchTimeRemaining = Math.max(0, matchTimeRemaining - 1);
    updateMatchTimerDisplay();
    updatePhaseDisplay('🛡️ GIAI ĐOẠN: CHUẨN BỊ (1P30S)', 'phase-reinforce');
    if(prepSecondsRemaining === 10){
      addWarLog('⏳ Còn 10 giây chuyển sang giai đoạn giao tranh.', 'log-alert');
      speakText('Còn 10 giây chuyển sang giai đoạn giao tranh.', true);
    } else if(prepSecondsRemaining >= 1 && prepSecondsRemaining <= 5){
      speakText(String(prepSecondsRemaining), true);
    }
    if(prepSecondsRemaining <= 0) transitionToBattlePhase();
  }, 1000);
}

async function startBattlePreparation(){
  if(matchHasStarted) return true;
  stopPreparationTimer();
  try {
    const serverData = await startServerMatch();
    if(!serverData || serverData.status !== 'running') throw new Error('server did not open match');
  } catch(error) {
    addWarLog('[FAIL] Không thể bắt đầu trận. reason=server-start-failed.', 'log-info');
    console.warn('[MATCH] Không thể mở trận:', error.message);
    return false;
  }
  isMatchPaused = false;
  window.isMatchPaused = false;
  pauseStartedAt = 0;
  matchHasStarted = true;
  battlePhase = 'preparation';
  window.isPreparationPhase = true;
  prepSecondsRemaining = 90;
  matchTimeRemaining = 10 * 60;
  updateMatchTimerDisplay();
  updatePauseButton();
  addWarLog('🛡️ [AUTO-WAR] Giai đoạn chuẩn bị 1 phút 30 giây bắt đầu.', 'log-reinforce');
  speakText('Giai đoạn chuẩn bị 90 giây bắt đầu. Các tỉnh thành củng cố lực lượng.', true);
  schedulePreparationEngagementVoices();
  updatePhaseDisplay('🛡️ GIAI ĐOẠN: CHUẨN BỊ (1P30S)', 'phase-reinforce');
  runPreparationCountdown();
  persistMatchState(true);
  return true;
}

function updateMatchTimerDisplay(){

  const clockEl = document.getElementById('match-timer-clock');

  const badgeEl = document.getElementById('match-timer-badge');

  if(!clockEl) return;

  updateMatchTimerState();

  const mins = Math.floor(matchTimeRemaining / 60);

  const secs = matchTimeRemaining % 60;

  clockEl.textContent = (mins < 10 ? '0' + mins : mins) + ':' + (secs < 10 ? '0' + secs : secs);



  if(matchTimeRemaining <= 120 && badgeEl){

    badgeEl.classList.add('urgent');

  } else if(badgeEl){

    badgeEl.classList.remove('urgent');

  }

}



// Khi hết 15 phút: Tính điểm tổng lực và tuyên bố Đế chế thắng cuộc

function onMatchTimeExpired(){

  addWarLog('⏱️ HẾT GIỜ 10 PHÚT! Trọng tài chiến trường tổng kết điểm số tối cao...', 'log-alert');



  const empires = {};

  provinces.forEach(p => {

    const eid = getEmpireId(p);

    if(!empires[eid]){

      const rootProv = provinces.find(pr => pr.id === eid) || p;

      empires[eid] = { prov: rootProv, count: 0, totalHp: 0 };

    }

    empires[eid].count += 1;

    empires[eid].totalHp += (p.hp !== undefined ? p.hp : 1000);

  });



  const ranked = Object.values(empires).sort((a, b) => {

    const scoreA = a.totalHp;

    const scoreB = b.totalHp;

    return scoreB - scoreA;

  });



  if(ranked.length > 0){

    const winnerEmpire = ranked[0].prov;

    finishMatchWithWinner(winnerEmpire, 'highest-hp');

  }

}



// ==================================================================

// HÀM RESET VÁN ĐẤU MỚI (RESET 63 TỈNH VỀ TRẠNG THÁI GỐC)

// ==================================================================

function resetNewMatch(skipConfirm = false, options = {}){

  if(options === true) options = { skipServer: true, silent: true };
  if(!skipConfirm && !confirm('Bạn có chắc chắn muốn khởi tạo VÁN ĐẤU MỚI?\nToàn bộ bản đồ 63 tỉnh sẽ được khôi phục về trạng thái độc lập ban đầu (1000 HP).')) return;

  // Explicit reset creates a new pending identity; it does not create a log.
  const newMatchPromise = options.skipServer ? Promise.resolve(null) : fetch('/api/match/new', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }).then(response => response.ok ? response.json() : Promise.reject(new Error('new match failed')))
    .then(data => { updateMatchIdBadge(data.matchId, data.startTime); return data; })
    .catch(error => { console.warn('[MATCH] Không thể tạo mã trận mới:', error.message); return null; });


  isMatchPaused = false;
  window.isMatchPaused = false;
  pauseStartedAt = 0;

  // Dừng auto nếu đang chạy

  if(autoTimer){

    clearInterval(autoTimer);

    autoTimer = null;

    const btn = document.getElementById('autoBtn');

    if(btn){

      btn.innerText = '⚡ KÍCH HOẠT AUTO-WAR (MÔ PHỎNG 63 TỈNH)';

      btn.style.background = '#059669';

    }

  }



  // Khôi phục thuộc tính 63 tỉnh

  if(typeof INITIAL_PROVINCES !== 'undefined' && INITIAL_PROVINCES.length === 63){

    for(let i = 0; i < provinces.length; i++){

      const orig = INITIAL_PROVINCES[i];

      if(orig){

        provinces[i].ownerId = orig.id;
        delete provinces[i].zoneUnifiedColor;
        delete provinces[i].zoneBadgeLabel;

        provinces[i].ownerName = orig.name;

        provinces[i].color = orig.color;

        provinces[i].hp = orig.hp || ((orig.id === 'ha_noi' || orig.id === 'tp_hcm') ? 1500 : 1000);
        provinces[i].militaryZone = orig.militaryZone;

        provinces[i].isEnclaveSafe = false;

        delete provinces[i]._lastConqueredTime;

        clearRelocatedCapitalMetadata(provinces[i]);

      }

    }

  } else {

    provinces.forEach(p => {

      p.ownerId = p.id;

      p.ownerName = p.name;

      p.hp = 1000;

      p.isEnclaveSafe = false;

      delete p._lastConqueredTime;

      clearRelocatedCapitalMetadata(p);

    });

  }



  // Xóa sạch quân hành quân & hiệu ứng

  units.length = 0;

  airMissions.length = 0;
  navalMissions.length = 0;
  effects.length = 0;
  floatingDamages.length = 0;

  marchLines.length = 0;

  rearSupport = {};
  userProvinceMap = new Map();
  pendingGiftEvents = new Map();
  processedGiftEvents = new Set();
  localGiftSequence = 0;
  remoteConquestStateVersion = 0;
  conquestSyncMatchId = null;

  // Xóa hoàn toàn trạng thái hậu chiến trước khi vẽ lại khung bản đồ.
  isVictoryTriggered = false;
  victoryProvince = null;
  victoryAnimationStartTime = 0;
  victoryFlagAnim.active = false;
  victoryFlagAnim.startTime = 0;
  victoryFlagAnim.progress = 0;
  victoryFlagAnim.completed = false;
  victoryFlagAnim.modalShown = false;
  victoryFlagAnim.winner = null;
  window._playingVictorySpeech = false;
  window._victorySpeechFinished = false;
  window._onVictorySpeechComplete = null;
  if(typeof window.stopAllSpeech === 'function') window.stopAllSpeech();

  clearConquerBanners();
  const finishPopup = document.getElementById('match-finish-popup');
  if(finishPopup) finishPopup.classList.remove('active');

  const victoryModal = document.getElementById('victory-modal');
  if(victoryModal) victoryModal.classList.remove('active', 'closing');
  document.querySelectorAll('#victory-modal .victory-rear-support, #match-finish-popup .match-finish-rear-support').forEach(panel => panel.remove());
  window._activeVictoryRearSupport = [];

  const mapLeaderboards = document.querySelector('.map-top5-overlay');
  if(mapLeaderboards) mapLeaderboards.classList.remove('match-finished-hidden');
  document.querySelectorAll('#strike-unlock-hud, #strike-guide').forEach(el => el.classList.remove('match-finished-hidden'));


  // Đóng modal chiến thắng

  closeVictoryModal();
  if(window.MusicService) window.MusicService.stopMusic();

  window._isSuddenDeathActive = false;

  const sdEl = document.getElementById('sudden-death-banner');

  if(sdEl) sdEl.classList.remove('active');

  /* Đặt lại các biến toàn cục Quân khu & Strikes */
  completedZones.clear();
  lastAirStrike = 0;
  lastNavyStrike = 0;
  strikeCooldowns.ha_noi.MB = 0;
  strikeCooldowns.ha_noi.TC = 0;
  strikeCooldowns.tp_hcm.MB = 0;
  strikeCooldowns.tp_hcm.TC = 0;
  matchWarHistory.length = 0;



  // Đặt lại thời gian 10 phút

  matchTimeRemaining = 10 * 60;
  window._preMatchTop5Ids = null;
  matchHasStarted=false; battlePhase='idle'; window.isPreparationPhase=false; prepSecondsRemaining=90; lastPreparationSupportVoiceAt=0; stopPreparationTimer(); if(matchTimerInterval){clearInterval(matchTimerInterval);matchTimerInterval=null;} updatePhaseDisplay('🛡️ GIAI ĐOẠN: CHUẨN BỊ (1P30S)','phase-reinforce'); updatePauseButton();

  updateMatchTimerDisplay();



  // Cập nhật lại giao diện

  updateLeaderboard();

  updateProvinceDropdownLabels();

  updateTargetDropdown();



  if(!options.silent){
    addWarLog('🔄 ĐÃ KHỞI TẠO VÁN ĐẤU MỚI! 63 Tỉnh Thành sẵn sàng xuất kích!', 'log-alert');
    speakText('Ván đấu mới đã bắt đầu! 63 tỉnh thành bước vào cuộc chiến!', true);
  }

  updateMatchIdBadge(window.currentMatchId, 0);
  return newMatchPromise;
}
updateMatchTimerDisplay();

// 6. Đếm ngược giai đoạn (Turn Countdown)

let phaseSeconds = 0;

let currentPhaseIdx = 1;

const phases = [

  { name: '🛡️ GIAI ĐOẠN: TIẾP VIỆN', class: 'phase-reinforce' },

  { name: '⚔️ GIAI ĐOẠN: TẤN CÔNG', class: 'phase-attack' },

  { name: '🚩 GIAI ĐOẠN: CỦNG CỐ', class: 'phase-fortify' }

];



setInterval(() => {

  // Bộ đếm giai đoạn cũ không được phép ghi đè đồng hồ trận chính.
  return;

  if(!matchHasStarted || battlePhase !== 'battle') return;

  phaseSeconds--;

  if(phaseSeconds <= 0){

    phaseSeconds = 45;

    currentPhaseIdx = (currentPhaseIdx + 1) % phases.length;

    const badge = document.getElementById('current-phase-badge');

    if(badge){

      badge.textContent = phases[currentPhaseIdx].name;

      badge.className = 'phase-badge ' + phases[currentPhaseIdx].class;

      addWarLog('🔄 Chuyển sang ' + phases[currentPhaseIdx].name, 'log-alert');

    }

  }

  const timer = document.getElementById('phase-countdown');

  if(timer){

    const s = phaseSeconds < 10 ? '0' + phaseSeconds : phaseSeconds;

    timer.textContent = '00:' + s;

  }

}, 1000);



setTimeout(initProvinceDropdowns, 100);
setTimeout(initProvinceVictoryTestPanel, 250);
window.addEventListener('DOMContentLoaded', initProvinceVictoryTestPanel);
window.addEventListener('hashchange', () => setTimeout(initProvinceVictoryTestPanel, 150));



/* ------------------------------------------------------------------ */

/*                         UI – Gửi hành động                         */

/* ------------------------------------------------------------------ */


function testNextBattleBgm(){
  // Chỉ đổi bài nhạc nền, không gọi triggerVictory hay thay đổi trạng thái trận đấu.
  if(typeof stopAllSpeech === 'function') stopAllSpeech();
  if('speechSynthesis' in window) window.speechSynthesis.cancel();
  if(typeof stopEpicBgm === 'function') stopEpicBgm();
  if(typeof startEpicBgm === 'function') startEpicBgm();
}

function testProvinceVictory(provinceId){
  const p=provinces.find(x=>x.id===provinceId);
  if(!p||!window.triggerVictory)return;
  if(window._victoryTestMode || isVictoryTriggered)return;
  window._victoryTestMode = true;
  isVictoryTriggered = false;
  victoryProvince = null;
  // Cho phép speakText chạy trong test, nhưng không khởi động timer hay trận thật.
  matchHasStarted = true;
  battlePhase = 'battle';
  window.triggerVictory(p);
}
async function initProvinceVictoryTestPanel(){
  const grid=document.getElementById('province-victory-test-grid');
  const count=document.getElementById('victory-test-count');
  if(!grid)return;
  let catalog=[];
  try{
    const url=window.ACTIVE_MAP?.assets?.provinceMusic || '/province-music.json';
    const r=await fetch(url,{cache:'no-store'});
    catalog=await r.json();
  }catch(e){
    console.warn('[VICTORY TEST] Catalog lỗi',e);
  }
  const ids=new Set(catalog.map(x=>x.provinceId));
  const greenIds=new Set([
    'lai_chau','dien_bien','quang_tri','ninh_binh','vinh_phuc','hung_yen','nam_dinh','quang_ninh','hoa_binh','ha_giang','cao_bang','dong_thap','da_nang','bac_lieu','bac_giang','ha_noi','quang_binh',
    'yen_bai','son_la','phu_tho','hai_duong','thanh_hoa','nghe_an','ha_tinh','thua_thien_hue','ha_nam',
    'bac_ninh','gia_lai','hai_phong','dak_lak','thai_binh','ba_ria_vung_tau','tp_hcm','long_an',
    'tien_giang','an_giang','ben_tre','vinh_long','can_tho','tra_vinh','hau_giang','soc_trang',
    'kien_giang','ca_mau'
  ,'lam_dong','tay_ninh','quang_ngai','khanh_hoa','thai_nguyen','lang_son','phu_yen','quang_nam','dong_nai','binh_dinh','binh_duong','ninh_thuan','binh_thuan']);
  const orangeIds=new Set(['da_nang','dong_thap']);
  grid.innerHTML='';
  provinces.forEach(p=>{
    const hasMusic=ids.has(p.id);
    const isGreen=greenIds.has(p.id);
    const isOrange=orangeIds.has(p.id);
    const b=document.createElement('button');
    b.type='button';
    const plate=p.plate||'--';
    b.textContent=(hasMusic?'● ':'• ')+p.name+' ['+plate+'] '+(hasMusic?'♫':'');
    b.title=hasMusic?(isGreen?'Đã chỉnh nhạc nền/nhạc tỉnh: '+p.name:isOrange?'Có thoại mới: '+p.name:'Có nhạc, chưa cập nhật'):'Chưa có bài nhạc cho '+p.name;
    b.disabled=!hasMusic;
    const chipBorder=hasMusic?(isGreen?'rgba(16,185,129,.9)':isOrange?'rgba(249,115,22,.9)':'rgba(192,132,252,.9)'):'rgba(71,85,105,.35)';
    const chipText=hasMusic?(isGreen?'#86efac':isOrange?'#fdba74':'#e9d5ff'):'#475569';
    const chipBackground=hasMusic?(isGreen?'rgba(6,78,59,.55)':isOrange?'rgba(124,45,18,.45)':'rgba(15,23,42,.55)'):'rgba(15,23,42,.55)';
    b.style.cssText='min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;border:1px solid '+chipBorder+';background:'+chipBackground+';color:'+chipText+';border-radius:5px;padding:4px 5px;font-size:9px;font-family:Chakra Petch,sans-serif;font-weight:800;letter-spacing:.15px;text-align:left;cursor:'+(hasMusic?'pointer':'not-allowed')+';box-shadow:inset 0 0 8px '+(isGreen?'rgba(16,185,129,.2)':isOrange?'rgba(249,115,22,.15)':hasMusic?'rgba(192,132,252,.12)':'transparent')+';';
    if(hasMusic)b.onclick=()=>testProvinceVictory(p.id);
    grid.appendChild(b);
  });
  if(count)count.textContent=ids.size+'/'+provinces.length+' có nhạc | xanh lá: đã chỉnh nhạc, cam: thoại mới, tím: chưa cập nhật';
}
function setSimComment(value,sendNow){ const input=document.getElementById('sim-comment'); if(input){input.value=value;input.focus();} if(sendNow) sendAction('comment'); }

function sendAction(mode){

  const user = document.getElementById('sim-user').value || 'Khán giả';

  const regionSelect = document.getElementById('sim-region');
  const region = regionSelect ? regionSelect.value : null;

  const list = region ? provinces.filter(p=>p.region===region) : provinces;

  const prov = list[Math.floor(Math.random()*list.length)];



  const userInput = document.getElementById('sim-user');
  let payload = {user, provinceId:prov.id, avatar: userInput?.dataset.avatar || ''};



  if(mode==='comment'){

    payload.type='comment';

    const commentInput=document.getElementById('sim-comment');
    payload.comment=(commentInput && commentInput.value.trim()) ? commentInput.value.trim() : ('Tiến lên '+prov.name+'!');
    payload.provinceId=null;

    const attackMatch = payload.comment.match(/(?:^|\s)(\d{1,3})\s*-\s*(\d{1,3})(?:\s*(MB|TC))?/i);
    if(attackMatch && !attackMatch[3]){
      const attackSource = provinceByPlate(attackMatch[1]);
      const attackTarget = provinceByPlate(attackMatch[2]);
      const route = attackSource && attackTarget ? getFrontlineRoute(attackSource, attackTarget) : null;
      if(route?.launchSource){
        payload.resolvedLaunchProvinceId = route.launchSource.id;
        payload.resolvedEmpireId = route.empireId;
      }
    }

  }else if(mode==='gift_small'){

    payload.provinceId=null;
    payload.type='gift'; payload.giftName='Hoa hồng'; payload.giftValue=1; payload.comment='🌹 Tặng Hoa Hồng!';

  }else if(mode==='gift_big'){

    payload.provinceId=null;
    payload.type='gift'; payload.giftName='Thả tim'; payload.giftValue=1; payload.comment='💖 Thả tim!';

  }



  fetch('/api/action',{method:'POST',

    headers:{'Content-Type':'application/json'},

    body:JSON.stringify(payload)}).catch(()=>{});

}



/* ------------------------------------------------------------------ */

/*                     Auto‑Bot – Tuân thủ 100% Luật RISK            */

/* ------------------------------------------------------------------ */

let autoTimer = null;
let prepAutoSupportTimer = null;
const AUTO_COMMENT_USERS = ['Minh Anh','Hoàng Nam','Bảo Ngọc','Tuấn Kiệt','Gia Huy','Khánh Linh','Đức Thành','Phương Thảo','Quốc Bảo','Thanh Tùng','Ngọc Mai','Hải Đăng'];
function randomAutoCommentUser(){ return AUTO_COMMENT_USERS[Math.floor(Math.random() * AUTO_COMMENT_USERS.length)]; }
const AUTO_ATTACK_INTERVAL_MS = 1200;
const AUTO_LONG_RANGE_INTERVAL_MS = 8000;
let lastAutoStrikeTime = 0;

function toggleAuto(options = {}){
  const restoring = options.restore === true;
  console.log('[AUTO-WAR] toggleAuto clicked!');
  if(isMatchPaused){ addWarLog('⏸️ Trận đấu đang tạm dừng; Auto-War được giữ nguyên.', 'log-info'); return; }
  const btn = document.getElementById('autoBtn');

  if(!restoring){
    try {
      if(typeof isMusicPlaying !== 'undefined' && !isMusicPlaying && typeof startEpicBgm === 'function'){
        startEpicBgm();
      }
    } catch(err) {
      console.warn('[AUDIO] Could not start BGM:', err);
    }
  }

  if(autoTimer){
    clearInterval(autoTimer);
    autoTimer = null;
    if(btn){
      btn.innerText = '⚡ KÍCH HOẠT AUTO-WAR (MÔ PHỎNG 63 TỈNH)';
      btn.style.background = '#059669';
    }
    addWarLog('🛑 Đã tạm dừng Auto-War.', 'log-atk');
  } else {
    if(btn){
      btn.innerText = '🛑 DỪNG AUTO-WAR';
      btn.style.background = '#ef4444';
    }
    const preparationPromise = restoring ? Promise.resolve(matchHasStarted) : startBattlePreparation();
    preparationPromise.then(started => {
      if(started){
        if(!restoring) addWarLog('⚡ BẮT ĐẦU AUTO-WAR! Đã kích hoạt hệ thống mô phỏng chiến trận tự động cho 63 Tỉnh Thành.', 'log-alert');
      } else if(autoTimer){
        clearInterval(autoTimer);
        autoTimer = null;
        if(prepAutoSupportTimer){ clearInterval(prepAutoSupportTimer); prepAutoSupportTimer = null; }
        if(btn){
          btn.innerText = '⚡ KÍCH HOẠT AUTO-WAR (MÔ PHỎNG 63 TỈNH)';
          btn.style.background = '#059669';
        }
      }
    });

    // Preparation chỉ mô phỏng viện trợ theo nhịp vừa phải, không điều quân.
    prepAutoSupportTimer = setInterval(() => {
      if(isMatchPaused) return;
      if(!autoTimer || isVictoryTriggered || (matchHasStarted && battlePhase !== 'preparation')){
        clearInterval(prepAutoSupportTimer);
        prepAutoSupportTimer = null;
        return;
      }
      const candidates = provinces.filter(p => p && p.hp > 0 && (!p.ownerId || p.ownerId === p.id));
      if(!candidates.length) return;
      const target = candidates[Math.floor(Math.random() * candidates.length)];
      const giftValue = Math.random() < 0.8 ? 1 : 50;
      handleAction({user:randomAutoCommentUser(), comment:'Viện trợ chuẩn bị cho ' + target.name, provinceId:target.id, type:'gift', giftName:giftValue >= 50 ? 'Thả tim' : 'Hoa hồng', giftValue, source:'auto'});
      addWarLog('🛡️ [AUTO-WAR] Viện trợ ' + target.name + ' +' + (giftValue >= 50 ? 150 : 100) + ' HP.', 'log-reinforce');
    }, 5000);

    // Giữ một nhịp xuất quân vừa phải để icon và giọng đọc không bị dồn.
    autoTimer = setInterval(() => {
      if(isMatchPaused) return;
            // Chỉ xuất quân sau giai đoạn chuẩn bị.
      if(battlePhase !== 'battle') return;
// Nếu trận đấu đã kết thúc (thống nhất hoặc hết giờ) -> tự động ngắt Auto
      if(isVictoryTriggered || matchTimeRemaining <= 0){
        clearInterval(autoTimer);
        autoTimer = null;
        if(btn){
          btn.innerText = '⚡ KÍCH HOẠT AUTO-WAR (MÔ PHỎNG 63 TỈNH)';
          btn.style.background = '#059669';
        }
        return;
      }

      // 1. ĐIỀU ĐỘNG KHÔNG QUÂN & HẢI QUÂN TẦM XA (CHẠY ĐỘC LẬP MỖI ~5.5s ĐỂ KHÔNG LẤN ÁT BỘ BINH):
      const nowMs = Date.now();
      if(isLongRangeStrikeUnlocked() && (nowMs - lastAutoStrikeTime > AUTO_LONG_RANGE_INTERVAL_MS) && (airMissions.length === 0 || navalMissions.length === 0)){
        lastAutoStrikeTime = nowMs;
        const strikeBases = [];

        // Hà Nội & TP. HCM luôn sẵn sàng hỏa lực không quân/hải quân
        const hnProv = provinces.find(p => p.id === 'ha_noi');
        if(hnProv) strikeBases.push({ prov: hnProv, zoneName: 'BỘ TƯ LỆNH THỦ ĐÔ', hasAir: true, hasCoast: false });

        const hcmProv = provinces.find(p => p.id === 'tp_hcm');
        if(hcmProv) strikeBases.push({ prov: hcmProv, zoneName: 'ĐẠI ĐÔ THỊ TP. HCM', hasAir: true, hasCoast: true });

        if(strikeBases.length > 0){
          const chosenBase = strikeBases[Math.floor(Math.random() * strikeBases.length)];
          const baseEmpireId = getEmpireId(chosenBase.prov);

          const globalEnemyProvs = provinces.filter(p => getEmpireId(p) !== baseEmpireId);
          if(globalEnemyProvs.length > 0){
            const strikeTgt = globalEnemyProvs[Math.floor(Math.random() * globalEnemyProvs.length)];
            const strikeType = (chosenBase.hasCoast && coastalProvinces.has(strikeTgt.id) && Math.random() < 0.5) ? 'navy' : 'air';
            const forceIdentity = getMajorBaseForceIdentity(chosenBase.prov, strikeType, chosenBase.zoneName);

            if(strikeType === 'air' && airMissions.length < 2 && getStrikeCooldownSeconds(chosenBase.prov.id, 'MB', nowMs) === 0){
              spawnAirMission(chosenBase.prov, strikeTgt, forceIdentity.commanderName, forceIdentity.forceLabel, 350, true);
              markStrikeCooldown(chosenBase.prov.id, 'MB', nowMs);
              const airLogLabel = forceIdentity.isCaptured ? forceIdentity.forceLabel : (forceIdentity.forceLabel + ' (' + forceIdentity.commanderName + ')');
              addWarLog('✈️ Phi đội tiêm kích ' + airLogLabel + ' xuất kích oanh tạc tầm xa ' + strikeTgt.name + ' (-350 HP)!', 'log-airstrike');
            } else if(strikeType === 'navy' && navalMissions.length < 2 && getStrikeCooldownSeconds(chosenBase.prov.id, 'TC', nowMs) === 0){
              spawnNavalMission(chosenBase.prov, strikeTgt, forceIdentity.commanderName, forceIdentity.forceLabel, 350, true);
              markStrikeCooldown(chosenBase.prov.id, 'TC', nowMs);
              const navyLogLabel = forceIdentity.isCaptured ? forceIdentity.forceLabel : (forceIdentity.forceLabel + ' (' + forceIdentity.commanderName + ')');
              addWarLog('⚓ Thiết giáp hạm ' + navyLogLabel + ' xuất kích pháo kích bờ biển ' + strikeTgt.name + ' (-350 HP)!', 'log-navystrike');
            }
          }
        }
      }

      // 2. XUẤT QUÂN BỘ BINH TRÊN ĐẤT LIỀN CHO TẤT CẢ CÁC TỈNH (ĐẶC BIỆT ƯU TIÊN HÀ NỘI & TP. HCM XUẤT BINH CHIẾM ĐẤT LIÊN TỤC):
      // Mỗi chu kỳ chỉ tạo một đợt để tránh spam quân và chồng giọng đọc.
      const batchCount = 1;
      for(let b = 0; b < batchCount; b++){
        let randomSrc = null;

        // Tỷ lệ 40%: Ưu tiên trực tiếp Hà Nội hoặc TP. HCM xuất kích bộ binh nếu còn mục tiêu đối phương
        if(Math.random() < 0.40){
          const majorCandidates = provinces.filter(p => p.id === 'ha_noi' || p.id === 'tp_hcm');
          if(majorCandidates.length > 0){
            randomSrc = majorCandidates[Math.floor(Math.random() * majorCandidates.length)];
          }
        }

        // Tỷ lệ 60% còn lại: Phân bổ đều cho các tỉnh thuộc 3 miền
        if(!randomSrc){
          const regions = ['bac', 'trung', 'nam'];
          const chosenRegion = regions[Math.floor(Math.random() * regions.length)];
          const regionProvs = provinces.filter(p => p.region === chosenRegion);
          randomSrc = (regionProvs.length > 0 && Math.random() < 0.75)
            ? regionProvs[Math.floor(Math.random() * regionProvs.length)]
            : provinces[Math.floor(Math.random() * provinces.length)];
        }

        if(!randomSrc) continue;
        const empireId = getEmpireId(randomSrc);

        // Tìm các tỉnh giáp ranh thuộc phe đối nghịch của toàn bộ đế chế
        const allEmpireProvs = getEmpireProvinces(empireId);
        const enemyCandidates = [];
        for(const p of allEmpireProvs){
          const neighbors = VN_ADJACENCY[p.id] || [];
          for(const nid of neighbors){
            const nProv = provinces.find(pr => pr.id === nid);
            if(nProv && getEmpireId(nProv) !== empireId){
              enemyCandidates.push({ srcProv: p, tgtProv: nProv });
            }
          }
        }

        if(enemyCandidates.length === 0) continue;

        const pair = enemyCandidates[Math.floor(Math.random() * enemyCandidates.length)];
        const isGift = Math.random() < 0.3;
        const big = isGift && Math.random() < 0.25;
        const empireMasterName = pair.srcProv.ownerName || pair.srcProv.name;
        const autoMarchUser = (pair.srcProv.ownerName && pair.srcProv.ownerName !== pair.srcProv.name)
          ? '[' + empireMasterName + ' / Tiên phong ' + pair.srcProv.name + ']'
          : '[' + empireMasterName + ' Quân Đoàn]';

        const payload = {
          user: autoMarchUser,
          provinceId: pair.tgtProv.id,
          sourceProvinceId: pair.srcProv.id,
          type: isGift ? 'gift' : 'comment',
          giftValue: big ? 100 : (isGift ? 1 : 0),
          giftName: isGift ? (big ? 'Thả tim' : 'Hoa hồng') : null,
          source: 'auto',
          comment: isGift ? (big ? '🚀 Đại Tướng ' + empireMasterName + ' xuất kích!' : '🌹 Viện binh ' + empireMasterName) : ('⚔️ [' + empireMasterName + '] đột kích ' + pair.tgtProv.name)
        };

        fetch('/api/action', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        }).catch(() => {});
      }
    }, AUTO_ATTACK_INTERVAL_MS);
  }
}

function updateStats(custom){

  // Cập nhật ngầm

}

