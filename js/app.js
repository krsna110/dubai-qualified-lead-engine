/**
 * Dubai Qualified Lead Engine — Pure Vanilla JS
 * Edit SITE_CONFIG below to connect your VSL video, form webhook, WhatsApp, Calendar & Meta Pixel.
 */
(function () {
  'use strict';

  const SITE_CONFIG = {
    contactEmail: 'hello@dubaileadengine.ae',
    // Optional Formspree / Web3Forms / Make / Zapier webhook URL.
    // Leave empty to use local validation + instant Thank-You state.
    formEndpoint: '',
    // Optional VSL URL (direct .mp4/.webm or Wistia/Vimeo/Vidalytics embed URL).
    // Leave empty to use the built-in interactive 5-minute briefing player.
    vslVideoUrl: '',
    vslProvider: 'html5', // 'html5' | 'wistia' | 'vimeo' | 'vidalytics'
    // Real remaining monthly onboarding spots (0-5) or null to hide count.
    remainingSpots: null,
    // Thank-You page links
    whatsappUrl: 'https://wa.me/971500000000',
    calendarUrl: '',
    // Optional Meta Pixel ID
    metaPixelId: '',
  };

  const BRIEFING_CHAPTERS = [
    {
      atPct: 0,
      label: '01 / THE PORTAL PROBLEM',
      title: 'Why 80% of brokerage enquiry time is wasted on unqualified callers.',
    },
    {
      atPct: 25,
      label: '02 / 60-SECOND WHATSAPP AI',
      title: 'Every Meta enquiry is verified on AED budget, timeline, and buyer type 24/7.',
    },
    {
      atPct: 50,
      label: '03 / LIVE COST PER QUALIFIED LEAD',
      title: 'Hot buyers route straight to your agents with a full qualification summary.',
    },
    {
      atPct: 65,
      label: '04 / 21-DAY PAY-ON-PROOF PILOT',
      title: '10 budget-verified Dubai buyers in 21 days — or we work free until we deliver.',
    },
  ];

  const BRIEFING_DURATION_SEC = 300; // 5 minutes
  const SUBMITTED_CACHE_KEY = 'dle_submitted_audits_v1';

  // Enable progressive scroll-reveal styling
  document.documentElement.classList.add('js-ready');

  /* =========================================================
     META PIXEL & EVENT TRACKING
     ========================================================= */
  function initMetaPixel() {
    if (!SITE_CONFIG.metaPixelId) return;
    if (window.fbq) return;

    const n = (window.fbq = function () {
      n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
    });
    if (!window._fbq) window._fbq = n;
    n.push = n;
    n.loaded = true;
    n.version = '2.0';
    n.queue = [];

    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(script);

    window.fbq('init', SITE_CONFIG.metaPixelId);
    window.fbq('track', 'PageView');
  }

  function trackEvent(eventName, payload, eventId) {
    window.__dleEvents = window.__dleEvents || [];
    window.__dleEvents.push({ event: eventName, payload: payload || {}, ts: Date.now() });

    if (!window.fbq || !SITE_CONFIG.metaPixelId) return;
    if (eventName === 'lead_submit') {
      window.fbq('track', 'Lead', payload || {}, eventId ? { eventID: eventId } : undefined);
    } else {
      window.fbq('trackCustom', eventName, payload || {});
    }
  }

  function generateEventId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return 'dle-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
  }

  /* =========================================================
     REMAINING SPOTS BADGE (only when configured)
     ========================================================= */
  function renderRemainingSpots() {
    if (
      typeof SITE_CONFIG.remainingSpots !== 'number' ||
      !Number.isInteger(SITE_CONFIG.remainingSpots) ||
      SITE_CONFIG.remainingSpots < 0 ||
      SITE_CONFIG.remainingSpots > 5
    ) {
      return;
    }
    const text = SITE_CONFIG.remainingSpots + ' SPOTS REMAINING';
    const heroCap = document.getElementById('hero-spots-wrap');
    const formFoot = document.getElementById('form-spots-wrap');

    [heroCap, formFoot].forEach(function (el) {
      if (!el) return;
      const pill = document.createElement('span');
      pill.className = 'spots-pill';
      pill.textContent = text;
      el.appendChild(pill);
    });
  }

  /* =========================================================
     EXPRESSIVE SCROLL REVEAL ANIMATIONS
     ========================================================= */
  function initScrollReveal() {
    // Assign stagger delays inside stagger groups
    document.querySelectorAll('[data-stagger-group]').forEach(function (group) {
      const items = group.querySelectorAll('[data-reveal]');
      items.forEach(function (item, idx) {
        item.style.transitionDelay = idx * 95 + 'ms';
      });
    });

    const targets = document.querySelectorAll('[data-reveal]');
    if (!('IntersectionObserver' in window)) {
      targets.forEach(function (el) {
        el.classList.add('is-visible');
      });
      return;
    }

    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.01, rootMargin: '80px 0px 80px 0px' }
    );

    targets.forEach(function (el) {
      observer.observe(el);
    });
  }

  /* =========================================================
     SMOOTH SCROLL TO AUDIT FORM
     ========================================================= */
  function initScrollButtons() {
    const formSection = document.getElementById('lead-audit-form');
    const firstInput = document.getElementById('audit-name');

    document.querySelectorAll('[data-scroll-to-form]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const source = btn.getAttribute('data-scroll-to-form') || 'cta';
        trackEvent('cta_click', { source: source });
        if (!formSection) return;
        formSection.scrollIntoView({ behavior: 'auto', block: 'start' });
        if (firstInput) {
          window.setTimeout(function () {
            firstInput.focus({ preventScroll: true });
          }, 450);
        }
      });
    });
  }

  /* =========================================================
     VSL PLAYER (16:9, no progress bar, 65% CTA reveal + 90s mobile)
     ========================================================= */
  function initVslPlayer() {
    const posterBtn = document.getElementById('vsl-poster-btn');
    const activeMount = document.getElementById('vsl-active-mount');
    const heroCta = document.getElementById('hero-main-cta');

    if (!posterBtn || !activeMount) return;

    let hasStarted = false;
    let isOfferRevealed = false;
    let isPlaying = false;
    let isMuted = false;
    let percentWatched = 0;
    let briefingTimer = null;

    const milestones = { play: false, p25: false, p50: false, offer: false, p75: false };

    function revealHeroCta() {
      if (isOfferRevealed || !heroCta) return;
      isOfferRevealed = true;
      heroCta.classList.remove('is-hidden');
      heroCta.classList.add('is-revealed');
    }

    function handleProgress(pct) {
      percentWatched = pct;
      if (pct >= 25 && !milestones.p25) {
        milestones.p25 = true;
        trackEvent('video_progress_25', { percent: 25 });
      }
      if (pct >= 50 && !milestones.p50) {
        milestones.p50 = true;
        trackEvent('video_progress_50', { percent: 50 });
      }
      if (pct >= 65 && !milestones.offer) {
        milestones.offer = true;
        revealHeroCta();
      }
      if (pct >= 75 && !milestones.p75) {
        milestones.p75 = true;
        trackEvent('video_progress_75', { percent: 75 });
      }
    }

    // Mobile 90-second CTA fallback if video has not been played
    if (window.matchMedia('(max-width: 768px)').matches) {
      window.setTimeout(function () {
        if (!hasStarted && !isOfferRevealed) {
          revealHeroCta();
        }
      }, 90000);
    }

    function getChapter(pct) {
      let current = BRIEFING_CHAPTERS[0];
      for (let i = 0; i < BRIEFING_CHAPTERS.length; i++) {
        if (pct >= BRIEFING_CHAPTERS[i].atPct) current = BRIEFING_CHAPTERS[i];
      }
      return current;
    }

    function startBriefingPlayer() {
      activeMount.innerHTML =
        '<div class="vsl-briefing-player">' +
        '  <img src="assets/video/vsl-thumbnail.webp" alt="" class="vsl-briefing-bg" />' +
        '  <div class="vsl-briefing-overlay">' +
        '    <div class="vsl-briefing-top">' +
        '      <span class="vsl-live-pill"><span class="vsl-dot is-playing" id="vsl-dot"></span><span id="vsl-status-txt">PLAYING BRIEFING</span></span>' +
        '      <span class="vsl-briefing-note">Set vslVideoUrl in js/app.js for your MP4 / Wistia / Vimeo stream</span>' +
        '    </div>' +
        '    <div class="vsl-briefing-center">' +
        '      <p class="vsl-chapter-eyebrow" id="vsl-ch-eyebrow"></p>' +
        '      <h3 class="vsl-chapter-title" id="vsl-ch-title"></h3>' +
        '    </div>' +
        '    <div class="vsl-minimal-controls">' +
        '      <button type="button" class="vsl-ctrl-btn" id="vsl-play-toggle">Pause</button>' +
        '      <button type="button" class="vsl-ctrl-btn" id="vsl-mute-toggle">Sound On</button>' +
        '    </div>' +
        '  </div>' +
        '</div>';

      const chEyebrow = document.getElementById('vsl-ch-eyebrow');
      const chTitle = document.getElementById('vsl-ch-title');
      const dot = document.getElementById('vsl-dot');
      const statusTxt = document.getElementById('vsl-status-txt');
      const playToggle = document.getElementById('vsl-play-toggle');
      const muteToggle = document.getElementById('vsl-mute-toggle');

      function updateChapterUi() {
        const ch = getChapter(percentWatched);
        if (chEyebrow) chEyebrow.textContent = ch.label;
        if (chTitle) chTitle.textContent = ch.title;
      }

      updateChapterUi();

      briefingTimer = window.setInterval(function () {
        if (!isPlaying) return;
        const next = Math.min(100, percentWatched + (100 / BRIEFING_DURATION_SEC) * 0.5);
        handleProgress(next);
        updateChapterUi();
        if (next >= 100) {
          isPlaying = false;
          if (playToggle) playToggle.textContent = 'Play';
          if (dot) dot.classList.remove('is-playing');
          if (statusTxt) statusTxt.textContent = 'COMPLETED';
          window.clearInterval(briefingTimer);
        }
      }, 500);

      if (playToggle) {
        playToggle.addEventListener('click', function () {
          isPlaying = !isPlaying;
          playToggle.textContent = isPlaying ? 'Pause' : 'Play';
          if (dot) dot.classList.toggle('is-playing', isPlaying);
          if (statusTxt) statusTxt.textContent = isPlaying ? 'PLAYING BRIEFING' : 'PAUSED';
        });
      }

      if (muteToggle) {
        muteToggle.addEventListener('click', function () {
          isMuted = !isMuted;
          muteToggle.textContent = isMuted ? 'Muted' : 'Sound On';
        });
      }
    }

    function startHtml5Player(url) {
      activeMount.innerHTML =
        '<div class="vsl-active-wrap">' +
        '  <video id="vsl-video-el" class="vsl-media" playsinline disablepictureinpicture></video>' +
        '  <div class="vsl-minimal-controls">' +
        '    <button type="button" class="vsl-ctrl-btn" id="vsl-play-toggle">Pause</button>' +
        '    <button type="button" class="vsl-ctrl-btn" id="vsl-mute-toggle">Sound On</button>' +
        '  </div>' +
        '</div>';

      const videoEl = document.getElementById('vsl-video-el');
      const playToggle = document.getElementById('vsl-play-toggle');
      const muteToggle = document.getElementById('vsl-mute-toggle');

      videoEl.src = url;
      videoEl.controls = false;
      videoEl.play().catch(function () {});

      videoEl.addEventListener('timeupdate', function () {
        if (videoEl.duration > 0) {
          handleProgress((videoEl.currentTime / videoEl.duration) * 100);
        }
      });

      videoEl.addEventListener('ended', function () {
        handleProgress(100);
        isPlaying = false;
        if (playToggle) playToggle.textContent = 'Play';
      });

      if (playToggle) {
        playToggle.addEventListener('click', function () {
          isPlaying = !isPlaying;
          if (isPlaying) videoEl.play().catch(function () {});
          else videoEl.pause();
          playToggle.textContent = isPlaying ? 'Pause' : 'Resume';
        });
      }

      if (muteToggle) {
        muteToggle.addEventListener('click', function () {
          isMuted = !isMuted;
          videoEl.muted = isMuted;
          muteToggle.textContent = isMuted ? 'Unmute' : 'Sound On';
        });
      }
    }

    function startIframePlayer(url) {
      const iframe = document.createElement('iframe');
      iframe.src = url;
      iframe.className = 'vsl-media';
      iframe.title = 'Dubai Qualified Lead Engine Briefing';
      iframe.allow = 'autoplay; fullscreen; picture-in-picture';
      iframe.allowFullscreen = true;
      activeMount.appendChild(iframe);

      window.addEventListener('message', function (event) {
        try {
          const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
          if (!data || typeof data !== 'object') return;
          if (data.event === 'playProgress' && data.data && typeof data.data.percent === 'number') {
            handleProgress(data.data.percent * 100);
          }
          if (typeof data.percent === 'number') {
            handleProgress(data.percent <= 1 ? data.percent * 100 : data.percent);
          }
        } catch {
          // Ignore non-JSON frames
        }
      });
    }

    posterBtn.addEventListener('click', function () {
      if (hasStarted) return;
      hasStarted = true;
      isPlaying = true;

      if (!milestones.play) {
        milestones.play = true;
        trackEvent('video_play', {
          provider: SITE_CONFIG.vslVideoUrl ? SITE_CONFIG.vslProvider : 'briefing',
        });
      }

      posterBtn.hidden = true;
      activeMount.hidden = false;

      const url = SITE_CONFIG.vslVideoUrl.trim();
      if (!url) {
        startBriefingPlayer();
      } else if (
        SITE_CONFIG.vslProvider === 'wistia' ||
        SITE_CONFIG.vslProvider === 'vimeo' ||
        SITE_CONFIG.vslProvider === 'vidalytics'
      ) {
        startIframePlayer(url);
      } else {
        startHtml5Player(url);
      }
    });
  }

  /* =========================================================
     PROOF TABS
     ========================================================= */
  function initProofTabs() {
    const tabs = document.querySelectorAll('[data-proof-tab]');
    const panels = document.querySelectorAll('[data-proof-panel]');

    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        const target = tab.getAttribute('data-proof-tab');
        tabs.forEach(function (t) {
          const active = t === tab;
          t.classList.toggle('is-active', active);
          t.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        panels.forEach(function (panel) {
          const match = panel.getAttribute('data-proof-panel') === target;
          panel.hidden = !match;
          panel.classList.toggle('is-active', match);
        });
      });
    });
  }

  /* =========================================================
     FAQ ACCORDIONS
     ========================================================= */
  function initFaqAccordions() {
    const items = document.querySelectorAll('.faq-item');
    items.forEach(function (item) {
      const btn = item.querySelector('.faq-trigger');
      if (!btn) return;
      btn.addEventListener('click', function () {
        const wasOpen = item.classList.contains('is-open');
        items.forEach(function (other) {
          other.classList.remove('is-open');
          const otherBtn = other.querySelector('.faq-trigger');
          if (otherBtn) otherBtn.setAttribute('aria-expanded', 'false');
        });
        if (!wasOpen) {
          item.classList.add('is-open');
          btn.setAttribute('aria-expanded', 'true');
        }
      });
    });
  }

  /* =========================================================
     5-FIELD LEAD AUDIT FORM + DUPLICATE PROTECTION
     ========================================================= */
  function bindAuditForm(prefix, onSuccess) {
    const form = document.getElementById(prefix + 'audit-form');
    const thankYouCard = document.getElementById(prefix + 'thankyou-card');
    if (!form || !thankYouCard) return;

    const nameInput = document.getElementById(prefix + 'audit-name');
    const codeSelect = document.getElementById(prefix + 'audit-country-code');
    const phoneInput = document.getElementById(prefix + 'audit-whatsapp');
    const phoneGroup = document.getElementById(prefix + 'phone-group');
    const brokerageInput = document.getElementById(prefix + 'audit-brokerage');
    const submitBtn = document.getElementById(prefix + 'submit-btn');

    const errName = document.getElementById(prefix + 'err-name');
    const errWhatsapp = document.getElementById(prefix + 'err-whatsapp');
    const errBrokerage = document.getElementById(prefix + 'err-brokerage');
    const errAgents = document.getElementById(prefix + 'err-agents');
    const errSource = document.getElementById(prefix + 'err-source');
    const errSubmit = document.getElementById(prefix + 'err-submit');

    // Sync radio pill visual state
    form.querySelectorAll('.radio-pill input[type="radio"]').forEach(function (radio) {
      radio.addEventListener('change', function () {
        const groupName = radio.name;
        form.querySelectorAll('input[name="' + groupName + '"]').forEach(function (r) {
          if (r.parentElement) r.parentElement.classList.toggle('is-selected', r.checked);
        });
      });
    });

    // Update phone placeholder when country code changes
    if (codeSelect && phoneInput) {
      codeSelect.addEventListener('change', function () {
        const opt = codeSelect.options[codeSelect.selectedIndex];
        const sample = opt && opt.getAttribute('data-sample');
        if (sample) phoneInput.placeholder = sample;
      });
    }

    function setError(el, msg, inputEl) {
      if (!el) return;
      if (msg) {
        el.textContent = msg;
        el.hidden = false;
        if (inputEl) inputEl.classList.add('has-error');
      } else {
        el.textContent = '';
        el.hidden = true;
        if (inputEl) inputEl.classList.remove('has-error');
      }
    }

    function getSubmittedCache() {
      try {
        const raw = window.localStorage.getItem(SUBMITTED_CACHE_KEY);
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    }

    function saveSubmittedCache(signature) {
      try {
        const existing = getSubmittedCache();
        if (!existing.includes(signature)) {
          window.localStorage.setItem(
            SUBMITTED_CACHE_KEY,
            JSON.stringify(existing.slice(-10).concat([signature]))
          );
        }
      } catch {
        // Ignore storage errors
      }
    }

    function escapeHtml(str) {
      return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function showThankYou(name, brokerageName, fullPhone, submissionId) {
      const waText = encodeURIComponent(
        'Hi, I just booked a Lead Audit for ' +
          brokerageName +
          ' (Ref: ' +
          submissionId +
          '). My name is ' +
          name +
          '.'
      );

      let actionsHtml = '';
      if (SITE_CONFIG.whatsappUrl) {
        const sep = SITE_CONFIG.whatsappUrl.includes('?') ? '&' : '?';
        actionsHtml +=
          '<a href="' +
          escapeHtml(SITE_CONFIG.whatsappUrl + sep + 'text=' + waText) +
          '" target="_blank" rel="noopener noreferrer" class="btn-coral">Message Us on WhatsApp &rarr;</a>';
      }
      if (SITE_CONFIG.calendarUrl) {
        actionsHtml +=
          '<a href="' +
          escapeHtml(SITE_CONFIG.calendarUrl) +
          '" target="_blank" rel="noopener noreferrer" class="btn-outline">Pick Your 20-Minute Audit Slot</a>';
      } else {
        actionsHtml +=
          '<p class="thankyou-config-note">Calendar link can be added via <code>calendarUrl</code> in <code>js/app.js</code>.</p>';
      }

      thankYouCard.innerHTML =
        '<p class="thankyou-eyebrow">AUDIT REQUEST CONFIRMED — REF ' +
        escapeHtml(submissionId) +
        '</p>' +
        '<h3 class="thankyou-title">Thank you, ' +
        escapeHtml(name) +
        '.</h3>' +
        '<p class="thankyou-copy">We have received the 20-minute Lead Audit request for <strong>' +
        escapeHtml(brokerageName) +
        '</strong> (' +
        escapeHtml(fullPhone) +
        ').</p>' +
        '<div class="thankyou-actions">' +
        actionsHtml +
        '</div>';

      form.hidden = true;
      thankYouCard.hidden = false;
    }

    let isSubmitting = false;

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (isSubmitting) return;

      const name = nameInput.value.trim();
      const countryCode = codeSelect.value;
      const rawPhone = phoneInput.value.trim();
      const digits = rawPhone.replace(/\D/g, '').replace(/^0+/, '');
      const brokerageName = brokerageInput.value.trim();
      const agentsChecked = form.querySelector('input[name="numberOfAgents"]:checked');
      const sourceChecked = form.querySelector('input[name="mainLeadSource"]:checked');

      const numberOfAgents = agentsChecked ? agentsChecked.value : '';
      const mainLeadSource = sourceChecked ? sourceChecked.value : '';

      let hasErr = false;
      setError(errSubmit, '');

      if (name.length < 2) {
        setError(errName, 'Please enter your full name.', nameInput);
        hasErr = true;
      } else {
        setError(errName, '', nameInput);
      }

      if (digits.length < 7 || digits.length > 15) {
        setError(errWhatsapp, 'Enter a valid WhatsApp number (7–15 digits).', phoneGroup);
        hasErr = true;
      } else {
        setError(errWhatsapp, '', phoneGroup);
      }

      if (brokerageName.length < 2) {
        setError(errBrokerage, 'Please enter your brokerage name.', brokerageInput);
        hasErr = true;
      } else {
        setError(errBrokerage, '', brokerageInput);
      }

      if (!numberOfAgents) {
        setError(errAgents, 'Select your brokerage agent count.');
        hasErr = true;
      } else {
        setError(errAgents, '');
      }

      if (!mainLeadSource) {
        setError(errSource, 'Select your main lead source today.');
        hasErr = true;
      } else {
        setError(errSource, '');
      }

      if (hasErr) return;

      const fullPhone = countryCode + digits;
      const dedupeSignature = fullPhone + '|' + brokerageName.toLowerCase();

      if (getSubmittedCache().includes(dedupeSignature)) {
        setError(
          errSubmit,
          'An audit request for this WhatsApp number and brokerage has already been submitted.'
        );
        return;
      }

      isSubmitting = true;
      submitBtn.disabled = true;
      submitBtn.textContent = 'SUBMITTING AUDIT REQUEST…';

      const eventId = generateEventId();
      const submissionId = 'DLE-' + eventId.slice(0, 6).toUpperCase();

      try {
        if (SITE_CONFIG.formEndpoint.trim()) {
          const resp = await fetch(SITE_CONFIG.formEndpoint.trim(), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify({
              name: name,
              countryCode: countryCode,
              whatsappNumber: fullPhone,
              brokerageName: brokerageName,
              numberOfAgents: numberOfAgents,
              mainLeadSource: mainLeadSource,
              eventId: eventId,
              sourceUrl: window.location.href,
            }),
          });

          if (!resp.ok) {
            setError(
              errSubmit,
              'Unable to submit right now (status ' + resp.status + '). Please try again.'
            );
            return;
          }
        }

        saveSubmittedCache(dedupeSignature);
        trackEvent(
          'lead_submit',
          { brokerage_size: numberOfAgents, lead_source: mainLeadSource },
          eventId
        );
        showThankYou(name, brokerageName, fullPhone, submissionId);
        if (typeof onSuccess === 'function') onSuccess();
      } catch {
        setError(errSubmit, 'Network error while submitting. Please check your connection and try again.');
      } finally {
        isSubmitting = false;
        submitBtn.disabled = false;
        submitBtn.innerHTML = 'BOOK MY FREE LEAD AUDIT &rarr;';
      }
    });
  }

  function initLeadForm() {
    bindAuditForm('');
  }

  /* =========================================================
     STICKY BOTTOM CTA & 3-SECOND POPUP FORM
     ========================================================= */
  function initStickyAndPopup() {
    const stickyBar = document.getElementById('sticky-audit-bar');
    const stickyBtn = document.getElementById('sticky-audit-btn');
    const stickyTimer = document.getElementById('sticky-timer');
    const closingFormSection = document.getElementById('lead-audit-form');
    const popupBackdrop = document.getElementById('audit-popup-backdrop');
    const popupCloseBtn = document.getElementById('popup-close-btn');

    function openPopup(source) {
      if (!popupBackdrop) return;
      document.querySelector('.page-shell').inert = true;
      stickyBar.inert = true;
      popupBackdrop.hidden = false;
      trackEvent('popup_form_open', { source: source || 'timer' });
      const firstInput = document.getElementById('popup-audit-name');
      if (firstInput) window.setTimeout(function () { firstInput.focus(); }, 60);
    }

    function closePopup() {
      if (!popupBackdrop || popupBackdrop.hidden) return;
      popupBackdrop.hidden = true;
      document.querySelector('.page-shell').inert = false;
      stickyBar.inert = false;
      stickyBtn.focus({ preventScroll: true });
    }

    bindAuditForm('popup-');

    if (popupCloseBtn) {
      popupCloseBtn.addEventListener('click', closePopup);
    }
    if (popupBackdrop) {
      popupBackdrop.addEventListener('click', function (e) {
        if (e.target === popupBackdrop) closePopup();
      });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && popupBackdrop && !popupBackdrop.hidden) {
        closePopup();
      }
    });

    if (stickyBtn) {
      stickyBtn.addEventListener('click', function () {
        trackEvent('sticky_cta_click');
        openPopup('sticky_button');
      });
    }

    if (stickyBar && closingFormSection && 'IntersectionObserver' in window) {
      const formObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            stickyBar.inert = entry.isIntersecting || (popupBackdrop && !popupBackdrop.hidden);
            stickyBar.classList.toggle('is-hidden-near-form', entry.isIntersecting);
          });
        },
        { threshold: 0.1 }
      );
      formObserver.observe(closingFormSection);
    }

    if (stickyTimer) {
      const TIMER_KEY = 'dle_priority_hold_end_v1';
      const DURATION_MS = 15 * 60 * 1000;
      let endTime = 0;

      try {
        const saved = parseInt(window.sessionStorage.getItem(TIMER_KEY) || '0', 10);
        if (saved && saved > Date.now()) {
          endTime = saved;
        } else {
          endTime = Date.now() + DURATION_MS;
          window.sessionStorage.setItem(TIMER_KEY, String(endTime));
        }
      } catch {
        endTime = Date.now() + DURATION_MS;
      }

      function renderTimer() {
        const remaining = Math.max(0, Math.floor((endTime - Date.now()) / 1000));
        const mins = String(Math.floor(remaining / 60)).padStart(2, '0');
        const secs = String(remaining % 60).padStart(2, '0');
        stickyTimer.textContent = mins + ':' + secs;
        if (remaining <= 0) {
          endTime = Date.now() + DURATION_MS;
          try {
            window.sessionStorage.setItem(TIMER_KEY, String(endTime));
          } catch {
            // Ignore storage errors
          }
        }
      }

      renderTimer();
      window.setInterval(renderTimer, 1000);
    }
  }

  /* =========================================================
     LEGAL MODAL (PRIVACY & TERMS)
     ========================================================= */
  function initLegalModal() {
    const backdrop = document.getElementById('legal-backdrop');
    const titleEl = document.getElementById('legal-modal-title');
    const bodyEl = document.getElementById('legal-modal-body');
    const closeBtn = document.getElementById('legal-close-btn');

    if (!backdrop || !titleEl || !bodyEl || !closeBtn) return;

    function openModal(type) {
      if (type === 'privacy') {
        titleEl.textContent = 'Privacy Policy';
        bodyEl.innerHTML =
          '<p>Dubai Lead Engine collects the information submitted in the Lead Audit form (name, WhatsApp number, brokerage name, agent count, and primary lead source) solely to prepare and conduct your 20-minute Lead Audit.</p>' +
          '<p>We do not sell or rent brokerage contact data to third parties. To request deletion of your submission, email ' +
          SITE_CONFIG.contactEmail +
          '.</p>';
      } else {
        titleEl.textContent = 'Terms of Service';
        bodyEl.innerHTML =
          '<p>The 21-Day Pay-on-Proof Pilot guarantees 10 Qualified Leads within 21 days of campaign launch, subject to client ad spend paid directly to Meta, 24-hour approvals, prompt hot-lead follow-up, and a valid RERA / BRN licence.</p>' +
          '<p>Results depend on market conditions, ad budget, and your team\u2019s follow-up. The guarantee covers qualified leads only, not closed deals or income.</p>';
      }
      backdrop.hidden = false;
    }

    function closeModal() {
      backdrop.hidden = true;
    }

    document.querySelectorAll('[data-legal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openModal(btn.getAttribute('data-legal'));
      });
    });

    closeBtn.addEventListener('click', closeModal);
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) closeModal();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !backdrop.hidden) closeModal();
    });
  }

  /* =========================================================
     EDITORIAL PARALLAX & KPI COUNT-UP
     ========================================================= */
  function initEditorialMotion() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const progressBar = document.getElementById('scroll-progress-bar');
    const parallaxEls = window.matchMedia('(hover: hover) and (min-width: 960px)').matches
      ? Array.from(document.querySelectorAll('[data-parallax]')) : [];
    if (progressBar || parallaxEls.length) {
      let ticking = false;

      function updateScrollEffects() {
        ticking = false;
        const vh = window.innerHeight || document.documentElement.clientHeight;
        if (progressBar) {
          const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
          const pct = Math.max(0, Math.min(1, window.scrollY / maxScroll));
          progressBar.style.setProperty('--scroll-progress', pct.toFixed(4));
        }
        parallaxEls.forEach(function (el) {
          const rect = el.getBoundingClientRect();
          if (rect.bottom < -60 || rect.top > vh + 60) return;
          const range = parseFloat(el.getAttribute('data-parallax')) || 12;
          const centerOffset = (rect.top + rect.height * 0.5 - vh * 0.5) / (vh * 0.5);
          const clamped = Math.max(-1, Math.min(1, centerOffset));
          el.style.setProperty('--parallax-y', (clamped * range).toFixed(2) + 'px');
        });
      }

      function onScroll() {
        if (!ticking) {
          ticking = true;
          window.requestAnimationFrame(updateScrollEffects);
        }
      }

      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll, { passive: true });
      updateScrollEffects();
    }

    const kpiSection = document.querySelector('.guarantee-shell');
    const kpiVals = Array.from(document.querySelectorAll('.guarantee-kpi-val'));
    if (kpiSection && kpiVals.length && 'IntersectionObserver' in window) {
      let counted = false;
      const kpiObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting || counted) return;
            counted = true;
            kpiObserver.unobserve(kpiSection);

            kpiVals.forEach(function (el) {
              const target = parseInt(el.textContent.trim(), 10);
              if (Number.isNaN(target) || target <= 0) return;
              const start = performance.now();
              const duration = 680;

              function step(now) {
                const progress = Math.min(1, (now - start) / duration);
                const eased = 1 - Math.pow(1 - progress, 3);
                el.textContent = String(Math.round(target * eased));
                if (progress < 1) {
                  window.requestAnimationFrame(step);
                } else {
                  el.textContent = String(target);
                }
              }

              window.requestAnimationFrame(step);
            });
          });
        },
        { threshold: 0.25 }
      );
      kpiObserver.observe(kpiSection);
    }
  }

  /* =========================================================
     CALENDLY DIRECT CTA HANDLER
     ========================================================= */
  function initCalendlyCtas() {
    const ctas = document.querySelectorAll('[data-calendly-cta]');
    const backdrop = document.getElementById('calendly-backdrop');
    const closeBtn = document.getElementById('calendly-close-btn');

    function closeModal() {
      if (backdrop) backdrop.hidden = true;
    }

    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (backdrop) {
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop) closeModal();
      });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && backdrop && !backdrop.hidden) closeModal();
    });

    ctas.forEach(function (cta) {
      const configuredUrl = (SITE_CONFIG.calendarUrl || '').trim();
      if (configuredUrl) {
        cta.setAttribute('href', configuredUrl);
        cta.setAttribute('target', '_blank');
        cta.setAttribute('rel', 'noopener noreferrer');
      }
      cta.addEventListener('click', function (e) {
        const source = cta.getAttribute('data-calendly-cta') || 'unknown';
        trackEvent('calendly_cta_click', { source: source });
        if (!configuredUrl && backdrop) {
          e.preventDefault();
          backdrop.hidden = false;
        }
      });
    });
  }

  /* =========================================================
     BOOT
     ========================================================= */
  initMetaPixel();
  renderRemainingSpots();
  initScrollReveal();
  initEditorialMotion();
  initScrollButtons();
  initVslPlayer();
  initProofTabs();
  initFaqAccordions();
  initLeadForm();
  initStickyAndPopup();
  initCalendlyCtas();
  initLegalModal();
})();
