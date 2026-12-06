(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function hasFinePointer() {
    return !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);
  }

  // 1. Pointer-tracking obsidian spotlight (active card only, fine pointer only)
  var activeSpotEl = null;
  var spotRaf = null;
  var lastPointerEvent = null;

  function applySpotlight() {
    spotRaf = null;
    if (!lastPointerEvent) return;
    var target = lastPointerEvent.target;
    if (!target || typeof target.closest !== 'function') return;
    var card = target.closest('.surface-interactive, .card-spotlight, #telemetry-card');
    if (activeSpotEl && activeSpotEl !== card) {
      activeSpotEl.style.removeProperty('--mx');
      activeSpotEl.style.removeProperty('--my');
    }
    activeSpotEl = card;
    if (!card) return;
    var rect = card.getBoundingClientRect();
    var x = Math.round(lastPointerEvent.clientX - rect.left);
    var y = Math.round(lastPointerEvent.clientY - rect.top);
    card.style.setProperty('--mx', x + 'px');
    card.style.setProperty('--my', y + 'px');
  }

  if (hasFinePointer() && !prefersReducedMotion()) {
    document.addEventListener('pointermove', function (e) {
      lastPointerEvent = e;
      if (!spotRaf) spotRaf = requestAnimationFrame(applySpotlight);
    }, { passive: true });
    document.addEventListener('pointerout', function (e) {
      if (!e.relatedTarget && activeSpotEl) {
        activeSpotEl.style.removeProperty('--mx');
        activeSpotEl.style.removeProperty('--my');
        activeSpotEl = null;
      }
    });
  }

  // 2. Clean swap helper for tabs, code previews, and pricing toggles
  window.geoAnimateSwap = function (el, className) {
    if (!el || prefersReducedMotion()) return;
    var cls = className || 'panel-swap-in';
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    el.addEventListener('animationend', function () {
      el.classList.remove(cls);
    }, { once: true });
  };

  // 3. Telemetry card & score ring boot + replay choreography
  var activeCountRafs = new WeakMap();

  function hasFirstContentfulPaint() {
    if (!window.performance || typeof performance.getEntriesByType !== 'function') return false;
    return performance.getEntriesByType('paint').some(function (entry) {
      return entry.name === 'first-contentful-paint';
    });
  }

  function replayCard(card, opts) {
    if (!card) return;
    var initialBoot = !!(opts && opts.initialBoot);
    var reduced = prefersReducedMotion();
    var ring = card.querySelector('.hero-ring-boot');
    var counter = card.querySelector('[data-count-target]');
    var beam = card.querySelector('.telemetry-scan-beam');
    var ping = card.querySelector('.telemetry-ping');
    var bars = card.querySelectorAll('.bar-animate');
    var botRows = card.querySelectorAll('.bot-row-reveal');
    var targetOffset = ring ? ring.getAttribute('data-target-offset') : null;
    var circumference = ring ? (ring.getAttribute('data-circumference') || '251.2') : '251.2';
    var targetVal = counter ? Number(counter.getAttribute('data-count-target')) : NaN;

    if (reduced) {
      if (ring && targetOffset !== null) ring.style.strokeDashoffset = targetOffset;
      if (counter && !isNaN(targetVal)) counter.textContent = String(targetVal);
      return;
    }

    if (beam) {
      beam.classList.remove('is-sweeping');
      void beam.offsetWidth;
      beam.classList.add('is-sweeping');
    }

    if (ping) {
      ping.classList.remove('is-active');
      void ping.offsetWidth;
      ping.classList.add('is-active');
    }

    // Never restart bar/bot CSS waves or snap painted ring/score during deferred initial boot
    if (!initialBoot) {
      bars.forEach(function (bar) {
        bar.style.animation = 'none';
        void bar.offsetWidth;
        bar.style.animation = '';
      });

      botRows.forEach(function (row) {
        row.style.animation = 'none';
        void row.offsetWidth;
        row.style.animation = '';
      });
    } else if (hasFirstContentfulPaint()) {
      return;
    }

    // Cancel any mid-flight count-up before replaying
    var prevRaf = activeCountRafs.get(card);
    if (prevRaf) cancelAnimationFrame(prevRaf);

    if (ring && targetOffset !== null) {
      ring.style.transition = 'none';
      ring.style.strokeDashoffset = circumference;
      void ring.getBoundingClientRect();
      ring.style.transition = 'stroke-dashoffset 900ms cubic-bezier(0.23, 1, 0.32, 1)';
      requestAnimationFrame(function () {
        ring.style.strokeDashoffset = targetOffset;
      });
    }

    if (counter && !isNaN(targetVal)) {
      counter.textContent = '0';
      var startTs = null;
      var duration = 850;
      function step(ts) {
        if (startTs === null) startTs = ts;
        var p = Math.min(1, (ts - startTs) / duration);
        var eased = p >= 1 ? 1 : 1 - Math.pow(2, -10 * p);
        counter.textContent = String(Math.round(targetVal * eased));
        if (p < 1) {
          activeCountRafs.set(card, requestAnimationFrame(step));
        } else {
          counter.textContent = String(targetVal);
          activeCountRafs.delete(card);
        }
      }
      activeCountRafs.set(card, requestAnimationFrame(step));
    }
  }

  window.geoReplayTelemetry = replayCard;

  function bootTelemetry() {
    var cards = document.querySelectorAll('[data-telemetry-card]');
    cards.forEach(function (card) {
      replayCard(card, { initialBoot: true });
    });

    document.querySelectorAll('[data-replay-telemetry]').forEach(function (btn) {
      if (btn.getAttribute('data-fx-bound') === '1') return;
      btn.setAttribute('data-fx-bound', '1');
      btn.addEventListener('click', function () {
        var card = btn.closest('[data-telemetry-card]') || document.querySelector('[data-telemetry-card]');
        var icon = btn.querySelector('.replay-spin-icon');
        if (icon && !prefersReducedMotion()) {
          icon.classList.remove('is-spinning');
          void icon.offsetWidth;
          icon.classList.add('is-spinning');
        }
        replayCard(card);
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootTelemetry);
  } else {
    bootTelemetry();
  }
})();
