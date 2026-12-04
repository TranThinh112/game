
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

  initSimUserPicker();
  initStrikeUnlockHud();
  initIntelCommentFeeds();

  function initIntelCommentFeeds(){
    const intelPanel = document.querySelector('.intel-panel');
    const warCard = intelPanel?.querySelector('.intel-war-card');
    if(!intelPanel || !warCard || intelPanel.querySelector('.intel-feed-grid')) return;

    const sourceLabel = [
      ['war', '📡 NHẬT KÝ CHIẾN SỰ', 'intel-war-feed'],
      ['auto', '🤖 COMMENT AUTO-WAR', 'intel-auto-feed'],
      ['viewer', '💬 COMMENT VIEWER LIVE', 'intel-viewer-feed'],
      ['speech', '🎙️ THOẠI AI SẮP TỚI', 'intel-speech-feed']
    ];
    const grid = document.createElement('div');
    grid.className = 'intel-feed-grid';

    const warHeader = warCard.querySelector('.card-label');
    const warLog = warCard.querySelector('#war-log-stream');
    sourceLabel.forEach(([source, label, className]) => {
      const card = document.createElement('section');
      card.className = 'intel-feed-card ' + className;
      card.dataset.feedSource = source;
      card.innerHTML = '<div class="intel-feed-title"><span>' + label + '</span></div>';
      if(source === 'war'){
        if(warHeader) card.querySelector('.intel-feed-title').append(warHeader.querySelector('button') || document.createTextNode(''));
        if(warLog) card.appendChild(warLog);
      } else if(source === 'speech') {
        card.innerHTML += '<div id="next-ai-speech-state" class="intel-speech-state">CHƯA CÓ THOẠI CHỜ</div><div id="next-ai-speech-text" class="intel-speech-text">AI chưa có câu thoại tiếp theo.</div><div id="next-ai-speech-queue" class="intel-speech-queue"></div>';
      } else {
        const stream = document.createElement('div');
        stream.id = source === 'auto' ? 'auto-comment-stream' : 'viewer-comment-stream';
        stream.className = 'intel-comment-stream';
        card.appendChild(stream);
      }
      grid.appendChild(card);
    });
    warCard.replaceWith(grid);
  }

  function initStrikeUnlockHud(){
    if(document.getElementById('strike-unlock-hud')) return;
    const hud = document.createElement('div');
    hud.id = 'strike-unlock-hud';
    hud.className = 'strike-unlock-hud';
    hud.innerHTML = '<div class="strike-unlock-locked"><span class="strike-unlock-icon">✈️</span><span class="strike-unlock-icon">⚓</span><span class="strike-unlock-bases">(HCM, HN)</span><strong class="strike-unlock-countdown" id="strike-unlock-countdown">03:00</strong></div><div class="strike-unlock-ready"><div>HCM <span id="strike-hcm-mb">MB SẴN SÀNG</span> · <span id="strike-hcm-tc">TC SẴN SÀNG</span></div><div>HN&nbsp;&nbsp; <span id="strike-hn-mb">MB SẴN SÀNG</span> · <span id="strike-hn-tc">TC SẴN SÀNG</span></div></div>';
    const live = document.getElementById('live') || document.body;
    live.appendChild(hud);

    const guide = document.createElement('div');
    guide.id = 'strike-guide';
    guide.className = 'strike-guide';
    guide.innerHTML = [
      '<div><b>72 - 51</b>: Điều động bộ binh</div>',
      '<div><b>51 - 72 TC</b>: Điều động tàu chiến</div>',
      '<div><b>51 - 72 MB</b>: Điều động máy bay</div>',
      '<div class="strike-guide-note">*** Bộ binh chỉ tấn công tỉnh giáp ranh ***</div>'
    ].join('');
    live.appendChild(guide);
    const update = () => {
      const seconds = typeof window.getLongRangeStrikeRemainingSeconds === 'function' ? window.getLongRangeStrikeRemainingSeconds() : 180;
      const unlocked = seconds <= 0;
      const clock = document.getElementById('strike-unlock-countdown');
      if(clock) clock.textContent = unlocked ? 'SẴN SÀNG' : String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
      hud.classList.toggle('ready', unlocked);
      const status = typeof window.getMajorStrikeCooldownStatus === 'function' ? window.getMajorStrikeCooldownStatus() : null;
      const setStatus = (id, label, value, mode) => {
        const element = document.getElementById(id);
        if(!element) return;
        element.textContent = mode + ' ' + (value > 0 ? String(value).padStart(2, '0') + 's' : 'SẴN SÀNG');
        element.classList.toggle('cooldown', value > 0);
      };
      if(status){
        const hcm = status.rows.find(row => row.id === 'tp_hcm');
        const hn = status.rows.find(row => row.id === 'ha_noi');
        if(hcm){ setStatus('strike-hcm-mb', 'HCM', hcm.MB, 'MB'); setStatus('strike-hcm-tc', 'HCM', hcm.TC, 'TC'); }
        if(hn){ setStatus('strike-hn-mb', 'HN', hn.MB, 'MB'); setStatus('strike-hn-tc', 'HN', hn.TC, 'TC'); }
      }
    };
    update();
    setInterval(update, 1000);
  }

  function initSimUserPicker(){
    const input = document.getElementById('sim-user');
    if(!input || document.getElementById('sim-user-picker')) return;
    const users = [
      { name: 'Nam', avatar: '/maps/vietnam-63/assets/avatars/nam.jpg' },
      { name: 'Tú', avatar: '/maps/vietnam-63/assets/avatars/tu.jpg' },
      { name: 'Hải', avatar: '/maps/vietnam-63/assets/avatars/hai.jpg' },
      { name: 'Long', avatar: '/maps/vietnam-63/assets/avatars/long.jpg' },
      { name: 'Lâm', avatar: '/maps/vietnam-63/assets/avatars/lam.jpg' }
    ];
    const picker = document.createElement('div');
    picker.id = 'sim-user-picker';
    picker.className = 'sim-user-picker';
    picker.innerHTML = '<button type="button" class="sim-user-select" aria-haspopup="listbox" aria-expanded="false"><img class="sim-user-avatar" alt=""><span class="sim-user-label"></span><span class="sim-user-chevron">▾</span></button><div class="sim-user-options" role="listbox"></div>';
    input.style.display = 'none';
    input.parentElement.insertBefore(picker, input);
    const commentInput = document.getElementById('sim-comment');
    const formRow = input.closest('.form-row');
    if(commentInput && formRow){
      formRow.classList.add('sim-user-comment-row');
      formRow.appendChild(commentInput);
      const regionSelect = document.getElementById('sim-region');
      if(regionSelect) regionSelect.style.display = 'none';
    }
    const select = picker.querySelector('.sim-user-select');
    const avatar = picker.querySelector('.sim-user-avatar');
    const label = picker.querySelector('.sim-user-label');
    const options = picker.querySelector('.sim-user-options');
    const choose = user => {
      input.value = user.name;
      input.dataset.avatar = user.avatar;
      avatar.src = user.avatar;
      label.textContent = user.name;
      options.classList.remove('open');
      select.setAttribute('aria-expanded', 'false');
    };
    users.forEach(user => {
      const option = document.createElement('button');
      option.type = 'button';
      option.className = 'sim-user-option';
      option.setAttribute('role', 'option');
      option.innerHTML = '<img class="sim-user-avatar" src="' + user.avatar + '" alt=""><span>' + user.name + '</span>';
      option.addEventListener('click', () => choose(user));
      options.appendChild(option);
    });
    select.addEventListener('click', () => {
      const open = options.classList.toggle('open');
      select.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', event => {
      if(!picker.contains(event.target)){
        options.classList.remove('open');
        select.setAttribute('aria-expanded', 'false');
      }
    });
    choose(users.find(user => user.name === input.value) || users[0]);
  }
