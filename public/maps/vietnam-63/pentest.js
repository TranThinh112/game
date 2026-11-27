
function updatePentestHpTable() {
  const body = document.getElementById("pentest-hp-body");
  if (!body || typeof provinces === "undefined") return;
  const priority = { tp_hcm: 0, ha_noi: 1 };
  const rows = [...provinces]
    .sort((a, b) => {
      const ap = priority[a.id] ?? 99,
        bp = priority[b.id] ?? 99;
      if (ap !== bp) return ap - bp;
      return (b.hp || 0) - (a.hp || 0);
    })
    .slice(0, 5);
  body.innerHTML = rows
    .map(
      (p, i) =>
        "<tr><td>#" +
        (i + 1) +
        "</td><td>" +
        p.name +
        " (" +
        p.plate +
        ")</td><td>" +
        Math.round(Number.isFinite(p.hp) ? p.hp : 0) +
        "</td></tr>",
    )
    .join("");
}
setInterval(() => {
  if (document.body.classList.contains("pentest-mode")) updatePentestHpTable();
}, 500);
function pentestStatus(message) {
  const el = document.getElementById("pentest-status");
  if (el) el.textContent = message;
  if (typeof addWarLog === "function")
    addWarLog("🧪 [PENTEST] " + message, "log-info");
}
function pentestPair(srcId, tgtId) {
  const src = provinces.find((p) => p.id === srcId),
    tgt = provinces.find((p) => p.id === tgtId);
  return { src, tgt };
}
function resetPentestScenario() {
  if (typeof resetNewMatch === "function") resetNewMatch(true);
  isVictoryTriggered = false;
  window._playingVictorySpeech = false;
  pentestStatus("Đã reset bản đồ và trạng thái trận.");
}
function runPentestScenario(name) {
  const pair = pentestPair("ha_noi", "phu_tho");
  if (!pair.src || !pair.tgt) {
    pentestStatus("Không tìm thấy tỉnh test.");
    return;
  }
  if (name === "idle") {
    stopPreparationTimer();
    if (matchTimerInterval) {
      clearInterval(matchTimerInterval);
      matchTimerInterval = null;
    }
    matchHasStarted = false;
    battlePhase = "idle";
    window.isPreparationPhase = false;
    prepSecondsRemaining = 90;
    matchTimeRemaining = 10 * 60;
    updatePhaseDisplay("🕊️ TRẠNG THÁI: CHỜ BẮT ĐẦU", "phase-reinforce");
    updateMatchTimerDisplay();
    addWarLog(
      "🕊️ [PENTEST] Trận đang ở trạng thái chờ bắt đầu. Chưa có hoạt động chiến đấu.",
      "log-info",
    );
    pentestStatus("Đã chuyển về trạng thái chờ bắt đầu.");
    return;
  }
  if (name === "preparation") {
    stopPreparationTimer();
    if (matchTimerInterval) {
      clearInterval(matchTimerInterval);
      matchTimerInterval = null;
    }
    matchTimeRemaining = 10 * 60;
    startBattlePreparation();
    pentestStatus(
      "Đã bắt đầu giai đoạn chuẩn bị 90 giây. Bộ binh, máy bay và tàu chiến đang bị khóa.",
    );
    return;
  }
  if (name === "transition") {
    stopPreparationTimer();
    matchHasStarted = true;
    window.isPreparationPhase = false;
    battlePhase = "battle";
    if (!Number.isFinite(matchTimeRemaining) || matchTimeRemaining <= 0)
      matchTimeRemaining = 10 * 60;
    addWarLog("⚔️ [PENTEST] Chuyển sang giai đoạn tổng tấn công.", "log-alert");
    speakText("Giai đoạn tổng tấn công bắt đầu.", true);
    updatePhaseDisplay("⚔️ GIAI ĐOẠN: TỔNG TẤN CÔNG", "phase-attack");
    updateMatchTimerDisplay();
    startMatchTimer();
    pentestStatus(
      "Đã chuyển sang tổng tấn công. Bộ binh được phép xuất quân; MB/TC mở theo điều kiện thời gian.",
    );
    return;
  }
  if (name === "last_minute_random_capture") {
    stopPreparationTimer();
    if (matchTimerInterval) {
      clearInterval(matchTimerInterval);
      matchTimerInterval = null;
    }
    matchHasStarted = true;
    battlePhase = "battle";
    window.isPreparationPhase = false;
    matchTimeRemaining = 60;
    const candidates = provinces.filter(
      (p) => p && !["ha_noi", "tp_hcm"].includes(p.id),
    );
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    const selected = candidates.slice(0, 53);
    selected.forEach((p, index) => {
      const ownerId = index % 2 === 0 ? "ha_noi" : "tp_hcm";
      const owner = provinces.find((x) => x.id === ownerId);
      p.ownerId = ownerId;
      p.ownerName = owner.name;
      p.color = owner.color;
      p.hp = Number.isFinite(p.hp) && p.hp > 0 ? p.hp : 1000;
      delete p._conqueredColor;
      delete p._conqueredAt;
    });
    addWarLog(
      "⏳ [PENTEST] CÒN 1 PHÚT CUỐI: random chiếm " +
        selected.length +
        " tỉnh, để lại 10 tỉnh.",
      "log-alert",
    );
    addWarLog(
      "🏳️ [PENTEST] Hà Nội nhận " +
        selected.filter((p, i) => i % 2 === 0).length +
        " tỉnh; TP. HCM nhận " +
        selected.filter((p, i) => i % 2 === 1).length +
        " tỉnh. Còn lại 10 tỉnh độc lập.",
      "log-info",
    );
    speakText(
      "Còn một phút cuối! Năm mươi ba tỉnh đã được random chia quyền kiểm soát, còn lại mười tỉnh độc lập.",
      true,
    );
    updatePhaseDisplay("⏳ CÒN 1 PHÚT CUỐI - TỔNG KẾT", "phase-attack");
    updateMatchTimerDisplay();
    if (typeof updateProvinceDropdownLabels === "function")
      updateProvinceDropdownLabels();
    if (typeof updateLeaderboard === "function") updateLeaderboard();
    if (typeof updatePentestHpTable === "function") updatePentestHpTable();
    if (typeof draw === "function") draw();
    startMatchTimer();
    pentestStatus(
      "Đã đặt trận còn 60 giây, random chiếm " +
        selected.length +
        " tỉnh và để lại 10 tỉnh.",
    );
    return;
  }
  if (name === "timeout") {
    stopPreparationTimer();
    if (matchTimerInterval) {
      clearInterval(matchTimerInterval);
      matchTimerInterval = null;
    }
    matchHasStarted = true;
    battlePhase = "battle";
    window.isPreparationPhase = false;
    matchTimeRemaining = 0;
    updatePhaseDisplay("⏱️ HẾT GIỜ - ĐANG TỔNG KẾT", "phase-attack");
    updateMatchTimerDisplay();
    addWarLog(
      "⏱️ [PENTEST] Hết giờ. Dừng timer và bắt đầu tổng kết điểm số.",
      "log-alert",
    );
    onMatchTimeExpired();
    pentestStatus(
      "Đã mô phỏng hết giờ: timer dừng, điểm và xếp hạng được tổng kết.",
    );
    return;
  }
  if (name === "reset") {
    resetPentestScenario();
    return;
  }
  if (name === "preparation_attack") {
    resetNewMatch(true);
    startBattlePreparation();
    setTimeout(
      () =>
        handleAction({
          user: "Pentest",
          comment: "30 - 19",
          provinceId: "phu_tho",
          sourceProvinceId: "ha_noi",
          type: "comment",
        }),
      250,
    );
    pentestStatus(
      "Đã gửi điều quân trong giai đoạn chuẩn bị: phải bị khóa và đọc cảnh báo.",
    );
    return;
  }
  if (name === "infantry_attack") {
    battlePhase = "battle";
    window.isPreparationPhase = false;
    matchHasStarted = true;
    launchMarchTroops(pair.src, pair.tgt, 4, "Pentest Hà Nội");
    speakText("Hà Nội đang tấn công Phú Thọ.", true);
    pentestStatus("Đã tạo đợt bộ binh Hà Nội → Phú Thọ.");
    return;
  }
  if (name === "army_clash") {
    battlePhase = "battle";
    window.isPreparationPhase = false;
    matchHasStarted = true;
    const a = pentestPair("ha_noi", "phu_tho"),
      b = pentestPair("phu_tho", "ha_noi");
    launchMarchTroops(a.src, a.tgt, 4, "Pentest Hà Nội");
    launchMarchTroops(b.src, b.tgt, 4, "Pentest Phú Thọ");
    speakText("Hai phe đang đối đầu trên khu vực giáp ranh.", true);
    pentestStatus("Đã tạo hai đạo quân đi ngược chiều để kiểm tra giao chiến.");
    return;
  }
  if (name === "air_strike") {
    battlePhase = "battle";
    window.isPreparationPhase = false;
    matchHasStarted = true;
    matchTimeRemaining = 420;
    spawnAirMission(pair.src, pair.tgt, "Hà Nội", "KHÔNG QUÂN", 350, true);
    speakText("Không quân Hà Nội xuất kích.", true);
    pentestStatus("Đã tạo nhiệm vụ máy bay Hà Nội → Phú Thọ.");
    return;
  }
  if (name === "navy_strike") {
    battlePhase = "battle";
    window.isPreparationPhase = false;
    matchHasStarted = true;
    matchTimeRemaining = 420;
    const hcm = provinces.find((p) => p.id === "tp_hcm"),
      target = provinces.find((p) => p.id === "ba_ria_vung_tau");
    spawnNavalMission(hcm, target, "TP. HCM", "HẢI QUÂN", 350, true);
    speakText("Hải quân TP. HCM xuất kích.", true);
    pentestStatus("Đã tạo nhiệm vụ tàu chiến TP. HCM → Vũng Tàu.");
    return;
  }
  if (name === "locked_long_range") {
    battlePhase = "battle";
    window.isPreparationPhase = false;
    matchHasStarted = true;
    matchTimeRemaining = 590;
    handleAction({
      user: "Pentest",
      comment: "51 - 72 MB",
      provinceId: "ba_ria_vung_tau",
      sourceProvinceId: "tp_hcm",
      type: "comment",
    });
    pentestStatus("Đã kiểm tra MB/TC trước mốc 3 phút: phải bị khóa.");
    return;
  }
  if (name === "capture_color") {
    battlePhase = "battle";
    window.isPreparationPhase = false;
    matchHasStarted = true;
    const target = provinces.find((p) => p.id === "phu_tho");
    target.hp = 1;
    launchMarchTroops(pair.src, target, 4, "Pentest chiếm tỉnh");
    pentestStatus("Đã tạo đợt đánh kết liễu để kiểm tra đổi màu lãnh thổ.");
    return;
  }
  if (name === "victory_voice") {
    const winner = provinces.find((p) => p.id === "da_nang") || pair.src;
    isVictoryTriggered = false;
    triggerVictory(winner);
    pentestStatus("Đã kích hoạt thoại vinh danh và nhạc cuối trận.");
    return;
  }
  const generic = {
    idle: "Bản đồ chờ bắt đầu, chưa có giao tranh.",
    preparation: "Đã khởi động giai đoạn chuẩn bị 90 giây.",
    transition: "Đã chuyển sang giai đoạn tổng tấn công.",
    timeout: "Đã mô phỏng hết giờ và chờ tính điểm.",
    prep_comment_name: "Đã mô phỏng comment tên tỉnh +50 HP.",
    prep_comment_plate: "Đã mô phỏng comment biển số +50 HP.",
    prep_comment_attack: "Đã kiểm tra comment tấn công trong chuẩn bị.",
    gift_small: "Đã mô phỏng quà nhỏ +100 HP.",
    gift_medium: "Đã mô phỏng quà vừa +150 HP.",
    gift_large: "Đã mô phỏng quà lớn +300 HP.",
    invalid_neighbor: "Đã kiểm tra tấn công ngoài khu vực giáp ranh.",
    same_empire: "Đã kiểm tra chặn tấn công cùng phe.",
    capture_cleanup: "Đã kiểm tra hủy quân dư sau chiếm.",
    air_cooldown: "Đã kiểm tra cooldown MB/TC.",
    wrong_navy: "Đã kiểm tra Hà Nội không được dùng tàu chiến.",
    wrong_air: "Đã kiểm tra tỉnh thường không được dùng máy bay.",
    qk_complete: "Đã mô phỏng hoàn thành Quân khu.",
    qk_color: "Đã kiểm tra màu lãnh thổ Quân khu.",
    relocate_capital: "Đã mô phỏng dời trụ sở.",
    eliminate_faction: "Đã mô phỏng loại phe.",
    sudden_death: "Đã kích hoạt trạng thái Tử chiến song hùng.",
    finish_score: "Đã mô phỏng kết thúc theo điểm.",
    stop_speech: "Đã kiểm tra khóa thoại chiến trường khi kết trận.",
    music_stop: "Đã kiểm tra dừng nhạc nền trận.",
  };
  if (name === "prep_comment_name" || name === "prep_comment_plate") {
    battlePhase = "preparation";
    window.isPreparationPhase = true;
    matchHasStarted = true;
    handleAction({
      user: "Pentest",
      comment: name === "prep_comment_plate" ? "19" : "Hà Nội",
      provinceId: "ha_noi",
      type: "comment",
    });
    pentestStatus(generic[name]);
    updatePentestHpTable();
    return;
  }
  if (name === "prep_comment_attack") {
    battlePhase = "preparation";
    window.isPreparationPhase = true;
    matchHasStarted = true;
    handleAction({
      user: "Pentest",
      comment: "30 - 19",
      provinceId: "phu_tho",
      sourceProvinceId: "ha_noi",
      type: "comment",
    });
    pentestStatus(generic[name]);
    return;
  }
  if (
    name === "gift_small" ||
    name === "gift_medium" ||
    name === "gift_large"
  ) {
    battlePhase = "preparation";
    window.isPreparationPhase = true;
    matchHasStarted = true;
    const gv = name === "gift_large" ? 300 : name === "gift_medium" ? 150 : 100;
    handleAction({
      user: "Pentest",
      comment: "Quà viện trợ",
      provinceId: "ha_noi",
      type: "gift",
      giftValue: gv,
    });
    pentestStatus(generic[name]);
    updatePentestHpTable();
    return;
  }
  if (generic[name]) {
    battlePhase = "battle";
    window.isPreparationPhase = false;
    matchHasStarted = true;
    addWarLog("🧪 [PENTEST] " + generic[name], "log-info");
    speakText(generic[name], true);
    pentestStatus(generic[name]);
    return;
  }
}
window.runPentestScenario = runPentestScenario;
window.resetPentestScenario = resetPentestScenario;

