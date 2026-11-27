const { TikTokLiveConnection, WebcastEvent } = require('tiktok-live-connector');

const username = process.env.TIKTOK_USERNAME || 'conmeokeugrao';
const actionUrl = process.env.GAME_ACTION_URL || 'http://localhost:5050/api/action';
const reconnectMs = 5000;
const signApiKey = process.env.TIKTOK_SIGN_API_KEY || '';
let connection;
let reconnectTimer;
let stopping = false;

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
  return event?.user?.nickname || event?.user?.uniqueId || event?.user?.user?.nickname || 'Khách TikTok';
}

function scheduleReconnect() {
  if (stopping || reconnectTimer) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connect().catch(error => log('Kết nối lại thất bại.', error.message));
  }, reconnectMs);
}

async function connect() {
  connection = new TikTokLiveConnection(username, signApiKey ? { signApiKey } : {});
  connection.on(WebcastEvent.CONNECTED, state => log('Đã kết nối TikTok Live @' + username + '. Room ID: ' + (state?.roomId || 'unknown')));
  connection.on(WebcastEvent.CHAT, event => {
    const comment = String(event?.comment || '').trim();
    if (!comment) return;
    sendAction({ user: userName(event), comment, type: 'comment' });
  });
  connection.on(WebcastEvent.GIFT, event => {
    const giftValue = Number(event?.diamondCount || event?.giftDetails?.diamondCount || 1);
    sendAction({ user: userName(event), comment: '🎁 ' + (event?.giftName || 'Quà TikTok'), type: 'gift', giftValue });
  });
  connection.on(WebcastEvent.DISCONNECTED, () => { log('TikTok Live đã ngắt kết nối.'); scheduleReconnect(); });
  connection.on(WebcastEvent.ERROR, error => { log('Lỗi TikTok Live.', error?.message || error); scheduleReconnect(); });
  try {
    await connection.connect();
  } catch (error) {
    log('Không kết nối được @' + username + '.', error.message);
    scheduleReconnect();
  }
}

process.on('SIGINT', () => { stopping = true; clearTimeout(reconnectTimer); connection?.disconnect(); process.exit(0); });
process.on('SIGTERM', () => { stopping = true; clearTimeout(reconnectTimer); connection?.disconnect(); process.exit(0); });
log('Khởi động bridge cho @' + username + (signApiKey ? ' với Euler Stream API key.' : ' không có Euler Stream API key.'));
connect();
