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
app.use(express.json({ limit: '2mb' }));

// Conquest state is client-simulated, so broadcast the authoritative changed
// province snapshot to every connected viewer after a local conquest.
let conquestStateVersion = 0;

app.post('/api/state/conquest', (req, res) => {
  const body = req.body || {};
  const targetProvinceId = String(body.targetProvinceId || '').trim();
  const conquerorEmpireId = String(body.conquerorEmpireId || '').trim();
  const changedProvinces = Array.isArray(body.changedProvinces)
    ? body.changedProvinces
      .filter(state => state && typeof state.id === 'string' && state.id.trim())
      .slice(0, 63)
      .map(state => ({
        id: state.id.trim(),
        ownerId: String(state.ownerId || state.id).trim(),
        ownerName: String(state.ownerName || '').trim(),
        color: String(state.color || '').trim(),
        hp: Number.isFinite(Number(state.hp)) ? Number(state.hp) : 0,
        isEnclaveSafe: Boolean(state.isEnclaveSafe),
        militaryZone: state.militaryZone || null,
        zoneUnifiedColor: state.zoneUnifiedColor || null,
        zoneBadgeLabel: state.zoneBadgeLabel || null,
        carriedName: state.carriedName || null,
        carriedPlate: state.carriedPlate || null,
        isRelocatedCapital: Boolean(state.isRelocatedCapital),
        originCapitalName: state.originCapitalName || null,
        originCapitalId: state.originCapitalId || null,
        previousCapitalName: state.previousCapitalName || null,
        conqueredColor: state.conqueredColor || null,
        conqueredAt: Number(state.conqueredAt) || 0,
        lastConqueredTime: Number(state.lastConqueredTime) || 0
      }))
    : [];

  if (!targetProvinceId || !conquerorEmpireId || changedProvinces.length === 0) {
    return res.status(400).json({ success: false, reason: 'invalid-conquest-state' });
  }

  conquestStateVersion += 1;
  const data = {
    matchId: currentMatchId,
    stateVersion: conquestStateVersion,
    targetProvinceId,
    conquerorEmpireId,
    changedProvinces,
    conquestId: String(body.conquestId || '').trim() || null,
    originClientId: String(body.originClientId || '').trim() || null,
    timestamp: Number(body.timestamp) || Date.now()
  };

  broadcast({ event: 'province_state_sync', data });
  res.json({ success: true, stateVersion: conquestStateVersion, matchId: currentMatchId });
});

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
const MATCH_LOG_DIR = path.join(__dirname, 'public', 'logs');
const MATCH_LOG_FILE_RE = /^(?:VN|V)\d{4}_?logs\.txt$/i;
const MAX_MATCH_LOG_FILES = 20;
const ACTIVE_MATCH_STATE_FILE = path.join(__dirname, 'active_match_state.json');
const MATCH_ID_REGISTRY_FILE = path.join(__dirname, 'match_id_registry.json');
const MATCH_ID_RE = /^(?:VN|V)\d{4}$/i;
const issuedMatchIds = new Set();

function normalizeMatchId(value) {
  const normalized = String(value || '').trim().toUpperCase();
  return MATCH_ID_RE.test(normalized) ? normalized : null;
}

function readMatchIdRegistry() {
  if (!fs.existsSync(MATCH_ID_REGISTRY_FILE)) return new Set();
  try {
    const parsed = JSON.parse(fs.readFileSync(MATCH_ID_REGISTRY_FILE, 'utf8'));
    const ids = Array.isArray(parsed) ? parsed : parsed && Array.isArray(parsed.ids) ? parsed.ids : [];
    return new Set(ids.map(normalizeMatchId).filter(Boolean));
  } catch (error) {
    console.warn('[MATCH] Khong doc duoc bo nho ID:', error.message);
    return new Set();
  }
}

function collectUsedMatchIds() {
  const usedIds = new Set([...issuedMatchIds, ...readMatchIdRegistry()]);
  listMatchLogFiles().forEach(file => {
    const id = normalizeMatchId(file.matchId);
    if (id) usedIds.add(id);
  });

  try {
    const historyPath = path.join(__dirname, 'match_history.json');
    if (fs.existsSync(historyPath)) {
      const history = JSON.parse(fs.readFileSync(historyPath, 'utf8')) || [];
      history.forEach(match => {
        const id = normalizeMatchId(match && match.matchId);
        if (id) usedIds.add(id);
      });
    }
  } catch (error) {
    console.warn('[MATCH] Khong doc duoc lich su ID:', error.message);
  }

  try {
    if (fs.existsSync(ACTIVE_MATCH_STATE_FILE)) {
      const activeState = JSON.parse(fs.readFileSync(ACTIVE_MATCH_STATE_FILE, 'utf8')) || {};
      const id = normalizeMatchId(activeState.matchId);
      if (id) usedIds.add(id);
    }
  } catch (error) {
    console.warn('[MATCH] Khong doc duoc ID tran dang mo:', error.message);
  }

  return usedIds;
}

