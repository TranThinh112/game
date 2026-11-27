
function showMatchFinishPopup() {
  const el = document.getElementById("match-finish-popup");
  if (el) el.classList.add("active");
}
window.showMatchFinishPopup = showMatchFinishPopup;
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

