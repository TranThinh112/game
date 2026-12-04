
let finishAutoRestartTimer = null;
let finishAutoRestartRemaining = 0;

function cancelFinishAutoRestart() {
  if (finishAutoRestartTimer) {
    clearInterval(finishAutoRestartTimer);
    finishAutoRestartTimer = null;
  }
  finishAutoRestartRemaining = 0;
}

function startFinishAutoRestart() {
  cancelFinishAutoRestart();
  finishAutoRestartRemaining = 10;

  const button = document.querySelector("#match-finish-popup .match-finish-new");
  const updateButton = () => {
    if (button) button.textContent = `⚔️ VÁN MỚI SAU ${finishAutoRestartRemaining}S`;
  };
  updateButton();

  finishAutoRestartTimer = setInterval(() => {
    finishAutoRestartRemaining -= 1;
    updateButton();
    if (finishAutoRestartRemaining <= 0) {
      cancelFinishAutoRestart();
      startNewMatchFromFinish();
    }
  }, 1000);
}

function showMatchFinishPopup() {
  const el = document.getElementById("match-finish-popup");
  if (!el) return;

  cancelFinishAutoRestart();

  // Keep the finished screen focused on the map instead of stale live rankings.
  const mapLeaderboards = document.querySelector(".map-top5-overlay");
  if (mapLeaderboards) mapLeaderboards.classList.add("match-finished-hidden");

  // Restore the action dialog; victory details belong to the separate victory modal.
  const box = el.querySelector(".match-finish-box");
  if (box) {
    box.className = "match-finish-box";
    box.innerHTML = `
      <div class="match-finish-kicker">KẾT THÚC CHIẾN DỊCH</div>
      <h2>🏆 Ván đấu đã hoàn tất</h2>
      <p>Nhạc vinh danh đã kết thúc. Bạn muốn tiếp tục thế nào?</p>
      <div class="match-finish-actions">
        <button class="match-finish-new" onclick="startNewMatchFromFinish()">⚔️ BẮT ĐẦU VÁN MỚI</button>
        <button class="match-finish-home" onclick="returnHomeFromFinish()">⌂ VỀ MÀN HÌNH CHÍNH</button>
      </div>`;
  }
  el.classList.add("active");
  startFinishAutoRestart();
}
window.showMatchFinishPopup = showMatchFinishPopup;

function updateFinishCulturePopup(data) {
  const box = document.querySelector("#match-finish-popup .match-finish-box");
  if (!box || !data) return;

  box.classList.add("finish-victory-box");
  box.querySelector(".match-finish-kicker")?.remove();
  box.querySelector(".match-finish-box > h2")?.remove();

  const escapeHtml = value => String(value ?? "").replace(/[&<>\"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
  }[char]));
  let crown = box.querySelector(".finish-victory-crown");
  if (!crown) {
    crown = document.createElement("div");
    crown.className = "finish-victory-crown";
    box.prepend(crown);
  }
  crown.textContent = "👑";

  let subtitle = box.querySelector(".finish-victory-subtitle");
  if (!subtitle) {
    subtitle = document.createElement("div");
    subtitle.className = "finish-victory-subtitle";
    crown.insertAdjacentElement("afterend", subtitle);
  }
  subtitle.textContent = "★ ĐẠI THẮNG THỐNG NHẤT BẢN ĐỒ ★";

  let name = box.querySelector(".finish-victory-name");
  if (!name) {
    name = document.createElement("div");
    name.className = "finish-victory-name";
    subtitle.insertAdjacentElement("afterend", name);
  }
  name.textContent = data.provinceName || "Tỉnh chiến thắng";

  let badge = box.querySelector(".finish-victory-badge");
  if (!badge) {
    badge = document.createElement("div");
    badge.className = "finish-victory-badge";
    name.insertAdjacentElement("afterend", badge);
  }
  badge.textContent = "BIỂN SỐ " + (data.plate || "--");

  let desc = box.querySelector(".finish-victory-desc");
  if (!desc) {
    desc = document.createElement("div");
    desc.className = "finish-victory-desc";
    badge.insertAdjacentElement("afterend", desc);
  }
  desc.innerHTML = "Chúc mừng <strong>" + escapeHtml(data.provinceName || "tỉnh chiến thắng") + "</strong> đã xuất sắc bình định và thống nhất toàn bộ <strong>63 tỉnh thành Việt Nam</strong>!";

  let panel = box.querySelector(".match-finish-culture");
  if (!panel) {
    panel = document.createElement("div");
    panel.className = "match-finish-culture";
    desc.insertAdjacentElement("afterend", panel);
  }
  panel.className = "match-finish-culture victory-culture-box";
  panel.innerHTML = `<div class="culture-item"><div class="culture-item-icon">🏛️</div><div class="culture-item-content"><div class="culture-item-label">🏛️ ĐỊA DANH TIÊU BIỂU</div><div class="culture-item-value">${escapeHtml(data.landmark || "Đang cập nhật")}</div></div></div><div class="culture-item"><div class="culture-item-icon">🍲</div><div class="culture-item-content"><div class="culture-item-label">🍲 ĐẶC SẢN & VĂN HÓA</div><div class="culture-item-value">${escapeHtml(data.specialty || "Đang cập nhật")}</div></div></div>`;

  let supportPanel = box.querySelector(".match-finish-rear-support");
  if (!supportPanel) {
    supportPanel = document.createElement("div");
    supportPanel.className = "match-finish-rear-support";
    panel.insertAdjacentElement("afterend", supportPanel);
  }
  // Keep the final-match panel distinct from the legacy victory modal panel.
  // Both can exist briefly while the finish transition is running.
  supportPanel.className = "match-finish-rear-support";
  const supporters = Array.isArray(window._activeVictoryRearSupport) ? window._activeVictoryRearSupport : [];
  supportPanel.innerHTML = `<div class="match-finish-rear-support-title">🛡️ HẬU PHƯƠNG VỮNG CHẮC:</div>${supporters.length ? `<div class="match-finish-rear-support-list">${supporters.map(item => {
    const viewer = escapeHtml(item.viewer || "Khán giả");
    const avatarUrl = String(item.avatar || "").trim();
    const initial = escapeHtml(viewer.trim().slice(0, 1).toUpperCase() || "K");
    const avatar = /^(https?:\/\/|data:image\/|\/)/i.test(avatarUrl)
      ? `<img class="match-finish-rear-support-avatar" src="${escapeHtml(avatarUrl)}" alt="">`
      : `<span class="match-finish-rear-support-avatar">${initial}</span>`;
    return `<div class="match-finish-rear-support-item"><span>${avatar}</span><strong>${viewer}</strong><b>+${Number(item.hp) || 0} HP</b></div>`;
  }).join("")}</div>` : `<div class="match-finish-rear-support-empty">Chưa ghi nhận đóng góp hậu phương.</div>`}`;
}
window.updateFinishCulturePopup = updateFinishCulturePopup;
function hideMatchFinishPopup() {
  cancelFinishAutoRestart();
  const el = document.getElementById("match-finish-popup");
  if (el) el.classList.remove("active");
}
function startNewMatchFromFinish() {
  cancelFinishAutoRestart();
  hideMatchFinishPopup();
  resetNewMatch(true);
}
function returnHomeFromFinish() {
  cancelFinishAutoRestart();
  hideMatchFinishPopup();
  resetNewMatch(true);
  window.currentSelectedMapId = "vietnam_63";
  if (typeof navigateTo === "function") navigateTo("#/map/vietnam_63");
}
window.startNewMatchFromFinish = startNewMatchFromFinish;
window.returnHomeFromFinish = returnHomeFromFinish;

