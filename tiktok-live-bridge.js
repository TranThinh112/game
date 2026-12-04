const { TikTokLiveConnection, WebcastEvent, ControlEvent } = require('tiktok-live-connector');

const username = process.env.TIKTOK_USERNAME || 'conmeokeugrao';
const actionUrl = process.env.GAME_ACTION_URL || 'http://localhost:5050/api/action';
const initialReconnectMs = 15000;
const maxReconnectMs = 120000;
const signApiKey = process.env.TIKTOK_SIGN_API_KEY || '';
let connection;
let reconnectTimer;
let stopping = false;
let connected = false;
let connecting = false;
let reconnectAttempt = 0;
let suppressReconnect = false;

function log(message, error) {
  const line = '[TIKTOK] ' + message;
  if (error) console.error(line, error);
  else console.log(line);
}

async function sendAction(payload) {
  try {
    const response = await fetch(actionUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, source: 'tiktok-live' })
    });
    if (!response.ok) throw new Error('HTTP ' + response.status);
  } catch (error) {
    log('Không gửi được sự kiện vào game.', errorMessage(error));
  }
}

function userName(event) {
  return event?.user?.nickname || event?.user?.uniqueId || event?.user?.user?.nickname || event?.nickname || event?.uniqueId || 'Khách TikTok';
}

function userIdentity(event) {
  const user = event?.user?.user || event?.user || event || {};
  const uniqueId = user.uniqueId || user.displayId || event?.uniqueId || '';
  return {
    userId: String(user.userId || user.id || user.idStr || event?.userId || '').trim() || null,
    uniqueId: String(uniqueId).trim() || null,
    avatar: user.profilePictureUrl || user.avatarThumb || user.avatarMedium || event?.profilePictureUrl || null
  };
}

function giftEventId(event) {
  const directId = event?.msgId || event?.messageId;
  if (directId) return String(directId).trim();
  const giftId = event?.giftId || event?.gift?.gift_id;
  const createdAt = event?.createTime || event?.timestamp;
  return giftId || createdAt ? String(giftId || 'gift') + ':' + String(createdAt || Date.now()) : null;
}

function giftType(event) {
  return Number(event?.giftType ?? event?.giftDetails?.giftType ?? 0);
}

function giftName(event) {
  return String(
    event?.giftName ||
    event?.giftDetails?.giftName ||
    event?.giftDetails?.name ||
    event?.gift?.name ||
    event?.gift?.giftName ||
    ''
  ).trim();
}

function errorMessage(error) {
  const cause = error?.exception || error?.error?.exception || error?.error || error;
  return String(cause?.message || cause?.error?.message || cause || 'Unknown error');
}

function isInvalidApiKey(error) {
  const cause = error?.exception || error?.error?.exception || error?.error || error;
  const code = String(cause?.code || cause?.statusCode || error?.code || error?.statusCode || '').toLowerCase();
  const message = errorMessage(error).toLowerCase();
  return code === '401' || message.includes('provided api key is invalid');
}

function scheduleReconnect(reason) {
  if (stopping || suppressReconnect || reconnectTimer || connecting || connected) return;
  const delay = Math.min(initialReconnectMs * (2 ** reconnectAttempt), maxReconnectMs);
  reconnectAttempt += 1;
  log('Sẽ thử kết nối lại sau ' + Math.ceil(delay / 1000) + ' giây' + (reason ? ' (' + reason + ')' : '') + '.');
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connect().catch(error => log('Kết nối lại thất bại.', error.message));
  }, delay);
}

async function disconnectCurrent() {
  const current = connection;
  connection = null;
  if (!current) return;
  suppressReconnect = true;
  try {
    await current.disconnect();
  } catch (error) {
    log('Đóng kết nối cũ gặp lỗi.', errorMessage(error));
  } finally {
    suppressReconnect = false;
  }
}

async function connect() {
  if (stopping || connecting || connected) return;
  connecting = true;
  connected = false;
  try {
    await disconnectCurrent();
    const current = new TikTokLiveConnection(username, signApiKey ? { signApiKey } : {});
    connection = current;

    // Control events are exported separately from webcast message events.
    current.on(ControlEvent.CONNECTED, state => {
      if (connection !== current) return;
      connected = true;
      connecting = false;
      reconnectAttempt = 0;
      log('Đã kết nối TikTok Live @' + username + '. Room ID: ' + (state?.roomId || 'unknown'));
    });
    current.on(WebcastEvent.CHAT, event => {
      if (connection !== current) return;
      const comment = String(event?.comment || '').trim();
      if (!comment) return;
      sendAction({ user: userName(event), ...userIdentity(event), comment, type: 'comment' });
    });
    current.on(WebcastEvent.GIFT, event => {
      if (connection !== current) return;
      // TikTok sends an in-progress and a final event for streakable gifts.
      // Process only the final event so one gift is never routed twice.
      const currentGiftType = giftType(event);
      if (currentGiftType === 1 && event?.repeatEnd !== true) {
        log('Đang gom streak quà ' + (giftName(event) || event?.giftId || 'không xác định') + '.');
        return;
      }

      const giftValue = Number(event?.diamondCount || event?.giftDetails?.diamondCount || 1);
      const currentGiftName = giftName(event);
      sendAction({
        user: userName(event),
        ...userIdentity(event),
        comment: '🎁 ' + (currentGiftName || 'Quà TikTok'),
        type: 'gift',
        giftValue,
        giftName: currentGiftName,
        giftType: currentGiftType || null,
        repeatEnd: event?.repeatEnd === true,
        giftCount: Math.max(1, Number(event?.repeatCount) || 1),
        giftEventId: giftEventId(event)
      });
    });
    current.on(ControlEvent.DISCONNECTED, info => {
      if (connection !== current || suppressReconnect) return;
      connected = false;
      connecting = false;
      log('TikTok Live đã ngắt kết nối.' + (info?.reason ? ' ' + info.reason : ''));
      scheduleReconnect('disconnected');
    });
    current.on(ControlEvent.ERROR, error => {
      if (connection !== current || suppressReconnect) return;
      log('Lỗi TikTok Live.', errorMessage(error));
      if (!isInvalidApiKey(error)) scheduleReconnect('error');
    });

    await current.connect();
    // The connector emits ControlEvent.CONNECTED before connect() resolves.
    if (!connected && connection === current) {
      connecting = false;
      log('Chưa nhận được tín hiệu kết nối LIVE, sẽ thử lại an toàn.');
      scheduleReconnect('no connected event');
    }
  } catch (error) {
    connecting = false;
    connected = false;
    if (isInvalidApiKey(error)) {
      log('API key Euler Stream không hợp lệ; dừng tự động thử lại.', errorMessage(error));
      return;
    }
    log('Không kết nối được @' + username + '.', errorMessage(error));
    scheduleReconnect('connect failed');
  }
}

// Keep the CLI process alive while waiting for a LIVE session.
const keepAlive = setInterval(() => {}, 60 * 60 * 1000);
process.stdin.resume();

function stop() {
  stopping = true;
  clearTimeout(reconnectTimer);
  clearInterval(keepAlive);
  connection?.disconnect();
  process.exit(0);
}

process.on('SIGINT', stop);
process.on('SIGTERM', stop);
log('Khởi động bridge cho @' + username + (signApiKey ? ' với Euler Stream API key.' : ' không có Euler Stream API key.'));
connect();
