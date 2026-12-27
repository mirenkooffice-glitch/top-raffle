/* ==========================================================================
   Main Application Controller — «ТОПЬ» Official Raffle Platform
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'top_raffle_state_v1';

  const els = {
    appShell: document.getElementById('appShell'),
    wheelStage: document.querySelector('.wheel-stage'),
    wheelCanvas: document.getElementById('wheelCanvas'),
    wheelPointer: document.getElementById('wheelPointer'),
    wheelCenterBtn: document.getElementById('wheelCenterBtn'),
    confettiCanvas: document.getElementById('confettiCanvas'),
    tickerValue: document.getElementById('tickerValue'),

    statUnitsCount: document.getElementById('statUnitsCount'),
    statTeamsCount: document.getElementById('statTeamsCount'),
    tabUnitsBadge: document.getElementById('tabUnitsBadge'),
    tabHistoryBadge: document.getElementById('tabHistoryBadge'),

    btnSoundToggle: document.getElementById('btnSoundToggle'),
    btnStageMode: document.getElementById('btnStageMode'),
    stageModeLabel: document.getElementById('stageModeLabel'),

    btnSpin: document.getElementById('btnSpin'),
    btnSpinText: document.getElementById('btnSpinText'),
    btnShuffle: document.getElementById('btnShuffle'),
    durBtns: document.querySelectorAll('.dur-btn'),

    // Prize Showcase & Controls
    prizePhotoStageTrigger: document.getElementById('prizePhotoStageTrigger'),
    stagePrizeImage: document.getElementById('stagePrizeImage'),
    stagePrizePlaceholder: document.getElementById('stagePrizePlaceholder'),
    stagePrizeTitle: document.getElementById('stagePrizeTitle'),
    stagePrizeSubtitle: document.getElementById('stagePrizeSubtitle'),
    stageEventLabel: document.getElementById('stageEventLabel'),

    inputPrizeName: document.getElementById('inputPrizeName'),
    inputPrizeSubtitle: document.getElementById('inputPrizeSubtitle'),
    photoDropzone: document.getElementById('photoDropzone'),
    inputPrizePhoto: document.getElementById('inputPrizePhoto'),
    sidebarPhotoPreviewWrap: document.getElementById('sidebarPhotoPreviewWrap'),
    sidebarPrizePreview: document.getElementById('sidebarPrizePreview'),
    photoDropzoneEmpty: document.getElementById('photoDropzoneEmpty'),
    btnToggleFit: document.getElementById('btnToggleFit'),
    btnChangePhoto: document.getElementById('btnChangePhoto'),
    btnRemovePhoto: document.getElementById('btnRemovePhoto'),
    chkAutoShuffle: document.getElementById('chkAutoShuffle'),
    chkAutoRemoveWinner: document.getElementById('chkAutoRemoveWinner'),

    // Tabs
    tabBtns: document.querySelectorAll('.tab-btn'),
    tabPanes: document.querySelectorAll('.tab-pane'),

    // CSV & Participants
    csvDropzone: document.getElementById('csvDropzone'),
    inputCsvFile: document.getElementById('inputCsvFile'),
    btnLoadSample: document.getElementById('btnLoadSample'),
    btnTogglePasteCsv: document.getElementById('btnTogglePasteCsv'),
    btnClearAll: document.getElementById('btnClearAll'),
    pasteCsvBox: document.getElementById('pasteCsvBox'),
    textareaPasteCsv: document.getElementById('textareaPasteCsv'),
    btnApplyPasteCsv: document.getElementById('btnApplyPasteCsv'),
    btnCancelPasteCsv: document.getElementById('btnCancelPasteCsv'),
    csvInfoBanner: document.getElementById('csvInfoBanner'),
    addMemberForm: document.getElementById('addMemberForm'),
    inputNewName: document.getElementById('inputNewName'),
    inputNewCount: document.getElementById('inputNewCount'),
    viewBtns: document.querySelectorAll('.view-btn'),
    inputSearchParticipant: document.getElementById('inputSearchParticipant'),
    participantsList: document.getElementById('participantsList'),

    // History
    btnCopyHistory: document.getElementById('btnCopyHistory'),
    btnClearHistory: document.getElementById('btnClearHistory'),
    historyList: document.getElementById('historyList'),

    // Winner Modal
    winnerModal: document.getElementById('winnerModal'),
    btnCloseModal: document.getElementById('btnCloseModal'),
    winnerModalName: document.getElementById('winnerModalName'),
    winnerModalMeta: document.getElementById('winnerModalMeta'),
    modalPrizeImg: document.getElementById('modalPrizeImg'),
    modalPrizeTitle: document.getElementById('modalPrizeTitle'),
    modalPrizeSub: document.getElementById('modalPrizeSub'),
    btnModalRemoveUnit: document.getElementById('btnModalRemoveUnit'),
    btnModalRemoveTeam: document.getElementById('btnModalRemoveTeam'),
    btnModalKeep: document.getElementById('btnModalKeep'),

    toastContainer: document.getElementById('toastContainer'),
  };

  const state = {
    prizeName: 'Главный приз площадки «Топь»',
    prizeSubtitle: 'Воскреска 27 декабря • Официальный розыгрыш',
    prizePhoto: null, // compressed data URL
    photoFitContain: false,
    sourceLabel: 'Воскреска 27 декабря',
    units: [],
    skippedEntries: [],
    history: [],
    spinDuration: 8500,
    autoShuffleOnLoad: true,
    autoRemoveWinner: false,
    soundEnabled: true,
    listView: 'teams', // 'teams' | 'units'
    searchQuery: '',
    currentWinner: null,
  };

  const sound = new window.TopSoundEngine();
  const confetti = new window.TopGoldConfetti(els.confettiCanvas);
  const wheel = new window.TopLuxuryWheel(els.wheelCanvas, {
    pointerEl: els.wheelPointer,
    onTick: (speedRatio) => {
      sound.playTick(speedRatio);
    },
    onPointerPass: (unit) => {
      if (unit) {
        els.tickerValue.textContent = unit.label;
      }
    },
    onSpinEnd: (winnerUnit) => {
      handleSpinFinished(winnerUnit);
    },
  });

  /* ---------- Utilities ---------- */
  function showToast(message) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    els.toastContainer.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3000);
  }

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const rand = window.crypto && window.crypto.getRandomValues
        ? window.crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296
        : Math.random();
      const j = Math.floor(rand * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  /**
   * Compress uploaded image cleanly to fit comfortably in localStorage
   */
  function compressImageFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Файл не является изображением'));
        img.onload = () => {
          const maxDim = 960;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          try {
            const dataUrl = canvas.toDataURL('image/webp', 0.86);
            resolve(dataUrl.startsWith('data:image/webp') ? dataUrl : canvas.toDataURL('image/jpeg', 0.86));
          } catch (_) {
            resolve(reader.result);
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function formatTime(iso) {
    try {
      const d = new Date(iso);
      return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    } catch (_) {
      return '';
    }
  }

  function getGroupedTeams() {
    const map = new Map();
    for (const u of state.units) {
      const key = u.teamName;
      if (!map.has(key)) {
        map.set(key, { teamName: key, teamId: u.teamId, units: [] });
      }
      map.get(key).units.push(u);
    }
    return Array.from(map.values());
  }

  /* ---------- Persistence ---------- */
  function saveState() {
    try {
      const payload = {
        prizeName: state.prizeName,
        prizeSubtitle: state.prizeSubtitle,
        prizePhoto: state.prizePhoto,
        photoFitContain: state.photoFitContain,
        sourceLabel: state.sourceLabel,
        units: state.units,
        skippedEntries: state.skippedEntries,
        history: state.history.slice(0, 60),
        spinDuration: state.spinDuration,
        autoShuffleOnLoad: state.autoShuffleOnLoad,
        autoRemoveWinner: state.autoRemoveWinner,
        soundEnabled: state.soundEnabled,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (_) {
      // Ignore quota errors (e.g. very large images)
    }
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const saved = JSON.parse(raw);
      if (saved && typeof saved === 'object') {
        if (typeof saved.prizeName === 'string') state.prizeName = saved.prizeName;
        if (typeof saved.prizeSubtitle === 'string') state.prizeSubtitle = saved.prizeSubtitle;
        if (saved.prizePhoto) state.prizePhoto = saved.prizePhoto;
        if (typeof saved.photoFitContain === 'boolean') state.photoFitContain = saved.photoFitContain;
        if (typeof saved.sourceLabel === 'string') state.sourceLabel = saved.sourceLabel;
        if (Array.isArray(saved.units)) state.units = saved.units;
        if (Array.isArray(saved.skippedEntries)) state.skippedEntries = saved.skippedEntries;
        if (Array.isArray(saved.history)) state.history = saved.history;
        if (typeof saved.spinDuration === 'number') state.spinDuration = saved.spinDuration;
        if (typeof saved.autoShuffleOnLoad === 'boolean') state.autoShuffleOnLoad = saved.autoShuffleOnLoad;
        if (typeof saved.autoRemoveWinner === 'boolean') state.autoRemoveWinner = saved.autoRemoveWinner;
        if (typeof saved.soundEnabled === 'boolean') state.soundEnabled = saved.soundEnabled;
        return true;
      }
    } catch (_) {
      return false;
    }
    return false;
  }

  /* ---------- Rendering ---------- */
  function renderPrize() {
    const title = state.prizeName.trim() || 'Выберите название приза';
    const sub = state.prizeSubtitle.trim();

    els.stagePrizeTitle.textContent = title;
    els.stagePrizeSubtitle.textContent = sub || 'Настройте название предмета и фото в панели «Лот»';
    els.stageEventLabel.textContent = state.sourceLabel || 'Список участников';

    if (els.inputPrizeName.value !== state.prizeName) {
      els.inputPrizeName.value = state.prizeName;
    }
    if (els.inputPrizeSubtitle.value !== state.prizeSubtitle) {
      els.inputPrizeSubtitle.value = state.prizeSubtitle;
    }

    if (state.prizePhoto) {
      els.stagePrizeImage.src = state.prizePhoto;
      els.stagePrizeImage.classList.remove('hidden');
      els.stagePrizeImage.classList.toggle('fit-contain', state.photoFitContain);
      els.stagePrizePlaceholder.classList.add('hidden');

      els.sidebarPrizePreview.src = state.prizePhoto;
      els.sidebarPrizePreview.classList.toggle('fit-contain', state.photoFitContain);
      els.sidebarPhotoPreviewWrap.classList.remove('hidden');
      els.photoDropzoneEmpty.classList.add('hidden');
      els.btnToggleFit.textContent = state.photoFitContain ? 'Обрезать' : 'Целиком';
    } else {
      els.stagePrizeImage.classList.add('hidden');
      els.stagePrizePlaceholder.classList.remove('hidden');
      els.sidebarPhotoPreviewWrap.classList.add('hidden');
      els.photoDropzoneEmpty.classList.remove('hidden');
    }
  }

  function renderStatsAndWheel(preserveHighlight = false) {
    const teams = getGroupedTeams();
    const unitCount = state.units.length;
    const teamCount = teams.length;

    els.statUnitsCount.textContent = String(unitCount);
    els.statTeamsCount.textContent = String(teamCount);
    els.tabUnitsBadge.textContent = String(unitCount);
    els.tabHistoryBadge.textContent = String(state.history.length);

    wheel.setUnits(state.units, preserveHighlight);

    const hasUnits = unitCount > 0;
    els.btnSpin.disabled = !hasUnits || wheel.isSpinning;
    els.wheelCenterBtn.disabled = !hasUnits || wheel.isSpinning;
    els.btnShuffle.disabled = unitCount < 2 || wheel.isSpinning;

    if (!wheel.isSpinning) {
      if (hasUnits) {
        const idx = wheel.getIndexAtPointer();
        els.tickerValue.textContent = idx >= 0 && state.units[idx] ? state.units[idx].label : 'Готово к запуску';
      } else {
        els.tickerValue.textContent = 'Добавьте участников';
      }
    }

    // Skipped / CSV info banner
    if (state.skippedEntries.length > 0) {
      const names = state.skippedEntries.map((s) => `${s.name} (0)`).join(', ');
      els.csvInfoBanner.textContent = `Пропущены записи с 0 игроков: ${names}`;
      els.csvInfoBanner.classList.remove('hidden');
    } else {
      els.csvInfoBanner.classList.add('hidden');
    }
  }

  function renderParticipantsList() {
    const query = state.searchQuery.trim().toLowerCase();
    els.participantsList.innerHTML = '';

    if (state.units.length === 0) {
      els.participantsList.innerHTML = '<div class="empty-state">Список пуст. Загрузите CSV-файл с участниками или добавьте игроков вручную.</div>';
      return;
    }

    const fragment = document.createDocumentFragment();

    if (state.listView === 'teams') {
      const teams = getGroupedTeams().filter((t) => !query || t.teamName.toLowerCase().includes(query));
      if (teams.length === 0) {
        els.participantsList.innerHTML = '<div class="empty-state">Никого не найдено по запросу.</div>';
        return;
      }

      teams.forEach((team) => {
        const firstUnitIdx = state.units.findIndex((u) => u.teamName === team.teamName);
        const swatch = wheel.getSwatchColor(Math.max(0, firstUnitIdx), state.units.length);
        const count = team.units.length;
        const chance = ((count / state.units.length) * 100).toFixed(1);

        const row = document.createElement('div');
        row.className = 'participant-row';
        row.innerHTML = `
          <div class="participant-left">
            <span class="swatch-dot" style="background:${swatch}"></span>
            <div style="min-width:0">
              <div class="participant-name"></div>
              <div class="participant-meta">${count} ${pluralUnit(count)} • шанс ${chance}%</div>
            </div>
          </div>
          <div class="participant-controls">
            <button type="button" class="stepper-btn" data-action="dec" title="Убрать 1 игрока">−</button>
            <span class="unit-count-pill">×${count}</span>
            <button type="button" class="stepper-btn" data-action="inc" title="Добавить 1 игрока">+</button>
            <button type="button" class="row-del-btn" data-action="del-team" title="Удалить команду">&times;</button>
          </div>
        `;
        row.querySelector('.participant-name').textContent = team.teamName;
        row.querySelector('[data-action="dec"]').addEventListener('click', () => adjustTeamCount(team.teamName, -1));
        row.querySelector('[data-action="inc"]').addEventListener('click', () => adjustTeamCount(team.teamName, +1));
        row.querySelector('[data-action="del-team"]').addEventListener('click', () => removeTeam(team.teamName));
        fragment.appendChild(row);
      });
    } else {
      // Individual units view
      const filtered = state.units
        .map((u, idx) => ({ unit: u, idx }))
        .filter(({ unit }) => !query || unit.label.toLowerCase().includes(query) || unit.teamName.toLowerCase().includes(query));

      if (filtered.length === 0) {
        els.participantsList.innerHTML = '<div class="empty-state">Юниты не найдены.</div>';
        return;
      }

      filtered.forEach(({ unit, idx }) => {
        const swatch = wheel.getSwatchColor(idx, state.units.length);
        const row = document.createElement('div');
        row.className = 'participant-row';
        row.innerHTML = `
          <div class="participant-left">
            <span class="swatch-dot" style="background:${swatch}"></span>
            <div style="min-width:0">
              <div class="participant-name"></div>
              <div class="participant-meta">Сектор #${idx + 1}</div>
            </div>
          </div>
          <div class="participant-controls">
            <button type="button" class="row-del-btn" title="Удалить юнита">&times;</button>
          </div>
        `;
        row.querySelector('.participant-name').textContent = unit.label;
        row.querySelector('.row-del-btn').addEventListener('click', () => removeUnitById(unit.id));
        fragment.appendChild(row);
      });
    }

    els.participantsList.appendChild(fragment);
  }

  function renderHistory() {
    els.tabHistoryBadge.textContent = String(state.history.length);
    els.historyList.innerHTML = '';

    if (state.history.length === 0) {
      els.historyList.innerHTML = '<div class="empty-state">Пока не проведено ни одного розыгрыша. Запустите колесо, чтобы определить первого победителя!</div>';
      return;
    }

    const fragment = document.createDocumentFragment();
    state.history.forEach((item, index) => {
      const el = document.createElement('div');
      el.className = 'history-item';

      const thumbHtml = item.prizePhoto
        ? `<img class="history-thumb" src="${item.prizePhoto}" alt="" />`
        : `<div class="history-thumb-placeholder">#${state.history.length - index}</div>`;

      el.innerHTML = `
        ${thumbHtml}
        <div class="history-body">
          <div class="history-winner"></div>
          <div class="history-prize"></div>
          <div class="history-time"></div>
        </div>
      `;
      el.querySelector('.history-winner').textContent = item.winnerLabel;
      el.querySelector('.history-prize').textContent = item.prizeName;
      el.querySelector('.history-time').textContent = `${formatTime(item.timestamp)} • из ${item.totalUnits} юнитов`;
      fragment.appendChild(el);
    });

    els.historyList.appendChild(fragment);
  }

  function pluralUnit(n) {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return 'юнит';
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'юнита';
    return 'юнитов';
  }

  function renderAll() {
    renderPrize();
    renderStatsAndWheel();
    renderParticipantsList();
    renderHistory();

    els.chkAutoShuffle.checked = state.autoShuffleOnLoad;
    els.chkAutoRemoveWinner.checked = state.autoRemoveWinner;
    els.btnSoundToggle.setAttribute('aria-pressed', String(state.soundEnabled));
    sound.setEnabled(state.soundEnabled);

    els.durBtns.forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.duration) === state.spinDuration);
    });
  }

  /* ---------- Participant Mutations ---------- */
  function renumberTeamUnits(teamName) {
    const teamUnits = state.units.filter((u) => u.teamName === teamName);
    const total = teamUnits.length;
    teamUnits.forEach((u, i) => {
      u.unitIndex = i + 1;
      u.teamSize = total;
      u.label = total === 1 ? teamName : `${teamName} #${i + 1}`;
    });
  }

  function adjustTeamCount(teamName, delta) {
    if (wheel.isSpinning) return;
    if (delta > 0) {
      const existing = state.units.find((u) => u.teamName === teamName);
      const teamId = existing ? existing.teamId : `team_${Date.now()}`;
      state.units.push({
        id: `${teamId}_u_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        teamId,
        teamName,
        unitIndex: 1,
        teamSize: 1,
        label: teamName,
      });
      renumberTeamUnits(teamName);
    } else {
      for (let i = state.units.length - 1; i >= 0; i--) {
        if (state.units[i].teamName === teamName) {
          state.units.splice(i, 1);
          break;
        }
      }
      renumberTeamUnits(teamName);
    }
    saveState();
    renderStatsAndWheel();
    renderParticipantsList();
  }

  function removeTeam(teamName) {
    if (wheel.isSpinning) return;
    state.units = state.units.filter((u) => u.teamName !== teamName);
    saveState();
    renderStatsAndWheel();
    renderParticipantsList();
    showToast(`Удалена команда «${teamName}»`);
  }

  function removeUnitById(unitId, silent = false) {
    if (wheel.isSpinning) return;
    const found = state.units.find((u) => u.id === unitId);
    if (!found) return;
    state.units = state.units.filter((u) => u.id !== unitId);
    saveState();
    renderStatsAndWheel();
    renderParticipantsList();
    if (!silent) {
      showToast(`Юнит «${found.label}» исключён из колеса`);
    }
  }

  function loadCsvText(text, sourceName) {
    if (wheel.isSpinning) return;
    const parsed = window.TopCsvParser.parseParticipantsCsv(text);
    if (parsed.units.length === 0) {
      showToast('Не удалось найти участников в CSV. Проверьте формат колонок.');
      return;
    }

    state.units = state.autoShuffleOnLoad ? shuffleArray(parsed.units) : parsed.units;
    state.skippedEntries = parsed.skipped;
    state.sourceLabel = sourceName
      ? sourceName.replace(/\.csv$/i, '').replace(/^\d{4}-\d{2}-\d{2}\s*/, '').trim() || sourceName
      : 'Загруженный список';

    saveState();
    renderPrize();
    renderStatsAndWheel();
    renderParticipantsList();

    const skippedNote = parsed.skipped.length > 0 ? ` (пропущено с 0 игроков: ${parsed.skipped.length})` : '';
    showToast(`Загружено: ${parsed.units.length} ${pluralUnit(parsed.units.length)} из ${parsed.teams.length} команд${skippedNote}`);
  }

  /* ---------- Spin & Winner Flow ---------- */
  function startSpin() {
    if (wheel.isSpinning) return;
    if (state.units.length === 0) {
      showToast('Сначала загрузите участников на колесо');
      return;
    }

    sound.ensureContext();
    els.wheelStage.classList.add('spinning');
    els.btnSpin.disabled = true;
    els.wheelCenterBtn.disabled = true;
    els.btnShuffle.disabled = true;
    els.btnSpinText.textContent = 'ВРАЩАЕТСЯ...';

    wheel.spin(state.spinDuration);
  }

  function handleSpinFinished(winnerUnit) {
    els.wheelStage.classList.remove('spinning');
    els.btnSpinText.textContent = 'КРУТИТЬ КОЛЕСО';

    if (!winnerUnit) {
      renderStatsAndWheel();
      return;
    }

    state.currentWinner = winnerUnit;
    const totalUnits = state.units.length;
    const teamUnitsCount = state.units.filter((u) => u.teamName === winnerUnit.teamName).length;

    // Save to history
    state.history.unshift({
      id: `win_${Date.now()}`,
      winnerLabel: winnerUnit.label,
      teamName: winnerUnit.teamName,
      prizeName: state.prizeName.trim() || 'Приз площадки «Топь»',
      prizePhoto: state.prizePhoto || null,
      totalUnits,
      timestamp: new Date().toISOString(),
    });
    saveState();
    renderHistory();

    // Sound + Confetti celebration
    sound.playVictory();
    confetti.burst(150);

    // Populate Winner Modal
    els.winnerModalName.textContent = winnerUnit.label;
    const teamChanceText = teamUnitsCount > 1
      ? `Команда: ${winnerUnit.teamName} (${teamUnitsCount} юнитов на колесе) • всего ${totalUnits}`
      : `Одиночный участник • шанс был 1 из ${totalUnits}`;
    els.winnerModalMeta.textContent = teamChanceText;

    els.modalPrizeTitle.textContent = state.prizeName.trim() || 'Главный приз площадки «Топь»';
    els.modalPrizeSub.textContent = state.prizeSubtitle.trim() || 'Патриотическая спортивная площадка «Топь»';

    if (state.prizePhoto) {
      els.modalPrizeImg.src = state.prizePhoto;
      els.modalPrizeImg.classList.remove('hidden');
      els.modalPrizeImg.classList.toggle('fit-contain', state.photoFitContain);
    } else {
      els.modalPrizeImg.classList.add('hidden');
    }

    // Show "Remove whole team" button only if team has >1 active units
    if (teamUnitsCount > 1) {
      els.btnModalRemoveTeam.textContent = `Исключить всю команду «${winnerUnit.teamName}» (${teamUnitsCount})`;
      els.btnModalRemoveTeam.classList.remove('hidden');
    } else {
      els.btnModalRemoveTeam.classList.add('hidden');
    }

    // Auto-remove if toggle is on
    if (state.autoRemoveWinner) {
      removeUnitById(winnerUnit.id, true);
      els.btnModalRemoveUnit.classList.add('hidden');
      els.btnModalKeep.textContent = 'Продолжить розыгрыш';
    } else {
      els.btnModalRemoveUnit.classList.remove('hidden');
      els.btnModalKeep.textContent = 'Оставить в колесе';
    }

    els.winnerModal.classList.remove('hidden');
    renderStatsAndWheel(!state.autoRemoveWinner);
  }

  function closeWinnerModal() {
    els.winnerModal.classList.add('hidden');
    state.currentWinner = null;
  }

  /* ---------- Event Wiring ---------- */
  function bindEvents() {
    // Tabs
    els.tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab;
        els.tabBtns.forEach((b) => {
          const active = b.dataset.tab === tab;
          b.classList.toggle('active', active);
          b.setAttribute('aria-selected', String(active));
        });
        els.tabPanes.forEach((p) => {
          p.classList.toggle('active', p.id === `tab-${tab}`);
        });
      });
    });

    // Spin & Shuffle
    els.btnSpin.addEventListener('click', startSpin);
    els.wheelCenterBtn.addEventListener('click', startSpin);

    els.btnShuffle.addEventListener('click', () => {
      if (wheel.isSpinning || state.units.length < 2) return;
      state.units = shuffleArray(state.units);
      saveState();
      renderStatsAndWheel();
      renderParticipantsList();
      showToast('Сектора на колесе перемешаны');
    });

    els.durBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.spinDuration = Number(btn.dataset.duration);
        els.durBtns.forEach((b) => b.classList.toggle('active', b === btn));
        saveState();
      });
    });

    // Sound Toggle
    els.btnSoundToggle.addEventListener('click', () => {
      state.soundEnabled = !state.soundEnabled;
      sound.setEnabled(state.soundEnabled);
      els.btnSoundToggle.setAttribute('aria-pressed', String(state.soundEnabled));
      saveState();
      if (state.soundEnabled) sound.playTick(0.7);
    });

    // Stage Mode Toggle
    els.btnStageMode.addEventListener('click', () => {
      const isStage = els.appShell.classList.toggle('stage-mode');
      els.stageModeLabel.textContent = isStage ? 'Панель' : 'Экран';
      setTimeout(() => {
        wheel.setupCanvasResolution();
        wheel.draw();
      }, 60);
    });

    // Prize Text Inputs
    els.inputPrizeName.addEventListener('input', (e) => {
      state.prizeName = e.target.value;
      renderPrize();
      saveState();
    });

    els.inputPrizeSubtitle.addEventListener('input', (e) => {
      state.prizeSubtitle = e.target.value;
      renderPrize();
      saveState();
    });

    // Prize Photo Upload (Click + Drag&Drop + Clipboard Paste)
    const handleImageFile = async (file) => {
      if (!file || !file.type.startsWith('image/')) {
        showToast('Выберите файл изображения (JPG, PNG, WEBP)');
        return;
      }
      try {
        state.prizePhoto = await compressImageFile(file);
        renderPrize();
        saveState();
        showToast('Фото лота обновлено');
      } catch (err) {
        showToast(err.message || 'Ошибка загрузки изображения');
      }
    };

    els.photoDropzone.addEventListener('click', (e) => {
      if (e.target.closest('.photo-preview-actions')) return;
      els.inputPrizePhoto.click();
    });

    els.prizePhotoStageTrigger.addEventListener('click', () => {
      els.inputPrizePhoto.click();
    });

    els.btnChangePhoto.addEventListener('click', (e) => {
      e.stopPropagation();
      els.inputPrizePhoto.click();
    });

    els.btnToggleFit.addEventListener('click', (e) => {
      e.stopPropagation();
      state.photoFitContain = !state.photoFitContain;
      renderPrize();
      saveState();
    });

    els.btnRemovePhoto.addEventListener('click', (e) => {
      e.stopPropagation();
      state.prizePhoto = null;
      els.inputPrizePhoto.value = '';
      renderPrize();
      saveState();
      showToast('Фото удалено');
    });

    els.inputPrizePhoto.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handleImageFile(file);
    });

    // Drag & Drop for Photo on both sidebar dropzone and stage frame
    [els.photoDropzone, els.prizePhotoStageTrigger].forEach((zone) => {
      zone.addEventListener('dragover', (e) => {
        e.preventDefault();
        zone.classList.add('drag-over');
      });
      zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
      zone.addEventListener('drop', (e) => {
        e.preventDefault();
        zone.classList.remove('drag-over');
        const file = e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) handleImageFile(file);
      });
    });

    // Global Paste Image (Ctrl+V anywhere!)
    window.addEventListener('paste', (e) => {
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      for (const item of items) {
        if (item.type && item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            handleImageFile(file);
            break;
          }
        }
      }
    });

    // Settings checkboxes
    els.chkAutoShuffle.addEventListener('change', (e) => {
      state.autoShuffleOnLoad = e.target.checked;
      saveState();
    });

    els.chkAutoRemoveWinner.addEventListener('change', (e) => {
      state.autoRemoveWinner = e.target.checked;
      saveState();
    });

    // CSV File Upload (Click + Drag&Drop)
    const handleCsvFile = (file) => {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const text = window.TopCsvParser.decodeFileBuffer(reader.result);
        loadCsvText(text, file.name);
      };
      reader.onerror = () => showToast('Ошибка чтения CSV-файла');
      reader.readAsArrayBuffer(file);
    };

    els.csvDropzone.addEventListener('click', () => els.inputCsvFile.click());
    els.inputCsvFile.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) {
        handleCsvFile(file);
        e.target.value = '';
      }
    });

    els.csvDropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      els.csvDropzone.classList.add('drag-over');
    });
    els.csvDropzone.addEventListener('dragleave', () => els.csvDropzone.classList.remove('drag-over'));
    els.csvDropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      els.csvDropzone.classList.remove('drag-over');
      const file = e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) handleCsvFile(file);
    });

    // Sample CSV button
    els.btnLoadSample.addEventListener('click', () => {
      loadCsvText(window.TopCsvParser.SAMPLE_CSV_TEXT, window.TopCsvParser.SAMPLE_CSV_NAME);
    });

    // Paste CSV toggle
    els.btnTogglePasteCsv.addEventListener('click', () => {
      els.pasteCsvBox.classList.toggle('hidden');
      if (!els.pasteCsvBox.classList.contains('hidden')) {
        els.textareaPasteCsv.focus();
      }
    });

    els.btnCancelPasteCsv.addEventListener('click', () => {
      els.pasteCsvBox.classList.add('hidden');
    });

    els.btnApplyPasteCsv.addEventListener('click', () => {
      const raw = els.textareaPasteCsv.value.trim();
      if (!raw) {
        showToast('Вставьте текст со списком участников');
        return;
      }
      loadCsvText(raw, 'Вставленный список');
      els.textareaPasteCsv.value = '';
      els.pasteCsvBox.classList.add('hidden');
    });

    els.btnClearAll.addEventListener('click', () => {
      if (wheel.isSpinning) return;
      state.units = [];
      state.skippedEntries = [];
      state.sourceLabel = 'Пустой список';
      saveState();
      renderPrize();
      renderStatsAndWheel();
      renderParticipantsList();
      showToast('Список участников очищен');
    });

    // Manual Add Member
    els.addMemberForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (wheel.isSpinning) return;
      const name = els.inputNewName.value.trim().replace(/\s+/g, ' ');
      const count = Math.max(1, Math.min(200, parseInt(els.inputNewCount.value, 10) || 1));
      if (!name) return;

      const existing = state.units.find((u) => u.teamName.toLowerCase() === name.toLowerCase());
      const canonicalName = existing ? existing.teamName : name;
      const teamId = existing ? existing.teamId : `manual_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;

      for (let i = 0; i < count; i++) {
        state.units.push({
          id: `${teamId}_m_${Date.now()}_${i}`,
          teamId,
          teamName: canonicalName,
          unitIndex: 1,
          teamSize: 1,
          label: canonicalName,
        });
      }
      renumberTeamUnits(canonicalName);

      els.inputNewName.value = '';
      els.inputNewCount.value = '1';
      saveState();
      renderStatsAndWheel();
      renderParticipantsList();
      showToast(`Добавлено: ${canonicalName} (×${count})`);
    });

    // List View Switch & Search
    els.viewBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.listView = btn.dataset.view;
        els.viewBtns.forEach((b) => b.classList.toggle('active', b === btn));
        renderParticipantsList();
      });
    });

    els.inputSearchParticipant.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderParticipantsList();
    });

    // History Actions
    els.btnCopyHistory.addEventListener('click', async () => {
      if (state.history.length === 0) {
        showToast('История розыгрышей пока пуста');
        return;
      }
      const lines = [
        '🏆 Итоги розыгрыша — Патриотическая спортивная площадка «ТОПЬ»',
        '',
        ...state.history.map((h, i) => `${i + 1}. ${h.winnerLabel} — ${h.prizeName}`),
      ];
      try {
        await navigator.clipboard.writeText(lines.join('\n'));
        showToast('Итоги скопированы в буфер обмена');
      } catch (_) {
        showToast('Не удалось скопировать автоматически');
      }
    });

    els.btnClearHistory.addEventListener('click', () => {
      state.history = [];
      saveState();
      renderHistory();
      showToast('История очищена');
    });

    // Modal Actions
    els.btnCloseModal.addEventListener('click', closeWinnerModal);
    els.btnModalKeep.addEventListener('click', closeWinnerModal);

    els.btnModalRemoveUnit.addEventListener('click', () => {
      if (state.currentWinner) {
        removeUnitById(state.currentWinner.id);
      }
      closeWinnerModal();
    });

    els.btnModalRemoveTeam.addEventListener('click', () => {
      if (state.currentWinner) {
        removeTeam(state.currentWinner.teamName);
      }
      closeWinnerModal();
    });

    els.winnerModal.addEventListener('click', (e) => {
      if (e.target === els.winnerModal) closeWinnerModal();
    });

    // Keyboard shortcuts: Space to spin, Esc to close modal
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !els.winnerModal.classList.contains('hidden')) {
        closeWinnerModal();
        return;
      }
      const tag = document.activeElement && document.activeElement.tagName;
      if (e.code === 'Space' && tag !== 'INPUT' && tag !== 'TEXTAREA' && els.winnerModal.classList.contains('hidden')) {
        e.preventDefault();
        startSpin();
      }
    });
  }

  /* ---------- Init ---------- */
  function init() {
    bindEvents();
    const hadSaved = loadState();
    if (!hadSaved || state.units.length === 0) {
      // Pre-load the user's "Воскреска 27 декабря" CSV so the wheel is immediately ready and impressive!
      const parsed = window.TopCsvParser.parseParticipantsCsv(window.TopCsvParser.SAMPLE_CSV_TEXT);
      state.units = shuffleArray(parsed.units);
      state.skippedEntries = parsed.skipped;
      state.sourceLabel = 'Воскреска 27 декабря';
      saveState();
    }
    renderAll();
  }

  init();
})();
