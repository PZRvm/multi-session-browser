(function () {
  var root = document.documentElement;
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // 1. Theme switcher (light / dark)
  var themeBtn = document.querySelector('[data-theme-toggle]');
  function updateThemeButton() {
    if (!themeBtn) return;
    var current = root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    themeBtn.setAttribute('aria-pressed', current === 'dark' ? 'true' : 'false');
  }
  updateThemeButton();
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try {
        localStorage.setItem('msb-site-theme', next);
      } catch (e) {}
      updateThemeButton();
    });
  }

  // 2. Mobile drawer with background scroll lock, Escape, transitionend & focus return
  var menuBtn = document.querySelector('[data-menu-toggle]');
  var drawer = document.querySelector('[data-mobile-drawer]');
  var lastTrigger = null;

  function openDrawer() {
    if (!drawer || !menuBtn) return;
    lastTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : menuBtn;
    drawer.hidden = false;
    drawer.offsetHeight;
    drawer.classList.add('is-open');
    document.body.classList.add('nav-open');
    menuBtn.setAttribute('aria-expanded', 'true');
    var firstLink = drawer.querySelector('a');
    if (firstLink) firstLink.focus();
  }

  function closeDrawer() {
    if (!drawer || !menuBtn || !drawer.classList.contains('is-open')) return;
    drawer.classList.remove('is-open');
    document.body.classList.remove('nav-open');
    menuBtn.setAttribute('aria-expanded', 'false');
    var finished = false;
    function finish() {
      if (finished) return;
      finished = true;
      drawer.removeEventListener('transitionend', onEnd);
      if (!drawer.classList.contains('is-open')) {
        drawer.hidden = true;
      }
      if (lastTrigger && typeof lastTrigger.focus === 'function') {
        lastTrigger.focus();
      }
    }
    function onEnd(ev) {
      if (ev.target === drawer && ev.propertyName === 'opacity') {
        finish();
      }
    }
    drawer.addEventListener('transitionend', onEnd);
    setTimeout(finish, 260);
  }

  if (menuBtn && drawer) {
    menuBtn.addEventListener('click', function () {
      if (drawer.classList.contains('is-open')) {
        closeDrawer();
      } else {
        openDrawer();
      }
    });
    drawer.addEventListener('click', function (ev) {
      if (ev.target instanceof Element && ev.target.closest('a')) {
        closeDrawer();
      }
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && drawer.classList.contains('is-open')) {
        closeDrawer();
      }
    });
  }

  // 3. Interactive Product Showcase tabs
  var tabButtons = document.querySelectorAll('[data-showcase-tab]');
  var panels = document.querySelectorAll('[data-showcase-panel]');
  var statusEl = document.querySelector('[data-showcase-status]');
  if (tabButtons.length && panels.length) {
    tabButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = btn.getAttribute('data-showcase-tab');
        tabButtons.forEach(function (b) {
          b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
        });
        panels.forEach(function (p) {
          var active = p.getAttribute('data-showcase-panel') === target;
          p.hidden = !active;
        });
        if (statusEl && btn.getAttribute('data-partition')) {
          statusEl.textContent = btn.getAttribute('data-partition');
        }
      });
    });
  }

  // 4. Platform-aware Download CTA highlight
  var ua = navigator.userAgent || '';
  var recKey = null;
  if (/Windows/i.test(ua)) {
    recKey = 'win-x64';
  } else if (/Mac/i.test(ua)) {
    recKey = 'mac-arm64';
  }
  if (recKey) {
    var rows = document.querySelectorAll('[data-download-key]');
    rows.forEach(function (row) {
      if (row.getAttribute('data-download-key') === recKey) {
        row.classList.add('is-recommended');
      }
    });
  }

  // 5. Scroll-driven isolation stage scrubbing (synchronous, zero CSS transition conflict)
  var stage = document.getElementById('isolation-stage');
  var lanes = stage ? stage.querySelectorAll('.partition-lane') : [];
  var routerBar = stage ? stage.querySelector('[data-router-bar]') : null;
  var routerSteps = stage ? stage.querySelectorAll('[data-router-step]') : [];
  if (stage && lanes.length && !reducedMotion.matches) {
    var ticking = false;
    function updateStage() {
      ticking = false;
      var rect = stage.getBoundingClientRect();
      var vh = window.innerHeight || 900;
      var progress = Math.max(0, Math.min(1, (vh - rect.top) / (vh * 0.85 + rect.height)));
      if (routerBar) {
        var scaleVal = 0.25 + progress * 0.75;
        routerBar.style.transform = 'scaleX(' + scaleVal.toFixed(3) + ')';
      }
      var activeStep = progress < 0.36 ? 0 : progress < 0.68 ? 1 : 2;
      routerSteps.forEach(function (step, idx) {
        if (idx <= activeStep) step.classList.add('is-active');
        else step.classList.remove('is-active');
      });
      if (window.innerWidth <= 1024) {
        lanes.forEach(function (lane) {
          lane.style.transform = '';
          lane.style.opacity = '';
        });
        return;
      }
      var offset = (0.5 - progress) * 20;
      lanes.forEach(function (lane, i) {
        var factor = i === 0 ? 0.5 : i === 1 ? -0.9 : 1.1;
        lane.style.transform = 'translate3d(0, ' + (offset * factor).toFixed(1) + 'px, 0)';
      });
    }
    window.addEventListener(
      'scroll',
      function () {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(updateStage);
        }
      },
      { passive: true }
    );
    updateStage();
  }
})();