function persistMatchIdRegistry(ids) {
  const normalizedIds = Array.from(ids)
    .map(normalizeMatchId)
    .filter(Boolean)
    .sort();
  const temporaryPath = MATCH_ID_REGISTRY_FILE + '.tmp-' + process.pid + '-' + Date.now();
  try {
    fs.writeFileSync(temporaryPath, JSON.stringify({ version: 1, ids: normalizedIds }, null, 2) + '\n', 'utf8');
    try {
      fs.renameSync(temporaryPath, MATCH_ID_REGISTRY_FILE);
    } catch (error) {
      fs.rmSync(MATCH_ID_REGISTRY_FILE, { force: true });
      fs.renameSync(temporaryPath, MATCH_ID_REGISTRY_FILE);
    }
  } finally {
    if (fs.existsSync(temporaryPath)) fs.rmSync(temporaryPath, { force: true });
  }
}

function generateMatchId() {
  const usedIds = collectUsedMatchIds();
  const usedCurrentFormatIds = Array.from(usedIds).filter(id => /^VN\d{4}$/.test(id));
  if (usedCurrentFormatIds.length >= 10000) throw new Error('Da het ID tran kha dung tu VN0000 den VN9999.');

  const start = Math.floor(Math.random() * 10000);
  for (let offset = 0; offset < 10000; offset += 1) {
    const suffix = (start + offset) % 10000;
    const id = 'VN' + String(suffix).padStart(4, '0');
    if (usedIds.has(id)) continue;
    usedIds.add(id);
    issuedMatchIds.add(id);
    persistMatchIdRegistry(usedIds);
    return id;
  }
  throw new Error('Da het ID tran kha dung tu VN0000 den VN9999.');
}

function ensureMatchLogDir() {
  fs.mkdirSync(MATCH_LOG_DIR, { recursive: true });
}

function matchLogPath(matchId) {
  const normalized = String(matchId || '').trim().toUpperCase();
  if (!/^(?:VN|V)\d{4}$/.test(normalized)) return null;
  return path.join(MATCH_LOG_DIR, normalized + '_logs.txt');
}

function listMatchLogFiles() {
  ensureMatchLogDir();
  return fs.readdirSync(MATCH_LOG_DIR, { withFileTypes: true })
    .filter(entry => entry.isFile() && MATCH_LOG_FILE_RE.test(entry.name))
    .map(entry => {
      const filePath = path.join(MATCH_LOG_DIR, entry.name);
      const stat = fs.statSync(filePath);
      const match = entry.name.match(/^((?:VN|V)\d{4})_?logs\.txt$/i);
      return { matchId: match ? match[1].toUpperCase() : '', filePath, size: stat.size, modifiedAt: stat.mtimeMs };
    })
    .filter(file => file.matchId)
    .sort((a, b) => b.modifiedAt - a.modifiedAt);
}

function cleanupMatchLogs() {
  const files = listMatchLogFiles();
  for (const file of files.slice(MAX_MATCH_LOG_FILES)) {
    try { fs.unlinkSync(file.filePath); } catch (error) { console.error('[MATCH_LOG] Khong the xoa log cu:', error.message); }
  }
  return files.slice(0, MAX_MATCH_LOG_FILES);
}

function formatRealTime(timestamp) {
  const parts = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date(timestamp));
  const get = type => parts.find(part => part.type === type)?.value || '00';
  return get('hour') + ':' + get('minute') + ' ' + get('day') + '/' + get('month');
}

function formatBattleTime(startTime, timestamp) {
  const seconds = Math.max(0, Math.floor((timestamp - startTime) / 1000));
  return Math.floor(seconds / 60) + 'p' + String(seconds % 60).padStart(2, '0');
}

