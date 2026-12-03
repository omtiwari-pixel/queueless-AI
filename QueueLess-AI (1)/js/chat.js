/* QueueLess chat UI — the front end for js/copilot.js.
 *
 * Loaded after app.js. Classic scripts share top-level `let`/`function`
 * bindings, so this file reads app.js state (activeToken, hospitalsData,
 * backendOnline, apiFetch, requestToken ...) directly instead of
 * duplicating it.
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const reduceMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ───────── safe storage ───────── */
  const LS = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } },
    remove(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
  };
  const KEY_TRANSCRIPT = 'ql_chat_v2';
  const KEY_MEMORY = 'ql_chat_mem';
  const KEY_VOICE = 'ql_chat_voice';

  /* ───────── state ───────── */
  let isOpen = false;
  let busy = false;
  let voiceOut = LS.get(KEY_VOICE) === '1';
  let typing = null;            // {finish()} for the reply currently animating
  let demoRunning = false;
  let demoAbort = false;
  let transcript = [];
  let copilot = null;
  let recognition = null;
  let listening = false;
  let watchTimer = null;
  let watchAnnounced = false;

  const siteLang = () => LS.get('ql_lang') || document.documentElement.lang || 'en';
  const allVenues = () => (typeof hospitalsData !== 'undefined' && hospitalsData.length ? hospitalsData : FALLBACK_HOSPITALS);
  const online = () => typeof backendOnline !== 'undefined' && backendOnline === true;

  /* ───────── Copilot environment ───────── */
  const env = {
    venues: allVenues,
    activeToken: () => (typeof activeToken !== 'undefined' ? activeToken : null),
    tokenStatus: () => currentTokenStatus(),
    backendOnline: online,
    siteLang,
    now: () => new Date(),
    store: LS,
    peakHours: async (deptId) => {
      if (!online()) return null;
      try { const ph = await apiFetch(`/api/predict/peak-hours?department_id=${deptId}`); return ph; } catch (e) { return null; }
    },
    cancelToken: () => leaveLiveQueue(),
    join: async ({ venueId, deptId, name, phone, priority }) => {
      const hospital = allVenues().find((h) => h.id === venueId);
      const dept = hospital && (hospital.departments || []).find((d) => d.id === deptId);
      if (!dept) throw new Error('that counter just closed');
      const result = await requestToken({ hospital, dept, name, phone, priority });
      activeToken = {
        tokenId: result.token_id,
        tokenNumber: result.token_number,
        hospitalName: hospital.name,
        hospitalId: hospital.id,
        departmentId: dept.id,
        departmentName: dept.name,
        patientName: name,
        issuedAt: Date.now(),
        simulated: !!result.simulated,
        startAhead: result.people_ahead,
      };
      saveActiveToken();
      notifiedNear = false;
      watchAnnounced = false;
      renderActiveTokenBanner();
      if (typeof miniToast === 'function') miniToast(`✅ Token #${result.token_number} confirmed — ${result.people_ahead} ahead`);
      if (!online()) refreshHospitalNumbers();
      return Object.assign({}, result, { hospital_name: hospital.name, department_name: dept.name, hospital_id: hospital.id, department_id: dept.id, patient_name: name });
    },
  };

  function ensureCopilot() {
    if (copilot) return copilot;
    copilot = window.QLCopilot.create(env);
    try {
      const mem = JSON.parse(LS.get(KEY_MEMORY) || 'null');
      if (mem && copilot.restore) copilot.restore(mem);
    } catch (e) { /* stale memory is not worth a crash */ }
    return copilot;
  }

  /* ───────── rendering ───────── */
  const timeNow = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  function plain(text) {
    return String(text).replace(/\*\*/g, '').replace(/^\s*-\s+/gm, '• ');
  }

  function scrollDown(force) {
    const body = $('chatBody');
    if (!body) return;
    const near = body.scrollHeight - body.scrollTop - body.clientHeight < 140;
    if (force || near) body.scrollTop = body.scrollHeight;
  }

  function newGroup(role) {
    const body = $('chatBody');
    const wrap = document.createElement('div');
    wrap.className = `chat-msg from-${role}`;
    wrap.innerHTML = `
      <div class="chat-msg-avatar" aria-hidden="true">${role === 'bot' ? '⚡' : '🙂'}</div>
      <div class="chat-msg-col"><div class="chat-stack"></div><div class="chat-time">${timeNow()}</div></div>`;
    body.appendChild(wrap);
    return wrap.querySelector('.chat-stack');
  }

  function addUserMessage(text) {
    const stack = newGroup('user');
    const b = document.createElement('div');
    b.className = 'chat-bubble';
    b.textContent = text;
    stack.appendChild(b);
    scrollDown(true);
  }

  // The visible, animated copy is aria-hidden; a visually hidden full copy
  // is what assistive tech reads, so a screen reader never hears half a
  // sentence repeated as it streams in.
  function bubbleHtml(text, animated) {
    const full = `<span class="chat-sr">${escapeHtml(plain(text))}</span>`;
    return full + `<span class="chat-typed"${animated ? ' aria-hidden="true"' : ''}>${animated ? '' : formatBotText(text)}</span>`;
  }

  function typeInto(bubble, text) {
    const target = bubble.querySelector('.chat-typed');
    const tokens = text.split(/(\s+)/);
    return new Promise((resolve) => {
      let i = 0;
      let timer = null;
      const done = () => {
        if (timer) clearInterval(timer);
        target.innerHTML = formatBotText(text);
        target.removeAttribute('aria-hidden');
        scrollDown(false);
        typing = null;
        resolve();
      };
      typing = { finish: done };
      if (reduceMotion() || tokens.length < 4) return done();
      const step = Math.max(1, Math.ceil(tokens.length / 55)); // cap a long reply near one second
      timer = setInterval(() => {
        i = Math.min(tokens.length, i + step);
        let partial = tokens.slice(0, i).join('');
        if ((partial.match(/\*\*/g) || []).length % 2) partial += '**'; // keep half-typed bold tidy
        target.innerHTML = formatBotText(partial);
        scrollDown(false);
        if (i >= tokens.length) done();
      }, 18);
    });
  }

  function loadClass(eta) { return eta <= 5 ? 'low' : eta <= 15 ? 'mid' : 'high'; }

  function venueCard(item, mode) {
    const v = allVenues().find((h) => h.id === item.venueId);
    const d = v && (v.departments || []).find((x) => x.id === item.deptId);
    if (!v || !d) return '';
    const eta = d.eta_minutes;
    const etaShown = eta >= 90 ? `${Math.floor(eta / 60)}h` : eta;
    const unit = eta >= 90 ? '' : 'min';
    return `<div class="chat-vcard load-${loadClass(eta)}">
      <div class="cvc-ico" aria-hidden="true">${escapeHtml(v.icon || '📍')}</div>
      <div class="cvc-main">
        <div class="cvc-name">${escapeHtml(v.name)}</div>
        <div class="cvc-sub">${escapeHtml(d.name)} · ${escapeHtml(v.city)} · ${d.waiting} waiting</div>
      </div>
      <div class="cvc-wait" aria-label="about ${eta} minutes"><b>${etaShown}</b><small>${unit}</small></div>
      <button type="button" class="cvc-btn" data-act="${mode === 'pick' ? 'pick' : 'join'}" data-v="${v.id}" data-d="${d.id}">${mode === 'pick' ? 'Pick' : 'Join'}</button>
    </div>`;
  }

  function addCards(stack, part) {
    const html = part.items.map((it) => venueCard(it, part.mode)).join('');
    if (!html) return;
    const box = document.createElement('div');
    box.className = 'chat-cards';
    box.innerHTML = html;
    stack.appendChild(box);
  }

  function addTokenCard(stack, booking) {
    const ahead = booking.people_ahead;
    const card = document.createElement('div');
    card.className = 'chat-token-card';
    card.innerHTML = `
      <div class="ctc-label">Your token${booking.simulated ? ' · <span class="ctc-demo">demo</span>' : ''}</div>
      <div class="ctc-number">#${escapeHtml(String(booking.token_number))}</div>
      <div class="ctc-venue">${escapeHtml(booking.hospital_name || '')} · ${escapeHtml(booking.department_name || '')}</div>
      <div class="ctc-stats">
        <div><span>${ahead === 0 ? 'Next' : escapeHtml(String(ahead))}</span><small>${ahead === 1 ? 'person ahead' : 'ahead of you'}</small></div>
        <div><span>~${escapeHtml(String(booking.eta_minutes))}</span><small>min wait</small></div>
      </div>
      <button type="button" class="ctc-track" data-act="track">Open live tracker</button>`;
    stack.appendChild(card);
  }

  function addNote(stack, text) {
    const n = document.createElement('div');
    n.className = 'chat-note';
    n.textContent = text;
    stack.appendChild(n);
  }

  function renderChips(list) {
    const wrap = $('chatQuick');
    if (!wrap) return;
    wrap.replaceChildren();
    (list || []).slice(0, 5).forEach((label) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chat-chip';
      b.dataset.chip = label;
      b.textContent = label;
      wrap.appendChild(b);
    });
    if (demoRunning) {
      const stop = document.createElement('button');
      stop.type = 'button';
      stop.className = 'chat-chip chat-chip-stop';
      stop.dataset.act = 'stopdemo';
      stop.textContent = '⏹ Stop demo';
      wrap.appendChild(stop);
    }
    scrollDown(false); // the chip row changes the log's height
  }

  function saveTranscript() {
    LS.set(KEY_TRANSCRIPT, JSON.stringify(transcript.slice(-40)));
    if (copilot && copilot.snapshot) LS.set(KEY_MEMORY, JSON.stringify(copilot.snapshot()));
  }

  async function renderReply(reply, { instant = false } = {}) {
    const stack = newGroup('bot');
    const kept = [];
    for (const part of reply.parts) {
      if (part.t === 'text') {
        const b = document.createElement('div');
        b.className = 'chat-bubble';
        b.innerHTML = bubbleHtml(part.text, !instant);
        stack.appendChild(b);
        if (instant) { /* already formatted */ } else await typeInto(b, part.text);
        kept.push(part);
      } else if (part.t === 'venues') {
        addCards(stack, part);
      } else if (part.t === 'token') {
        addTokenCard(stack, part.booking);
        kept.push(part);
      } else if (part.t === 'note') {
        addNote(stack, part.text);
        kept.push(part);
      }
      if (part.t !== 'text') scrollDown(true); // cards are tall — keep them in view
    }
    scrollDown(true);
    return kept;
  }

  /* ───────── speech out ───────── */
  function speak(reply) {
    if (!voiceOut || !('speechSynthesis' in window)) return;
    const text = reply.parts.filter((p) => p.t === 'text').map((p) => plain(p.text).replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')).join(' ');
    if (!text.trim()) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = reply.lang === 'hi' ? 'hi-IN' : 'en-IN';
      u.rate = 1.02;
      window.speechSynthesis.speak(u);
    } catch (e) { /* voice is a bonus */ }
  }

  function stopSpeaking() { try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) { /* ignore */ } }

  function syncVoiceButton() {
    const b = $('chatSpeak');
    if (!b) return;
    if (!('speechSynthesis' in window)) { b.hidden = true; return; }
    b.setAttribute('aria-pressed', String(voiceOut));
    b.classList.toggle('is-on', voiceOut);
    b.title = voiceOut ? 'Replies are read aloud — tap to mute' : 'Read replies aloud';
    b.textContent = voiceOut ? '🔊' : '🔈';
  }

  /* ───────── speech in ───────── */
  function initMic() {
    const mic = $('chatMic');
    if (!mic) return;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { mic.hidden = true; return; }
    mic.addEventListener('click', () => {
      if (listening && recognition) { recognition.stop(); return; }
      stopSpeaking();
      recognition = new SR();
      recognition.lang = siteLang() === 'hi' ? 'hi-IN' : 'en-IN';
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      const input = $('chatInput');
      let finalText = '';
      recognition.onstart = () => { listening = true; mic.classList.add('is-listening'); mic.setAttribute('aria-pressed', 'true'); input.placeholder = 'Listening…'; };
      recognition.onresult = (e) => {
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const t = e.results[i][0].transcript;
          if (e.results[i].isFinal) finalText += t; else interim += t;
        }
        input.value = (finalText + interim).trim();
      };
      recognition.onerror = (e) => {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
          if (typeof miniToast === 'function') miniToast('Microphone access was blocked — allow it in the browser to talk to me', 'warn');
        } else if (e.error === 'network') {
          if (typeof miniToast === 'function') miniToast('Voice input needs a connection in this browser — typing still works offline', 'warn');
        }
      };
      recognition.onend = () => {
        listening = false;
        mic.classList.remove('is-listening');
        mic.setAttribute('aria-pressed', 'false');
        input.placeholder = 'Ask anything — or tap 🎤';
        const text = input.value.trim();
        if (text) { input.value = ''; sendChatText(text); }
      };
      try { recognition.start(); } catch (e) { /* already started */ }
    });
  }

  /* ───────── sending ───────── */
  async function sendChatText(text, opts = {}) {
    text = String(text || '').trim();
    if (!text) return;
    if (!isOpen) toggleChat();
    if (typing) typing.finish();
    if (busy && !opts.demo) return;
    if (!opts.demo && demoRunning) demoAbort = true;
    stopSpeaking();
    ensureCopilot();
    busy = true;
    const send = $('chatSend');
    if (send) send.disabled = true;

    addUserMessage(text);
    transcript.push({ role: 'user', text });
    renderChips([]);
    showTyping();

    let reply;
    try {
      reply = await copilot.handle(text);
    } catch (err) {
      console.error('Copilot error', err);
      reply = { parts: [{ t: 'text', text: 'Something went wrong on my side — nothing was changed. Please try again.' }], chips: ['Try again'], lang: 'en' };
    }
    // a short beat so the reply feels considered rather than instant
    await new Promise((r) => setTimeout(r, reduceMotion() ? 0 : 320));
    hideTyping();

    const kept = await renderReply(reply);
    transcript.push({ role: 'bot', parts: kept });
    saveTranscript();
    renderChips(reply.chips);
    speak(reply);
    runEffects(reply.parts.filter((p) => p.t === 'effect'));

    busy = false;
    if (send) send.disabled = false;
    return reply;
  }

  function showTyping() {
    const body = $('chatBody');
    if (!body || $('chatTypingEl')) return;
    const el = document.createElement('div');
    el.id = 'chatTypingEl';
    el.className = 'chat-msg from-bot';
    el.innerHTML = '<div class="chat-msg-avatar" aria-hidden="true">⚡</div><div class="chat-bubble chat-typing" role="status" aria-label="Assistant is typing"><span></span><span></span><span></span></div>';
    body.appendChild(el);
    scrollDown(true);
  }
  function hideTyping() { const el = $('chatTypingEl'); if (el) el.remove(); }

  function runEffects(effects) {
    effects.forEach((e) => {
      switch (e.name) {
        case 'callback': setTimeout(() => window.openCallback && window.openCallback('support'), 650); break;
        case 'scroll': { const t = document.getElementById(e.arg); if (t) t.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' }); break; }
        case 'open_tracker': if (activeToken) reopenLiveToken(); break;
        case 'demo': setTimeout(runGuidedDemo, 500); break;
        case 'clear_chat_store': LS.remove(KEY_TRANSCRIPT); LS.remove(KEY_MEMORY); transcript = []; break;
        default: break;
      }
    });
  }

  async function sendAction(action, venueId, deptId) {
    if (busy) return;
    ensureCopilot();
    if (typing) typing.finish();
    const v = allVenues().find((h) => h.id === venueId);
    const d = v && (v.departments || []).find((x) => x.id === deptId);
    const label = action === 'pick' ? `Pick ${d ? d.name : ''} at ${v ? v.name : ''}` : `Join ${d ? d.name : ''} at ${v ? v.name : ''}`;
    addUserMessage(label.trim());
    transcript.push({ role: 'user', text: label.trim() });
    busy = true;
    renderChips([]);
    showTyping();
    const reply = await copilot.act(action, venueId, deptId);
    await new Promise((r) => setTimeout(r, reduceMotion() ? 0 : 250));
    hideTyping();
    const kept = await renderReply(reply);
    transcript.push({ role: 'bot', parts: kept });
    saveTranscript();
    renderChips(reply.chips);
    speak(reply);
    runEffects(reply.parts.filter((p) => p.t === 'effect'));
    busy = false;
  }

  function sendChatMessage(event) {
    if (event) event.preventDefault();
    const input = $('chatInput');
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    sendChatText(text);
  }

  /* ───────── open / close / reset ───────── */
  function toggleChat() {
    isOpen = !isOpen;
    const panel = $('chatPanel');
    const fab = $('chatFab');
    const icon = $('chatFabIcon');
    panel.classList.toggle('open', isOpen);
    panel.setAttribute('aria-hidden', String(!isOpen));
    fab.classList.toggle('is-open', isOpen);
    fab.setAttribute('aria-expanded', String(isOpen));
    if (icon) icon.textContent = isOpen ? '✕' : '💬';
    document.body.classList.toggle('chat-open', isOpen);
    if (!isOpen) { stopSpeaking(); if (listening && recognition) recognition.stop(); }
    if (isOpen) {
      ensureCopilot();
      if (!$('chatBody').children.length) bootConversation();
      setTimeout(() => { const i = $('chatInput'); if (i) i.focus(); }, 260);
    }
    syncStatus();
  }

  async function bootConversation() {
    const saved = (() => { try { return JSON.parse(LS.get(KEY_TRANSCRIPT) || 'null'); } catch (e) { return null; } })();
    if (saved && saved.length) {
      transcript = saved;
      const hr = document.createElement('div');
      hr.className = 'chat-divider';
      hr.textContent = 'Earlier in this chat';
      $('chatBody').appendChild(hr);
      for (const m of saved) {
        if (m.role === 'user') addUserMessage(m.text);
        else await renderReply({ parts: m.parts || [] }, { instant: true });
      }
      renderChips(['Where am I in the queue?', 'Shortest wait near me', 'New chat']);
      scrollDown(true);
      return;
    }
    const reply = await copilot.handle('hello');
    const kept = await renderReply(reply);
    transcript.push({ role: 'bot', parts: kept });
    saveTranscript();
    renderChips(reply.chips);
  }

  function resetChat() {
    if (typing) typing.finish();
    stopSpeaking();
    demoAbort = true;
    LS.remove(KEY_TRANSCRIPT);
    LS.remove(KEY_MEMORY);
    transcript = [];
    if (copilot) copilot.resetConversation();
    $('chatBody').replaceChildren();
    renderChips([]);
    busy = false;
    const send = $('chatSend');
    if (send) send.disabled = false;
    bootConversation();
  }

  /* ───────── status line ───────── */
  function syncStatus() {
    const sub = $('chatSubtitle');
    if (!sub) return;
    const live = online();
    sub.classList.toggle('is-live', live);
    sub.innerHTML = live
      ? '<span class="chat-dot"></span> Live · connected to queue server'
      : '<span class="chat-dot is-demo"></span> On-device AI · demo data';
  }
  window.addEventListener('ql-backend', syncStatus);

  /* ───────── proactive "your turn is close" ───────── */
  // The live-token dialog only polls while it is open. This keeps watching
  // after it closes, so "we'll ping you when you're close" is actually true.
  function startTurnWatcher() {
    if (watchTimer) return;
    watchTimer = setInterval(async () => {
      if (document.hidden || typeof activeToken === 'undefined' || !activeToken) return;
      let st;
      try { st = await currentTokenStatus(); } catch (e) { return; }
      if (!st) return;
      if (st.status === 'served' || st.status === 'no_show') { clearActiveToken(); return; }
      if (typeof st.people_ahead === 'number' && st.people_ahead <= 2 && !watchAnnounced) {
        watchAnnounced = true;
        const isTurn = st.people_ahead === 0;
        if (typeof fireNearTurnAlert === 'function') fireNearTurnAlert(isTurn);
        if (isOpen && copilot) {
          const stack = newGroup('bot');
          const b = document.createElement('div');
          b.className = 'chat-bubble chat-alert';
          const msg = isTurn ? `🔔 **It's your turn** — token **#${activeToken.tokenNumber}**. Please head to the counter now.` : `🔔 **Almost your turn** — only ${st.people_ahead} ahead of token **#${activeToken.tokenNumber}**. Start heading back.`;
          b.innerHTML = bubbleHtml(msg, false);
          stack.appendChild(b);
          scrollDown(true);
        }
      }
    }, 8000);
  }

  /* ───────── guided demo ───────── */
  const wait = (ms) => new Promise((r) => setTimeout(r, reduceMotion() ? Math.min(ms, 200) : ms));

  async function runGuidedDemo() {
    if (demoRunning) return;
    if (!isOpen) toggleChat();
    ensureCopilot();
    demoRunning = true;
    demoAbort = false;
    const hasToken = typeof activeToken !== 'undefined' && !!activeToken;
    const steps = ['I have a fever and cough', 'yes'];
    if (!hasToken) {
      steps.push('Asha Verma', '98765 43210', 'elderly', 'yes', "I'm 20 minutes away");
    } else {
      steps.push('cancel', 'where am I in the queue?', "I'm 20 minutes away");
    }
    steps.push('Apollo vs Fortis', 'सबसे कम इंतज़ार कहाँ है?');
    renderChips([]);
    for (const s of steps) {
      if (demoAbort) break;
      await sendChatText(s, { demo: true });
      await wait(1500);
    }
    demoRunning = false;
    if (!demoAbort) {
      const stack = newGroup('bot');
      const b = document.createElement('div');
      b.className = 'chat-bubble';
      b.innerHTML = bubbleHtml("That was the 60-second tour. 🎬 Everything above ran in your browser — try **\"book a token\"**, ask anything in your own words, or tap the 🎤.", false);
      stack.appendChild(b);
      scrollDown(true);
    }
    renderChips(['Book a token', 'Shortest wait near me', 'What can you do?']);
  }

  /* ───────── wiring ───────── */
  function init() {
    const body = $('chatBody');
    if (!body || !window.QLCopilot) return;
    body.setAttribute('role', 'log');
    body.setAttribute('aria-live', 'polite');

    body.addEventListener('click', (e) => {
      const el = e.target.closest('[data-act]');
      if (!el) return;
      const act = el.dataset.act;
      if (act === 'track') { if (activeToken) reopenLiveToken(); return; }
      if (act === 'join' || act === 'pick') sendAction(act, Number(el.dataset.v), Number(el.dataset.d));
    });
    $('chatQuick').addEventListener('click', (e) => {
      const el = e.target.closest('button');
      if (!el) return;
      if (el.dataset.act === 'stopdemo') { demoAbort = true; return; }
      const label = el.dataset.chip;
      if (label === 'New chat') { resetChat(); return; }
      if (label) sendChatText(label);
    });
    const speak$ = $('chatSpeak');
    if (speak$) speak$.addEventListener('click', () => {
      voiceOut = !voiceOut;
      LS.set(KEY_VOICE, voiceOut ? '1' : '0');
      if (!voiceOut) stopSpeaking();
      syncVoiceButton();
    });
    const reset$ = $('chatReset');
    if (reset$) reset$.addEventListener('click', resetChat);
    syncVoiceButton();
    initMic();
    syncStatus();
    startTurnWatcher();

    // `?ask=` deep links - "Ask AI about this venue" can be shared, and a demo
    // can open straight into a conversation.
    const q = new URLSearchParams(location.search).get('ask');
    if (q) setTimeout(() => sendChatText(q.slice(0, 200)), 900);
    if (new URLSearchParams(location.search).get('demo') === '1') setTimeout(runGuidedDemo, 1200);
  }

  window.askBotAboutHospital = function (hospitalId) {
    const h = allVenues().find((x) => x.id === hospitalId);
    if (h) sendChatText(`What's the wait at ${h.name}?`);
  };
  window.askBotAboutToken = function () {
    if (typeof activeToken === 'undefined' || !activeToken) { sendChatText('Book a token'); return; }
    sendChatText('Where am I in the queue?');
  };
  window.toggleChat = toggleChat;
  window.sendChatMessage = sendChatMessage;
  window.sendChatText = sendChatText;
  window.QLChat = { isOpen: () => isOpen, toggle: toggleChat, send: sendChatText, reset: resetChat, demo: runGuidedDemo };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
