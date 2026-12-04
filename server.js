const express = require('express');
const http = require('http');
const { Server } = require('ws');
const path = require('path');
const fs = require('fs');

const app = express();
const server = http.createServer(app);
const wss = new Server({ server });

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
});

// Keep legacy media URLs valid while the Vietnam map owns its package assets.
const vietnamMapRoot = path.join(__dirname, 'public', 'maps', 'vietnam-63');
app.use('/music', express.static(path.join(vietnamMapRoot, 'audio')));
app.get('/background-music.json', (req, res) => {
  res.sendFile(path.join(vietnamMapRoot, 'data', 'background-music.json'));
});
app.get('/province-music.json', (req, res) => {
  res.sendFile(path.join(vietnamMapRoot, 'data', 'province-music.json'));
});

function sendEntryPage(req, res, next) {
  try {
    const shell = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');
    const vietnamUi = fs.readFileSync(path.join(vietnamMapRoot, 'ui.html'), 'utf8');
    const page = shell.replace('<!-- MAP_UI:vietnam-63 -->', vietnamUi);

    if (page === shell) throw new Error('Vietnam map UI marker is missing from index.html');
    res.type('html').send(page);
  } catch (error) {
    next(error);
  }
}

// The shell stays map-agnostic while the active map owns the battle markup.
app.get('/', sendEntryPage);
app.get('/index.html', sendEntryPage);
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json({ limit: '32kb' }));

// Endpoint proxy phát âm tiếng Việt chuẩn Google TTS (100% tiếng Việt, không bị chặn CORS)
// Endpoint proxy phát âm tiếng Việt chuẩn Google TTS (tự động chia chunk nếu câu dài > 180 ký tự)
app.get('/api/tts', async (req, res) => {
  let text = String(req.query.text || '').trim();
  if (!text) return res.status(400).send('No text provided');
  if (text.length > 2048) return res.status(413).send('Text is too long');
  
  const https = require('https');

  // Phân chia thành các đoạn nhỏ dưới 180 ký tự theo dấu chấm / phẩy / khoảng trắng
  function splitText(str, maxLen = 170) {
    if (str.length <= maxLen) return [str];
    const parts = [];
    let cur = '';
    const tokens = str.split(/([,.;!?]+|\s+)/);
    for (const tok of tokens) {
      if ((cur + tok).length > maxLen) {
        if (cur.trim()) parts.push(cur.trim());
        cur = tok;
      } else {
        cur += tok;
      }
    }
    if (cur.trim()) parts.push(cur.trim());
    return parts.length > 0 ? parts : [str.slice(0, maxLen)];
  }

  const chunks = splitText(text, 170);

  function fetchAudioChunk(part) {
    return new Promise((resolve, reject) => {
      const url = 'https://translate.google.com/translate_tts?ie=UTF-8&tl=vi&client=tw-ob&q=' + encodeURIComponent(part);
      https.get(url, {
        timeout: 8000,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
      }, (proxyRes) => {
        if (proxyRes.statusCode !== 200) {
          return reject(new Error('Google TTS returned ' + proxyRes.statusCode));
        }
        const data = [];
        proxyRes.on('data', chunk => data.push(chunk));
        proxyRes.on('end', () => resolve(Buffer.concat(data)));
      }).on('timeout', function () {
        this.destroy(new Error('Google TTS timed out'));
      }).on('error', reject);
    });
  }

  try {
    const buffers = [];
    for (const c of chunks) {
      const buf = await fetchAudioChunk(c);
      buffers.push(buf);
    }
    const combined = Buffer.concat(buffers);
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', combined.length);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(combined);
  } catch(err) {
    console.error('[TTS Proxy Error]:', err.message);
    res.status(500).send('TTS Error');
  }
});


function broadcast(data) {
  const msg = JSON.stringify(data);
  wss.clients.forEach(client => {
    if (client.readyState === 1) {
      client.send(msg);
    }
  });
}

// ==================================================================
// HỆ THỐNG MATCH ID & LƯU TRỮ LOG TỪNG TRẬN
// ==================================================================
function generateMatchId() {
  // Match IDs are short and easy to read aloud: V + four digits.
  let id;
  do {
    id = 'V' + String(Math.floor(Math.random() * 10000)).padStart(4, '0');
  } while (false);
  return id;
}