const LOG_PRESENTATION = {
  ATTACK: { icon: '⚔️', label: 'ATTACK' },
  GIFT: { icon: '🎁', label: 'GIFT' },
  COMMENT_HP: { icon: '💬', label: 'COMMENT_HP' },
  CONQUEST: { icon: '🏳️', label: 'CONQUEST' },
  AI_SPEECH: { icon: '🔊', label: 'AI_SPEECH' },
  AIR_STRIKE: { icon: '✈️', label: 'AIR_STRIKE' },
  NAVY_STRIKE: { icon: '⚓', label: 'NAVY_STRIKE' },
  SUPPORT: { icon: '🛡️', label: 'SUPPORT' },
  ALERT: { icon: '⚠️', label: 'ALERT' },
  INFO: { icon: '🛰️', label: 'INFO' }
};

function inferEventType(className, text) {
  const source = String(className || '').toLowerCase();
  const raw = String(text || '');
  if (/^\[comment_hp\]/i.test(raw)) return 'COMMENT_HP';
  if (/^\[(gift_applied|gift_received)\]/i.test(raw) || /gift|quà|hoa hồng|thả tim/i.test(raw)) return 'GIFT';
  if (/^\[ai_speech\]/i.test(raw)) return 'AI_SPEECH';
  if (/chiếm|giành được|đoạt|thôn tính|conquer/i.test(raw) || source.includes('conquer')) return 'CONQUEST';
  if (source.includes('air')) return 'AIR_STRIKE';
  if (source.includes('navy')) return 'NAVY_STRIKE';
  if (source.includes('atk') || /điều quân|tiến công|tấn công|quân hành quân|rate limit quân/i.test(raw)) return 'ATTACK';
  if (source.includes('reinforce')) return 'SUPPORT';
  if (source.includes('alert')) return 'ALERT';
  if (/comment|biển số/i.test(raw)) return 'COMMENT_HP';
  return 'INFO';
}

function getLogPresentation(eventType) {
  const key = String(eventType || 'INFO').toUpperCase();
  return LOG_PRESENTATION[key] || LOG_PRESENTATION.INFO;
}

function extractLogFailureDetails(text) {
  const raw = sanitizeLogValue(text);
  const reasonMatch = raw.match(/(?:^|\s)reason=([^;|]+)/i);
  const failAtMatch = raw.match(/(?:^|\s)failAt=([^;|\s]+)/i);
  const reason = reasonMatch ? reasonMatch[1].trim().replace(/[.]+$/, '') : '';
  let failAt = failAtMatch ? failAtMatch[1].trim() : '';
  if (!failAt && reason) {
    if (/rate limit|spawn|quân hành quân/i.test(reason)) failAt = 'spawn';
    else if (/timeout/i.test(reason)) failAt = 'timeout';
    else if (/phase|chuẩn bị|chưa được|chưa bắt đầu|đã kết thúc/i.test(reason)) failAt = 'phase';
    else if (/giáp ranh|phạm vi|adjacent|validation/i.test(reason)) failAt = 'validation';
    else if (/tts|audio|playback/i.test(reason)) failAt = 'tts_playback';
    else failAt = 'processing';
  }
  return { failAt, reason };
}

function inferStatus(text, requestedStatus) {
  const status = String(requestedStatus || '').toUpperCase();
  if (status === 'FAIL' || status === 'SUCCESS') return status;
  return /\b(fail|failed|error|lỗi|loi|sai|từ chối|tu choi|không thể|khong the|không tìm thấy|khong tim thay|chưa được|chua duoc|timeout|rate limit)/i.test(String(text)) ? 'FAIL' : 'SUCCESS';
}

function sanitizeLogValue(value) {
  return String(value ?? '').replace(/[\r\n|]/g, ' ').trim();
}

