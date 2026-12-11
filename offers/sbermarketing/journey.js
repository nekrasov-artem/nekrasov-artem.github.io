(() => {
  const root = document.documentElement;
  const journey = document.querySelector('.journey');
  const tabs = journey.querySelector('.journey-tabs');
  const tabButtons = [...tabs.querySelectorAll('[data-stage]')];
  const panels = [...journey.querySelectorAll('[data-panel]')];
  const motionButton = document.getElementById('motion-switch');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const stageAtHash = { '#diagnostic': 'analysis', '#case-analysis': 'analysis', '#agency-request': 'request' };
  const flightPaths = {
    hero: ['[data-hero-signal]', '[data-analysis-signal]'],
    insight: ['[data-insight-signal]', '[data-request-signal]'],
  };
  let manualReduction = false;
  let flight = null;
  let receiving = null;
  const motionOff = () => manualReduction || reducedMotion.matches;
  try { manualReduction = localStorage.getItem('media-mix-motion') === 'reduced'; } catch {}

  function clearMotion() {
    flight?.cancel();
    receiving?.classList.remove('signal-receive');
    receiving = null;
  }

  function showMotionPreference() {
    root.toggleAttribute('data-reduced-motion', motionOff());
    if (motionOff()) {
      clearMotion();
      panels.forEach((panel) => delete panel.dataset.transition);
    }
    motionButton.setAttribute('aria-pressed', String(motionOff()));
    motionButton.textContent = manualReduction ? 'Вернуть анимацию' : 'Сократить анимацию';
    motionButton.hidden = reducedMotion.matches;
  }

  function openStage(name, { focus = false, animate = false } = {}) {
    const changed = journey.dataset.step !== name;
    journey.dataset.step = name;
    for (const panel of panels) {
      const current = panel.dataset.panel === name;
      panel.hidden = !current;
      if (!current) delete panel.dataset.transition;
      if (current && changed && animate && !motionOff()) {
        panel.dataset.transition = name === 'analysis' ? 'back' : 'forward';
      }
    }
    for (const tab of tabButtons) {
      const current = tab.dataset.stage === name;
      tab.setAttribute('aria-selected', String(current));
      tab.tabIndex = current ? 0 : -1;
      if (current && focus) tab.focus({ preventScroll: true });
    }
  }

  function flySignal(source, from, destination) {
    const to = destination.getBoundingClientRect();
    if (!to.width || to.bottom <= 0 || to.top >= innerHeight) return;

    const overlay = source.cloneNode(true);
    overlay.classList.add('signal-flight');
    overlay.setAttribute('aria-hidden', 'true');
    Object.assign(overlay.style, {
      left: from.left + 'px', top: from.top + 'px',
      width: from.width + 'px', height: from.height + 'px',
    });
    document.body.append(overlay);
    const offsetX = to.left - from.left;
    const offsetY = to.top - from.top;
    const animation = overlay.animate([
      { transform: 'none', opacity: .97 },
      { transform: 'translate(' + offsetX * .53 + 'px,' + (offsetY * .53 - 23) + 'px)', opacity: 1, offset: .5 },
      { transform: 'translate(' + offsetX + 'px,' + offsetY + 'px) scale(' + to.width / from.width + ',' + to.height / from.height + ')', opacity: .3 },
    ], { duration: 540, easing: 'cubic-bezier(.22,.74,.28,1)' });
    flight = animation;

    function finish(arrived) {
      overlay.remove();
      if (flight !== animation) return;
      flight = null;
      if (arrived && !motionOff() && destination.getClientRects().length) {
        receiving = destination;
        destination.classList.add('signal-receive');
      }
    }

    animation.finished.then(() => finish(true), () => finish(false));
  }

  showMotionPreference();
  reducedMotion.addEventListener('change', showMotionPreference);
  window.addEventListener('pagehide', clearMotion);
  window.addEventListener('hashchange', () => {
    const stage = stageAtHash[location.hash];
    if (stage) {
      clearMotion();
      openStage(stage);
    }
  });
  motionButton.addEventListener('click', () => {
    manualReduction = !manualReduction;
    try { localStorage.setItem('media-mix-motion', manualReduction ? 'reduced' : 'default'); } catch {}
    showMotionPreference();
  });
  journey.addEventListener('animationend', (event) => {
    if (event.animationName === 'receive') event.target.classList.remove('signal-receive');
    if (event.animationName === 'enter' && event.target.matches('[data-panel]')) delete event.target.dataset.transition;
  });

  for (const panel of panels) {
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', 'tab-' + panel.dataset.panel);
    panel.tabIndex = 0;
  }
  openStage(stageAtHash[location.hash] || 'analysis');
  tabs.hidden = false;
  for (const tab of tabButtons) {
    tab.addEventListener('click', () => {
      clearMotion();
      if (location.hash === '#agency-request' || location.hash === '#case-analysis') {
        history.replaceState(null, '', '#diagnostic');
      }
      openStage(tab.dataset.stage, { animate: true });
    });
    tab.addEventListener('keydown', (event) => {
      const positions = { ArrowRight: 1, ArrowLeft: 1, Home: 0, End: 1 };
      if (!Object.hasOwn(positions, event.key)) return;
      event.preventDefault();
      const position = event.key.startsWith('Arrow') ? 1 - tabButtons.indexOf(tab) : positions[event.key];
      tabButtons[position].click();
      tabButtons[position].focus({ preventScroll: true });
    });
  }

  for (const link of document.querySelectorAll('a[data-open]')) {
    link.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      clearMotion();
      const path = flightPaths[link.dataset.flight];
      const canFly = path && event.detail > 0 && !motionOff() && typeof Element.prototype.animate === 'function';
      const source = canFly ? document.querySelector(path[0]) : null;
      const destination = canFly ? document.querySelector(path[1]) : null;
      const signalRect = source?.getBoundingClientRect();
      const signalVisible = signalRect && signalRect.bottom > 0 && signalRect.top < innerHeight;
      const from = source && destination ? (signalVisible ? signalRect : link.getBoundingClientRect()) : null;
      if (location.hash !== link.hash) history.pushState(null, '', link.hash);
      openStage(link.dataset.open, { focus: true, animate: !from });
      journey.scrollIntoView({ block: 'start', behavior: 'instant' });
      if (from) flySignal(source, from, destination);
    });
  }

  const metrics = {
    lead: { amounts: [500, 400], labels: ['500 ₽', '400 ₽'], name: 'Цена заявки' },
    order: { amounts: [5000, 6667], labels: ['5 000 ₽', '≈6 667 ₽'], name: 'Цена заказа' },
  };
  const chart = document.querySelector('.data-chart');
  const bars = [...chart.querySelectorAll('.bar-track i')];
  const values = [...chart.querySelectorAll('[data-before], [data-after]')];
  const metricControls = document.querySelector('.metric-controls');
  const metricButtons = [...metricControls.querySelectorAll('button')];

  function renderMetric(name, announce = false) {
    const metric = metrics[name];
    const max = Math.max(...metric.amounts);
    chart.dataset.mode = name;
    bars.forEach((bar, index) => {
      bar.style.setProperty('--portion', String(metric.amounts[index] / max));
      values[index].textContent = metric.labels[index];
    });
    metricButtons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.metric === name)));
    if (announce) {
      chart.querySelector('[data-chart-status]').textContent = metric.name + '. Период 1: ' + metric.labels[0] + '. Период 2: ' + metric.labels[1] + '.';
    }
  }

  chart.hidden = false;
  metricControls.hidden = false;
  document.querySelector('.data-details').open = false;
  renderMetric('lead');
  metricButtons.forEach((button) => button.addEventListener('click', () => renderMetric(button.dataset.metric, true)));

  const copyControls = document.querySelector('.copy-controls');
  const copyButton = document.getElementById('copy-request');
  const copyStatus = copyControls.querySelector('[role="status"]');
  const fallback = copyControls.querySelector('textarea');
  copyControls.hidden = false;
  copyButton.addEventListener('click', async () => {
    const fields = [...document.querySelectorAll('.request-fields > div')].map((row) =>
      row.querySelector('dt').textContent + ': ' + row.querySelector('dd').textContent
    );
    const message = [
      'Учебный запрос. ' + document.getElementById('request-title').textContent,
      document.querySelector('.request-quote').textContent,
      'При расходах 300 000 ₽ за период заявка подешевела на 20%, а заказ подорожал примерно на 33%.',
      ...fields,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(message);
      fallback.hidden = true;
      copyStatus.textContent = 'Пример запроса скопирован.';
    } catch {
      fallback.hidden = false;
      fallback.value = message;
      fallback.focus();
      fallback.select();
      copyStatus.textContent = 'Текст выделен. Скопируйте его с клавиатуры или через меню.';
    }
  });
})();