let currentMatchId = generateMatchId();
let currentMatchStartTime = Date.now();

// Map lưu trữ log theo từng matchId
const matchLogsMap = new Map();
matchLogsMap.set(currentMatchId, {
  matchId: currentMatchId,
  startTime: currentMatchStartTime,
  endTime: null,
  winner: null,
  logs: []
});

let liveMatchLogs = [];

// A reconnecting client can replay the same TikTok gift/non-comment event many times.
// Main-battle comments are broadcast immediately so Enter behaves like a live command.
const ACTION_DEDUPLICATION_WINDOW_MS = 3_000;
const recentActionFingerprints = new Map();
const LOG_DEDUPLICATION_WINDOW_MS = 2_000;
const recentLogFingerprints = new Map();
let serverGiftSequence = 0;

function createServerGiftEventId() {
  serverGiftSequence += 1;
  return 'server-gift-' + Date.now() + '-' + serverGiftSequence;
}

function isIncompleteGiftStreak(action) {
  return Boolean(
    action &&
    action.type === 'gift' &&
    Number(action.giftType) === 1 &&
    action.repeatEnd !== true
  );
}

function broadcastAction(action) {
  broadcast({
    event: 'action',
    data: {
      id: Date.now() + Math.random().toString(36).substr(2, 5),
      ...action,
      timestamp: Date.now()
    }
  });
}

function isDuplicateMainBattleAction(action) {
  if (action.sessionId === 'pentest') return false;

  // TikTok supplies a stable event id for a gift. Prefer it so two real
  // gifts with the same name/value are not collapsed into one action.
  const fingerprint = action.giftEventId
    ? [currentMatchId, 'gift', action.giftEventId]
    : [
        currentMatchId,
        action.userId || action.uniqueId || action.user,
        action.provinceId || '',
        action.sourceProvinceId || '',
        action.type,
        action.giftValue,
        action.comment,
        action.attackType || ''
      ];
  const normalizedFingerprint = fingerprint.map(value => String(value).trim().toLowerCase()).join('\u0001');
  const now = Date.now();
  const lastReceivedAt = recentActionFingerprints.get(normalizedFingerprint);

  if (lastReceivedAt && now - lastReceivedAt < ACTION_DEDUPLICATION_WINDOW_MS) return true;

  recentActionFingerprints.set(normalizedFingerprint, now);
  if (recentActionFingerprints.size > 2_000) {
    for (const [key, receivedAt] of recentActionFingerprints) {
      if (now - receivedAt >= ACTION_DEDUPLICATION_WINDOW_MS) recentActionFingerprints.delete(key);
    }
  }
  return false;
}

function isDuplicateMatchLog(matchId, text, className) {
  const fingerprint = [matchId, text, className || ''].join('\u0001');
  const now = Date.now();
  const lastReceivedAt = recentLogFingerprints.get(fingerprint);

  if (lastReceivedAt && now - lastReceivedAt < LOG_DEDUPLICATION_WINDOW_MS) return true;

  recentLogFingerprints.set(fingerprint, now);
  if (recentLogFingerprints.size > 5_000) {
    for (const [key, receivedAt] of recentLogFingerprints) {
      if (now - receivedAt >= LOG_DEDUPLICATION_WINDOW_MS) recentLogFingerprints.delete(key);
    }
  }
  return false;
}

// API lấy Match ID hiện tại
app.get('/api/match/current', (req, res) => {
  res.json({
    matchId: currentMatchId,
    startTime: currentMatchStartTime,
    startDateStr: new Date(currentMatchStartTime).toLocaleString('vi-VN', { timeZone: 'Asia/Saigon' })
  });
});

// API khởi tạo trận mới
app.post('/api/match/start', (req, res) => {
  currentMatchId = generateMatchId();
  currentMatchStartTime = Date.now();
  liveMatchLogs = [];
  matchLogsMap.set(currentMatchId, {
    matchId: currentMatchId,
    startTime: currentMatchStartTime,
    endTime: null,
    winner: null,
    logs: []
  });
  broadcast({ event: 'match_started', matchId: currentMatchId });
  console.log('[MATCH] Trận mới bắt đầu:', currentMatchId);
  res.json({ success: true, matchId: currentMatchId, startTime: currentMatchStartTime });
});