function compactLogMessage(text, eventType) {
  const raw = sanitizeLogValue(text)
    .replace(/^(?:⚔️|🎁|💬|🏳️|🚩|🔊|✈️|⚓|🛡️|⚠️|🛰️)\s*/u, '')
    .replace(/^\[(?:FAIL|SUCCESS)\]\s*/i, '');
  let match = raw.match(/^\[COMMENT_HP\]\s+event=(\S+)\s+user=(.*?)\s+comment="([^"]*)"\s+provinceId=(\S+)\s+province=(.*?)\s+amount=([^\s]+)\s+hpBefore=([^\s]+)\s+hpAfter=([^\s]+)/i);
  if (match) {
    return '[COMMENT_HP] event=' + match[1] + ' user=' + match[2] + ' comment="' + match[3] + '" provinceId=' + match[4] + ' province=' + match[5] + ' amount=' + match[6] + ' hpBefore=' + match[7] + ' hpAfter=' + match[8];
  }

  match = raw.match(/^\[GIFT_APPLIED\]\s+event=(\S+)\s+user=(.*?)\s+gift=(.*?)\s+(route=\S+\s+)?provinceId=(\S+)\s+province=(.*?)\s+amount=([^\s]+)\s+hpBefore=([^\s]+)\s+hpAfter=([^\s]+)/i);
  if (match) {
    const route = match[4] ? match[4].trim() + ' ' : '';
    return '[GIFT_APPLIED] event=' + match[1] + ' user=' + match[2] + ' gift=' + match[3] + ' ' + route + 'provinceId=' + match[5] + ' province=' + match[6] + ' amount=' + match[7] + ' hpBefore=' + match[8] + ' hpAfter=' + match[9];
  }

  match = raw.match(/^\[GIFT_RECEIVED\]\s+event=(\S+)\s+user=(.*?)\s+gift=(.*?)\s+amount=([^\s]+)\s+HP\.?$/i);
  if (match) {
    return '[GIFT_RECEIVED] event=' + match[1] + ' user=' + match[2] + ' gift=' + match[3] + ' amount=' + match[4] + ' HP';
  }

  if (String(eventType || '').toUpperCase() === 'AI_SPEECH') {
    return 'text=' + raw;
  }

  return raw.replace(/^[^[]*\[AUTO-WAR\]\s*/i, '');
}

function canAppendMatchLog(matchId) {
  const normalized = String(matchId || '').trim().toUpperCase();
  if (!normalized) return false;
  if (normalized !== currentMatchId) return Boolean(matchLogPath(normalized) && fs.existsSync(matchLogPath(normalized)));
  return currentMatchStatus !== 'pending';
}

function appendMatchLog({ matchId, startTime, text, className, status, eventType, reason, metadata }) {
  const filePath = matchLogPath(matchId);
  if (!filePath) throw new Error('matchId khong hop le: ' + matchId);
  if (!canAppendMatchLog(matchId)) throw new Error('tran chua bat dau ghi log: ' + matchId);
  ensureMatchLogDir();
  const timestamp = Date.now();
  const normalizedText = sanitizeLogValue(text);
  const resolvedStatus = inferStatus(normalizedText, status);
  const resolvedEventType = sanitizeLogValue(eventType || inferEventType(className, normalizedText));
  const parsedFailure = extractLogFailureDetails(normalizedText);
  const resolvedReason = reason || parsedFailure.reason;
  const reasonFailure = resolvedReason ? extractLogFailureDetails('reason=' + resolvedReason) : {};
  const resolvedFailAt = parsedFailure.failAt || (metadata && metadata.failAt) || reasonFailure.failAt || '';
  const presentation = getLogPresentation(resolvedEventType);
  const fields = [
    'eventType=' + resolvedEventType,
    'status=' + resolvedStatus
  ];
  if (resolvedStatus === 'FAIL' && resolvedFailAt) fields.push('failAt=' + sanitizeLogValue(resolvedFailAt));
  if (resolvedStatus === 'FAIL' && resolvedReason) fields.push('reason=' + sanitizeLogValue(resolvedReason));
  if (metadata && typeof metadata === 'object') {
    for (const [key, value] of Object.entries(metadata)) {
      if (key === 'failAt' || key === 'reason') continue;
      if (value !== undefined && value !== null && value !== '') fields.push(sanitizeLogValue(key) + '=' + sanitizeLogValue(value));
    }
  }
  const compactMessage = compactLogMessage(normalizedText, resolvedEventType);
  const line = '[' + formatRealTime(timestamp) + ' | ' + formatBattleTime(startTime, timestamp) + '] [' + fields.join(' | ') + '] [' + presentation.icon + ' ' + presentation.label + '] ' + compactMessage + '\n';
  if (!fs.existsSync(filePath)) fs.writeFileSync(filePath, '=== MATCH ' + sanitizeLogValue(matchId) + ' | START ' + formatRealTime(startTime) + ' ===\n', 'utf8');
  fs.appendFileSync(filePath, line, 'utf8');
  return { filePath, timestamp };
}

function readMatchLogLines(matchId) {
  const filePath = matchLogPath(matchId);
  if (!filePath || !fs.existsSync(filePath)) return null;
  return fs.readFileSync(filePath, 'utf8').split(/\r?\n/).filter(Boolean);
}

