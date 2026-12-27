'use strict';

window.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('agent-form');
  const queryInput = document.getElementById('agent-query');
  const runBtn = document.getElementById('run-btn');
  const outageCheckbox = document.getElementById('simulate-outage');
  const replyEl = document.getElementById('companion-reply');
  const badgeEl = document.getElementById('companion-badge');
  const stateEl = document.getElementById('companion-state');
  const providerEl = document.getElementById('trace-provider');
  const latencyEl = document.getElementById('trace-latency');
  const eventsEl = document.getElementById('trace-events');
  const jsonEl = document.getElementById('trace-json');
  const toggleJsonBtn = document.getElementById('toggle-raw-json');
  const toggleTechBtn = document.getElementById('toggle-tech-view');
  const techDrawer = document.getElementById('tech-drawer');
  const visualResultCard = document.getElementById('visual-result-card');
  const pipelinePills = document.getElementById('pipeline-pills');
  const introEl = document.getElementById('bhai-intro');
  const stageActor = document.getElementById('stage-actor');
  const stageJosh = document.getElementById('stage-josh');
  const stageHope = document.getElementById('stage-hope');

  let techMode = false;
  let lastMeta = { provider: null, fallback: false, latencyMs: 0 };
  let activeStageWho = null;
  let activeWritingTimer = null;
  let activeReturnTimer = null;
  let handAnimTween = null;

  toggleJsonBtn?.addEventListener('click', () => {
    const show = jsonEl.hidden;
    jsonEl.hidden = !show;
    toggleJsonBtn.setAttribute('aria-expanded', String(show));
    toggleJsonBtn.textContent = show ? 'Hide JSON' : 'Show JSON';
  });

  toggleTechBtn?.addEventListener('click', () => {
    techMode = !techMode;
    toggleTechBtn.setAttribute('aria-expanded', String(techMode));
    toggleTechBtn.textContent = techMode ? 'Hide tech details' : 'Tech details';
    if (techDrawer) techDrawer.hidden = !techMode;
    renderStatusHeader();
    renderEventRows();
  });

  const petHope = document.getElementById('pet-hope');
  const petJosh = document.getElementById('pet-josh');
  const bubbleHope = document.getElementById('bubble-hope-text');
  const bubbleJosh = document.getElementById('bubble-josh-text');
  const stageEl = document.getElementById('taskbar-stage');

  const gsapLib = window.gsap;
  const scrollTrig = window.ScrollTrigger;
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (gsapLib && scrollTrig) {
    gsapLib.registerPlugin(scrollTrig);
  }

  // 0. Opening "A product by BhAI" Pop-Up Animation
  function playHeroIntro() {
    if (!gsapLib || prefersReduced) return;
    gsapLib.from('.hero-anim', {
      y: 20,
      opacity: 0,
      duration: 0.6,
      stagger: 0.07,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    });
  }

  if (introEl && gsapLib && !prefersReduced) {
    const logoPath = introEl.querySelector('.bhai-draw-path');
    const pathLen = logoPath?.getTotalLength ? logoPath.getTotalLength() : 160;
    if (logoPath) {
      gsapLib.set(logoPath, { strokeDasharray: pathLen, strokeDashoffset: pathLen });
    }
    gsapLib.set('#bhai-intro-card', { scale: 0.86, opacity: 0, y: 12 });
    gsapLib.set(['#bhai-intro-text', '#bhai-intro-sub'], { opacity: 0, y: 10 });

    const introTl = gsapLib.timeline({
      onComplete: () => {
        introEl.hidden = true;
        playHeroIntro();
      },
    });

    introTl
      .to('#bhai-intro-card', { scale: 1, opacity: 1, y: 0, duration: 0.42, ease: 'back.out(1.7)' })
      .to(logoPath, { strokeDashoffset: 0, duration: 0.55, ease: 'power2.inOut' }, '-=0.25')
      .to('#bhai-intro-text', { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' }, '-=0.22')
      .to('#bhai-intro-sub', { opacity: 1, y: 0, duration: 0.25, ease: 'power2.out' }, '-=0.18')
      .to('#bhai-intro-card', { scale: 0.9, opacity: 0, y: -18, duration: 0.35, ease: 'power2.in' }, '+=0.55')
      .to(introEl, { opacity: 0, duration: 0.25, ease: 'power1.out' }, '-=0.2');

    introEl.addEventListener('click', () => {
      introTl.progress(1);
    });
  } else {
    if (introEl) introEl.hidden = true;
    playHeroIntro();
  }

  // Sync customized 3D Dress Studio outfits from localStorage onto SVG Josh & Hope
  (function applySavedOutfitsToSVGs() {
    try {
      const raw = localStorage.getItem('taskies_outfits');
      if (!raw) return;
      const outfits = JSON.parse(raw);
      if (!Array.isArray(outfits) || outfits.length < 2) return;
      const [hopeCfg, joshCfg] = outfits;

      if (hopeCfg) {
        if (hopeCfg.top) {
          document.querySelectorAll('.svg-hope-top-stop').forEach((s) => s.setAttribute('stop-color', hopeCfg.top));
          document.querySelectorAll('.svg-hope-top-solid').forEach((el) => el.setAttribute('fill', hopeCfg.top));
        }
        const sleeveCol = hopeCfg.sleeve || hopeCfg.top;
        if (sleeveCol) {
          document.querySelectorAll('.svg-hope-sleeve-stop').forEach((s) => s.setAttribute('stop-color', sleeveCol));
          document.querySelectorAll('.svg-hope-sleeve-stroke').forEach((el) => el.setAttribute('stroke', sleeveCol));
        }
        if (hopeCfg.bottom) {
          document.querySelectorAll('.svg-hope-bottom').forEach((el) => el.setAttribute('fill', hopeCfg.bottom));
        }
        if (hopeCfg.accent) {
          document.querySelectorAll('.svg-hope-accent, .svg-hope-rim').forEach((el) => el.setAttribute('stroke', hopeCfg.accent));
        }
        if (typeof hopeCfg.shades === 'boolean') {
          document.querySelectorAll('.svg-hope-shades').forEach((el) => {
            el.style.display = hopeCfg.shades ? '' : 'none';
          });
        }
      }

      if (joshCfg) {
        if (joshCfg.top) {
          document.querySelectorAll('.svg-josh-top-stop').forEach((s) => s.setAttribute('stop-color', joshCfg.top));
          document.querySelectorAll('.svg-josh-top').forEach((el) => el.setAttribute('fill', joshCfg.top));
        }
        const jSleeve = joshCfg.sleeve || joshCfg.top;
        if (jSleeve) {
          document.querySelectorAll('.svg-josh-sleeve').forEach((el) => el.setAttribute('fill', jSleeve));
          document.querySelectorAll('.svg-josh-sleeve-stroke').forEach((el) => el.setAttribute('stroke', jSleeve));
        }
        if (joshCfg.bottom) {
          document.querySelectorAll('.svg-josh-bottom').forEach((el) => el.setAttribute('fill', joshCfg.bottom));
        }
        if (joshCfg.accent) {
          document.querySelectorAll('.svg-josh-accent-fill').forEach((el) => el.setAttribute('fill', joshCfg.accent));
          document.querySelectorAll('.svg-josh-rim').forEach((el) => el.setAttribute('stroke', joshCfg.accent));
        }
      }
    } catch {
      // Ignore storage errors
    }
  })();

  // 1. Scroll Reveals
  if (gsapLib && !prefersReduced) {
    document.querySelectorAll('.reveal-section').forEach((sec) => {
      gsapLib.from(sec.querySelector('.container'), {
        y: 24,
        opacity: 0,
        duration: 0.6,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: sec,
          start: 'top 84%',
          once: true,
        },
      });
    });
  }

  // 2. GSAP-Powered Taskbar Companions (Josh & Hope)
  const companions = [
    { el: petHope, name: 'hope', x: 48, dir: 1, speed: 54, paused: false, angle: 0, bubble: bubbleHope, wheelOrigin: '44 87' },
    { el: petJosh, name: 'josh', x: Math.max(260, window.innerWidth - 170), dir: -1, speed: 60, paused: false, angle: 0, bubble: bubbleJosh, wheelOrigin: '44 103' },
  ];

  function bounceCompanion(who, speech) {
    const comp = companions.find((c) => c.name === who) || companions[0];
    if (!comp?.el) return;
    if (speech && comp.bubble) {
      comp.bubble.textContent = speech;
    }
    comp.el.classList.add('is-speaking');
    setTimeout(() => comp.el.classList.remove('is-speaking'), 4200);
    if (gsapLib && !prefersReduced) {
      const svg = comp.el.querySelector('.pet-svg');
      gsapLib.fromTo(svg, { y: 0 }, { y: -16, duration: 0.24, yoyo: true, repeat: 1, ease: 'power2.out' });
    }
  }

  function triggerPromptFromAnywhere(promptText, enableOutage = false) {
    queryInput.value = promptText;
    if (enableOutage) outageCheckbox.checked = true;
    document.querySelectorAll('.chip[data-prompt]').forEach((c) => {
      c.classList.toggle('is-active', c.dataset.prompt === promptText);
    });
    document.getElementById('workbench')?.scrollIntoView({ behavior: 'smooth' });
    form.requestSubmit();
  }

  if (petHope) {
    const actHope = () => {
      bounceCompanion('hope', 'Comparing grocery, ride & food deals right now!');
      triggerPromptFromAnywhere('Compare Blinkit and Zepto for milk, bread, eggs and coffee', false);
    };
    petHope.addEventListener('pointerenter', () => { companions[0].paused = true; });
    petHope.addEventListener('pointerleave', () => { if (!petsManuallyPaused) companions[0].paused = false; });
    petHope.addEventListener('click', actHope);
    petHope.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); actHope(); } });
  }

  if (petJosh) {
    const actJosh = () => {
      bounceCompanion('josh', 'Simulating primary LLM outage and firing fallback!');
      triggerPromptFromAnywhere('Book a table for 2 at Brookfield Kitchen at 7:30 PM', true);
    };
    petJosh.addEventListener('pointerenter', () => { companions[1].paused = true; });
    petJosh.addEventListener('pointerleave', () => { if (!petsManuallyPaused) companions[1].paused = false; });
    petJosh.addEventListener('click', actJosh);
    petJosh.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); actJosh(); } });
  }

  document.getElementById('inline-josh')?.addEventListener('click', () => {
    bounceCompanion('josh', 'Hey! I handle fallback routing, PC control, and live voice.');
  });
  document.getElementById('inline-hope')?.addEventListener('click', () => {
    bounceCompanion('hope', 'Hey! I compare prices across groceries, rides, flights, food & handle bookings.');
  });

  document.getElementById('top-voice-jump')?.addEventListener('click', () => {
    document.getElementById('capabilities')?.scrollIntoView({ behavior: 'smooth' });
    document.getElementById('tab-voice')?.click();
  });

  // Roaming loop synced with GSAP ticker (or RAF fallback)
  let lastTs = performance.now();
  let petsManuallyPaused = false;
  function tickPets() {
    const now = performance.now();
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    const width = stageEl ? stageEl.clientWidth : window.innerWidth;
    const minX = 16;
    const maxX = Math.max(minX + 100, width - 130);

    for (const c of companions) {
      if (!c.el) continue;
      if (!prefersReduced && !c.paused) {
        c.x += c.dir * c.speed * dt;
        if (c.x >= maxX) {
          c.x = maxX;
          c.dir = -1;
        } else if (c.x <= minX) {
          c.x = minX;
          c.dir = 1;
        }
        c.angle = (c.angle + c.dir * c.speed * dt * 4.2) % 360;
      }
      if (gsapLib) {
        gsapLib.set(c.el, { x: c.x });
        const svg = c.el.querySelector('.pet-svg');
        if (svg) gsapLib.set(svg, { scaleX: c.dir < 0 ? -1 : 1, rotation: c.paused ? 0 : c.dir * 2.5, transformOrigin: '50% 50%' });
      } else {
        c.el.style.transform = `translate3d(${c.x}px, 0, 0)`;
        const svg = c.el.querySelector('.pet-svg');
        if (svg) svg.style.transform = `scaleX(${c.dir < 0 ? -1 : 1})`;
      }

      // Keep speech bubble inside left/right viewport bounds
      const bubbleBox = c.el.querySelector('.pet-bubble');
      if (bubbleBox) {
        if (c.x < 140) {
          bubbleBox.style.left = '0';
          bubbleBox.style.transform = 'translate(0, 0)';
        } else if (c.x > width - 220) {
          bubbleBox.style.left = 'auto';
          bubbleBox.style.right = '0';
          bubbleBox.style.transform = 'translate(0, 0)';
        } else {
          bubbleBox.style.left = '50%';
          bubbleBox.style.right = 'auto';
          bubbleBox.style.transform = '';
        }
      }
    }
  }

  if (gsapLib) {
    gsapLib.ticker.add(tickPets);
  } else {
    const loop = () => { tickPets(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  // 3. Authentic Windows 11 Taskbar Hover Magnification, Flyouts & Live Clock
  const win11Icons = Array.from(document.querySelectorAll('#win11-dock .win11-icon'));
  win11Icons.forEach((icon, idx) => {
    icon.addEventListener('pointerenter', () => {
      if (!gsapLib || prefersReduced) return;
      win11Icons.forEach((other, j) => {
        const dist = Math.abs(idx - j);
        const scale = dist === 0 ? 1.24 : dist === 1 ? 1.09 : 1;
        const y = dist === 0 ? -6 : dist === 1 ? -2.5 : 0;
        gsapLib.to(other, { scale, y, duration: 0.22, ease: 'power3.out', overwrite: 'auto' });
      });
    });
  });

  document.getElementById('win11-dock')?.addEventListener('pointerleave', () => {
    if (!gsapLib || prefersReduced) return;
    gsapLib.to(win11Icons, { scale: 1, y: 0, duration: 0.24, ease: 'power2.out', overwrite: 'auto' });
  });

  const startBtn = document.getElementById('win11-start-btn');
  const startMenu = document.getElementById('win11-start-menu');
  const trayBtn = document.getElementById('win11-tray-btn');
  const quickSettings = document.getElementById('win11-quick-settings');
  const searchForm = document.getElementById('win11-search-form');
  const searchInput = document.getElementById('win11-search-input');
  const searchFlyout = document.getElementById('win11-search-flyout');
  const searchSuggestions = document.getElementById('search-suggestions');
  const searchAnswerBox = document.getElementById('search-flyout-answer');
  const searchAnswerBadge = document.getElementById('search-answer-badge');
  const searchAnswerText = document.getElementById('search-answer-text');

  const SEARCH_PRESETS = [
    { label: 'Compare Blinkit vs Zepto for groceries', tag: 'Groceries', query: 'Compare Blinkit and Zepto for milk, bread, eggs and coffee' },
    { label: 'Compare Uber Go vs Ola Mini to airport', tag: 'Rides', query: 'Compare Uber Go vs Ola Mini to Bengaluru Airport' },
    { label: 'Compare Bengaluru to Goa flights', tag: 'Flights', query: 'Compare Bengaluru to Goa weekend flights on MakeMyTrip vs Goibibo' },
    { label: 'Compare Swiggy & Zomato for biryani under 300', tag: 'Food deal', query: 'Compare Swiggy and Zomato for chicken biryani under 300' },
    { label: 'Book a table for 2 at Brookfield Kitchen at 7:30 PM', tag: 'Bookings', query: 'Book a table for 2 at Brookfield Kitchen at 7:30 PM' },
    { label: 'Start a live voice call with Hope in Hindi', tag: 'Voice call', query: 'Start a live voice call with Hope in Hindi' },
    { label: 'Play lo-fi focus beats on Spotify', tag: 'Music', query: 'Play lo-fi focus beats on Spotify' },
    { label: 'Maximize Chrome and turn on night light', tag: 'Laptop', query: 'Maximize Chrome and turn on night light' },
  ];

  function closeAllWin11Flyouts() {
    if (startMenu) startMenu.hidden = true;
    if (quickSettings) quickSettings.hidden = true;
    if (searchFlyout) searchFlyout.hidden = true;
    startBtn?.setAttribute('aria-expanded', 'false');
    trayBtn?.setAttribute('aria-expanded', 'false');
  }

  function renderSearchSuggestions(term) {
    if (!searchSuggestions) return;
    const clean = term.trim();
    const lower = clean.toLowerCase();
    const matched = lower
      ? SEARCH_PRESETS.filter((p) => p.label.toLowerCase().includes(lower) || p.tag.toLowerCase().includes(lower))
      : SEARCH_PRESETS.slice(0, 4);

    searchSuggestions.innerHTML = '';

    if (clean) {
      const customBtn = document.createElement('button');
      customBtn.type = 'button';
      customBtn.className = 'search-sug-item';
      customBtn.innerHTML = `<strong>Ask Taskies: "${clean.replace(/</g, '&lt;')}"</strong><span>Enter</span>`;
      customBtn.addEventListener('click', () => runFromTaskbarSearch(clean));
      searchSuggestions.appendChild(customBtn);
    }

    matched.slice(0, 4).forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'search-sug-item';
      btn.innerHTML = `<strong>${item.label}</strong><span>${item.tag}</span>`;
      btn.addEventListener('click', () => {
        if (searchInput) searchInput.value = item.query;
        runFromTaskbarSearch(item.query);
      });
      searchSuggestions.appendChild(btn);
    });
  }

  function openSearchFlyout() {
    if (!searchFlyout) return;
    if (startMenu) startMenu.hidden = true;
    if (quickSettings) quickSettings.hidden = true;
    startBtn?.setAttribute('aria-expanded', 'false');
    trayBtn?.setAttribute('aria-expanded', 'false');
    renderSearchSuggestions(searchInput?.value || '');
    const wasHidden = searchFlyout.hidden;
    searchFlyout.hidden = false;
    if (wasHidden && gsapLib && !prefersReduced) {
      gsapLib.fromTo(searchFlyout, { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.2, ease: 'power3.out' });
    }
  }

  function runFromTaskbarSearch(query) {
    if (!query.trim()) return;
    openSearchFlyout();
    if (searchAnswerBox) searchAnswerBox.hidden = false;
    if (searchAnswerBadge) searchAnswerBadge.textContent = 'working...';
    if (searchAnswerText) searchAnswerText.textContent = 'Asking Josh & Hope right now...';
    queryInput.value = query;
    form.requestSubmit();
  }

  searchInput?.addEventListener('focus', openSearchFlyout);
  searchInput?.addEventListener('input', () => {
    openSearchFlyout();
  });
  searchForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = searchInput?.value.trim() || '';
    if (!val) {
      openSearchFlyout();
      return;
    }
    runFromTaskbarSearch(val);
  });

  document.getElementById('search-view-full')?.addEventListener('click', () => {
    closeAllWin11Flyouts();
  });

  function toggleFlyout(btn, menu, otherBtn, otherMenu) {
    if (!menu) return;
    if (searchFlyout) searchFlyout.hidden = true;
    if (otherMenu && !otherMenu.hidden) {
      otherMenu.hidden = true;
      otherBtn?.setAttribute('aria-expanded', 'false');
    }
    const willOpen = menu.hidden;
    menu.hidden = !willOpen;
    btn?.setAttribute('aria-expanded', String(willOpen));
    if (willOpen && gsapLib && !prefersReduced) {
      gsapLib.fromTo(menu, { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.22, ease: 'power3.out' });
    }
  }

  startBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleFlyout(startBtn, startMenu, trayBtn, quickSettings);
  });

  trayBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleFlyout(trayBtn, quickSettings, startBtn, startMenu);
  });

  document.addEventListener('click', (e) => {
    if (startMenu && !startMenu.hidden && !startMenu.contains(e.target) && !startBtn?.contains(e.target)) {
      startMenu.hidden = true;
      startBtn?.setAttribute('aria-expanded', 'false');
    }
    if (quickSettings && !quickSettings.hidden && !quickSettings.contains(e.target) && !trayBtn?.contains(e.target)) {
      quickSettings.hidden = true;
      trayBtn?.setAttribute('aria-expanded', 'false');
    }
    if (searchFlyout && !searchFlyout.hidden && !searchFlyout.contains(e.target) && !searchForm?.contains(e.target)) {
      searchFlyout.hidden = true;
    }
  });

  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      searchInput?.focus();
      openSearchFlyout();
    } else if (e.key === 'Escape') {
      closeAllWin11Flyouts();
    }
  });

  document.getElementById('win11-widget-btn')?.addEventListener('click', () => {
    document.getElementById('cap-gallery')?.scrollIntoView({ behavior: 'smooth' });
  });

  const qsPetsBtn = document.getElementById('qs-pets-toggle');
  const qsPetsState = document.getElementById('qs-pets-state');
  qsPetsBtn?.addEventListener('click', () => {
    petsManuallyPaused = !petsManuallyPaused;
    companions.forEach((c) => { c.paused = petsManuallyPaused; });
    qsPetsBtn.classList.toggle('is-on', !petsManuallyPaused);
    if (qsPetsState) qsPetsState.textContent = petsManuallyPaused ? 'Paused' : 'Active on taskbar';
  });

  const qsBackupBtn = document.getElementById('qs-backup-toggle');
  const qsBackupState = document.getElementById('qs-backup-state');
  function syncBackupToggleUI() {
    const on = Boolean(outageCheckbox?.checked);
    qsBackupBtn?.classList.toggle('is-on', on);
    if (qsBackupState) qsBackupState.textContent = on ? 'Forced ON' : 'Automatic if busy';
  }
  qsBackupBtn?.addEventListener('click', () => {
    if (outageCheckbox) outageCheckbox.checked = !outageCheckbox.checked;
    syncBackupToggleUI();
  });
  outageCheckbox?.addEventListener('change', syncBackupToggleUI);

  function updateWin11Clock() {
    const now = new Date();
    const timeEl = document.getElementById('win11-time');
    const dateEl = document.getElementById('win11-date');
    if (timeEl) {
      timeEl.textContent = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    }
    if (dateEl) {
      const dd = String(now.getDate()).padStart(2, '0');
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      dateEl.textContent = `${dd}-${mm}-${now.getFullYear()}`;
    }
  }
  updateWin11Clock();
  setInterval(updateWin11Clock, 15000);

  document.querySelectorAll('[data-quick-prompt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (startMenu) startMenu.hidden = true;
      startBtn?.setAttribute('aria-expanded', 'false');
      if (btn.classList.contains('win11-icon')) {
        win11Icons.forEach((i) => i.classList.remove('is-running'));
        btn.classList.add('is-running');
      }
      if (gsapLib && !prefersReduced) {
        gsapLib.fromTo(btn, { scale: 0.9 }, { scale: 1, duration: 0.25, ease: 'back.out(2)' });
      }
      triggerPromptFromAnywhere(btn.dataset.quickPrompt, false);
    });
  });

  document.querySelectorAll('[data-trigger-outage]').forEach((btn) => {
    btn.addEventListener('click', () => {
      triggerPromptFromAnywhere('Compare Swiggy and Zomato for chicken biryani under 300', true);
    });
  });

  // 4. Workbench Live Steps (Friendly default + Tech details toggle)
  let traceRecords = [];

  document.querySelectorAll('.chip[data-prompt]').forEach((chip) => {
    chip.addEventListener('click', () => {
      triggerPromptFromAnywhere(chip.dataset.prompt, outageCheckbox.checked);
    });
  });

  function formatFriendlyRow(eventName, data) {
    if (eventName === 'thinking') {
      return { key: 'Understood', summary: 'Reading your request...' };
    }
    if (eventName === 'fallback_triggered') {
      return { key: 'Backup AI', summary: 'Main AI unavailable, switched cleanly to backup brain' };
    }
    if (eventName === 'tool_selected') {
      const map = {
        order_food: 'Checking Swiggy & Zomato prices and ratings',
        book_appointment: `Reserving ${data.args?.venue || 'your table'} for ${data.args?.time_slot || 'your slot'}`,
        voice_call: `Connecting voice call with ${data.args?.companion === 'hope' ? 'Hope' : 'Josh'}`,
        spotify_action: 'Connecting to Spotify controls',
        desktop_control: 'Running safe laptop action',
        save_idea: 'Saving note to your computer',
        general_chat: 'Answering your question directly',
      };
      return { key: 'Picked tool', summary: map[data.tool] || 'Preparing action' };
    }
    if (eventName === 'tool_result') {
      if (data.tool === 'order_food' && data.data?.winner) {
        const w = data.data.winner;
        return { key: 'Verified math', summary: `${w.best_platform === 'swiggy' ? 'Swiggy' : 'Zomato'} is cheaper at ₹${w.true_total} (saves ₹${w.savings_vs_other_app})` };
      }
      if (data.tool === 'book_appointment') {
        return { key: 'Slot locked', summary: `Confirmed at ${data.data.venue} (${data.data.confirmation_code})` };
      }
      return { key: 'Verified', summary: 'Checked all details safely' };
    }
    if (eventName === 'final_response') {
      const name = data.character === 'hope' ? 'Hope' : 'Josh';
      return { key: 'Done', summary: `${name} has your answer` };
    }
    return { key: eventName, summary: String(data?.error || 'Update received') };
  }

  function formatTechRow(eventName, data) {
    if (eventName === 'thinking') return { key: eventName, summary: `${data.step} (${data.elapsed_ms} ms)` };
    if (eventName === 'fallback_triggered') return { key: eventName, summary: `${data.from_provider} -> ${data.to_provider} (${data.reason})` };
    if (eventName === 'tool_selected') return { key: eventName, summary: `${data.tool} via ${data.provider_used} (${data.nlu_latency_ms} ms)` };
    if (eventName === 'tool_result') {
      if (data.tool === 'order_food' && data.data?.winner) {
        const w = data.data.winner;
        return { key: eventName, summary: `${w.best_platform.toUpperCase()} wins: ${w.restaurant} ₹${w.true_total} (${data.engine_latency_ms} ms)` };
      }
      if (data.tool === 'book_appointment') {
        return { key: eventName, summary: `${data.data.venue} at ${data.data.time_slot} (${data.data.confirmation_code})` };
      }
      return { key: eventName, summary: `${data.tool} executed in ${data.engine_latency_ms} ms` };
    }
    if (eventName === 'final_response') return { key: eventName, summary: `${data.character} replied (${data.total_latency_ms} ms total)` };
    return { key: eventName, summary: JSON.stringify(data) };
  }

  function renderStatusHeader() {
    if (!lastMeta.provider) {
      providerEl.textContent = techMode ? 'provider: standby' : 'AI Ready';
      providerEl.className = 'trace-badge';
      latencyEl.textContent = techMode ? 'latency: 0 ms' : '0.0s';
      return;
    }
    if (lastMeta.fallback) {
      providerEl.textContent = techMode ? `provider: ${lastMeta.provider} (fallback)` : 'Backup AI Active';
      providerEl.className = 'trace-badge trace-badge--fallback';
    } else {
      providerEl.textContent = techMode ? `provider: ${lastMeta.provider}` : 'Live AI Active';
      providerEl.className = 'trace-badge trace-badge--live';
    }
    if (lastMeta.latencyMs > 0) {
      latencyEl.textContent = techMode ? `latency: ${lastMeta.latencyMs} ms` : `${(lastMeta.latencyMs / 1000).toFixed(2)}s`;
    }
  }

  function renderEventRows() {
    eventsEl.innerHTML = '';
    traceRecords.forEach((rec, idx) => {
      const formatted = techMode ? formatTechRow(rec.eventName, rec.data) : formatFriendlyRow(rec.eventName, rec.data);
      const li = document.createElement('li');
      li.dataset.traceIdx = String(idx);
      const keySpan = document.createElement('span');
      keySpan.className = rec.isFallback ? 'trace-key trace-key--fallback' : 'trace-key';
      keySpan.textContent = formatted.key;
      const valSpan = document.createElement('span');
      valSpan.textContent = formatted.summary;
      li.append(keySpan, valSpan);

      li.addEventListener('click', () => {
        eventsEl.querySelectorAll('li').forEach((item) => item.classList.remove('is-selected'));
        li.classList.add('is-selected');
        jsonEl.textContent = JSON.stringify(rec.data, null, 2);
      });
      eventsEl.appendChild(li);
    });
  }

  function appendTraceEvent(eventName, data, isFallback) {
    traceRecords.push({ eventName, data, isFallback });
    renderEventRows();
    const lastLi = eventsEl.lastElementChild;
    if (lastLi && gsapLib && !prefersReduced) {
      gsapLib.from(lastLi, { x: -10, opacity: 0, duration: 0.25, ease: 'power2.out', clearProps: 'transform,opacity' });
    }
  }

  function renderVisualToolCard(tool, data) {
    if (!visualResultCard) return;

    if (tool === 'order_food') {
      const w = data?.winner;
      if (!w) {
        visualResultCard.innerHTML = `
          <div class="vrc-head"><span class="vrc-title">No matching open kitchen</span><span class="pill-status pill-status--reject">${data?.rejected?.length || 0} filtered</span></div>
          <p class="vrc-sub">Guardrails blocked closed or low-rated restaurants. Try raising budget or changing dish.</p>
        `;
        return;
      }
      const swiggyWin = w.best_platform === 'swiggy';
      visualResultCard.innerHTML = `
        <div class="vrc-head">
          <span class="vrc-title">${w.restaurant} &middot; ${w.item}</span>
          <span class="pill-status pill-status--win">Save ₹${w.savings_vs_other_app}</span>
        </div>
        <div class="vrc-mini-grid">
          <div class="vrc-mini-box ${swiggyWin ? 'is-winner' : ''}">
            <span>Swiggy total</span>
            <strong>₹${w.swiggy_total}</strong>
          </div>
          <div class="vrc-mini-box ${!swiggyWin ? 'is-winner' : ''}">
            <span>Zomato total</span>
            <strong>₹${w.zomato_total}</strong>
          </div>
        </div>
        <p class="vrc-sub">Verified after ₹${w.packaging_fee} packaging, ₹${w.delivery_fee} delivery, promo ${w.promo_code}, and ₹${w.gst} GST (${data.rejected?.length || 0} traps skipped).</p>
      `;
    } else if (tool === 'book_appointment') {
      visualResultCard.innerHTML = `
        <div class="vrc-head">
          <span class="vrc-title">${data.venue}</span>
          <span class="pill-status pill-status--win">${data.confirmation_code}</span>
        </div>
        <div class="vrc-mini-grid">
          <div class="vrc-mini-box is-winner"><span>Time slot</span><strong>${data.time_slot}</strong></div>
          <div class="vrc-mini-box"><span>Party size</span><strong>${data.party_size} guests</strong></div>
        </div>
        <p class="vrc-sub">${data.policy}</p>
      `;
    } else if (tool === 'voice_call') {
      visualResultCard.innerHTML = `
        <div class="vrc-head">
          <span class="vrc-title">Live voice with ${data.companion === 'hope' ? 'Hope' : 'Josh'} (${data.language})</span>
          <span class="pill-status pill-status--win">Zero signup</span>
        </div>
        <div class="voice-bars" id="voice-bars">
          <span class="voice-bar"></span><span class="voice-bar"></span><span class="voice-bar"></span>
          <span class="voice-bar"></span><span class="voice-bar"></span><span class="voice-bar"></span>
          <span class="voice-bar"></span><span class="voice-bar"></span>
        </div>
        <p class="vrc-sub">Session ${data.ephemeral_session} &middot; ${data.transport} &middot; Echo cancellation on</p>
      `;
      if (gsapLib && !prefersReduced) {
        gsapLib.to('#voice-bars .voice-bar', {
          scaleY: () => 0.6 + Math.random() * 1.9,
          duration: 0.28,
          stagger: { each: 0.06, repeat: -1, yoyo: true },
          ease: 'sine.inOut',
        });
      }
    } else if (tool === 'spotify_action') {
      visualResultCard.innerHTML = `
        <div class="vrc-head">
          <span class="vrc-title">Spotify: ${data.track}</span>
          <span class="pill-status pill-status--win">${data.state}</span>
        </div>
        <div class="voice-bars" id="spotify-bars">
          <span class="voice-bar"></span><span class="voice-bar"></span><span class="voice-bar"></span>
          <span class="voice-bar"></span><span class="voice-bar"></span><span class="voice-bar"></span>
        </div>
        <p class="vrc-sub">Routed directly to desktop media controls.</p>
      `;
      if (gsapLib && !prefersReduced && data.state === 'playing') {
        gsapLib.to('#spotify-bars .voice-bar', {
          scaleY: () => 0.5 + Math.random() * 1.8,
          duration: 0.32,
          stagger: { each: 0.07, repeat: -1, yoyo: true },
        });
      }
    } else if (tool === 'save_idea') {
      visualResultCard.innerHTML = `
        <div class="vrc-head">
          <span class="vrc-title">Saved to Idea Board</span>
          <span class="pill-status pill-status--win">${data.total_ideas} notes</span>
        </div>
        <p class="vrc-sub">"${data.saved.title}" stored locally without requiring login.</p>
      `;
    } else if (tool === 'general_chat') {
      // Plain Q&A already types directly on the main stage sheet—no duplicate box needed
      visualResultCard.hidden = true;
      return;
    } else {
      visualResultCard.innerHTML = `
        <div class="vrc-head">
          <span class="vrc-title">Desktop action: ${data.action}</span>
          <span class="pill-status pill-status--win">Allowlisted</span>
        </div>
        <p class="vrc-sub">Executed on ${data.target} via safe local action bindings.</p>
      `;
    }

    visualResultCard.hidden = false;
    if (gsapLib && !prefersReduced) {
      gsapLib.fromTo(visualResultCard, { y: 8, opacity: 0.4 }, { y: 0, opacity: 1, duration: 0.3, ease: 'power2.out' });
    }
  }

  function showStageCompanion(who) {
    if (!stageActor) return;
    clearTimeout(activeReturnTimer);
    if (activeStageWho && activeStageWho !== who) {
      const prevTaskbar = activeStageWho === 'hope' ? petHope : petJosh;
      if (prevTaskbar && gsapLib) gsapLib.to(prevTaskbar, { opacity: 1, scale: 1, duration: 0.25 });
      else if (prevTaskbar) prevTaskbar.style.opacity = '1';
    }
    activeStageWho = who;
    if (stageJosh) stageJosh.hidden = who !== 'josh';
    if (stageHope) stageHope.hidden = who !== 'hope';
    stageActor.hidden = false;

    const taskbarEl = who === 'hope' ? petHope : petJosh;
    if (taskbarEl) {
      if (gsapLib && !prefersReduced) {
        gsapLib.to(taskbarEl, { opacity: 0, scale: 0.5, duration: 0.22, ease: 'power2.in' });
      } else {
        taskbarEl.style.opacity = '0';
      }
    }

    if (gsapLib && !prefersReduced) {
      gsapLib.killTweensOf(stageActor);
      gsapLib.fromTo(
        stageActor,
        { y: 130, scale: 0.68, opacity: 0 },
        { y: 0, scale: 1, opacity: 1, duration: 0.46, ease: 'back.out(1.55)' }
      );
    }
  }

  function startWritingHands(who) {
    const svg = who === 'hope' ? stageHope : stageJosh;
    if (!svg || !gsapLib || prefersReduced) return;
    const front = svg.querySelector('.stage-hand-front');
    const back = svg.querySelector('.stage-hand-back');
    if (handAnimTween) handAnimTween.kill();

    handAnimTween = gsapLib.timeline({ repeat: -1, yoyo: true });
    if (front) {
      handAnimTween.to(front, { rotation: -14, y: -4, x: 4, duration: 0.14, ease: 'sine.inOut' }, 0);
    }
    if (back) {
      handAnimTween.to(back, { rotation: 10, y: 3, duration: 0.14, ease: 'sine.inOut' }, 0);
    }
    handAnimTween.to(svg, { y: -4, duration: 0.14, ease: 'sine.inOut' }, 0);
  }

  function stopWritingHandsAndReturn(who) {
    if (handAnimTween) {
      handAnimTween.kill();
      handAnimTween = null;
    }
    const svg = who === 'hope' ? stageHope : stageJosh;
    if (svg && gsapLib) {
      gsapLib.to([svg, svg.querySelector('.stage-hand-front'), svg.querySelector('.stage-hand-back')].filter(Boolean), {
        x: 0,
        y: 0,
        rotation: 0,
        duration: 0.2,
      });
    }

    activeReturnTimer = setTimeout(() => {
      const taskbarEl = who === 'hope' ? petHope : petJosh;
      if (stageActor && gsapLib && !prefersReduced) {
        gsapLib.to(stageActor, {
          y: 140,
          scale: 0.65,
          opacity: 0,
          duration: 0.36,
          ease: 'power2.in',
          onComplete: () => {
            stageActor.hidden = true;
            activeStageWho = null;
          },
        });
      } else if (stageActor) {
        stageActor.hidden = true;
        activeStageWho = null;
      }

      if (taskbarEl) {
        if (gsapLib && !prefersReduced) {
          gsapLib.fromTo(
            taskbarEl,
            { opacity: 0, scale: 0.55 },
            { opacity: 1, scale: 1, duration: 0.42, delay: 0.18, ease: 'back.out(1.8)' }
          );
        } else {
          taskbarEl.style.opacity = '1';
        }
      }
    }, 1100);
  }

  function writeAnswerWithHands(who, fullText) {
    clearInterval(activeWritingTimer);
    showStageCompanion(who);
    startWritingHands(who);

    if (prefersReduced) {
      replyEl.textContent = fullText;
      replyEl.classList.remove('is-writing');
      stopWritingHandsAndReturn(who);
      return;
    }

    replyEl.textContent = '';
    replyEl.classList.add('is-writing');
    const tokens = fullText.split(/(\s+)/);
    let idx = 0;

    activeWritingTimer = setInterval(() => {
      if (idx >= tokens.length) {
        clearInterval(activeWritingTimer);
        activeWritingTimer = null;
        replyEl.classList.remove('is-writing');
        stateEl.textContent = 'done';
        stopWritingHandsAndReturn(who);
        return;
      }
      replyEl.textContent += tokens[idx];
      idx += 1;
    }, 28);
  }

  function markPipelineStage(stage, isFallback) {
    const pill = pipelinePills?.querySelector(`[data-stage="${stage}"]`);
    if (!pill) return;
    pill.classList.add(isFallback ? 'is-fallback' : 'is-done');
    if (gsapLib && !prefersReduced) {
      gsapLib.fromTo(pill, { scale: 0.92 }, { scale: 1, duration: 0.25, ease: 'back.out(2)' });
    }
  }

  function handleSseEvent(eventName, data) {
    const isFallback = eventName === 'fallback_triggered';
    appendTraceEvent(eventName, data, isFallback);
    markPipelineStage(eventName, isFallback);

    if (eventName === 'thinking') {
      stateEl.textContent = 'jumping in...';
      badgeEl.textContent = 'reading request';
    } else if (eventName === 'fallback_triggered') {
      lastMeta.provider = data.to_provider;
      lastMeta.fallback = true;
      renderStatusHeader();
    } else if (eventName === 'tool_selected') {
      if (!lastMeta.fallback) {
        lastMeta.provider = data.provider_used;
      }
      renderStatusHeader();
      const predictedWho = (data.tool === 'order_food' || data.tool === 'book_appointment' || data.tool === 'spotify_action') ? 'hope' : 'josh';
      showStageCompanion(predictedWho);
      stateEl.textContent = `${predictedWho} is checking...`;
    } else if (eventName === 'tool_result') {
      jsonEl.textContent = JSON.stringify(data.data, null, 2);
      renderVisualToolCard(data.tool, data.data);
    } else if (eventName === 'final_response') {
      lastMeta.latencyMs = data.total_latency_ms;
      renderStatusHeader();
      stateEl.textContent = 'writing answer...';
      badgeEl.textContent = `${data.character} · verified`;
      badgeEl.className = data.character === 'hope' ? 'companion-badge companion-badge--hope' : 'companion-badge';
      if (searchAnswerBox && searchFlyout && !searchFlyout.hidden) {
        searchAnswerBox.hidden = false;
        if (searchAnswerBadge) {
          searchAnswerBadge.textContent = `${data.character} · verified`;
          searchAnswerBadge.className = data.character === 'hope' ? 'companion-badge companion-badge--hope' : 'companion-badge';
        }
        if (searchAnswerText) searchAnswerText.textContent = data.reply;
      }
      writeAnswerWithHands(data.character, data.reply);
    }
  }

  async function runAgent(query, simulateFailure) {
    clearInterval(activeWritingTimer);
    clearTimeout(activeReturnTimer);
    traceRecords = [];
    lastMeta = { provider: null, fallback: false, latencyMs: 0 };
    eventsEl.innerHTML = '';
    if (visualResultCard) visualResultCard.hidden = true;
    replyEl.classList.remove('is-writing');
    replyEl.textContent = 'Thinking...';
    showStageCompanion('josh');

    pipelinePills?.querySelectorAll('.pipe-pill').forEach((p) => {
      p.classList.remove('is-done', 'is-fallback');
    });
    providerEl.textContent = techMode ? 'provider: connecting...' : 'Thinking...';
    providerEl.className = 'trace-badge';
    latencyEl.textContent = '...';
    runBtn.disabled = true;

    try {
      const response = await fetch('/agent/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query,
          simulate_primary_failure: simulateFailure,
        }),
      });

      if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split('\n\n');
        buffer = blocks.pop() || '';

        for (const block of blocks) {
          const lines = block.split('\n');
          let eventName = 'message';
          let dataLine = '';
          for (const line of lines) {
            if (line.startsWith('event:')) eventName = line.slice(6).trim();
            else if (line.startsWith('data:')) dataLine += line.slice(5).trim();
          }
          if (dataLine) handleSseEvent(eventName, JSON.parse(dataLine));
        }
      }
    } catch (err) {
      providerEl.textContent = techMode ? 'provider: unreachable' : 'Offline';
      providerEl.className = 'trace-badge trace-badge--fallback';
      stateEl.textContent = 'start node server.js';
      replyEl.textContent = 'Could not reach the local server. Run "node server.js" and refresh the page.';
      appendTraceEvent('error', { error: String(err.message || 'request failed') }, true);
      stopWritingHandsAndReturn(activeStageWho || 'josh');
    } finally {
      runBtn.disabled = false;
    }
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = queryInput.value.trim();
    if (!q) return;
    runAgent(q, outageCheckbox.checked);
  });

  // 5. Scroll-Scrubbed Pull-Back Architecture Story (Taskies Theme)
  (function initPullbackStory() {
    const scrollArea = document.getElementById('story-scroll-area');
    const storyScreen = document.getElementById('story-screen');
    const storyStage = document.getElementById('story-stage');
    const storyCanvas = document.getElementById('story-canvas');
    const trackCanvas = document.getElementById('track-canvas');
    const ledeEl = document.getElementById('story-lede');
    const scrollCue = document.getElementById('story-scroll-cue');
    const captionEls = Array.from(document.querySelectorAll('.story-caption'));
    const storyAfter = document.getElementById('story-after');
    const cloudBack = document.getElementById('story-cloud-back');
    const cloudFront = document.getElementById('story-cloud-front');
    if (!scrollArea || !storyScreen || !storyCanvas || !trackCanvas) return;

    const sCtx = storyCanvas.getContext('2d');
    const tCtx = trackCanvas.getContext('2d');
    const pixCanvas = document.createElement('canvas');
    pixCanvas.width = 5;
    pixCanvas.height = 5;
    const pixCtx = pixCanvas.getContext('2d');
    if (!sCtx || !tCtx || !pixCtx) return;

    const W = 1280;
    const H = 720;
    let vpW = storyScreen.clientWidth || window.innerWidth || W;
    let vpH = storyScreen.clientHeight || window.innerHeight || H;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resizeCanvases() {
      vpW = Math.max(320, storyScreen.clientWidth || window.innerWidth || W);
      vpH = Math.max(320, storyScreen.clientHeight || window.innerHeight || H);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pw = Math.round(vpW * dpr);
      const ph = Math.round(vpH * dpr);
      if (storyCanvas.width !== pw || storyCanvas.height !== ph) {
        storyCanvas.width = pw;
        storyCanvas.height = ph;
      }
      if (trackCanvas.width !== pw || trackCanvas.height !== ph) {
        trackCanvas.width = pw;
        trackCanvas.height = ph;
      }
    }
    resizeCanvases();
    window.addEventListener('resize', resizeCanvases);

    function getSceneTransform(p) {
      const pullZoom = 2.35 - 1.35 * smoothstep(0.02, 0.96, p);
      // Fit the 1280x620 stage comfortably inside the full viewport above the bottom headline
      const baseScale = Math.min(vpW / 1280, (vpH * 0.72) / 540);
      const scale = baseScale * pullZoom;
      const cx = vpW * 0.5;
      const cy = vpH * 0.45;
      return { scale, cx, cy, worldCx: 640, worldCy: 335 };
    }

    function worldToScreen(wx, wy, tr) {
      return {
        x: tr.cx + (wx - tr.worldCx) * tr.scale,
        y: tr.cy + (wy - tr.worldCy) * tr.scale,
      };
    }

    function clamp01(v) {
      return Math.max(0, Math.min(1, v));
    }

    function smoothstep(a, b, x) {
      const t = clamp01((x - a) / (b - a));
      return t * t * (3 - 2 * t);
    }

    function roundRectPath(ctx, x, y, w, h, r) {
      const rad = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rad, y);
      ctx.arcTo(x + w, y, x + w, y + h, rad);
      ctx.arcTo(x + w, y + h, x, y + h, rad);
      ctx.arcTo(x, y + h, x, y, rad);
      ctx.arcTo(x, y, x + w, y, rad);
      ctx.closePath();
    }

    function drawCompanionBadge(ctx, cx, cy, scale, color, accent, label) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, -14, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111318';
      ctx.fillRect(-7, -17, 14, 5);
      roundRectPath(ctx, -11, 0, 22, 22, 8);
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.fillStyle = '#111318';
      ctx.beginPath();
      ctx.arc(0, 29, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 29, 3.5, 0, Math.PI * 2);
      ctx.fill();
      if (label) {
        ctx.fillStyle = '#4b5162';
        ctx.font = '600 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(label, 0, 50);
      }
      ctx.restore();
    }

    function drawStoryFrame(p, timeMs) {
      const tr = getSceneTransform(p);
      sCtx.save();
      sCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sCtx.clearRect(0, 0, vpW, vpH);

      // Full-screen Taskies paper + mint & peach ambient blooms (no rectangular box)
      sCtx.fillStyle = '#fcfcfd';
      sCtx.fillRect(0, 0, vpW, vpH);

      const mintG = sCtx.createRadialGradient(vpW * 0.14, vpH * 0.2, 10, vpW * 0.14, vpH * 0.2, Math.max(vpW, vpH) * 0.52);
      mintG.addColorStop(0, 'rgba(145, 232, 198, 0.26)');
      mintG.addColorStop(1, 'rgba(145, 232, 198, 0)');
      sCtx.fillStyle = mintG;
      sCtx.fillRect(0, 0, vpW, vpH);

      const peachG = sCtx.createRadialGradient(vpW * 0.86, vpH * 0.24, 10, vpW * 0.86, vpH * 0.24, Math.max(vpW, vpH) * 0.52);
      peachG.addColorStop(0, 'rgba(253, 206, 162, 0.26)');
      peachG.addColorStop(1, 'rgba(253, 206, 162, 0)');
      sCtx.fillStyle = peachG;
      sCtx.fillRect(0, 0, vpW, vpH);

      // Edge-to-edge scrolling architectural grid synced to camera pull-back
      const gridStep = Math.max(24, 48 * tr.scale);
      const gxOffset = ((tr.cx - tr.worldCx * tr.scale) % gridStep + gridStep) % gridStep;
      const gyOffset = ((tr.cy - tr.worldCy * tr.scale) % gridStep + gridStep) % gridStep;
      sCtx.strokeStyle = 'rgba(17, 19, 24, 0.04)';
      sCtx.lineWidth = 1;
      for (let gx = gxOffset; gx < vpW; gx += gridStep) {
        sCtx.beginPath();
        sCtx.moveTo(gx, 0);
        sCtx.lineTo(gx, vpH);
        sCtx.stroke();
      }
      for (let gy = gyOffset; gy < vpH; gy += gridStep) {
        sCtx.beginPath();
        sCtx.moveTo(0, gy);
        sCtx.lineTo(vpW, gy);
        sCtx.stroke();
      }

      // World transform for continuous 1-take pull-back
      sCtx.translate(tr.cx, tr.cy);
      sCtx.scale(tr.scale, tr.scale);
      sCtx.translate(-tr.worldCx, -tr.worldCy);

      // Stage 5: Outer open-workspace telemetry rings & extended connection rails
      const deskAlpha = smoothstep(0.58, 0.88, p);
      if (deskAlpha > 0.01) {
        sCtx.save();
        sCtx.globalAlpha = deskAlpha;
        sCtx.strokeStyle = 'rgba(35, 149, 181, 0.16)';
        sCtx.lineWidth = 1.4;
        sCtx.setLineDash([7, 7]);
        roundRectPath(sCtx, 68, 92, 1144, 456, 36);
        sCtx.stroke();
        sCtx.setLineDash([]);

        // Floating runtime pill centered clearly above Stage 2 cards
        roundRectPath(sCtx, 494, 72, 292, 28, 14);
        sCtx.fillStyle = '#ffffff';
        sCtx.fill();
        sCtx.strokeStyle = '#d8dee8';
        sCtx.lineWidth = 1;
        sCtx.stroke();
        sCtx.fillStyle = '#168c5c';
        sCtx.beginPath();
        sCtx.arc(514, 86, 4.5, 0, Math.PI * 2);
        sCtx.fill();
        sCtx.fillStyle = '#4b5162';
        sCtx.font = '600 11px "JetBrains Mono", monospace';
        sCtx.fillText('TASKIES · ALL CHECKS LIVE', 528, 90);
        sCtx.restore();
      }

      // Stage 2: Agent Router + Auto Backup Studio (Top band)
      const routerAlpha = smoothstep(0.14, 0.36, p);
      if (routerAlpha > 0.01) {
        sCtx.save();
        sCtx.globalAlpha = routerAlpha;

        sCtx.strokeStyle = '#2395b5';
        sCtx.lineWidth = 2;
        sCtx.beginPath();
        sCtx.moveTo(470, 210);
        sCtx.bezierCurveTo(470, 265, 580, 265, 580, 296);
        sCtx.stroke();

        sCtx.strokeStyle = '#1f9d6b';
        sCtx.setLineDash([6, 5]);
        sCtx.beginPath();
        sCtx.moveTo(810, 210);
        sCtx.bezierCurveTo(810, 265, 700, 265, 700, 296);
        sCtx.stroke();
        sCtx.setLineDash([]);

        // Primary Gemini card
        roundRectPath(sCtx, 310, 122, 300, 88, 16);
        sCtx.fillStyle = '#ffffff';
        sCtx.fill();
        sCtx.strokeStyle = '#d8dee8';
        sCtx.lineWidth = 1.2;
        sCtx.stroke();
        sCtx.fillStyle = '#1f9d6b';
        sCtx.font = '600 11px "JetBrains Mono", monospace';
        sCtx.fillText('PRIMARY · GEMINI 3.5 FLASH', 330, 148);
        sCtx.fillStyle = '#111318';
        sCtx.font = '700 16px "Plus Jakarta Sans", sans-serif';
        sCtx.fillText('Intent Schema Router', 330, 174);
        sCtx.fillStyle = '#4b5162';
        sCtx.font = '500 12px "JetBrains Mono", monospace';
        sCtx.fillText('Timeout limit: 3.0s · JSON locked', 330, 196);

        // Backup Fallback card
        roundRectPath(sCtx, 670, 122, 300, 88, 16);
        sCtx.fillStyle = '#fff9f3';
        sCtx.fill();
        sCtx.strokeStyle = 'rgba(230, 126, 53, 0.45)';
        sCtx.stroke();
        sCtx.fillStyle = '#e67e35';
        sCtx.font = '600 11px "JetBrains Mono", monospace';
        sCtx.fillText('BACKUP · ZERO STALL', 690, 148);
        sCtx.fillStyle = '#111318';
        sCtx.font = '700 16px "Plus Jakarta Sans", sans-serif';
        sCtx.fillText('Instant Failover Brain', 690, 174);
        sCtx.fillStyle = '#4b5162';
        sCtx.font = '500 12px "JetBrains Mono", monospace';
        sCtx.fillText('Auto-activates if rate-limited', 690, 196);
        sCtx.restore();
      }

      // Stage 3: Deterministic Math Engine (Left wing)
      const mathAlpha = smoothstep(0.34, 0.56, p);
      if (mathAlpha > 0.01) {
        sCtx.save();
        sCtx.globalAlpha = mathAlpha;
        sCtx.strokeStyle = '#5872d8';
        sCtx.lineWidth = 2;
        sCtx.beginPath();
        sCtx.moveTo(332, 344);
        sCtx.lineTo(410, 344);
        sCtx.stroke();

        roundRectPath(sCtx, 114, 242, 218, 224, 18);
        sCtx.fillStyle = '#ffffff';
        sCtx.fill();
        sCtx.strokeStyle = '#d8dee8';
        sCtx.lineWidth = 1.2;
        sCtx.stroke();

        sCtx.fillStyle = '#5872d8';
        sCtx.font = '600 11px "JetBrains Mono", monospace';
        sCtx.fillText('GUARDRAIL MATH ENGINE', 132, 270);
        const rows = [
          ['Open Kitchen', 'PASS'],
          ['4.0★ Floor', '4.4★'],
          ['Packaging + Del', '+₹27'],
          ['Promo SWIGGY40', '-₹40'],
          ['GST + Platform', '+₹15'],
        ];
        rows.forEach(([k, v], idx) => {
          const ry = 304 + idx * 31;
          roundRectPath(sCtx, 130, ry - 18, 186, 24, 7);
          sCtx.fillStyle = idx === 3 ? '#eaf7f1' : '#f5f6f8';
          sCtx.fill();
          sCtx.fillStyle = '#4b5162';
          sCtx.font = '500 11px "JetBrains Mono", monospace';
          sCtx.fillText(k, 138, ry - 2);
          sCtx.fillStyle = idx === 3 ? '#168c5c' : '#111318';
          sCtx.font = '700 11px "JetBrains Mono", monospace';
          sCtx.fillText(v, 258, ry - 2);
        });
        sCtx.restore();
      }

      // Stage 4: Multi-App Deal & Option Comparison (Right wing + lower band)
      const cmpAlpha = smoothstep(0.52, 0.74, p);
      if (cmpAlpha > 0.01) {
        sCtx.save();
        sCtx.globalAlpha = cmpAlpha;
        sCtx.strokeStyle = '#1f9d6b';
        sCtx.lineWidth = 2;
        sCtx.beginPath();
        sCtx.moveTo(870, 344);
        sCtx.lineTo(946, 344);
        sCtx.stroke();

        // Winning multi-app card
        roundRectPath(sCtx, 946, 238, 224, 112, 18);
        sCtx.fillStyle = '#f2fbf7';
        sCtx.fill();
        sCtx.strokeStyle = 'rgba(31, 157, 107, 0.5)';
        sCtx.lineWidth = 1.4;
        sCtx.stroke();
        sCtx.fillStyle = '#168c5c';
        sCtx.font = '700 11px "JetBrains Mono", monospace';
        sCtx.fillText('ZEPTO · BEST CART', 964, 264);
        sCtx.fillStyle = '#111318';
        sCtx.font = '800 28px "Plus Jakarta Sans", sans-serif';
        sCtx.fillText('₹485', 964, 304);
        sCtx.fillStyle = '#168c5c';
        sCtx.font = '600 12px "Plus Jakarta Sans", sans-serif';
        sCtx.fillText('Saves ₹64 vs Blinkit', 964, 330);

        // Secondary Rides/Flights card
        roundRectPath(sCtx, 946, 366, 224, 104, 18);
        sCtx.fillStyle = '#ffffff';
        sCtx.fill();
        sCtx.strokeStyle = '#d8dee8';
        sCtx.stroke();
        sCtx.fillStyle = '#2395b5';
        sCtx.font = '600 11px "JetBrains Mono", monospace';
        sCtx.fillText('UBER ₹418 · OLA ₹472', 964, 394);
        sCtx.fillStyle = '#e67e35';
        sCtx.font = '600 11px "JetBrains Mono", monospace';
        sCtx.fillText('Flights & gadgets checked:', 964, 424);
        sCtx.fillStyle = '#7a8190';
        sCtx.fillText('Hidden fees & traps blocked', 964, 446);

        // Verified summary ribbon cleanly above bottom headline zone
        roundRectPath(sCtx, 380, 442, 520, 82, 18);
        sCtx.fillStyle = '#ffffff';
        sCtx.fill();
        sCtx.strokeStyle = '#d8dee8';
        sCtx.stroke();
        sCtx.fillStyle = '#1f9d6b';
        sCtx.font = '700 11px "JetBrains Mono", monospace';
        sCtx.fillText('HOPE · VERIFIED COMPARISON READY', 402, 468);
        sCtx.fillStyle = '#111318';
        sCtx.font = '600 15px "Plus Jakarta Sans", sans-serif';
        sCtx.fillText('Groceries ₹485 (Zepto) · Cab ₹418 (Uber) · Biryani ₹212 (Swiggy)', 402, 498);
        sCtx.restore();
      }

      // Stage 1 Core: The Prompt Pill & Josh + Hope companions (always present at center)
      roundRectPath(sCtx, 410, 290, 460, 108, 22);
      sCtx.fillStyle = '#ffffff';
      sCtx.fill();
      sCtx.strokeStyle = '#cfd6e2';
      sCtx.lineWidth = 1.6;
      sCtx.stroke();

      sCtx.fillStyle = '#2395b5';
      sCtx.font = '700 11px "JetBrains Mono", monospace';
      sCtx.fillText('USER REQUEST · ZERO SIGN-UP', 436, 320);
      sCtx.fillStyle = '#111318';
      sCtx.font = '700 18px "Plus Jakarta Sans", sans-serif';
      sCtx.fillText('“Compare groceries, rides & flights”', 436, 354);

      const pulse = Math.sin(timeMs * 0.006) > 0 ? 1 : 0.2;
      sCtx.globalAlpha = pulse;
      sCtx.fillStyle = '#1f9d6b';
      sCtx.fillRect(774, 337, 2.5, 22);
      sCtx.globalAlpha = 1;

      sCtx.fillStyle = '#7a8190';
      sCtx.font = '500 12px "JetBrains Mono", monospace';
      sCtx.fillText('stream: /agent/run  ·  companions: Josh & Hope', 436, 380);

      // Josh (left) & Hope (right) hovering around the prompt core
      drawCompanionBadge(sCtx, 372, 336, 0.92, '#f9d8c4', '#1f9d6b', 'JOSH');
      drawCompanionBadge(sCtx, 908, 336, 0.92, '#fbd9c5', '#e67e35', 'HOPE');

      sCtx.restore();
    }

    // 11 weighted POIs strictly inside diagram world space (never colliding with bottom headline)
    const POIS = [
      { x: 372, y: 336, w: 3 }, // Josh
      { x: 908, y: 336, w: 3 }, // Hope
      { x: 560, y: 344, w: 3 }, // Prompt headline
      { x: 460, y: 166, w: 2 }, // Primary Gemini node
      { x: 820, y: 166, w: 2 }, // Fallback node
      { x: 222, y: 312, w: 2 }, // Math engine rows
      { x: 222, y: 406, w: 1 }, // Promo deduction
      { x: 1058, y: 294, w: 3 }, // Swiggy ₹212 winner
      { x: 1058, y: 418, w: 1 }, // Trap filter
      { x: 640, y: 482, w: 2 }, // Verified result bar
      { x: 640, y: 86, w: 2 }, // Live runtime pill
    ];

    function pickWeightedPoi(usedIndices) {
      let total = 0;
      const candidates = [];
      POIS.forEach((poi, i) => {
        if (!usedIndices.has(i)) {
          total += poi.w;
          candidates.push({ i, w: poi.w });
        }
      });
      if (!candidates.length) return 0;
      let r = Math.random() * total;
      for (const c of candidates) {
        r -= c.w;
        if (r <= 0) return c.i;
      }
      return candidates[0].i;
    }

    const boxes = Array.from({ length: 9 }, (_, idx) => ({
      poiIndex: idx % POIS.length,
      jx: (Math.random() - 0.5) * 0.025 * vpW,
      jy: (Math.random() - 0.5) * 0.03 * vpH,
      size: Math.max(36, Math.min(68, vpW * (0.035 + Math.random() * 0.008) * (0.85 + Math.random() * 0.35))),
      val: (0.3 + Math.random() * 2.3).toFixed(4),
      nextHop: performance.now() + 350 + Math.random() * 1150,
    }));

    function drawTrackingOverlay(p, now) {
      const tr = getSceneTransform(p);
      if (!prefersReduced) {
        const used = new Set(boxes.map((b) => b.poiIndex));
        boxes.forEach((b) => {
          if (now >= b.nextHop) {
            used.delete(b.poiIndex);
            const nextIdx = pickWeightedPoi(used);
            used.add(nextIdx);
            b.poiIndex = nextIdx;
            b.jx = (Math.random() - 0.5) * 0.025 * vpW;
            b.jy = (Math.random() - 0.5) * 0.03 * vpH;
            b.size = Math.max(36, Math.min(68, vpW * (0.035 + Math.random() * 0.008) * (0.85 + Math.random() * 0.35)));
            b.val = (0.3 + Math.random() * 2.3).toFixed(4);
            b.nextHop = now + 350 + Math.random() * 1150;
          }
        });
      }

      tCtx.save();
      tCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      tCtx.clearRect(0, 0, vpW, vpH);

      const safeBottom = Math.max(120, vpH - 180);
      const screenCenters = boxes.map((b) => {
        const poi = POIS[b.poiIndex];
        const pt = worldToScreen(poi.x, poi.y, tr);
        return {
          cx: Math.max(b.size * 0.65, Math.min(vpW - b.size * 0.65, pt.x + b.jx)),
          cy: Math.max(b.size * 0.65, Math.min(safeBottom - b.size * 0.55, pt.y + b.jy)),
          box: b,
        };
      });

      // Fixed pair connector hairlines: 1-4, 2-7, 3-8, 5-9 (0-based: 0-3, 1-6, 2-7, 4-8)
      const PAIRS = [[0, 3], [1, 6], [2, 7], [4, 8]];
      tCtx.strokeStyle = 'rgba(17, 19, 24, 0.24)';
      tCtx.lineWidth = 1;
      PAIRS.forEach(([a, b]) => {
        tCtx.beginPath();
        tCtx.moveTo(screenCenters[a].cx, screenCenters[a].cy);
        tCtx.lineTo(screenCenters[b].cx, screenCenters[b].cy);
        tCtx.stroke();
      });

      screenCenters.forEach(({ cx, cy, box }) => {
        const half = box.size / 2;
        const x0 = Math.round(cx - half);
        const y0 = Math.round(cy - half);
        const s = Math.round(box.size);

        // Sample backing canvas pixels using DPR coordinates
        pixCtx.clearRect(0, 0, 5, 5);
        pixCtx.drawImage(storyCanvas, x0 * dpr, y0 * dpr, s * dpr, s * dpr, 0, 0, 5, 5);

        tCtx.save();
        tCtx.imageSmoothingEnabled = false;
        tCtx.drawImage(pixCanvas, 0, 0, 5, 5, x0, y0, s, s);
        tCtx.imageSmoothingEnabled = true;

        tCtx.fillStyle = 'rgba(255, 255, 255, 0.36)';
        tCtx.fillRect(x0, y0, s, s);
        tCtx.strokeStyle = 'rgba(17, 19, 24, 0.72)';
        tCtx.lineWidth = 1.2;
        tCtx.strokeRect(x0 + 0.5, y0 + 0.5, s - 1, s - 1);

        tCtx.fillStyle = '#111318';
        tCtx.font = '600 10px "JetBrains Mono", monospace';
        tCtx.textAlign = 'center';
        tCtx.textBaseline = 'middle';
        tCtx.fillText(box.val, cx, cy);
        tCtx.restore();
      });
      tCtx.restore();
    }

    function updateCaptions(p) {
      captionEls.forEach((cap) => {
        const start = Number(cap.dataset.start || 0);
        const end = Number(cap.dataset.end || 1);
        const hold = cap.dataset.hold === 'true';
        const titleEl = cap.querySelector('.story-cap-title');
        const copyEl = cap.querySelector('.story-cap-copy');

        if (p < start || (!hold && p > end)) {
          cap.style.opacity = '0';
          if (titleEl) titleEl.style.transform = 'translateY(105%)';
          if (copyEl) copyEl.style.opacity = '0';
          return;
        }

        const span = Math.max(0.01, end - start);
        const local = clamp01((p - start) / span);

        const enterT = clamp01((local - 0.06) / 0.16);
        const enterEase = 1 - Math.pow(1 - enterT, 3);
        const exitT = hold ? 0 : clamp01((local - 0.83) / 0.12);
        const exitEase = exitT * exitT;

        const vis = clamp01(enterEase * (1 - exitEase));
        const slideY = local < 0.5 ? (1 - enterEase) * 105 : (hold ? 0 : exitEase * 105);

        cap.style.opacity = '1';
        if (titleEl) titleEl.style.transform = `translateY(${slideY.toFixed(2)}%)`;
        if (copyEl) {
          copyEl.style.opacity = vis.toFixed(3);
          copyEl.style.transform = `translateY(${((1 - vis) * 18).toFixed(2)}px)`;
        }
      });
    }

    let displayP = 0;
    let lastTrackDraw = 0;
    let staticTrackDrawn = false;

    function tickStory(now) {
      const rect = scrollArea.getBoundingClientRect();
      const scrollable = Math.max(1, rect.height - window.innerHeight);
      const rawP = clamp01(-rect.top / scrollable);

      displayP = prefersReduced ? rawP : displayP + (rawP - displayP) * 0.14;
      if (Math.abs(rawP - displayP) < 0.0004) displayP = rawP;

      // Smooth top-mask handoff across first 14% of scroll without shrinking the stage
      const maskPct = 14 * (1 - smoothstep(0.02, 0.16, displayP));
      storyCanvas.style.setProperty('--story-mask', `${maskPct.toFixed(1)}%`);

      if (ledeEl) {
        const ledeAlpha = 1 - smoothstep(0.005, 0.04, displayP);
        ledeEl.style.opacity = ledeAlpha.toFixed(3);
        ledeEl.style.transform = `translateY(${(-14 * (1 - ledeAlpha)).toFixed(1)}px)`;
      }
      if (scrollCue) {
        scrollCue.style.opacity = (1 - smoothstep(0.005, 0.045, displayP)).toFixed(3);
      }

      const inView = rect.bottom > -100 && rect.top < window.innerHeight + 100;
      if (inView || !staticTrackDrawn) {
        drawStoryFrame(displayP, now);
        updateCaptions(displayP);
        if (prefersReduced) {
          if (!staticTrackDrawn) {
            drawTrackingOverlay(displayP, now);
            staticTrackDrawn = true;
          }
        } else if (now - lastTrackDraw >= 40) {
          drawTrackingOverlay(displayP, now);
          lastTrackDraw = now;
        }
      }

      // Layered cloud parallax when closing section enters
      if (storyAfter && cloudBack && cloudFront) {
        const afterRect = storyAfter.getBoundingClientRect();
        const distVp = clamp01(afterRect.top / Math.max(1, window.innerHeight));
        const frontShiftVh = distVp * 9;
        const backShiftVh = distVp * 22;
        cloudFront.style.transform = `translate3d(-50%, calc(-52% + ${frontShiftVh.toFixed(2)}vh), 0)`;
        cloudBack.style.transform = `translate3d(-50%, calc(-70% + ${backShiftVh.toFixed(2)}vh), 0) scaleX(-1)`;
      }

      requestAnimationFrame(tickStory);
    }

    drawStoryFrame(0, 0);
    updateCaptions(0);
    requestAnimationFrame(tickStory);

    // Reveal statement eyebrow, heading & 3 notes once at 20% visibility
    const revealEls = Array.from(document.querySelectorAll('[data-story-reveal]'));
    if (prefersReduced || !('IntersectionObserver' in window)) {
      revealEls.forEach((el) => {
        el.style.opacity = '1';
      });
    } else {
      revealEls.forEach((el) => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(28px)';
        el.style.transition = 'opacity 0.9s cubic-bezier(.16,.8,.2,1), transform 0.9s cubic-bezier(.16,.8,.2,1)';
      });
      const io = new IntersectionObserver((entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.style.opacity = '1';
            entry.target.style.transform = 'translateY(0)';
            obs.unobserve(entry.target);
          }
        });
      }, { threshold: 0.2 });
      revealEls.forEach((el) => io.observe(el));
    }
  })();

  // 6. Section 03 — Cliff-Inspired Taskies Build Showcase (Taskies Theme)
  (function initCapabilitiesShowcase() {
    const capSection = document.getElementById('capabilities');
    const heroEl = document.getElementById('cap-hero');
    const heroCv = document.getElementById('cap-hero-cv');
    const cellsCv = document.getElementById('cap-cells');
    const copyA = document.getElementById('cap-copy-a');
    const copyB = document.getElementById('cap-copy-b');
    const scrimL = heroEl?.querySelector('.ch-scrim-l');
    const galEl = document.getElementById('cap-gallery');
    const galProg = document.getElementById('cap-gal-prog-bar');
    const galPrev = document.getElementById('cap-gal-prev');
    const galNext = document.getElementById('cap-gal-next');
    const bandEl = document.getElementById('cap-band');
    const bandImg = document.getElementById('cap-band-img');
    const bandWash = document.getElementById('cap-band-wash');
    if (!capSection || !heroEl || !heroCv) return;

    function clamp01(v) {
      return Math.max(0, Math.min(1, v));
    }

    function smoothstep(a, b, x) {
      const t = clamp01((x - a) / (b - a));
      return t * t * (3 - 2 * t);
    }

    function easeIO(x) {
      return 0.5 - 0.5 * Math.cos(Math.PI * clamp01(x));
    }

    function roundRect(ctx, x, y, w, h, r) {
      const rad = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rad, y);
      ctx.arcTo(x + w, y, x + w, y + h, rad);
      ctx.arcTo(x + w, y + h, x, y + h, rad);
      ctx.arcTo(x, y + h, x, y, rad);
      ctx.arcTo(x, y, x + w, y, rad);
      ctx.closePath();
    }

    // --- Split text characters (.ch-ch) preserving nested gradient classes ---
    function splitCopyLines(block) {
      if (!block) return [];
      const lines = Array.from(block.querySelectorAll('.ch-l1, .ch-l2'));
      const lineChars = [];
      lines.forEach((line) => {
        const chars = [];
        const walk = (node, extraClass) => {
          if (node.nodeType === 3) {
            const text = node.nodeValue || '';
            const frag = document.createDocumentFragment();
            for (const ch of text) {
              const span = document.createElement('span');
              span.className = extraClass ? `ch-ch ${extraClass}` : 'ch-ch';
              span.textContent = ch;
              frag.appendChild(span);
              chars.push(span);
            }
            node.replaceWith(frag);
          } else if (node.nodeType === 1) {
            const cls = node.className || '';
            const frag = document.createDocumentFragment();
            Array.from(node.childNodes).forEach((child) => {
              if (child.nodeType === 3) {
                for (const ch of (child.nodeValue || '')) {
                  const span = document.createElement('span');
                  span.className = cls ? `ch-ch ${cls}` : 'ch-ch';
                  span.textContent = ch;
                  frag.appendChild(span);
                  chars.push(span);
                }
              }
            });
            node.replaceWith(frag);
          }
        };
        Array.from(line.childNodes).forEach((child) => walk(child, ''));
        lineChars.push(chars);
      });
      return lineChars;
    }

    function createCopyController(block) {
      const lineChars = splitCopyLines(block);
      const fades = Array.from(block?.querySelectorAll('.ch-fadeup') || []);
      let timers = [];
      let state = null;

      function set(on) {
        if (state === on) return;
        state = on;
        timers.forEach((id) => clearTimeout(id));
        timers = [];
        if (!on || prefersReduced) {
          lineChars.forEach((row) => row.forEach((c) => c.classList.toggle('in', on)));
          fades.forEach((f) => f.classList.toggle('in', on));
          return;
        }
        lineChars.forEach((row, li) => {
          row.forEach((c, ci) => {
            timers.push(setTimeout(() => c.classList.add('in'), li * 30 + ci * 8));
          });
        });
        fades.forEach((f, k) => {
          timers.push(setTimeout(() => f.classList.add('in'), 120 + k * 120));
        });
      }
      return { set };
    }

    const ctrlA = createCopyController(copyA);
    const ctrlB = createCopyController(copyB);
    ctrlB.set(false);

    // --- 1. Staggered Vertical Bar Reveal (#cap-cells) ---
    let introDone = prefersReduced;
    if (cellsCv) {
      if (prefersReduced) {
        cellsCv.style.display = 'none';
      } else {
        const cCtx = cellsCv.getContext('2d');
        const isSmall = window.innerWidth <= 820;
        const GC = isSmall ? 5 : 10;
        const BAR = 280;
        const STAG = isSmall ? 90 : 52;
        const DUR = (GC - 1) * STAG + BAR;
        let revealStarted = false;

        function sizeCells() {
          cellsCv.width = heroEl.clientWidth || window.innerWidth;
          cellsCv.height = window.innerHeight;
        }
        sizeCells();
        window.addEventListener('resize', sizeCells);

        function drawCells(ms) {
          if (!cCtx) return;
          const cw = cellsCv.width;
          const ch = cellsCv.height;
          cCtx.clearRect(0, 0, cw, ch);
          cCtx.fillStyle = '#f5f6f8';
          for (let c = 0; c < GC; c += 1) {
            const p = ms < 0 ? 0 : easeIO((ms - c * STAG) / BAR);
            if (p < 1) {
              const x0 = Math.round((c * cw) / GC);
              const x1 = Math.round(((c + 1) * cw) / GC);
              const y0 = Math.round(p * ch);
              cCtx.fillRect(x0, y0, x1 - x0, ch - y0);
            }
          }
        }
        drawCells(-1);

        const cellObs = new IntersectionObserver((entries, obs) => {
          if (!revealStarted && entries.some((e) => e.isIntersecting)) {
            revealStarted = true;
            obs.disconnect();
            setTimeout(() => {
              const t0 = performance.now();
              setTimeout(() => { introDone = true; }, Math.max(0, DUR - 250));
              setTimeout(() => { cellsCv.style.display = 'none'; }, DUR + 100);
              function step(now) {
                const elapsed = now - t0;
                drawCells(elapsed);
                if (elapsed < DUR) requestAnimationFrame(step);
              }
              requestAnimationFrame(step);
            }, 150);
          }
        }, { threshold: 0.18 });
        const stickEl = heroEl.querySelector('.ch-hero-stick') || heroEl;
        cellObs.observe(stickEl);
      }
    }

    // --- 2. Sketch-to-Finished Taskbar Build Canvas (#cap-hero-cv) ---
    const hCtx = heroCv.getContext('2d');
    function sizeHeroCv() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      heroCv.width = Math.round((heroEl.clientWidth || window.innerWidth) * dpr);
      heroCv.height = Math.round(window.innerHeight * dpr);
      return dpr;
    }
    let hDpr = sizeHeroCv();
    window.addEventListener('resize', () => { hDpr = sizeHeroCv(); });

    function drawSketchToBuild(tShow) {
      if (!hCtx) return;
      const vw = heroCv.width / hDpr;
      const vh = heroCv.height / hDpr;
      const isSmall = vw <= 820;

      // tShow spans 0..8.6s (0..5.2 build/assemble, 5.2..8.6 glide left & scale up)
      const buildP = clamp01(tShow / 5.2);
      const travelP = smoothstep(5.0, 8.2, tShow);

      hCtx.save();
      hCtx.setTransform(hDpr, 0, 0, hDpr, 0, 0);
      hCtx.clearRect(0, 0, vw, vh);

      // Clean Taskies paper backdrop warming up subtly as build finishes
      hCtx.fillStyle = '#f5f6f8';
      hCtx.fillRect(0, 0, vw, vh);

      const bloomA = smoothstep(0.25, 0.9, buildP);
      if (bloomA > 0.01) {
        const gMint = hCtx.createRadialGradient(vw * 0.25, vh * 0.25, 10, vw * 0.25, vh * 0.25, Math.max(vw, vh) * 0.55);
        gMint.addColorStop(0, `rgba(145, 232, 198, ${(0.28 * bloomA).toFixed(3)})`);
        gMint.addColorStop(1, 'rgba(145, 232, 198, 0)');
        hCtx.fillStyle = gMint;
        hCtx.fillRect(0, 0, vw, vh);

        const gPeach = hCtx.createRadialGradient(vw * 0.78, vh * 0.75, 10, vw * 0.78, vh * 0.75, Math.max(vw, vh) * 0.55);
        gPeach.addColorStop(0, `rgba(253, 206, 162, ${(0.28 * bloomA).toFixed(3)})`);
        gPeach.addColorStop(1, 'rgba(253, 206, 162, 0)');
        hCtx.fillStyle = gPeach;
        hCtx.fillRect(0, 0, vw, vh);
      }

      // Camera anchor moves from right (0.72) cleanly to left (0.29) + grows 28%
      const anchorX = isSmall ? vw * 0.5 : vw * (0.70 - 0.41 * travelP);
      const anchorY = isSmall ? vh * 0.34 : vh * 0.50;
      const baseScale = Math.min(vw / 1280, vh / 820) * (isSmall ? 1.15 : 0.95);
      const sceneScale = baseScale * (1 + 0.28 * travelP);

      hCtx.translate(anchorX, anchorY);
      hCtx.scale(sceneScale, sceneScale);

      // Subtle pencil/architectural construction grid fading in/out
      hCtx.strokeStyle = `rgba(17, 19, 24, ${(0.06 * (1 - 0.45 * buildP)).toFixed(3)})`;
      hCtx.lineWidth = 1;
      for (let gx = -260; gx <= 260; gx += 40) {
        hCtx.beginPath();
        hCtx.moveTo(gx, -220);
        hCtx.lineTo(gx, 220);
        hCtx.stroke();
      }
      for (let gy = -200; gy <= 200; gy += 40) {
        hCtx.beginPath();
        hCtx.moveTo(-280, gy);
        hCtx.lineTo(280, gy);
        hCtx.stroke();
      }

      // Main Windows 11 Companion Hub Frame (-240,-150, 480x300)
      const fillAlpha = smoothstep(0.18, 0.72, buildP);
      hCtx.strokeStyle = buildP < 0.35 ? '#7a8190' : '#d8dee8';
      hCtx.lineWidth = 1.6;
      if (buildP < 0.45) hCtx.setLineDash([6, 5]);
      roundRect(hCtx, -240, -155, 480, 290, 22);
      hCtx.fillStyle = `rgba(255, 255, 255, ${(0.96 * fillAlpha).toFixed(3)})`;
      if (fillAlpha > 0.02) hCtx.fill();
      hCtx.stroke();
      hCtx.setLineDash([]);

      // Stage 1 card outline -> live multi-app compare readout
      const card1Alpha = smoothstep(0.15, 0.52, buildP);
      roundRect(hCtx, -212, -125, 204, 148, 16);
      hCtx.fillStyle = `rgba(242, 251, 247, ${card1Alpha.toFixed(3)})`;
      hCtx.fill();
      hCtx.strokeStyle = card1Alpha > 0.4 ? 'rgba(31, 157, 107, 0.45)' : 'rgba(122, 129, 144, 0.5)';
      hCtx.stroke();
      if (card1Alpha > 0.1) {
        hCtx.save();
        hCtx.globalAlpha = card1Alpha;
        hCtx.fillStyle = '#1f9d6b';
        hCtx.font = '700 11px "JetBrains Mono", monospace';
        hCtx.fillText('MULTI-APP COMPARE', -194, -96);
        hCtx.fillStyle = '#111318';
        hCtx.font = '800 28px "Plus Jakarta Sans", sans-serif';
        hCtx.fillText('Save ₹64', -194, -56);
        hCtx.fillStyle = '#168c5c';
        hCtx.font = '600 12px "Plus Jakarta Sans", sans-serif';
        hCtx.fillText('Groceries · Rides · Flights', -194, -26);
        hCtx.fillStyle = '#4b5162';
        hCtx.font = '500 11px "JetBrains Mono", monospace';
        hCtx.fillText('Food · Bank deals verified', -194, 4);
        hCtx.restore();
      }

      // Stage 2 card -> Table booking & Voice badge
      const card2Alpha = smoothstep(0.32, 0.72, buildP);
      roundRect(hCtx, 8, -125, 204, 148, 16);
      hCtx.fillStyle = `rgba(254, 244, 236, ${card2Alpha.toFixed(3)})`;
      hCtx.fill();
      hCtx.strokeStyle = card2Alpha > 0.4 ? 'rgba(230, 126, 53, 0.45)' : 'rgba(122, 129, 144, 0.5)';
      hCtx.stroke();
      if (card2Alpha > 0.1) {
        hCtx.save();
        hCtx.globalAlpha = card2Alpha;
        hCtx.fillStyle = '#e67e35';
        hCtx.font = '700 11px "JetBrains Mono", monospace';
        hCtx.fillText('BOOKING + VOICE', 26, -96);
        hCtx.fillStyle = '#111318';
        hCtx.font = '700 18px "Plus Jakarta Sans", sans-serif';
        hCtx.fillText('Table #BK-492', 26, -62);
        hCtx.fillStyle = '#4b5162';
        hCtx.font = '500 12px "Plus Jakarta Sans", sans-serif';
        hCtx.fillText('Brookfield · 7:30 PM', 26, -34);
        hCtx.fillStyle = '#5872d8';
        hCtx.font = '600 11px "JetBrains Mono", monospace';
        hCtx.fillText('Live Hindi/EN call ready', 26, 4);
        hCtx.restore();
      }

      // Taskbar dock across bottom inside frame + Josh & Hope avatars
      const dockAlpha = smoothstep(0.50, 0.92, buildP);
      roundRect(hCtx, -212, 46, 424, 62, 16);
      hCtx.fillStyle = `rgba(255, 255, 255, ${(0.95 * dockAlpha).toFixed(3)})`;
      if (dockAlpha > 0.02) hCtx.fill();
      hCtx.strokeStyle = dockAlpha > 0.3 ? '#d8dee8' : 'rgba(122, 129, 144, 0.5)';
      hCtx.stroke();

      // Search pill in taskbar
      roundRect(hCtx, -138, 60, 210, 34, 17);
      hCtx.fillStyle = dockAlpha > 0.3 ? '#f5f6f8' : 'transparent';
      hCtx.fill();
      hCtx.strokeStyle = '#d8dee8';
      hCtx.stroke();
      hCtx.fillStyle = dockAlpha > 0.3 ? '#4b5162' : '#7a8190';
      hCtx.font = '500 12px "Plus Jakarta Sans", sans-serif';
      hCtx.fillText('Ask Josh or Hope...', -118, 81);

      // Josh (left) & Hope (right) circles lighting up
      const avatarAlpha = 0.25 + 0.75 * dockAlpha;
      hCtx.save();
      hCtx.globalAlpha = avatarAlpha;
      hCtx.fillStyle = dockAlpha > 0.4 ? '#1f9d6b' : '#7a8190';
      hCtx.beginPath();
      hCtx.arc(106, 77, 13, 0, Math.PI * 2);
      hCtx.fill();
      hCtx.fillStyle = dockAlpha > 0.4 ? '#e67e35' : '#7a8190';
      hCtx.beginPath();
      hCtx.arc(140, 77, 13, 0, Math.PI * 2);
      hCtx.fill();
      hCtx.fillStyle = '#5872d8';
      hCtx.font = '700 11px "JetBrains Mono", monospace';
      hCtx.fillText('LIVE', 170, 81);
      hCtx.restore();

      hCtx.restore();
    }

    // --- 3. Line-Mask Reveals ---
    const rvEls = Array.from(capSection.querySelectorAll('.ch-rv, .ch-band .ch-fadeup'));
    if (prefersReduced || !('IntersectionObserver' in window)) {
      rvEls.forEach((el) => el.classList.add('in'));
    } else {
      const io = new IntersectionObserver((entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            obs.unobserve(entry.target);
          }
        });
      }, { threshold: 0.25 });
      rvEls.forEach((el) => io.observe(el));
    }

    // --- 4. Gallery Setup (Scramble + Dynamic Height + Arrow Nav) ---
    const slides = Array.from(galEl?.querySelectorAll('.ch-slide') || []);
    const cards = slides.map((s) => s.querySelector('.ch-gal-card'));
    const txts = slides.map((s) => s.querySelector('.ch-slide-txt'));
    let activeSlide = -1;
    let scrambleTimers = [];

    function triggerSlideScramble(idx) {
      scrambleTimers.forEach((id) => cancelAnimationFrame(id));
      scrambleTimers = [];
      const slide = slides[idx];
      if (!slide || prefersReduced) return;
      const titleEl = slide.querySelector('.ch-gal-title');
      const valEl = slide.querySelector('.ch-gal-val');
      const glyphs = '!<>-_\\/[]{}*=+?^#TASKIES';

      if (titleEl && titleEl.dataset.scramble) {
        const origHtml = titleEl.innerHTML;
        const raw = titleEl.textContent || '';
        const t0 = performance.now();
        function runTitle(now) {
          const k = clamp01((now - t0) / 340);
          let out = '';
          for (let n = 0; n < raw.length; n += 1) {
            if (raw[n] === '\n' || raw[n] === ' ') out += raw[n];
            else if (n / Math.max(1, raw.length) < k * 1.15 - 0.1) out += raw[n];
            else out += glyphs[Math.floor(Math.random() * glyphs.length)];
          }
          titleEl.textContent = out;
          if (k < 1) {
            scrambleTimers.push(requestAnimationFrame(runTitle));
          } else {
            titleEl.innerHTML = origHtml;
          }
        }
        scrambleTimers.push(requestAnimationFrame(runTitle));
      }

      if (valEl && valEl.dataset.val) {
        const target = valEl.dataset.val;
        const t0 = performance.now();
        function runVal(now) {
          const k = clamp01((now - t0) / 850);
          let out = '';
          for (let i = 0; i < target.length; i += 1) {
            if (target[i] === ' ' || i / Math.max(1, target.length) < k) out += target[i];
            else if (/\d/.test(target[i])) out += String(Math.floor(Math.random() * 10));
            else out += target[i];
          }
          valEl.textContent = out;
          if (k < 1) scrambleTimers.push(requestAnimationFrame(runVal));
          else valEl.textContent = target;
        }
        scrambleTimers.push(requestAnimationFrame(runVal));
      }
    }

    function getGalleryMetrics() {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const isSmall = vw <= 820;
      const pitch = isSmall ? vw : vw * 0.8;
      const travel = pitch * Math.max(0, slides.length - 1);
      const totalH = vh + (isSmall ? travel * 1.1 : travel);
      return { vw, vh, isSmall, pitch, travel, totalH };
    }

    function scrollToSlide(targetIdx) {
      if (!galEl) return;
      const m = getGalleryMetrics();
      const clampedIdx = Math.max(0, Math.min(slides.length - 1, targetIdx));
      const rect = galEl.getBoundingClientRect();
      const galTop = window.scrollY + rect.top;
      const p = clampedIdx / Math.max(1, slides.length - 1);
      const destY = galTop + p * (m.totalH - m.vh);
      window.scrollTo({ top: destY, behavior: prefersReduced ? 'auto' : 'smooth' });
    }

    galPrev?.addEventListener('click', () => scrollToSlide((activeSlide < 0 ? 0 : activeSlide) - 1));
    galNext?.addEventListener('click', () => scrollToSlide((activeSlide < 0 ? 0 : activeSlide) + 1));

    // --- 5. Single Coordinated Animation Loop ---
    let tShow = 0;
    let lastNow = performance.now();

    function showcaseFrame(now) {
      const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;

      // A. Hero scrub
      try {
        const hRect = heroEl.getBoundingClientRect();
        if (hRect.bottom > -100 && hRect.top < window.innerHeight + 100) {
          const heroScrollable = Math.max(1, heroEl.offsetHeight - window.innerHeight);
          const raw = clamp01(-hRect.top / heroScrollable);
          const heroP = clamp01(raw / 0.82);
          const tTarget = heroP < 0.42
            ? (6.0 * heroP) / 0.42
            : 6.0 + (2.6 * (heroP - 0.42)) / 0.58;

          if (prefersReduced) {
            tShow = tTarget;
          } else {
            const step = (tTarget - tShow) * (1 - Math.exp(-9 * dt));
            const maxStep = 4 * dt;
            tShow += Math.max(-maxStep, Math.min(maxStep, step));
            if (Math.abs(tTarget - tShow) < 0.002) tShow = tTarget;
          }

          drawSketchToBuild(tShow);

          if (scrimL) {
            const sOp = 1 - clamp01((tShow - 1.2) / 2);
            scrimL.style.opacity = sOp.toFixed(3);
          }

          if (copyA) {
            const a = 1 - clamp01((heroP - 0.47) / 0.09);
            copyA.style.opacity = a.toFixed(3);
            copyA.style.filter = a < 0.99 ? `blur(${((1 - a) * 6).toFixed(2)}px)` : 'none';
            if (introDone && heroP < 0.44) ctrlA.set(true);
            else if (heroP > 0.56) ctrlA.set(false);
          }

          if (copyB) {
            const showB = heroP > 0.58;
            copyB.classList.toggle('on', showB);
            ctrlB.set(showB);
          }
        }
      } catch {
        // Keep loop resilient
      }

      // B. Horizontal 3D Gallery
      try {
        if (galEl && slides.length) {
          const m = getGalleryMetrics();
          const wantH = `${Math.round(m.totalH)}px`;
          if (galEl.style.height !== wantH) galEl.style.height = wantH;

          const gRect = galEl.getBoundingClientRect();
          if (gRect.bottom > -200 && gRect.top < m.vh + 200) {
            const p = clamp01(-gRect.top / Math.max(1, galEl.offsetHeight - m.vh));
            const x = -p * m.travel;
            const rest = m.isSmall ? m.vw / 2 : m.vw * 0.63;

            slides.forEach((slide, i) => {
              const sx = i * m.pitch + x;
              slide.style.transform = `translate3d(${sx.toFixed(1)}px, 0, 0)`;

              const txt = txts[i];
              if (txt) {
                const tOp = Math.max(0.12, Math.min(1, 1 - Math.abs(sx / Math.max(1, m.pitch)) * 1.1));
                txt.style.opacity = tOp.toFixed(3);
              }

              const card = cards[i];
              if (card && !m.isSmall) {
                const cl = sx + m.vw * 0.63;
                const d = (cl - rest) / m.vw;
                const rot = Math.max(-62, Math.min(32, d < 0 ? d * 120 : d * 70));
                card.style.transformOrigin = d < 0 ? '100% 50%' : '0% 50%';
                card.style.transform = `translateY(-50%) perspective(${(m.vw * 0.9).toFixed(0)}px) rotateY(${rot.toFixed(2)}deg)`;
              } else if (card) {
                card.style.transform = 'none';
              }
            });

            if (galProg) galProg.style.width = `${(p * 100).toFixed(2)}%`;

            if (gRect.top <= m.vh * 0.5 && gRect.bottom >= m.vh * 0.5) {
              const nextIdx = Math.round(p * (slides.length - 1));
              if (nextIdx !== activeSlide) {
                activeSlide = nextIdx;
                triggerSlideScramble(nextIdx);
              }
            }
          }
        }
      } catch {
        // Keep loop resilient
      }

      // C. Full-Width Parallax Band
      try {
        if (bandEl) {
          const bRect = bandEl.getBoundingClientRect();
          if (bRect.bottom > -50 && bRect.top < window.innerHeight + 50) {
            if (bandImg) bandImg.style.transform = `translate3d(0, ${(bRect.top * 0.05).toFixed(2)}px, 0)`;
            if (bandWash) {
              const washOp = 0.55 * (1 - clamp01((window.innerHeight - bRect.top) / (window.innerHeight * 0.75)));
              bandWash.style.opacity = washOp.toFixed(3);
            }
          }
        }
      } catch {
        // Keep loop resilient
      }

      requestAnimationFrame(showcaseFrame);
    }

    drawSketchToBuild(0);
    requestAnimationFrame(showcaseFrame);
  })();
});
