
function showMatchFinishPopup() {
  const el = document.getElementById("match-finish-popup");
  if (el) {
    updateFinishCulturePopup(window._activeVictoryCulture);
    el.classList.add("active");
  }
}
window.showMatchFinishPopup = showMatchFinishPopup;

function updateFinishCulturePopup(data) {
  const box = document.querySelector("#match-finish-popup .match-finish-box");
  if (!box || !data) return;
  let panel = box.querySelector(".match-finish-culture");
  if (!panel) {
    panel = document.createElement("div");
    panel.className = "match-finish-culture";
    const actions = box.querySelector(".match-finish-actions");
    if (actions) box.insertBefore(panel, actions);
    else box.appendChild(panel);
  }
  panel.innerHTML = `<div class="match-finish-culture-title"><span>${data.icon || "🇻🇳"}</span><strong>${data.provinceName || "Tỉnh chiến thắng"}</strong></div><div class="match-finish-culture-item"><span>🏛️ Địa danh / đặc điểm</span><strong>${data.landmark || "Đang cập nhật"}</strong></div><div class="match-finish-culture-item"><span>🍲 Đặc sản & văn hóa</span><strong>${data.specialty || "Đang cập nhật"}</strong></div>`;
}
window.updateFinishCulturePopup = updateFinishCulturePopup;
function hideMatchFinishPopup() {
  const el = document.getElementById("match-finish-popup");
  if (el) el.classList.remove("active");
}
function startNewMatchFromFinish() {
  hideMatchFinishPopup();
  resetNewMatch(true);
}
function returnHomeFromFinish() {
  hideMatchFinishPopup();
  resetNewMatch(true);
  window.currentSelectedMapId = "vietnam_63";
  if (typeof navigateTo === "function") navigateTo("#/map/vietnam_63");
}
window.startNewMatchFromFinish = startNewMatchFromFinish;
window.returnHomeFromFinish = returnHomeFromFinish;