// API lấy log của một trận cụ thể theo matchId
app.get('/api/match/:id/logs', (req, res) => {
  const mid = req.params.id;
  const matchData = matchLogsMap.get(mid);
  if (!matchData) {
    return res.status(404).json({ error: 'Không tìm thấy trận đấu ' + mid });
  }
  res.json(matchData);
});

// API danh sách các trận đã lưu log
app.get('/api/match/list', (req, res) => {
  const list = [];
  matchLogsMap.forEach((val, key) => {
    list.push({
      matchId: key,
      startTime: val.startTime,
      endTime: val.endTime,
      logCount: val.logs.length,
      winner: val.winner
    });
  });
  list.sort((a, b) => b.startTime - a.startTime);
  res.json({ matches: list, total: list.length });
});

app.post('/api/log', (req, res) => {
  const { text, className, time, matchId } = req.body;
  const mid = matchId || currentMatchId;
  if (text) {
    if (isDuplicateMatchLog(mid, text, className)) {
      return res.status(202).json({ success: true, duplicate: true, matchId: mid });
    }

    const logItem = {
      matchId: mid,
      time: time || new Date().toTimeString().substr(0, 8),
      text,
      className: className || '',
      timestamp: Date.now()
    };
    liveMatchLogs.push(logItem);
    if (liveMatchLogs.length > 1000) liveMatchLogs.shift();

    if (!matchLogsMap.has(mid)) {
      matchLogsMap.set(mid, {
        matchId: mid,
        startTime: Date.now(),
        endTime: null,
        winner: null,
        logs: []
      });
    }
    const cur = matchLogsMap.get(mid);
    cur.logs.push(logItem);
    if (cur.logs.length > 2500) cur.logs.shift();
  }
  res.json({ success: true, count: liveMatchLogs.length, matchId: mid });
});

app.get('/api/logs', (req, res) => {
  const mid = req.query.matchId || currentMatchId;
  const matchData = matchLogsMap.get(mid);
  res.json({
    logs: matchData ? matchData.logs : liveMatchLogs,
    total: matchData ? matchData.logs.length : liveMatchLogs.length,
    matchId: mid
  });
});

app.post('/api/logs/reset', (req, res) => {
  liveMatchLogs = [];
  if (matchLogsMap.has(currentMatchId)) {
    matchLogsMap.get(currentMatchId).logs = [];
  }
  res.json({ success: true });
});

app.post('/api/action', (req, res) => {
  const {
    user,
    userId,
    uniqueId,
    provinceId,
    sourceProvinceId,
    type,
    giftValue,
    giftName,
    giftType,
    repeatEnd,
    giftEventId,
    giftCount,
    comment,
    attackType,
    resolvedLaunchProvinceId,
    resolvedEmpireId,
    sessionId,
    source,
    avatar,
    userAvatar
  } = req.body;
  const action = {
    user: user || 'Khách Ẩn Danh',
    userId: userId || null,
    uniqueId: uniqueId || null,
    provinceId: provinceId || null,
    sourceProvinceId: sourceProvinceId || null,
    type: type || 'comment',
    giftValue: Number(giftValue) || 1,
    giftName: giftName || null,
    giftType: giftType || null,
    repeatEnd: repeatEnd === true,
    giftEventId: giftEventId || null,
    giftCount: Math.max(1, Number(giftCount) || 1),
    comment: comment || '',
    attackType: attackType || null,
    resolvedLaunchProvinceId: resolvedLaunchProvinceId || null,
    resolvedEmpireId: resolvedEmpireId || null,
    avatar: avatar || null,
    userAvatar: userAvatar || null,
    source: source === 'auto' ? 'auto' : source === 'tiktok-live' ? 'tiktok-live' : 'viewer',
    sessionId: sessionId === 'pentest' ? 'pentest' : 'main-battle'
  };

  // TikTok streaks emit intermediate events before the final event. Never
  // broadcast those events to the game, otherwise the same gift is applied
  // once for the intermediate packet and again for the final packet.
  if (isIncompleteGiftStreak(action)) {
    console.log('[GIFT_STREAK_PENDING] event=' + (action.giftEventId || 'unknown') + ' user=' + action.user + ' gift=' + (action.giftName || 'không xác định') + '; chưa áp dụng.');
    return res.json({ success: true, pending: true, reason: 'gift-streak-in-progress' });
  }

  // Every comment is an interactive command: broadcast it immediately so
  // pressing Enter applies support or launches an attack without batching.
  if (action.type === 'comment' && action.sessionId === 'main-battle') {
    broadcastAction(action);
    return res.json({ success: true, queued: false, immediate: true });
  }

  if (isDuplicateMainBattleAction(action)) {
    return res.status(202).json({ success: true, duplicate: true });
  }

  // Some local simulators and connector versions do not provide an event id.
  // Assign one only after deduplication so a retried payload is still filtered.
  if (action.type === 'gift' && !action.giftEventId) {
    action.giftEventId = createServerGiftEventId();
  }

  broadcastAction(action);
  res.json({ success: true });
});