function loadActiveMatchState() {
  try {
    if (!fs.existsSync(ACTIVE_MATCH_STATE_FILE)) return null;
    const parsed = JSON.parse(fs.readFileSync(ACTIVE_MATCH_STATE_FILE, 'utf8'));
    if (!parsed || !/^(?:VN|V)\d{4}$/i.test(String(parsed.matchId || ''))) return null;
    return {
      matchId: String(parsed.matchId).toUpperCase(),
      status: ['pending', 'running', 'finished'].includes(parsed.status) ? parsed.status : 'pending',
      startTime: Number(parsed.startTime) || 0,
      updatedAt: Number(parsed.updatedAt) || Date.now(),
      gameState: parsed.gameState && typeof parsed.gameState === 'object' ? parsed.gameState : null
    };
  } catch (error) {
    console.warn('[MATCH_STATE] Khong doc duoc trang thai tran:', error.message);
    return null;
  }
}

function saveActiveMatchState(state) {
  try {
    fs.writeFileSync(ACTIVE_MATCH_STATE_FILE, JSON.stringify({
      matchId: state.matchId,
      status: state.status,
      startTime: state.startTime || 0,
      updatedAt: state.updatedAt || Date.now(),
      gameState: state.gameState || null
    }), 'utf8');
  } catch (error) {
    console.error('[MATCH_STATE] Khong luu duoc trang thai tran:', error.message);
  }
}

function createPendingMatchState() {
  const state = {
    matchId: generateMatchId(),
    status: 'pending',
    startTime: 0,
    updatedAt: Date.now(),
    gameState: null
  };
  saveActiveMatchState(state);
  return state;
}

let activeMatchState = loadActiveMatchState() || createPendingMatchState();
let currentMatchId = activeMatchState.matchId;
let currentMatchStartTime = activeMatchState.startTime || 0;
let currentMatchStatus = activeMatchState.status;
ensureMatchLogDir();
cleanupMatchLogs();

// A reconnecting client can replay the same TikTok gift/non-comment event many times.
// Main-battle comments are broadcast immediately so Enter behaves like a live command.
const ACTION_DEDUPLICATION_WINDOW_MS = 3_000;
const recentActionFingerprints = new Map();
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

function matchStateResponse() {
  return {
    matchId: currentMatchId,
    status: currentMatchStatus,
    started: currentMatchStatus !== 'pending',
    startTime: currentMatchStartTime,
    startDateStr: currentMatchStartTime
      ? new Date(currentMatchStartTime).toLocaleString('vi-VN', { timeZone: 'Asia/Saigon' })
      : null,
    updatedAt: activeMatchState.updatedAt || 0,
    state: activeMatchState.gameState || null
  };
}

function rotateToPendingMatch() {
  activeMatchState = createPendingMatchState();
  currentMatchId = activeMatchState.matchId;
  currentMatchStartTime = 0;
  currentMatchStatus = 'pending';
  conquestStateVersion = 0;
  recentActionFingerprints.clear();
  return activeMatchState;
}

function openCurrentMatch() {
  if (currentMatchStatus === 'running' || currentMatchStatus === 'finished') return;
  currentMatchStatus = 'running';
  currentMatchStartTime = Date.now();
  activeMatchState = {
    ...activeMatchState,
    status: currentMatchStatus,
    startTime: currentMatchStartTime,
    updatedAt: Date.now()
  };
  saveActiveMatchState(activeMatchState);
  appendMatchLog({
    matchId: currentMatchId,
    startTime: currentMatchStartTime,
    text: 'Trận đấu mới bắt đầu ghi nhận sự kiện.',
    className: 'log-alert',
    eventType: 'MATCH_STARTED'
  });
  cleanupMatchLogs();
  recentActionFingerprints.clear();
  broadcast({ event: 'match_started', matchId: currentMatchId, startTime: currentMatchStartTime });
  console.log('[MATCH] Trận mới bắt đầu:', currentMatchId);
}

// API lấy Match ID hiện tại. Chỉ xoay mã khi trận hiện tại còn pending.
app.get('/api/match/current', (req, res) => {
  if (String(req.query.renewIfIdle || '') === '1' && currentMatchStatus === 'pending') {
    rotateToPendingMatch();
  }
  res.json(matchStateResponse());
});

// API tạo ván mới ở trạng thái chờ. Không tạo file log cho tới khi bắt đầu.
app.post('/api/match/new', (req, res) => {
  rotateToPendingMatch();
  res.json({ success: true, ...matchStateResponse() });
});

