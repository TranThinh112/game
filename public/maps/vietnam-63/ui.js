
  // Move the chat layer out of the map leaderboard so both overlays can be positioned independently.
  const liveMap = document.getElementById('live');
  const chatOverlay = liveMap?.querySelector('.overlay');
  const mapLeaderboard = liveMap?.querySelector('.map-top5-overlay');
  if(liveMap && chatOverlay && mapLeaderboard && chatOverlay.parentElement === mapLeaderboard){
    liveMap.appendChild(chatOverlay);
  }

  const finishOverlay = liveMap?.querySelector('.match-finish-overlay');
  if(liveMap && finishOverlay && mapLeaderboard && finishOverlay.parentElement === mapLeaderboard){
    liveMap.appendChild(finishOverlay);
  }

  // Keep the victory culture modal independent from the compact Top 5 panel.
  const victoryOverlay = liveMap?.querySelector('.victory-modal-overlay');
  if(liveMap && victoryOverlay && mapLeaderboard && victoryOverlay.parentElement === mapLeaderboard){
    liveMap.appendChild(victoryOverlay);
  }