// ==================================================================
// HỆ THỐNG DATABASE LƯU TRỮ LỊCH SỬ TRẬN ĐẤU (PERSISTENT DATABASE)
// ==================================================================
const MATCH_DB_FILE = path.join(__dirname, "match_history.json");

function loadMatchHistory() {
  try {
    if (fs.existsSync(MATCH_DB_FILE)) {
      const data = fs.readFileSync(MATCH_DB_FILE, "utf8");
      return JSON.parse(data) || [];
    }
  } catch (err) {
    console.error("[MATCH_DB] Error loading database:", err.message);
  }
  return [];
}

function saveMatchHistory(history) {
  try {
    fs.writeFileSync(MATCH_DB_FILE, JSON.stringify(history, null, 2), "utf8");
  } catch (err) {
    console.error("[MATCH_DB] Error saving database:", err.message);
  }
}

// API: Lay lich su va bang xep hang tran dau tu Database
app.get("/api/matches", (req, res) => {
  const history = loadMatchHistory();
  
  // Tinh toan thong ke so lan vo dich cua tung tinh
  const winCounts = {};
  history.forEach(m => {
    const name = m.winnerName || "Khong xac dinh";
    if (!winCounts[name]) {
      winCounts[name] = {
        name: name,
        plate: m.winnerPlate || "",
        color: m.color || "#facc15",
        wins: 0
      };
    }
    winCounts[name].wins += 1;
  });

  const leaderboards = Object.values(winCounts).sort((a, b) => b.wins - a.wins);

  res.json({
    history: history,
    leaderboards: leaderboards,
    totalMatches: history.length
  });
});

// API: Ghi nhan ket qua tran dau moi vao Database
app.post("/api/matches", (req, res) => {
  const { winnerName, winnerPlate, color, mapId } = req.body;
  if (!winnerName) return res.status(400).json({ error: "winnerName is required" });

  const history = loadMatchHistory();
  const matchId = req.body.matchId || currentMatchId || ("V" + String((history.length + 1) % 10000).padStart(4, "0"));
  if (matchLogsMap.has(matchId)) {
    const curMatch = matchLogsMap.get(matchId);
    curMatch.endTime = Date.now();
    curMatch.winner = { winnerName, winnerPlate, color };
  }
  
  const newMatch = {
    matchId: matchId,
    winnerName: winnerName,
    winnerPlate: winnerPlate || "",
    color: color || "#facc15",
    mapId: mapId || "vietnam_63",
    timestamp: Date.now(),
    dateStr: new Date().toLocaleString("vi-VN", { timeZone: "Asia/Saigon" })
  };

  // Idempotent victory recording: one history row per match ID.
  const existingIndex = history.findIndex(item => item.matchId === matchId);
  if (existingIndex >= 0) {
    history[existingIndex] = { ...history[existingIndex], ...newMatch };
  } else {
    history.unshift(newMatch);
  }
  saveMatchHistory(history);

  console.log("[MATCH_DB] Da luu ket qua duy nhat:", matchId, winnerName);
  res.json({ success: true, match: newMatch, totalMatches: history.length });
});

// API: Reset Database (khi can don dep sach se)
app.post("/api/matches/reset", (req, res) => {
  saveMatchHistory([]);
  res.json({ success: true, message: "Database da duoc reset ve 0 tran" });
});

wss.on('connection', (ws) => {
  console.log('[WS] Client connected to War Room');
  ws.send(JSON.stringify({ event: 'connected', message: 'Connected to 63 Provinces Battle' }));
});

const PORT = 5050;
const HOST = process.env.HOST || '127.0.0.1';
server.listen(PORT, HOST, () => {
  console.log("[SERVER] Running at http://" + HOST + ":" + PORT);
});


