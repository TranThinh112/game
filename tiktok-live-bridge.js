const { TikTokLiveConnection, WebcastEvent } = require('tiktok-live-connector');

const username = process.env.TIKTOK_USERNAME || 'conmeokeugrao';
const actionUrl = process.env.GAME_ACTION_URL || 'http://localhost:5050/api/action';
const reconnectMs = 5000;
const signApiKey = process.env.TIKTOK_SIGN_API_KEY || '';
let connection;
let reconnectTimer;
let stopping = false;
let connected = false;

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
    log('Không gửi được sự kiện vào game.', error.message);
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

function scheduleReconnect() {
  if (stopping || reconnectTimer) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connect().catch(error => log('Kết nối lại thất bại.', error.message));
  }, reconnectMs);
}

async function connect() {
  if (stopping) return;
  connected = false;
  connection = new TikTokLiveConnection(username, signApiKey ? { signApiKey } : {});
  connection.on(WebcastEvent.CONNECTED, state => {
    connected = true;
    log('Đã kết nối TikTok Live @' + username + '. Room ID: ' + (state?.roomId || 'unknown'));
  });
  connection.on(WebcastEvent.CHAT, event => {
    const comment = String(event?.comment || '').trim();
    if (!comment) return;
    sendAction({ user: userName(event), ...userIdentity(event), comment, type: 'comment' });
  });
  connection.on(WebcastEvent.GIFT, event => {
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
  connection.on(WebcastEvent.DISCONNECTED, () => { log('TikTok Live đã ngắt kết nối.'); scheduleReconnect(); });
  connection.on(WebcastEvent.ERROR, error => { log('Lỗi TikTok Live.', error?.message || error); scheduleReconnect(); });
  try {
    await connection.connect();
    // Some connector versions resolve connect() without emitting CONNECTED when
    // the account is offline; keep waiting instead of letting Node exit.
    if (!connected) {
      log('Chưa thấy phiên LIVE, tiếp tục chờ kết nối...');
      scheduleReconnect();
    }
  } catch (error) {
    log('Không kết nối được @' + username + '.', error.message);
    scheduleReconnect();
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
