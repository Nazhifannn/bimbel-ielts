(function () {
  const STORAGE_KEY = 'ielts_prep_pro_v1';

  const defaultState = {
    theme: 'light',
    examDate: '2026-12-27',
    targetBand: '7.5',
    customVocab: [],
    srs: {}, // wordId -> 'learning' | 'review' | 'mastered'
    errors: [],
    history: [], // { type, title, band, date, summary }
    grammarScores: {} // lessonId -> score
  };

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return { ...defaultState, ...saved, customVocab: saved.customVocab || [], srs: saved.srs || {}, errors: saved.errors || [], history: saved.history || [], grammarScores: saved.grammarScores || {} };
    } catch {
      return { ...defaultState };
    }
  }

  let state = loadState();
  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    updateStats();
  }

  function toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('show'), 2600);
  }

  function esc(str) {
    return String(str || '').replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s]));
  }

  function roundIelts(val) {
    const floor = Math.floor(val);
    const frac = val - floor;
    if (frac < 0.25) return floor;
    if (frac < 0.75) return floor + 0.5;
    return floor + 1;
  }

  function getAllVocab() {
    return [...state.customVocab, ...window.IELTS_DATA.vocab];
  }

  // Theme
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
  }
  applyTheme();
  document.getElementById('themeToggle').addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
    saveState();
  });

  // Navigation
  const pageMeta = {
    dashboard: ['Dashboard', 'Ringkasan latihan, skor estimasi, dan fokus harian Anda.'],
    speaking: ['AI Speaking Lab', 'Simulasi penguji suara interaktif Part 1, 2, dan 3 ala GoPrep.'],
    writing: ['Writing Evaluator', 'Evaluasi esai & laporan berdasarkan 4 kriteria resmi IELTS.'],
    grammar: ['Grammar Studio', 'Materi grammar kunci untuk Writing + kuis evaluasi instan.'],
    vocab: ['Vocab Bank (Basic → Advanced)', 'Flashcard 3D, pengucapan audio, dan tambah kosakata sendiri.'],
    errors: ['Error Log', 'Daftar kesalahan terekam agar tidak terulang saat hari ujian.'],
    tools: ['Band Calc & Tips', 'Kalkulator skor resmi IELTS dan strategi hari ujian.']
  };

  function switchView(viewId) {
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + viewId));
    document.querySelectorAll('[data-view]').forEach(btn => btn.classList.toggle('active', btn.dataset.view === viewId));
    if (pageMeta[viewId]) {
      document.getElementById('pageTitle').textContent = pageMeta[viewId][0];
      document.getElementById('pageSubtitle').textContent = pageMeta[viewId][1];
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  document.querySelectorAll('[data-view]').forEach(btn => btn.addEventListener('click', () => switchView(btn.dataset.view)));
  document.querySelectorAll('[data-goto]').forEach(btn => btn.addEventListener('click', () => switchView(btn.dataset.goto)));

  // Modals
  function openModal(id) { document.getElementById(id).classList.add('open'); }
  function closeModal(id) { document.getElementById(id).classList.remove('open'); }
  document.querySelectorAll('[data-close]').forEach(btn => btn.addEventListener('click', () => closeModal(btn.dataset.close)));
  document.querySelectorAll('.modal-backdrop').forEach(bg => bg.addEventListener('click', e => { if (e.target === bg) bg.classList.remove('open'); }));

  document.getElementById('openSettingsBtn').addEventListener('click', () => {
    document.getElementById('settingsExamDate').value = state.examDate;
    document.getElementById('settingsTargetBand').value = state.targetBand;
    openModal('settingsModal');
  });
  document.getElementById('settingsForm').addEventListener('submit', e => {
    e.preventDefault();
    state.examDate = document.getElementById('settingsExamDate').value || state.examDate;
    state.targetBand = document.getElementById('settingsTargetBand').value;
    saveState();
    closeModal('settingsModal');
    toast('Pengaturan ujian diperbarui!');
  });

  // Countdown & Stats
  function updateStats() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const exam = new Date(state.examDate + 'T00:00:00');
    const diffDays = Math.ceil((exam - today) / (1000 * 60 * 60 * 24));
    const pill = document.getElementById('countdownPill');
    pill.textContent = diffDays > 0 ? `⏳ H-${diffDays} Menuju IELTS` : diffDays === 0 ? '🎯 Hari Ujian!' : 'IELTS Selesai';
    document.getElementById('statCountdownText').textContent = `Ujian: ${state.examDate}`;
    document.getElementById('statTargetBand').textContent = state.targetBand;
    document.getElementById('heroTargetBand').textContent = state.targetBand;

    const allVocab = getAllVocab();
    const mastered = allVocab.filter(v => state.srs[v.id] === 'mastered').length;
    document.getElementById('statVocabMastered').textContent = `${mastered} / ${allVocab.length}`;
    document.getElementById('statVocabCustom').textContent = `${state.customVocab.length} kata kustom ditambahkan`;

    document.getElementById('statSessions').textContent = state.history.length;
    document.getElementById('statLastBand').textContent = state.history.length ? `Terakhir: Band ${state.history[0].band}` : 'Belum ada estimasi band';

    const openErrors = state.errors.filter(e => e.status === 'open').length;
    document.getElementById('statOpenErrors').textContent = openErrors;
    const badge = document.getElementById('errorNavBadge');
    badge.textContent = openErrors;
    badge.style.display = openErrors > 0 ? 'inline-block' : 'none';

    renderRecentHistory();
  }

  function renderRecentHistory() {
    const box = document.getElementById('recentHistory');
    if (!state.history.length) {
      box.innerHTML = '<p class="muted">Belum ada riwayat sesi. Mulai latihan Speaking atau Writing untuk melihat progres Band Score Anda di sini.</p>';
      return;
    }
    box.innerHTML = state.history.slice(0, 5).map(h => `
      <div class="highlight-box space-between">
        <div>
          <strong>${esc(h.type)} · ${esc(h.title)}</strong>
          <p class="muted">${esc(h.summary)} (${esc(h.date)})</p>
        </div>
        <span class="badge badge-primary">Band ${esc(h.band)}</span>
      </div>
    `).join('');
  }

  function logError(skill, category, wrong, fix, note) {
    if (!wrong || state.errors.some(e => e.wrong.toLowerCase() === wrong.toLowerCase() && e.status === 'open')) return;
    state.errors.unshift({
      id: 'err_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      skill, category, wrong, fix, note, status: 'open',
      date: new Date().toLocaleDateString('id-ID')
    });
    saveState();
    renderErrors();
  }

  // Grammar Checker Rules (Tailored for IELTS + Indonesian learners)
  const COMMON_RULES = [
    { re: /\balthough\b[^.!?]{1,90}\bbut\b/i, cat: 'Grammar', msg: 'Jangan gunakan "although" dan "but" dalam satu kalimat.', fix: 'Hapus "but" atau ganti "although" dengan struktur terpisah.' },
    { re: /\bdespite of\b/i, cat: 'Grammar', msg: '"Despite" tidak pernah diikuti "of".', fix: 'Gunakan "despite + noun/V-ing" atau "in spite of".' },
    { re: /\bdiscuss about\b/i, cat: 'Preposition', msg: '"Discuss" tidak memakai preposisi "about".', fix: 'Gunakan "discuss + topik" (mis. discuss the issue).' },
    { re: /\b(informations|advices|equipments|knowledges|researches|evidences)\b/i, cat: 'Uncountable Noun', msg: 'Kata benda tak terhitung (uncountable) tidak boleh ditambah "-s".', fix: 'Hapus akhiran "-s" (information, advice, equipment, knowledge, research).' },
    { re: /\bmore (better|worse|easier|harder|faster|bigger|smaller)\b/i, cat: 'Grammar', msg: 'Double comparative tidak tepat secara akademik.', fix: 'Hapus "more" (mis. "far better", "significantly easier").' },
    { re: /\bpeople is\b/i, cat: 'Subject-Verb', msg: '"People" selalu berbentuk jamak (plural).', fix: 'Gunakan "people are / people have".' },
    { re: /\bdepend of\b/i, cat: 'Preposition', msg: 'Preposisi yang benar untuk "depend" adalah "on".', fix: 'Gunakan "depend on".' },
    { re: /\bbecause\b[^.!?]{1,90}\bso\b/i, cat: 'Grammar', msg: 'Jangan menggabungkan "because" dan "so" dalam satu kalimat.', fix: 'Pilih salah satu: "Because A, B" atau "A, so B".' },
    { re: /\b(don't|can't|won't|isn't|aren't|doesn't|didn't|i'm|it's|they're|we're)\b/i, cat: 'Academic Tone', msg: 'Hindari kontraksi informal dalam IELTS Writing.', fix: 'Tulis lengkap: do not, cannot, will not, is not, it is.' },
    { re: /\b(was occurred|were occurred|is happened|was happened)\b/i, cat: 'Passive Voice', msg: '"Occur" dan "happen" adalah intransitive verb (tidak bisa dipasifkan).', fix: 'Gunakan bentuk aktif: "occurred", "happened".' }
  ];

  const BASIC_UPGRADES = {
    good: 'beneficial / advantageous / effective',
    bad: 'detrimental / adverse / harmful',
    big: 'substantial / considerable / significant',
    very: 'dramatically / significantly / considerably',
    important: 'crucial / vital / paramount',
    things: 'factors / aspects / issues',
    'a lot of': 'a substantial number of / numerous / considerable',
    kids: 'children / young people',
    get: 'obtain / acquire / achieve',
    show: 'illustrate / demonstrate / indicate'
  };

  const ACADEMIC_WORDS = [
    'significant', 'substantial', 'however', 'furthermore', 'moreover', 'consequently', 'therefore',
    'whereas', 'although', 'despite', 'nevertheless', 'sustainable', 'mitigate', 'exacerbate',
    'detrimental', 'ubiquitous', 'paramount', 'pragmatic', 'holistic', 'fluctuate', 'plateau',
    'plummet', 'allocate', 'incentive', 'disparity', 'automation', 'curriculum', 'sedentary',
    'congestion', 'contribute', 'illustrate', 'demonstrate', 'perspective', 'infrastructure',
    'underscore', 'bolster', 'catalyst', 'counterproductive', 'outpace', 'proliferate'
  ];

  const CONNECTORS = ['however', 'furthermore', 'moreover', 'therefore', 'consequently', 'although', 'whereas', 'despite', 'nevertheless', 'meanwhile', 'additionally', 'subsequently', 'overall', 'in conclusion', 'for instance', 'for example', 'on the other hand', 'as a result'];

  function evaluateText(text, minWords, skill) {
    const clean = text.trim();
    const words = clean ? clean.split(/\s+/) : [];
    const wordCount = words.length;
    const lower = clean.toLowerCase();
    const sentences = clean.split(/[.!?]+/).map(s => s.trim()).filter(Boolean);
    const paragraphs = clean.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);

    const issues = [];
    COMMON_RULES.forEach(rule => {
      if (skill === 'Speaking' && rule.cat === 'Academic Tone') return; // contractions ok in speaking!
      const match = clean.match(rule.re);
      if (match) {
        issues.push({ level: 'error', cat: rule.cat, found: match[0], msg: rule.msg, fix: rule.fix });
      }
    });

    const upgrades = [];
    if (skill === 'Writing') {
      Object.entries(BASIC_UPGRADES).forEach(([basic, better]) => {
        const re = new RegExp('\\b' + basic.replace(' ', '\\s+') + '\\b', 'i');
        if (re.test(lower)) upgrades.push({ basic, better });
      });
    }

    const usedAcademic = ACADEMIC_WORDS.filter(w => new RegExp('\\b' + w + '\\b', 'i').test(lower));
    const usedConnectors = CONNECTORS.filter(c => lower.includes(c));
    const uniqueWords = new Set(words.map(w => w.toLowerCase().replace(/[^a-z']/g, '')).filter(Boolean));
    const lexicalRatio = wordCount ? uniqueWords.size / wordCount : 0;

    // Band estimation
    let taskScore = 5.5;
    if (wordCount >= minWords) taskScore += 1.0;
    if (wordCount >= minWords + 40) taskScore += 0.5;
    if (paragraphs.length >= (skill === 'Writing' ? 3 : 1)) taskScore += 0.5;
    if (wordCount < minWords * 0.6) taskScore = 4.5;

    let cohScore = 5.0 + Math.min(2.0, usedConnectors.length * 0.45);
    if (paragraphs.length >= 4 && skill === 'Writing') cohScore += 0.5;

    let lexScore = 5.0 + Math.min(2.0, usedAcademic.length * 0.35);
    if (lexicalRatio > 0.52 && wordCount >= 40) lexScore += 0.5;
    if (upgrades.length >= 3) lexScore -= 0.5;

    let gramScore = 7.0 - Math.min(2.0, issues.filter(i => i.level === 'error').length * 0.5);
    const hasComplex = /\b(although|whereas|while|despite|which|who|whose|if|unless|because|since)\b/i.test(lower);
    if (hasComplex) gramScore += 0.5;
    if (/\b(is|are|was|were|been)\s+\w+(ed|en|t)\b/i.test(lower)) gramScore += 0.5;

    const clamp = n => Math.max(4.0, Math.min(9.0, Math.round(n * 2) / 2));
    taskScore = clamp(taskScore);
    cohScore = clamp(cohScore);
    lexScore = clamp(lexScore);
    gramScore = clamp(gramScore);
    const overall = roundIelts((taskScore + cohScore + lexScore + gramScore) / 4);

    return {
      wordCount, sentenceCount: sentences.length, paragraphCount: paragraphs.length,
      taskScore, cohScore, lexScore, gramScore, overall,
      issues, upgrades, usedAcademic, usedConnectors, lexicalRatio
    };
  }

  function renderScoreBar(label, score) {
    const pct = Math.min(100, (score / 9) * 100);
    return `
      <div class="criteria-box">
        <div class="criteria-top"><span>${esc(label)}</span><span class="badge badge-primary">${score.toFixed(1)}</span></div>
        <div class="bar"><span style="width:${pct}%"></span></div>
      </div>
    `;
  }

  // ===== AI SPEAKING LAB (GoPrep-style) =====
  let spPart = 'part1';
  let spIdx = 0;
  let spTimer = null;
  let spSeconds = 0;
  let spCountdown = null;
  let recognition = null;
  let isRecording = false;

  function getCurrentSpeakingPrompt() {
    const arr = window.IELTS_DATA.speakingPrompts[spPart];
    return arr[spIdx % arr.length];
  }

  function renderSpeakingPrompt() {
    const p = getCurrentSpeakingPrompt();
    document.getElementById('speakingTopicBadge').textContent = p.topic;
    document.getElementById('speakingQuestion').textContent = p.q;
    const cueBox = document.getElementById('cueCardBox');
    const prepBtn = document.getElementById('prepTimerBtn');
    if (spPart === 'part2' && p.bullets) {
      cueBox.style.display = 'block';
      prepBtn.style.display = 'inline-flex';
      document.getElementById('cueCardBullets').innerHTML = p.bullets.map(b => `<li>${esc(b)}</li>`).join('');
    } else {
      cueBox.style.display = 'none';
      prepBtn.style.display = 'none';
    }
    document.getElementById('speakingTranscript').value = '';
    document.getElementById('speakingTimer').textContent = '00:00';
    document.getElementById('examinerStatus').textContent = 'AI EXAMINER SIAP';
    document.getElementById('examinerOrb').className = 'examiner-orb';
  }

  function speakOut(text) {
    if (!('speechSynthesis' in window)) {
      toast('Browser Anda tidak mendukung audio Text-to-Speech.');
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const accent = document.getElementById('voiceAccent').value;
    utter.lang = accent;
    utter.rate = 0.96;
    const voices = window.speechSynthesis.getVoices();
    const match = voices.find(v => v.lang.startsWith(accent)) || voices.find(v => v.lang.startsWith('en'));
    if (match) utter.voice = match;

    const orb = document.getElementById('examinerOrb');
    const status = document.getElementById('examinerStatus');
    utter.onstart = () => {
      orb.className = 'examiner-orb speaking';
      status.textContent = 'AI EXAMINER BERBICARA...';
    };
    utter.onend = () => {
      if (!isRecording) {
        orb.className = 'examiner-orb';
        status.textContent = 'GILIRAN ANDA MENJAWAB';
      }
    };
    window.speechSynthesis.speak(utter);
  }

  function formatSec(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  function startRecording() {
    window.speechSynthesis && window.speechSynthesis.cancel();
    clearInterval(spCountdown);
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      document.getElementById('speechSupportHint').textContent = 'Mikrofon Speech API tidak didukung di browser ini — silakan ketik jawaban di kotak atas.';
      toast('Gunakan Chrome/Edge untuk mic live, atau ketik manual.');
      return;
    }

    recognition = new SR();
    recognition.lang = document.getElementById('voiceAccent').value;
    recognition.continuous = true;
    recognition.interimResults = true;

    let finalTranscript = document.getElementById('speakingTranscript').value;
    recognition.onstart = () => {
      isRecording = true;
      spSeconds = 0;
      document.getElementById('examinerOrb').className = 'examiner-orb listening';
      document.getElementById('examinerStatus').textContent = 'MENDENGARKAN ANDA...';
      document.getElementById('recordBtn').style.display = 'none';
      document.getElementById('stopRecordBtn').style.display = 'inline-flex';
      document.getElementById('speechSupportHint').textContent = 'Sedang merekam suara secara real-time...';
      spTimer = setInterval(() => {
        spSeconds++;
        document.getElementById('speakingTimer').textContent = formatSec(spSeconds);
      }, 1000);
    };

    recognition.onresult = event => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) finalTranscript += (finalTranscript ? ' ' : '') + event.results[i][0].transcript;
        else interim += event.results[i][0].transcript;
      }
      document.getElementById('speakingTranscript').value = (finalTranscript + ' ' + interim).trim();
    };

    recognition.onerror = () => {
      stopRecording(false);
      document.getElementById('speechSupportHint').textContent = 'Izin mikrofon ditolak atau tidak terdeteksi. Anda tetap bisa mengetik jawaban.';
    };

    recognition.onend = () => {
      if (isRecording) stopRecording(false);
    };

    try { recognition.start(); } catch { stopRecording(false); }
  }

  function stopRecording(evaluate = true) {
    isRecording = false;
    clearInterval(spTimer);
    if (recognition) { try { recognition.stop(); } catch {} }
    document.getElementById('examinerOrb').className = 'examiner-orb';
    document.getElementById('examinerStatus').textContent = 'EVALUASI SELESAI';
    document.getElementById('recordBtn').style.display = 'inline-flex';
    document.getElementById('stopRecordBtn').style.display = 'none';
    if (evaluate && document.getElementById('speakingTranscript').value.trim()) {
      runSpeakingEvaluation();
    }
  }

  function runSpeakingEvaluation() {
    const text = document.getElementById('speakingTranscript').value.trim();
    if (text.split(/\s+/).length < 6) {
      toast('Jawaban terlalu pendek. Minimal 6 kata untuk dievaluasi.');
      return;
    }
    const minW = spPart === 'part2' ? 120 : 30;
    const res = evaluateText(text, minW, 'Speaking');
    const fillerMatches = text.match(/\b(um|uh|er|ah|like|you know|basically|actually)\b/gi) || [];
    const wpm = spSeconds >= 5 ? Math.round((res.wordCount / spSeconds) * 60) : null;
    const p = getCurrentSpeakingPrompt();

    document.getElementById('speakingOverallBadge').textContent = `Band ${res.overall.toFixed(1)}`;
    document.getElementById('speakingOverallBadge').className = 'badge badge-success';

    const html = `
      <div class="criteria-grid" style="margin-bottom:14px;">
        ${renderScoreBar('Fluency & Coherence', res.cohScore)}
        ${renderScoreBar('Lexical Resource', res.lexScore)}
        ${renderScoreBar('Grammatical Range', res.gramScore)}
        ${renderScoreBar('Pronunciation & Clarity*', res.taskScore)}
      </div>
      <div class="row" style="margin-bottom:12px;">
        <span class="badge badge-neutral">${res.wordCount} kata</span>
        ${wpm ? `<span class="badge badge-primary">${wpm} WPM</span>` : ''}
        <span class="badge ${fillerMatches.length > 3 ? 'badge-warning' : 'badge-success'}">${fillerMatches.length} filler words</span>
      </div>
      ${res.issues.length ? `
        <h4 style="font-size:13.5px; margin-bottom:8px;">Kesalahan Terdeteksi</h4>
        ${res.issues.map(it => `
          <div class="issue-item error">
            <strong>[${esc(it.cat)}]</strong> "${esc(it.found)}" — ${esc(it.msg)}<br/>
            <span class="fix">Perbaikan: ${esc(it.fix)}</span>
          </div>
        `).join('')}
        <button class="btn btn-secondary btn-sm" id="saveSpeakingErrorsBtn" style="margin-bottom:12px;">+ Simpan Kesalahan ke Error Log</button>
      ` : `<div class="issue-item good">Tidak ada pola kesalahan grammar besar terdeteksi. Pertahankan!</div>`}
      <div class="divider"></div>
      <h4 style="font-size:13.5px; margin-bottom:6px;">Pertanyaan Lanjutan AI Examiner</h4>
      <p style="font-size:13.5px; margin-bottom:8px;"><em>"${esc(p.followUp)}"</em></p>
      <button class="btn btn-secondary btn-sm" id="playFollowUpBtn" style="margin-bottom:12px;">🔊 Dengarkan Follow-up</button>
      <div class="highlight-box">
        <strong>Contoh Jawaban Band 8.0 (${esc(p.topic)}):</strong>
        <p style="margin-top:4px; color:var(--text-muted); font-size:13px;">${esc(p.sample)}</p>
      </div>
      <p class="muted" style="margin-top:8px; font-size:11.5px;">*Estimasi berbasis transkrip & parameter kelancaran lokal (bukan skor resmi IELTS).</p>
    `;
    document.getElementById('speakingFeedback').innerHTML = html;

    const fuBtn = document.getElementById('playFollowUpBtn');
    if (fuBtn) fuBtn.addEventListener('click', () => speakOut(p.followUp));
    const saveErrBtn = document.getElementById('saveSpeakingErrorsBtn');
    if (saveErrBtn) saveErrBtn.addEventListener('click', () => {
      res.issues.forEach(it => logError('Speaking', it.cat, it.found, it.fix, it.msg));
      toast('Kesalahan Speaking disimpan ke Error Log.');
    });

    state.history.unshift({
      type: 'Speaking ' + spPart.toUpperCase(),
      title: p.topic,
      band: res.overall.toFixed(1),
      date: new Date().toLocaleDateString('id-ID'),
      summary: `${res.wordCount} kata · ${fillerMatches.length} filler`
    });
    saveState();
  }

  document.querySelectorAll('#speakingPartTabs button').forEach(btn => btn.addEventListener('click', () => {
    document.querySelectorAll('#speakingPartTabs button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    spPart = btn.dataset.part;
    spIdx = 0;
    renderSpeakingPrompt();
  }));
  document.getElementById('nextSpeakingPromptBtn').addEventListener('click', () => { spIdx++; renderSpeakingPrompt(); });
  document.getElementById('speakPromptBtn').addEventListener('click', () => speakOut(getCurrentSpeakingPrompt().q));
  document.getElementById('recordBtn').addEventListener('click', startRecording);
  document.getElementById('stopRecordBtn').addEventListener('click', () => stopRecording(true));
  document.getElementById('evalSpeakingBtn').addEventListener('click', runSpeakingEvaluation);
  document.getElementById('prepTimerBtn').addEventListener('click', () => {
    clearInterval(spCountdown);
    let left = 60;
    document.getElementById('examinerStatus').textContent = 'WAKTU PERSIAPAN (1 MENIT)';
    document.getElementById('speakingTimer').textContent = formatSec(left);
    spCountdown = setInterval(() => {
      left--;
      document.getElementById('speakingTimer').textContent = formatSec(Math.max(0, left));
      if (left <= 0) {
        clearInterval(spCountdown);
        document.getElementById('examinerStatus').textContent = 'WAKTU HABIS — MULAI BICARA!';
        toast('Waktu persiapan 1 menit selesai!');
      }
    }, 1000);
  });
  renderSpeakingPrompt();

  // ===== WRITING EVALUATOR =====
  let wrTask = 'task2';
  let wrTimer = null;
  let wrSecondsLeft = 40 * 60;

  function renderWritingPrompts() {
    const sel = document.getElementById('writingPromptSelect');
    const arr = window.IELTS_DATA.writingPrompts[wrTask];
    sel.innerHTML = arr.map((p, i) => `<option value="${i}">${esc(p.title)}</option>`).join('');
    applyWritingPrompt(0);
  }

  function applyWritingPrompt(idx) {
    const p = window.IELTS_DATA.writingPrompts[wrTask][idx] || window.IELTS_DATA.writingPrompts[wrTask][0];
    document.getElementById('writingPromptTitle').textContent = p.title;
    document.getElementById('writingPromptText').textContent = p.prompt;
    document.getElementById('writingTipBadge').textContent = 'Tip: ' + p.tips;
    document.getElementById('writingIdeaBank').innerHTML = `<span class="muted" style="font-weight:700;">Idea Bank:</span>` + p.ideaBank.map(i => `<span class="badge badge-primary">${esc(i)}</span>`).join('');
    clearInterval(wrTimer); wrTimer = null;
    wrSecondsLeft = p.minutes * 60;
    document.getElementById('writingTimerDisplay').textContent = formatSec(wrSecondsLeft);
    document.getElementById('writingTimerToggle').textContent = '⏱ Mulai Timer';
    updateWritingCounts();
  }

  function updateWritingCounts() {
    const text = document.getElementById('writingEditor').value.trim();
    const minW = wrTask === 'task2' ? 250 : 150;
    const words = text ? text.split(/\s+/).length : 0;
    const sents = text ? text.split(/[.!?]+/).filter(s => s.trim()).length : 0;
    const paras = text ? text.split(/\n\s*\n/).filter(p => p.trim()).length : 0;
    const badge = document.getElementById('writingWordBadge');
    badge.textContent = `${words} / ${minW} kata`;
    badge.className = 'badge ' + (words >= minW ? 'badge-success' : 'badge-warning');
    document.getElementById('writingStatsLine').textContent = `${words} kata · ${sents} kalimat · ${paras} paragraf`;
  }

  document.getElementById('writingEditor').addEventListener('input', updateWritingCounts);
  document.querySelectorAll('#writingTaskTabs button').forEach(btn => btn.addEventListener('click', () => {
    document.querySelectorAll('#writingTaskTabs button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    wrTask = btn.dataset.task;
    renderWritingPrompts();
  }));
  document.getElementById('writingPromptSelect').addEventListener('change', e => applyWritingPrompt(Number(e.target.value)));
  document.getElementById('clearWritingBtn').addEventListener('click', () => {
    document.getElementById('writingEditor').value = '';
    updateWritingCounts();
  });
  document.getElementById('writingTimerToggle').addEventListener('click', () => {
    const btn = document.getElementById('writingTimerToggle');
    if (wrTimer) {
      clearInterval(wrTimer); wrTimer = null;
      btn.textContent = '⏱ Lanjutkan';
    } else {
      btn.textContent = '⏸ Jeda';
      wrTimer = setInterval(() => {
        if (wrSecondsLeft > 0) wrSecondsLeft--;
        document.getElementById('writingTimerDisplay').textContent = formatSec(wrSecondsLeft);
      }, 1000);
    }
  });

  document.getElementById('evaluateWritingBtn').addEventListener('click', () => {
    const text = document.getElementById('writingEditor').value.trim();
    if (text.split(/\s+/).length < 20) {
      toast('Tulis minimal 20 kata untuk mulai evaluasi.');
      return;
    }
    const minW = wrTask === 'task2' ? 250 : 150;
    const res = evaluateText(text, minW, 'Writing');
    document.getElementById('writingOverallBadge').textContent = `Band ${res.overall.toFixed(1)}`;
    document.getElementById('writingOverallBadge').className = 'badge badge-success';

    const fb = `
      <div class="criteria-grid" style="margin-bottom:14px;">
        ${renderScoreBar('Task Achievement', res.taskScore)}
        ${renderScoreBar('Coherence & Cohesion', res.cohScore)}
        ${renderScoreBar('Lexical Resource', res.lexScore)}
        ${renderScoreBar('Grammar Range & Acc.', res.gramScore)}
      </div>
      <div class="row" style="margin-bottom:12px;">
        <span class="badge ${res.wordCount >= minW ? 'badge-success' : 'badge-warning'}">${res.wordCount}/${minW} kata</span>
        <span class="badge badge-primary">${res.usedAcademic.length} vocab akademik</span>
        <span class="badge badge-neutral">${res.usedConnectors.length} konektor kohesi</span>
      </div>
      ${res.issues.length ? `
        <h4 style="font-size:13.5px; margin-bottom:8px;">Kesalahan Terdeteksi (${res.issues.length})</h4>
        ${res.issues.map(it => `
          <div class="issue-item error">
            <strong>[${esc(it.cat)}]</strong> "${esc(it.found)}" — ${esc(it.msg)}<br/>
            <span class="fix">Perbaikan: ${esc(it.fix)}</span>
          </div>
        `).join('')}
        <button class="btn btn-secondary btn-sm" id="saveWritingErrorsBtn" style="margin-bottom:12px;">+ Simpan Kesalahan ke Error Log</button>
      ` : `<div class="issue-item good">Tidak ada pola kesalahan grammar/akademik umum terdeteksi. Kerja bagus!</div>`}
      ${res.upgrades.length ? `
        <h4 style="font-size:13.5px; margin:12px 0 8px;">Upgrade Kosakata ke Band 7.5–8.5</h4>
        ${res.upgrades.map(u => `<div class="issue-item"><strong>"${esc(u.basic)}"</strong> → coba ganti dengan <span class="fix">${esc(u.better)}</span></div>`).join('')}
      ` : ''}
      ${res.usedAcademic.length ? `
        <div class="highlight-box" style="margin-top:12px;">
          <strong>Kosakata Kuat yang Sudah Anda Pakai:</strong>
          <div class="row" style="margin-top:6px;">${res.usedAcademic.map(w => `<span class="badge badge-success">${esc(w)}</span>`).join('')}</div>
        </div>
      ` : ''}
    `;
    document.getElementById('writingFeedback').innerHTML = fb;

    const saveBtn = document.getElementById('saveWritingErrorsBtn');
    if (saveBtn) saveBtn.addEventListener('click', () => {
      res.issues.forEach(it => logError('Writing', it.cat, it.found, it.fix, it.msg));
      toast('Semua kesalahan Writing disimpan ke Error Log.');
    });

    const pTitle = document.getElementById('writingPromptTitle').textContent;
    state.history.unshift({
      type: wrTask === 'task2' ? 'Writing Task 2' : 'Writing Task 1',
      title: pTitle,
      band: res.overall.toFixed(1),
      date: new Date().toLocaleDateString('id-ID'),
      summary: `${res.wordCount} kata · ${res.issues.length} koreksi`
    });
    saveState();
  });
  renderWritingPrompts();

  // ===== GRAMMAR STUDIO =====
  let activeGrammarId = window.IELTS_DATA.grammarLessons[0].id;
  function renderGrammarGrid() {
    const grid = document.getElementById('grammarLessonGrid');
    grid.innerHTML = window.IELTS_DATA.grammarLessons.map(l => {
      const score = state.grammarScores[l.id];
      return `
        <div class="card lesson-card ${l.id === activeGrammarId ? 'active' : ''}" data-lesson="${l.id}">
          <div class="space-between" style="margin-bottom:6px;">
            <span class="badge badge-primary">${esc(l.tag)}</span>
            ${score !== undefined ? `<span class="badge badge-success">Skor ${score}/${l.quiz.length}</span>` : `<span class="badge badge-neutral">${esc(l.level)}</span>`}
          </div>
          <h3 style="font-size:15px; margin-bottom:4px;">${esc(l.title)}</h3>
          <p class="muted" style="font-size:12.5px;">${esc(l.summary)}</p>
        </div>
      `;
    }).join('');
    grid.querySelectorAll('[data-lesson]').forEach(el => el.addEventListener('click', () => {
      activeGrammarId = el.dataset.lesson;
      renderGrammarGrid();
      renderGrammarDetail();
    }));
  }

  function renderGrammarDetail() {
    const l = window.IELTS_DATA.grammarLessons.find(x => x.id === activeGrammarId);
    const card = document.getElementById('grammarDetailCard');
    card.innerHTML = `
      <div class="card-header">
        <div>
          <span class="badge badge-primary" style="margin-bottom:4px;">${esc(l.level)} · ${esc(l.tag)}</span>
          <h2 style="font-size:20px;">${esc(l.title)}</h2>
        </div>
      </div>
      <ul style="margin:0 0 14px 20px; font-size:14px;" class="stack-sm">
        ${l.rules.map(r => `<li>${r.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')}</li>`).join('')}
      </ul>
      <div class="compare-box">
        <div class="compare-bad"><strong>✗ Band 5.5 (Hindari):</strong><br/>${esc(l.bad)}</div>
        <div class="compare-good"><strong>✓ Band 8.0 (Gunakan):</strong><br/>${esc(l.good)}</div>
      </div>
      <div class="issue-item" style="margin-top:8px;"><strong>Jebakan Penutur Indonesia:</strong> ${esc(l.idTrap)}</div>
      <div class="divider"></div>
      <h3 style="font-size:16px; margin-bottom:12px;">Kuis Interaktif (${l.quiz.length} Soal)</h3>
      <div id="grammarQuizArea" class="stack-md"></div>
    `;
    let correctCount = 0;
    let answered = 0;
    const area = document.getElementById('grammarQuizArea');
    area.innerHTML = l.quiz.map((q, qi) => `
      <div class="highlight-box" data-qi="${qi}">
        <p style="font-weight:700; margin-bottom:8px;">${qi + 1}. ${esc(q.q)}</p>
        ${q.opts.map((opt, oi) => `<button class="quiz-option" data-qi="${qi}" data-oi="${oi}">${esc(opt)}</button>`).join('')}
        <p class="muted" id="gexp-${qi}" style="margin-top:6px; display:none;"></p>
      </div>
    `).join('');

    area.querySelectorAll('.quiz-option').forEach(btn => btn.addEventListener('click', () => {
      const qi = Number(btn.dataset.qi);
      const oi = Number(btn.dataset.oi);
      const q = l.quiz[qi];
      const box = area.querySelector(`[data-qi="${qi}"]`);
      if (box.dataset.done) return;
      box.dataset.done = '1';
      answered++;
      box.querySelectorAll('.quiz-option').forEach((b, idx) => {
        b.disabled = true;
        if (idx === q.ans) b.classList.add('correct');
      });
      const exp = document.getElementById(`gexp-${qi}`);
      exp.style.display = 'block';
      if (oi === q.ans) {
        correctCount++;
        exp.innerHTML = `<strong style="color:var(--success)">✓ Benar!</strong> ${esc(q.exp)}`;
      } else {
        btn.classList.add('wrong');
        exp.innerHTML = `<strong style="color:var(--danger)">✗ Kurang tepat.</strong> ${esc(q.exp)}`;
        logError('Grammar', l.title, q.opts[oi], q.opts[q.ans], q.exp);
      }
      if (answered === l.quiz.length) {
        state.grammarScores[l.id] = correctCount;
        saveState();
        renderGrammarGrid();
        toast(`Kuis selesai! Skor Anda: ${correctCount}/${l.quiz.length}`);
      }
    }));
  }
  renderGrammarGrid();
  renderGrammarDetail();

  // ===== VOCABULARY BANK =====
  let vocabMode = 'browse';
  let fcIndex = 0;

  function getFilteredVocab() {
    const q = document.getElementById('vocabSearch').value.trim().toLowerCase();
    const lv = document.getElementById('vocabLevelFilter').value;
    const tp = document.getElementById('vocabTopicFilter').value;
    return getAllVocab().filter(v => {
      if (lv !== 'all' && v.level !== lv) return false;
      if (tp !== 'all' && v.topic !== tp) return false;
      if (q && !`${v.word} ${v.meaningId} ${v.meaningEn} ${v.synonyms || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function refreshTopicOptions() {
    const sel = document.getElementById('vocabTopicFilter');
    const current = sel.value;
    const topics = [...new Set(getAllVocab().map(v => v.topic))].sort();
    sel.innerHTML = `<option value="all">Semua Topik</option>` + topics.map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join('');
    if (topics.includes(current)) sel.value = current;
  }

  function levelBadge(lv) {
    if (lv === 'advanced') return '<span class="badge badge-primary">Advanced C1–C2</span>';
    if (lv === 'intermediate') return '<span class="badge badge-warning">Intermediate B2</span>';
    return '<span class="badge badge-neutral">Basic B1</span>';
  }

  function renderVocabBrowse() {
    const list = getFilteredVocab();
    const grid = document.getElementById('vocabGrid');
    if (!list.length) {
      grid.innerHTML = '<div class="card"><p class="muted">Tidak ada kata yang cocok. Coba ubah filter atau tambahkan kata baru!</p></div>';
      return;
    }
    grid.innerHTML = list.map(v => {
      const srs = state.srs[v.id] || 'new';
      const isCustom = v.id.startsWith('cust_');
      return `
        <div class="card vocab-card">
          <div class="space-between">
            ${levelBadge(v.level)}
            <span class="badge ${srs === 'mastered' ? 'badge-success' : 'badge-neutral'}">${srs === 'mastered' ? '✓ Hafal' : esc(v.topic)}</span>
          </div>
          <div class="space-between">
            <div>
              <div class="vocab-word">${esc(v.word)}</div>
              <div class="vocab-phonetic">${esc(v.phonetic || '')}</div>
            </div>
            <button class="icon-btn" data-speak="${esc(v.word)}" title="Dengarkan">🔊</button>
          </div>
          <div style="font-size:13.5px;"><strong>${esc(v.meaningId)}</strong> · <span class="muted">${esc(v.meaningEn || '')}</span></div>
          <p class="muted" style="font-style:italic; font-size:12.5px;">"${esc(v.example || '')}"</p>
          ${v.synonyms ? `<div class="muted" style="font-size:12px;">Sinonim: <strong>${esc(v.synonyms)}</strong></div>` : ''}
          <div class="space-between" style="margin-top:auto; padding-top:6px;">
            <button class="btn btn-secondary btn-sm" data-toggle-master="${v.id}">${srs === 'mastered' ? 'Tandai Ulang' : 'Tandai Hafal'}</button>
            ${isCustom ? `<button class="btn btn-danger btn-sm" data-del-vocab="${v.id}">Hapus</button>` : ''}
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('[data-speak]').forEach(b => b.addEventListener('click', () => speakOut(b.dataset.speak)));
    grid.querySelectorAll('[data-toggle-master]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.toggleMaster;
      state.srs[id] = state.srs[id] === 'mastered' ? 'review' : 'mastered';
      saveState();
      renderVocabBrowse();
    }));
    grid.querySelectorAll('[data-del-vocab]').forEach(b => b.addEventListener('click', () => {
      state.customVocab = state.customVocab.filter(v => v.id !== b.dataset.delVocab);
      delete state.srs[b.dataset.delVocab];
      saveState();
      refreshTopicOptions();
      renderVocabBrowse();
      toast('Kata kustom dihapus.');
    }));
  }

  function renderFlashcard() {
    const list = getFilteredVocab();
    if (!list.length) {
      document.getElementById('fcWord').textContent = 'Kosong';
      document.getElementById('fcCounter').textContent = '0 / 0';
      return;
    }
    fcIndex = fcIndex % list.length;
    const v = list[fcIndex];
    document.getElementById('flashcardEl').classList.remove('flipped');
    document.getElementById('fcLevel').textContent = `${v.level.toUpperCase()} · ${v.topic}`;
    document.getElementById('fcWord').textContent = v.word;
    document.getElementById('fcPhonetic').textContent = v.phonetic || '';
    document.getElementById('fcMeaningId').textContent = v.meaningId;
    document.getElementById('fcMeaningEn').textContent = v.meaningEn || '';
    document.getElementById('fcExample').textContent = v.example ? `"${v.example}"` : '';
    document.getElementById('fcSynonyms').textContent = v.synonyms ? `Sinonim: ${v.synonyms}` : v.topic;
    document.getElementById('fcCounter').textContent = `Kartu ${fcIndex + 1} dari ${list.length}`;
    document.getElementById('fcSpeakBtn').onclick = e => { e.stopPropagation(); speakOut(v.word); };
  }

  function renderVocabQuiz() {
    const list = getAllVocab();
    const pool = getFilteredVocab();
    const card = document.getElementById('vocabQuizCard');
    if (pool.length < 1 || list.length < 4) {
      card.innerHTML = '<p class="muted">Minimal butuh 4 kata untuk memulai kuis.</p>';
      return;
    }
    const target = pool[Math.floor(Math.random() * pool.length)];
    const distractors = list.filter(v => v.id !== target.id).sort(() => Math.random() - 0.5).slice(0, 3);
    const opts = [target, ...distractors].sort(() => Math.random() - 0.5);

    card.innerHTML = `
      <div class="space-between" style="margin-bottom:10px;">
        ${levelBadge(target.level)}
        <button class="btn btn-secondary btn-sm" id="vqSpeak">🔊 Dengarkan</button>
      </div>
      <h2 style="font-size:24px; margin-bottom:6px;">Apa arti "${esc(target.word)}"?</h2>
      <p class="muted" style="margin-bottom:14px;">${esc(target.example || '')}</p>
      <div id="vqOpts">
        ${opts.map((o, i) => `<button class="quiz-option" data-id="${o.id}">${esc(o.meaningId)} — <span class="muted">${esc(o.meaningEn || '')}</span></button>`).join('')}
      </div>
      <p class="muted" id="vqResult" style="margin-top:8px;"></p>
      <button class="btn btn-primary btn-sm" id="vqNext" style="margin-top:10px; display:none;">Soal Berikutnya →</button>
    `;
    document.getElementById('vqSpeak').onclick = () => speakOut(target.word);
    document.getElementById('vqNext').onclick = renderVocabQuiz;
    card.querySelectorAll('.quiz-option').forEach(btn => btn.addEventListener('click', () => {
      if (card.dataset.answered) return;
      card.dataset.answered = '1';
      card.querySelectorAll('.quiz-option').forEach(b => {
        b.disabled = true;
        if (b.dataset.id === target.id) b.classList.add('correct');
      });
      if (btn.dataset.id === target.id) {
        state.srs[target.id] = 'mastered';
        document.getElementById('vqResult').innerHTML = `<strong style="color:var(--success)">✓ Benar!</strong> Ditandai hafal.`;
      } else {
        btn.classList.add('wrong');
        document.getElementById('vqResult').innerHTML = `<strong style="color:var(--danger)">✗ Kurang tepat.</strong> Jawaban benar: ${esc(target.meaningId)}.`;
      }
      saveState();
      document.getElementById('vqNext').style.display = 'inline-flex';
      delete card.dataset.answered;
    }));
  }

  function renderVocabActiveMode() {
    document.getElementById('vocabBrowsePanel').style.display = vocabMode === 'browse' ? 'block' : 'none';
    document.getElementById('vocabFlashcardPanel').style.display = vocabMode === 'flashcards' ? 'block' : 'none';
    document.getElementById('vocabQuizPanel').style.display = vocabMode === 'quiz' ? 'block' : 'none';
    if (vocabMode === 'browse') renderVocabBrowse();
    if (vocabMode === 'flashcards') renderFlashcard();
    if (vocabMode === 'quiz') renderVocabQuiz();
  }

  document.querySelectorAll('#vocabModeTabs button').forEach(btn => btn.addEventListener('click', () => {
    document.querySelectorAll('#vocabModeTabs button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    vocabMode = btn.dataset.mode;
    renderVocabActiveMode();
  }));
  ['vocabSearch', 'vocabLevelFilter', 'vocabTopicFilter'].forEach(id => document.getElementById(id).addEventListener('input', () => {
    fcIndex = 0;
    renderVocabActiveMode();
  }));
  document.getElementById('flashcardEl').addEventListener('click', () => document.getElementById('flashcardEl').classList.toggle('flipped'));
  document.getElementById('fcNextBtn').addEventListener('click', () => { fcIndex++; renderFlashcard(); });
  document.querySelectorAll('[data-srs]').forEach(btn => btn.addEventListener('click', () => {
    const list = getFilteredVocab();
    if (!list.length) return;
    const v = list[fcIndex % list.length];
    state.srs[v.id] = btn.dataset.srs;
    saveState();
    fcIndex++;
    renderFlashcard();
    toast(`Status "${v.word}" → ${btn.dataset.srs}`);
  }));

  document.getElementById('openAddVocabBtn').addEventListener('click', () => openModal('vocabModal'));
  document.getElementById('addVocabForm').addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const word = String(fd.get('word') || '').trim();
    if (!word) return;
    state.customVocab.unshift({
      id: 'cust_' + Date.now(),
      word,
      level: String(fd.get('level') || 'intermediate'),
      topic: String(fd.get('topic') || 'Custom').trim() || 'Custom',
      phonetic: String(fd.get('phonetic') || '').trim(),
      meaningId: String(fd.get('meaningId') || '').trim(),
      meaningEn: String(fd.get('meaningEn') || '').trim(),
      example: String(fd.get('example') || '').trim(),
      synonyms: String(fd.get('synonyms') || '').trim(),
      collocations: ''
    });
    saveState();
    refreshTopicOptions();
    renderVocabActiveMode();
    e.target.reset();
    closeModal('vocabModal');
    toast(`"${word}" ditambahkan ke Bank Vocab!`);
  });

  document.getElementById('exportVocabBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(getAllVocab(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'ielts-vocab-bank.json'; a.click();
    URL.revokeObjectURL(url);
    toast('Bank Vocab diekspor ke JSON.');
  });

  refreshTopicOptions();
  renderVocabActiveMode();

  // ===== ERROR LOG =====
  function renderErrors() {
    const skill = document.getElementById('errorSkillFilter').value;
    const status = document.getElementById('errorStatusFilter').value;
    const list = state.errors.filter(e => (skill === 'all' || e.skill === skill) && (status === 'all' || e.status === status));
    const box = document.getElementById('errorListContainer');
    if (!list.length) {
      box.innerHTML = '<p class="muted">Belum ada catatan kesalahan pada filter ini. Kesalahan dari Writing Evaluator, AI Speaking, dan Grammar Quiz otomatis masuk ke sini.</p>';
      return;
    }
    box.innerHTML = list.map(e => `
      <div class="issue-item ${e.status === 'resolved' ? 'good' : 'error'}" style="margin-bottom:10px;">
        <div class="space-between" style="margin-bottom:4px;">
          <div>
            <span class="badge badge-primary">${esc(e.skill)}</span>
            <span class="badge badge-neutral">${esc(e.category)}</span>
            <span class="muted" style="font-size:11.5px; margin-left:6px;">${esc(e.date)}</span>
          </div>
          <div class="row">
            <button class="btn btn-secondary btn-sm" data-err-toggle="${e.id}">${e.status === 'resolved' ? 'Buka Lagi' : '✓ Dikuasai'}</button>
            <button class="btn btn-danger btn-sm" data-err-del="${e.id}">Hapus</button>
          </div>
        </div>
        <div><strong>Salah:</strong> ${esc(e.wrong)}</div>
        <div class="fix">Benar: ${esc(e.fix)}</div>
        ${e.note ? `<div class="muted" style="margin-top:2px;">${esc(e.note)}</div>` : ''}
      </div>
    `).join('');

    box.querySelectorAll('[data-err-toggle]').forEach(b => b.addEventListener('click', () => {
      const target = state.errors.find(x => x.id === b.dataset.errToggle);
      if (target) target.status = target.status === 'resolved' ? 'open' : 'resolved';
      saveState(); renderErrors();
    }));
    box.querySelectorAll('[data-err-del]').forEach(b => b.addEventListener('click', () => {
      state.errors = state.errors.filter(x => x.id !== b.dataset.errDel);
      saveState(); renderErrors();
    }));
  }

  document.getElementById('errorSkillFilter').addEventListener('change', renderErrors);
  document.getElementById('errorStatusFilter').addEventListener('change', renderErrors);
  document.getElementById('openAddErrorBtn').addEventListener('click', () => openModal('errorModal'));
  document.getElementById('addErrorForm').addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    logError(String(fd.get('skill')), String(fd.get('category')), String(fd.get('wrong')), String(fd.get('fix')), String(fd.get('note')));
    e.target.reset();
    closeModal('errorModal');
    toast('Kesalahan ditambahkan ke Error Log.');
  });
  renderErrors();

  // ===== BAND SCORE CALCULATOR =====
  function lookupRawBand(raw, table) {
    for (const [minRaw, band] of table) {
      if (raw >= minRaw) return band;
    }
    return 2.5;
  }

  function updateCalc() {
    const lRaw = Number(document.getElementById('calcLRaw').value);
    const rRaw = Number(document.getElementById('calcRRaw').value);
    const lBand = lookupRawBand(lRaw, window.IELTS_DATA.listeningRawToBand);
    const rBand = lookupRawBand(rRaw, window.IELTS_DATA.readingRawToBand);
    const wBand = Number(document.getElementById('calcWBand').value);
    const sBand = Number(document.getElementById('calcSBand').value);
    const avg = (lBand + rBand + wBand + sBand) / 4;
    const overall = roundIelts(avg);

    document.getElementById('calcLRawLabel').textContent = lRaw;
    document.getElementById('calcLBandLabel').textContent = lBand.toFixed(1);
    document.getElementById('calcRRawLabel').textContent = rRaw;
    document.getElementById('calcRBandLabel').textContent = rBand.toFixed(1);
    document.getElementById('calcOverall').textContent = overall.toFixed(1);
    document.getElementById('calcAvgText').textContent = `Rata-rata: ${avg.toFixed(2)}`;
  }

  ['calcLRaw', 'calcRRaw', 'calcWBand', 'calcSBand'].forEach(id => document.getElementById(id).addEventListener('input', updateCalc));
  updateCalc();

  updateStats();
})();