// API mở ghi log và bắt đầu đồng hồ trận.
app.post('/api/match/start', (req, res) => {
  const requestedId = String(req.body?.matchId || '').trim().toUpperCase();
  if (requestedId && requestedId !== currentMatchId) {
    return res.status(409).json({ success: false, reason: 'stale-match', ...matchStateResponse() });
  }
  openCurrentMatch();
  res.json({ success: true, ...matchStateResponse() });
});

app.get('/api/match/state', (req, res) => {
  res.json(matchStateResponse());
});

app.post('/api/match/state', (req, res) => {
  const body = req.body || {};
  const matchId = String(body.matchId || '').trim().toUpperCase();
  if (!matchId || matchId !== currentMatchId) {
    return res.status(409).json({ success: false, reason: 'stale-match', ...matchStateResponse() });
  }
  const state = body.state && typeof body.state === 'object' ? body.state : null;
  if (!state) return res.status(400).json({ success: false, reason: 'missing-state' });
  if (currentMatchStatus === 'pending' && state.matchHasStarted === true) openCurrentMatch();
  if (currentMatchStatus === 'pending') {
    return res.json({ success: true, persisted: false, reason: 'match-not-started', ...matchStateResponse() });
  }
  currentMatchStatus = state.isVictoryTriggered ? 'finished' : 'running';
  activeMatchState = {
    ...activeMatchState,
    status: currentMatchStatus,
    startTime: currentMatchStartTime,
    updatedAt: Date.now(),
    gameState: state
  };
  saveActiveMatchState(activeMatchState);
  res.json({ success: true, persisted: true, ...matchStateResponse() });
});

// API lấy log của một trận cụ thể theo matchId
app.get('/api/match/:id/logs', (req, res) => {
  const mid = req.params.id;
  const lines = readMatchLogLines(mid);
  if (!lines) {
    return res.status(404).json({ error: 'Không tìm thấy trận đấu ' + mid });
  }
  res.json({ matchId: mid.toUpperCase(), lines, total: lines.length });
});

// API danh sách các trận đã lưu log
app.get('/api/match/list', (req, res) => {
  const list = listMatchLogFiles().slice(0, MAX_MATCH_LOG_FILES).map(file => ({
    matchId: file.matchId,
    lastModified: file.modifiedAt,
    size: file.size,
    fileName: path.basename(file.filePath)
  }));
  res.json({ matches: list, total: list.length });
});

app.post('/api/log', (req, res) => {
  const { text, className, matchId, status, eventType, reason, metadata } = req.body;
  const mid = String(matchId || currentMatchId).trim().toUpperCase();
  if (!text) return res.status(400).json({ success: false, matchId: mid, reason: 'missing-text' });
  if (!canAppendMatchLog(mid)) {
    return res.status(409).json({ success: false, matchId: mid, reason: 'match-not-started' });
  }
  const result = appendMatchLog({
    matchId: mid,
    startTime: mid === currentMatchId ? currentMatchStartTime : Date.now(),
    text,
    className,
    status,
    eventType,
    reason,
    metadata
  });
  res.json({ success: true, matchId: mid, fileName: path.basename(result.filePath) });
});

app.get('/api/logs', (req, res) => {
  const mid = String(req.query.matchId || currentMatchId).trim().toUpperCase();
  const lines = readMatchLogLines(mid) || [];
  res.json({
    logs: lines,
    lines,
    total: lines.length,
    matchId: mid
  });
});

app.post('/api/logs/reset', (req, res) => {
  const filePath = matchLogPath(currentMatchId);
  if (!filePath) return res.status(400).json({ success: false, reason: 'invalid-match-id' });
  if (!canAppendMatchLog(currentMatchId)) return res.status(409).json({ success: false, reason: 'match-not-started' });
  fs.writeFileSync(filePath, '=== MATCH ' + currentMatchId + ' | LOG RESET ' + formatRealTime(Date.now()) + ' ===\n', 'utf8');
  res.json({ success: true, matchId: currentMatchId, fileName: path.basename(filePath) });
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
  const winnerText = "Ket thuc tran. Vo dich: " + winnerName + ".";
  if (matchLogPath(matchId)) {
    appendMatchLog({
      matchId,
      startTime: matchId === currentMatchId ? currentMatchStartTime : Date.now(),
      text: winnerText,
      className: "log-conquer",
      eventType: "MATCH_FINISHED",
      metadata: { winnerName, winnerPlate: winnerPlate || "" }
    });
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


