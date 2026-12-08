/**
 * Dubai Qualified Lead Engine — Complete Funnel, 6-Question Routing & MQL Scoring
 * Configure SITE_CONFIG below with your Calendly URLs, Google Sheets webhook, VSL URL & Meta Pixel ID.
 */
(function () {
  'use strict';

  const SITE_CONFIG = {
    contactEmail: 'Pranshuladslancer@gmail.com',
    // Google Apps Script Web App URL (or Make/Zapier webhook) for Google Sheets Columns A-R + Waitlist tab.
    googleSheetsWebhookUrl: 'https://script.google.com/macros/s/AKfycbyYafazEnRs5_DSWu4daOq7RyBO0dIuPwtAQnl-M4CH54tWtQgBe8-zpCzudsPu0-uO/exec',
    // GoHighLevel booking widget URL for landing page CTAs
    ghlBookingUrl: 'https://api.hiighvance.com/widget/bookings/1-on-1-with-adslancer',
    // Calendly URLs for Priority vs. Review routing
    priorityCalendlyUrl: 'https://calendly.com/adarsh-theadslancer/30min', // Event: "Free 20-Minute Lead Audit"
    reviewCalendlyUrl: 'https://calendly.com/adarsh-theadslancer/30min',   // Event: "Lead Audit – Review" (replace if using a separate limited-slots link)
    // Optional external Follow-Up Kit URL; if empty (''), opens the built-in interactive Kit modal.
    followUpKitUrl: '',
    // Optional VSL URL (direct .mp4/.webm or Wistia/Vimeo/Vidalytics/YouTube embed URL).
    vslVideoUrl: 'https://www.youtube.com/embed/l4um3SmAnqQ?autoplay=1&rel=0&playsinline=1',
    vslProvider: 'youtube', // 'html5' | 'wistia' | 'vimeo' | 'vidalytics' | 'youtube'
    // Real remaining monthly onboarding spots (0-5) or null to hide count.
    remainingSpots: null,
    // WhatsApp confirmation fallback
    whatsappUrl: 'https://wa.me/917000553841',
    // Optional Meta Pixel ID
    metaPixelId: '749538954568409',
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

  const BRIEFING_DURATION_SEC = 300;
  const SUBMITTED_CACHE_KEY = 'dle_submitted_audits_v2';

  document.documentElement.classList.add('js-ready');

  /* =========================================================
     META PIXEL & ANALYTICS EVENT HOOKS
     ========================================================= */
  function initMetaPixel() {
    if (!SITE_CONFIG.metaPixelId || window.fbq) return;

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

    if (window.fbq && SITE_CONFIG.metaPixelId) {
      if (eventName === 'lead_submit') {
        window.fbq('track', 'Lead', payload || {}, eventId ? { eventID: eventId } : undefined);
      } else {
        window.fbq('trackCustom', eventName, payload || {});
      }
    }
  }

  function generateEventId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return 'dle-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
  }

  /* =========================================================
     EXACT ROUTING LOGIC & MQL SCORING (MAX 17 POINTS)
     ========================================================= */
  function evaluateRoutingAndScore(answers) {
    const q1 = answers.q1Sells;
    const q2 = answers.q2Role;
    const q3 = answers.q3Team;
    const q4 = answers.q4Licence;
    const q5 = answers.q5Start;
    const q6 = answers.q6Budget;

    // 1. Points calculation (exact Markdown table)
    const p1 = q1 === 'Mostly rentals / property management' ? 0 : 2;
    const p2 =
      q2 === 'Owner / Founder / Partner'
        ? 3
        : q2 === 'Head of Sales / GM'
          ? 2
          : q2 === 'Team leader (I report to the owner)'
            ? 1
            : 0;
    const p3 =
      q3 === '16–50'
        ? 3
        : q3 === '5–15' || q3 === '50+'
          ? 2
          : q3 === '2–4'
            ? 1
            : 0;
    const p4 = q4 === 'Yes, RERA/BRN active' ? 3 : q4 === 'Yes, another emirate' ? 1 : 0;
    const p5 = q5 === 'Within 2 weeks' ? 3 : q5 === 'Within a month' ? 2 : 0;
    const p6 =
      q6 === 'Yes, AED 25,000+' || q6 === 'Yes, AED 15,000–25,000'
        ? 3
        : q6 === 'Yes, AED 10,000–15,000'
          ? 2
          : 0;

    const score = p1 + p2 + p3 + p4 + p5 + p6;

    // 2. Hard disqualification rules (IF/THEN rules 1-4 in exact order)
    const isHardDisqualified =
      q2 === 'Agent / Other' ||
      q3 === 'Just me' ||
      q4 === 'Not yet' ||
      q6 === 'No, below AED 10,000';

    // 3. Review flags (IF/THEN rule 5)
    const isReviewFlagged =
      !isHardDisqualified &&
      (q1 === 'Mostly rentals / property management' ||
        q2 === 'Team leader (I report to the owner)' ||
        q3 === '2–4' ||
        q3 === '50+' ||
        q4 === 'Yes, another emirate' ||
        q5 === 'Just researching' ||
        q6 === 'Not sure yet');

    const route = isHardDisqualified ? 'reject' : isReviewFlagged ? 'review' : 'priority';

    // 4. Lead Tier rules (exact Markdown table)
    const budgetYes = q6.indexOf('Yes,') === 0;
    const isDecisionMaker = q2 === 'Owner / Founder / Partner' || q2 === 'Head of Sales / GM';
    let tier = 'Not MQL';

    if (!isHardDisqualified) {
      if (score >= 13 && isDecisionMaker && q4 === 'Yes, RERA/BRN active' && budgetYes) {
        tier = 'Hot MQL';
      } else if (score >= 10 && budgetYes) {
        tier = 'MQL';
      } else if (score >= 7 || q6 === 'Not sure yet') {
        tier = 'Review';
      }
    }

    return {
      score: score,
      tier: tier,
      route: route,
      isHardDisqualified: isHardDisqualified,
      calendlyEventName:
        route === 'priority'
          ? 'Free 20-Minute Lead Audit'
          : route === 'review'
            ? 'Lead Audit – Review'
            : null,
    };
  }

  /* =========================================================
     REMAINING SPOTS BADGE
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
    [document.getElementById('hero-spots-wrap'), document.getElementById('form-spots-wrap')].forEach(
      function (el) {
        if (!el) return;
        const pill = document.createElement('span');
        pill.className = 'spots-pill';
        pill.textContent = text;
        el.appendChild(pill);
      }
    );
  }

  /* =========================================================
     SCROLL REVEAL, PARALLAX & PROGRESS HAIRLINE
     ========================================================= */
  function initScrollAndMotion() {
    document.querySelectorAll('[data-stagger-group]').forEach(function (group) {
      group.querySelectorAll('[data-reveal]').forEach(function (item, idx) {
        item.style.transitionDelay = idx * 85 + 'ms';
      });
    });

    const targets = document.querySelectorAll('[data-reveal]');
    if (!('IntersectionObserver' in window)) {
      targets.forEach(function (el) {
        el.classList.add('is-visible');
      });
    } else {
      const observer = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.02, rootMargin: '60px 0px 60px 0px' }
      );
      targets.forEach(function (el) {
        observer.observe(el);
      });
    }

    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const progressBar = document.getElementById('scroll-progress-bar');
    const parallaxEls = Array.from(document.querySelectorAll('[data-parallax]'));
    if (progressBar || parallaxEls.length) {
      let ticking = false;
      function updateScroll() {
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
          window.requestAnimationFrame(updateScroll);
        }
      }
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll, { passive: true });
      updateScroll();
    }
  }

  /* =========================================================
     SMOOTH SCROLL BUTTONS (ALL CTAs OPEN SAME FORM)
     ========================================================= */
  function initScrollButtons() {
    const ghlBackdrop = document.getElementById('ghl-audit-backdrop');
    const ghlCloseBtn = document.getElementById('ghl-close-btn');
    const ghlFrameWrap = document.getElementById('ghl-modal-frame-wrap');
    let ghlIframeMounted = false;

    function openGhlModal() {
      if (!ghlBackdrop || !ghlFrameWrap) return;
      if (!ghlIframeMounted) {
        const iframe = document.createElement('iframe');
        iframe.src = SITE_CONFIG.ghlBookingUrl;
        iframe.title = 'Book Your 1-on-1 Free Lead Audit';
        iframe.className = 'ghl-form-iframe';
        iframe.loading = 'eager';
        ghlFrameWrap.appendChild(iframe);
        ghlIframeMounted = true;
      }
      ghlBackdrop.hidden = false;
      document.body.style.overflow = 'hidden';
      if (ghlCloseBtn) ghlCloseBtn.focus();
    }

    function closeGhlModal() {
      if (!ghlBackdrop || ghlBackdrop.hidden) return;
      ghlBackdrop.hidden = true;
      document.body.style.overflow = '';
    }

    if (ghlCloseBtn) ghlCloseBtn.addEventListener('click', closeGhlModal);
    if (ghlBackdrop) {
      ghlBackdrop.addEventListener('click', function (e) {
        if (e.target === ghlBackdrop) closeGhlModal();
      });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeGhlModal();
    });

    document.querySelectorAll('[data-audit-cta]').forEach(function (link) {
      link.addEventListener('click', function (e) {
        const source = link.getAttribute('data-audit-cta') || 'unknown';
        trackEvent('cta_click', { source: source });
        if (ghlBackdrop && SITE_CONFIG.ghlBookingUrl) {
          e.preventDefault();
          openGhlModal();
        }
      });
    });

    document.querySelectorAll('[data-scroll-to-form]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const source = btn.getAttribute('data-scroll-to-form') || 'unknown';
        trackEvent('cta_click', { source: source });
        const formSection = document.getElementById('lead-audit-form');
        if (formSection) {
          formSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
          const firstRadio = formSection.querySelector('input[name="q1Sells"]');
          if (firstRadio) {
            window.setTimeout(function () {
              firstRadio.focus({ preventScroll: true });
            }, 450);
          }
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

    const milestones = { p25: false, p50: false, offer: false, p75: false };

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
        '      <span class="vsl-briefing-note">Set vslVideoUrl in js/app.js for your Wistia / Vimeo / MP4 stream</span>' +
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

    posterBtn.addEventListener('click', function () {
      hasStarted = true;
      isPlaying = true;
      posterBtn.hidden = true;
      activeMount.hidden = false;
      trackEvent('video_play', { provider: SITE_CONFIG.vslProvider });

      const url = (SITE_CONFIG.vslVideoUrl || '').trim();
      if (!url) {
        startBriefingPlayer();
        return;
      }

      if (SITE_CONFIG.vslProvider !== 'html5') {
        const iframe = document.createElement('iframe');
        iframe.src = url;
        iframe.title = 'Dubai Qualified Lead Engine Briefing Video';
        iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
        iframe.referrerPolicy = 'strict-origin-when-cross-origin';
        iframe.allowFullscreen = true;
        iframe.className = 'vsl-embed-frame';
        activeMount.appendChild(iframe);

        // Fallback timer for iframe watch-time reveal when external player JS API isn't attached
        window.setTimeout(function () {
          handleProgress(65);
        }, 180000);
        return;
      }

      const video = document.createElement('video');
      video.src = url;
      video.poster = 'assets/video/vsl-thumbnail.webp';
      video.autoplay = true;
      video.playsInline = true;
      video.controls = true;
      video.controlsList = 'nodownload';
      video.className = 'vsl-video-el';
      video.addEventListener('timeupdate', function () {
        if (!video.duration || Number.isNaN(video.duration)) return;
        handleProgress((video.currentTime / video.duration) * 100);
      });
      activeMount.appendChild(video);
    });
  }

  /* =========================================================
     PROOF TABS & FAQ ACCORDIONS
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
     BUILT-IN INTERACTIVE FOLLOW-UP KIT MODAL
     ========================================================= */
  function initFollowUpKitModal() {
    const backdrop = document.getElementById('kit-backdrop');
    const closeBtn = document.getElementById('kit-close-btn');
    if (!backdrop || !closeBtn) return;

    function closeKit() {
      backdrop.hidden = true;
    }

    closeBtn.addEventListener('click', closeKit);
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) closeKit();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !backdrop.hidden) closeKit();
    });

    backdrop.querySelectorAll('[data-copy-target]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const targetEl = document.getElementById(btn.getAttribute('data-copy-target'));
        if (!targetEl) return;
        const text = targetEl.textContent || '';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () {
            btn.textContent = 'Copied!';
            window.setTimeout(function () {
              btn.textContent = 'Copy';
            }, 1800);
          });
        }
      });
    });

    return {
      open: function () {
        trackEvent('kit_open');
        const extUrl = (SITE_CONFIG.followUpKitUrl || '').trim();
        if (extUrl) {
          window.open(extUrl, '_blank', 'noopener,noreferrer');
          return;
        }
        backdrop.hidden = false;
      },
    };
  }

  /* =========================================================
     6-QUESTION ROUTING FORM + MQL SCORING + SHEETS WEBHOOK
     ========================================================= */
  function initRoutingForm(kitController) {
    const form = document.getElementById('routing-form');
    const thankYouCard = document.getElementById('thankyou-card');
    const rejectionCard = document.getElementById('rejection-card');
    if (!form || !thankYouCard || !rejectionCard) return;

    const nameInput = document.getElementById('audit-name');
    const companyInput = document.getElementById('audit-company');
    const codeSelect = document.getElementById('audit-country-code');
    const phoneInput = document.getElementById('audit-whatsapp');
    const phoneGroup = document.getElementById('phone-group');
    const emailInput = document.getElementById('audit-email');
    const websiteInput = document.getElementById('audit-website');
    const submitBtn = document.getElementById('submit-btn');

    const errQ = [
      null,
      document.getElementById('err-q1'),
      document.getElementById('err-q2'),
      document.getElementById('err-q3'),
      document.getElementById('err-q4'),
      document.getElementById('err-q5'),
      document.getElementById('err-q6'),
    ];
    const errName = document.getElementById('err-name');
    const errCompany = document.getElementById('err-company');
    const errWhatsapp = document.getElementById('err-whatsapp');
    const errEmail = document.getElementById('err-email');
    const errWebsite = document.getElementById('err-website');
    const errSubmit = document.getElementById('err-submit');

    let formStarted = false;
    form.addEventListener(
      'focusin',
      function () {
        if (formStarted) return;
        formStarted = true;
        trackEvent('form_start');
      },
      { once: true }
    );

    form.querySelectorAll('.routing-option input[type="radio"]').forEach(function (radio) {
      radio.addEventListener('change', function () {
        form.querySelectorAll('input[name="' + radio.name + '"]').forEach(function (r) {
          if (r.parentElement) r.parentElement.classList.toggle('is-selected', r.checked);
        });
      });
    });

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

    function escapeHtml(str) {
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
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

    async function postToWebhook(payload) {
      const endpoint = (SITE_CONFIG.googleSheetsWebhookUrl || '').trim();
      if (!endpoint) return { ok: true, skipped: true };
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
      });
      if (!resp.ok) {
        throw new Error('Webhook HTTP ' + resp.status);
      }
      return { ok: true };
    }

    function buildCalendlyHref(baseUrl, payload, result) {
      if (!baseUrl) return '';
      const sep = baseUrl.includes('?') ? '&' : '?';
      return (
        baseUrl +
        sep +
        'name=' +
        encodeURIComponent(payload.fullName) +
        '&email=' +
        encodeURIComponent(payload.email) +
        '&utm_source=dubai_lead_engine' +
        '&utm_medium=' +
        encodeURIComponent(result.route) +
        '&utm_campaign=21_day_pilot' +
        '&utm_content=' +
        encodeURIComponent(result.tier)
      );
    }

    function showQualifiedView(payload, result, submissionId) {
      const isPriority = result.route === 'priority';
      const rawCalUrl = isPriority
        ? (SITE_CONFIG.priorityCalendlyUrl || '').trim()
        : (SITE_CONFIG.reviewCalendlyUrl || '').trim();
      const calHref = buildCalendlyHref(rawCalUrl, payload, result);

      const waText = encodeURIComponent(
        'Hi, I completed the Lead Audit routing form for ' +
        payload.companyName +
        ' (Ref: ' +
        submissionId +
        '). My name is ' +
        payload.fullName +
        '.'
      );

      let actionsHtml = '';
      if (calHref) {
        actionsHtml +=
          '<a href="' +
          escapeHtml(calHref) +
          '" target="_blank" rel="noopener noreferrer" class="btn-coral" id="booking-cal-link">Book ' +
          escapeHtml(result.calendlyEventName) +
          ' &rarr;</a>';
      } else {
        actionsHtml +=
          '<p class="thankyou-config-note">Calendly routing ready: <strong>' +
          escapeHtml(result.calendlyEventName) +
          '</strong>. Set <code>' +
          (isPriority ? 'priorityCalendlyUrl' : 'reviewCalendlyUrl') +
          '</code> in <code>js/app.js</code> to enable direct booking.</p>';
      }

      if (SITE_CONFIG.whatsappUrl) {
        const sep = SITE_CONFIG.whatsappUrl.includes('?') ? '&' : '?';
        actionsHtml +=
          '<a href="' +
          escapeHtml(SITE_CONFIG.whatsappUrl + sep + 'text=' + waText) +
          '" target="_blank" rel="noopener noreferrer" class="btn-outline" id="booking-wa-link">Message Us on WhatsApp &rarr;</a>';
      }

      thankYouCard.innerHTML =
        '<p class="thankyou-eyebrow">' +
        escapeHtml(result.calendlyEventName.toUpperCase()) +
        ' &bull; REF ' +
        escapeHtml(submissionId) +
        '</p>' +
        '<h3 class="thankyou-title">Thank you, ' +
        escapeHtml(payload.fullName) +
        '.</h3>' +
        '<p class="thankyou-copy">We have recorded your audit details for <strong>' +
        escapeHtml(payload.companyName) +
        '</strong> (' +
        escapeHtml(payload.whatsappNumber) +
        '). Please pick your 20-minute slot below.</p>' +
        '<div class="thankyou-actions">' +
        actionsHtml +
        '</div>';

      form.hidden = true;
      rejectionCard.hidden = true;
      thankYouCard.hidden = false;

      const calLink = document.getElementById('booking-cal-link');
      if (calLink) {
        calLink.addEventListener('click', function () {
          trackEvent('booking_click', { route: result.route, channel: 'calendly' });
        });
      }
      const waLink = document.getElementById('booking-wa-link');
      if (waLink) {
        waLink.addEventListener('click', function () {
          trackEvent('booking_click', { route: result.route, channel: 'whatsapp' });
        });
      }
    }

    function showRejectionView(payload) {
      // Never states which answer caused rejection.
      // Does NOT auto-add to Waitlist; user must explicitly click "Join the waitlist".
      rejectionCard.innerHTML =
        '<h3 class="rejection-title">Thanks for your time, we really appreciate it.</h3>' +
        '<p class="rejection-copy">Based on your answers, we&rsquo;re not the right fit for this programme right now. We run the 21-day pilot with a small number of brokerages at a time, and we&rsquo;d rather be honest than waste your time.</p>' +
        '<p class="rejection-copy">In the meantime, here&rsquo;s something useful for your team: <strong>Free: The Dubai Lead Follow-Up Kit</strong> (WhatsApp reply scripts + 5-minute response checklist).</p>' +
        '<div class="rejection-actions">' +
        '  <button type="button" id="open-kit-btn" class="btn-coral">Free: The Dubai Lead Follow-Up Kit &rarr;</button>' +
        '  <button type="button" id="join-waitlist-btn" class="btn-outline">Join the waitlist</button>' +
        '</div>' +
        '<p id="waitlist-status" class="rejection-waitlist-status" hidden></p>';

      form.hidden = true;
      thankYouCard.hidden = true;
      rejectionCard.hidden = false;

      const openKitBtn = document.getElementById('open-kit-btn');
      if (openKitBtn && kitController) {
        openKitBtn.addEventListener('click', function () {
          kitController.open();
        });
      }

      const joinWaitlistBtn = document.getElementById('join-waitlist-btn');
      const waitlistStatus = document.getElementById('waitlist-status');
      if (joinWaitlistBtn && waitlistStatus) {
        joinWaitlistBtn.addEventListener('click', async function () {
          joinWaitlistBtn.disabled = true;
          joinWaitlistBtn.textContent = 'Adding to waitlist…';
          try {
            await postToWebhook({
              action: 'waitlist',
              submittedAt: new Date().toISOString(),
              fullName: payload.fullName,
              companyName: payload.companyName,
              whatsappNumber: payload.whatsappNumber,
              email: payload.email,
              websiteOrIg: payload.websiteOrIg,
              q1Sells: payload.q1Sells,
              q2Role: payload.q2Role,
              q3Team: payload.q3Team,
              q4Licence: payload.q4Licence,
              q5Start: payload.q5Start,
              q6Budget: payload.q6Budget,
            });
            trackEvent('waitlist_join');
            joinWaitlistBtn.hidden = true;
            waitlistStatus.textContent =
              'You are on the waitlist. We will reach out when new brokerage spots open.';
            waitlistStatus.hidden = false;
          } catch {
            joinWaitlistBtn.disabled = false;
            joinWaitlistBtn.textContent = 'Join the waitlist';
            waitlistStatus.textContent =
              'Unable to save waitlist request right now. Please try again.';
            waitlistStatus.hidden = false;
          }
        });
      }
    }

    let isSubmitting = false;

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (isSubmitting) return;

      const q1 = (form.querySelector('input[name="q1Sells"]:checked') || {}).value || '';
      const q2 = (form.querySelector('input[name="q2Role"]:checked') || {}).value || '';
      const q3 = (form.querySelector('input[name="q3Team"]:checked') || {}).value || '';
      const q4 = (form.querySelector('input[name="q4Licence"]:checked') || {}).value || '';
      const q5 = (form.querySelector('input[name="q5Start"]:checked') || {}).value || '';
      const q6 = (form.querySelector('input[name="q6Budget"]:checked') || {}).value || '';

      const fullName = nameInput.value.trim();
      const companyName = companyInput.value.trim();
      const countryCode = codeSelect.value;
      const digits = phoneInput.value.trim().replace(/\D/g, '').replace(/^0+/, '');
      const email = emailInput.value.trim();
      const websiteOrIg = websiteInput.value.trim();

      let hasErr = false;
      setError(errSubmit, '');

      const qVals = [null, q1, q2, q3, q4, q5, q6];
      for (let i = 1; i <= 6; i++) {
        if (!qVals[i]) {
          setError(errQ[i], 'Please select an answer for Question ' + i + '.');
          hasErr = true;
        } else {
          setError(errQ[i], '');
        }
      }

      if (fullName.length < 2) {
        setError(errName, 'Please enter your full name.', nameInput);
        hasErr = true;
      } else {
        setError(errName, '', nameInput);
      }

      if (companyName.length < 2) {
        setError(errCompany, 'Please enter your company name.', companyInput);
        hasErr = true;
      } else {
        setError(errCompany, '', companyInput);
      }

      if (digits.length < 7 || digits.length > 15) {
        setError(errWhatsapp, 'Enter a valid WhatsApp number (7–15 digits).', phoneGroup);
        hasErr = true;
      } else {
        setError(errWhatsapp, '', phoneGroup);
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setError(errEmail, 'Please enter a valid email address.', emailInput);
        hasErr = true;
      } else {
        setError(errEmail, '', emailInput);
      }

      if (websiteOrIg.length < 3) {
        setError(errWebsite, 'Please enter your website URL or Instagram handle.', websiteInput);
        hasErr = true;
      } else {
        setError(errWebsite, '', websiteInput);
      }

      if (hasErr) return;

      const fullPhone = countryCode + digits;
      const dedupeSignature = fullPhone + '|' + companyName.toLowerCase();
      if (getSubmittedCache().includes(dedupeSignature)) {
        setError(
          errSubmit,
          'An audit request for this WhatsApp number and company has already been submitted.'
        );
        return;
      }

      const answers = {
        q1Sells: q1,
        q2Role: q2,
        q3Team: q3,
        q4Licence: q4,
        q5Start: q5,
        q6Budget: q6,
      };
      const result = evaluateRoutingAndScore(answers);
      const eventId = generateEventId();
      const submissionId = 'DLE-' + eventId.slice(0, 6).toUpperCase();

      const hpInput = document.getElementById('audit-hp');
      const payload = {
        action: result.isHardDisqualified ? 'disqualified_preview' : 'lead',
        websiteHp: hpInput ? hpInput.value : '',
        submittedAt: new Date().toISOString(),
        submissionId: submissionId,
        eventId: eventId,
        fullName: fullName,
        companyName: companyName,
        whatsappNumber: fullPhone,
        email: email,
        websiteOrIg: websiteOrIg,
        q1Sells: q1,
        q2Role: q2,
        q3Team: q3,
        q4Licence: q4,
        q5Start: q5,
        q6Budget: q6,
        clientScore: result.score,
        clientTier: result.tier,
        route: result.route,
        sourceUrl: window.location.href,
      };

      // Hard-disqualified leads: show polite rejection view without sending to Waitlist automatically.
      if (result.isHardDisqualified) {
        saveSubmittedCache(dedupeSignature);
        trackEvent('lead_disqualified', { route: 'reject' });
        showRejectionView(payload);
        return;
      }

      isSubmitting = true;
      submitBtn.disabled = true;
      submitBtn.textContent = 'EVALUATING & SAVING…';

      try {
        await postToWebhook(payload);
        saveSubmittedCache(dedupeSignature);
        trackEvent(
          'lead_submit',
          {
            route: result.route,
            tier: result.tier,
            score: result.score,
          },
          eventId
        );
        try {
          window.sessionStorage.setItem(
            'dle_thankyou_payload_v1',
            JSON.stringify({
              fullName: payload.fullName,
              companyName: payload.companyName,
              whatsappNumber: payload.whatsappNumber,
              email: payload.email,
              submissionId: submissionId,
              route: result.route,
              tier: result.tier,
              calendlyEventName: result.calendlyEventName,
            })
          );
        } catch {
          // Ignore storage errors
        }
        window.location.href =
          'thank-you.html?ref=' +
          encodeURIComponent(submissionId) +
          '&route=' +
          encodeURIComponent(result.route);
      } catch {
        setError(
          errSubmit,
          'Unable to submit right now. Please check your connection and try again.'
        );
      } finally {
        isSubmitting = false;
        submitBtn.disabled = false;
        submitBtn.innerHTML = 'Book My Free Lead Audit &rarr;';
      }
    });
  }

  /* =========================================================
     LEGAL MODAL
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
          '<p>Dubai Qualified Lead Engine collects the information submitted in the Lead Audit routing form solely to evaluate brokerage fit and conduct your 20-minute Lead Audit.</p>' +
          '<p>We do not sell or rent brokerage contact data to third parties. To request deletion of your submission, email ' +
          SITE_CONFIG.contactEmail +
          '.</p>';
      } else {
        titleEl.textContent = 'Terms of Service';
        bodyEl.innerHTML =
          '<p>The 21-Day Pay-on-Proof Pilot guarantees 10 Qualified Leads within 21 days of campaign launch, subject to client Meta ad spend paid directly to Meta, 24-hour approvals, prompt hot-lead follow-up, and a valid RERA / BRN licence.</p>' +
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
     DEDICATED THANK-YOU PAGE HYDRATION (thank-you.html)
     ========================================================= */
  function initThankYouPage() {
    const card = document.getElementById('thankyou-page-card');
    if (!card) return;

    const eyebrowEl = document.getElementById('ty-eyebrow');
    const headingEl = document.getElementById('ty-heading');
    const copyEl = document.getElementById('ty-copy');
    const calBtn = document.getElementById('ty-calendly-btn');
    const waBtn = document.getElementById('ty-whatsapp-btn');

    let data = null;
    try {
      const raw = window.sessionStorage.getItem('dle_thankyou_payload_v1');
      if (raw) data = JSON.parse(raw);
    } catch {
      data = null;
    }

    const params = new URLSearchParams(window.location.search);
    if (window.fbq && SITE_CONFIG.metaPixelId) {
      window.fbq('track', 'Lead');
    }
    const ref = (data && data.submissionId) || params.get('ref') || '';
    const route = (data && data.route) || params.get('route') || 'priority';
    const isPriority = route !== 'review';
    const eventName =
      (data && data.calendlyEventName) ||
      (isPriority ? 'Free 20-Minute Lead Audit' : 'Lead Audit – Review');

    if (eyebrowEl) {
      eyebrowEl.textContent =
        eventName.toUpperCase() + (ref ? ' • REF ' + ref : '');
    }
    if (headingEl && data && data.fullName) {
      headingEl.textContent = 'Thank you, ' + data.fullName + '.';
    }
    if (copyEl && data && data.companyName) {
      copyEl.textContent =
        'We have recorded your audit details for ' +
        data.companyName +
        (data.whatsappNumber ? ' (' + data.whatsappNumber + ')' : '') +
        '. Please pick your 20-minute slot on Calendly or message us on WhatsApp below.';
    }

    const baseCalUrl = isPriority
      ? (SITE_CONFIG.priorityCalendlyUrl || '').trim()
      : (SITE_CONFIG.reviewCalendlyUrl || '').trim();

    if (calBtn && baseCalUrl) {
      const sep = baseCalUrl.includes('?') ? '&' : '?';
      let href =
        baseCalUrl +
        sep +
        'utm_source=dubai_lead_engine&utm_medium=' +
        encodeURIComponent(route) +
        '&utm_campaign=21_day_pilot';
      if (data && data.fullName) href += '&name=' + encodeURIComponent(data.fullName);
      if (data && data.email) href += '&email=' + encodeURIComponent(data.email);
      if (data && data.tier) href += '&utm_content=' + encodeURIComponent(data.tier);
      calBtn.setAttribute('href', href);
      calBtn.textContent = 'Book ' + eventName + ' \u2192';
      calBtn.addEventListener('click', function () {
        trackEvent('booking_click', { route: route, channel: 'calendly' });
      });
    }

    if (waBtn && SITE_CONFIG.whatsappUrl) {
      const waText = encodeURIComponent(
        data && data.companyName
          ? 'Hi, I completed the Lead Audit routing form for ' +
              data.companyName +
              (ref ? ' (Ref: ' + ref + ')' : '') +
              '. My name is ' +
              (data.fullName || '') +
              '.'
          : 'Hi, I just requested a Free 20-Minute Lead Audit.'
      );
      const sep = SITE_CONFIG.whatsappUrl.includes('?') ? '&' : '?';
      waBtn.setAttribute('href', SITE_CONFIG.whatsappUrl + sep + 'text=' + waText);
      waBtn.addEventListener('click', function () {
        trackEvent('booking_click', { route: route, channel: 'whatsapp' });
      });
    }
  }

  /* =========================================================
     BOOT
     ========================================================= */
  initMetaPixel();
  renderRemainingSpots();
  initScrollAndMotion();
  initScrollButtons();
  initVslPlayer();
  initProofTabs();
  initFaqAccordions();
  const kitController = initFollowUpKitModal();
  initRoutingForm(kitController);
  initThankYouPage();
  initLegalModal();
})();
