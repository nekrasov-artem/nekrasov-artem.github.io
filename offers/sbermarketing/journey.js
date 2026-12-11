(() => {
  const journey = document.querySelector('.journey');
  const controls = [...journey.querySelectorAll('[data-stage]')];
  const brief = journey.querySelector('#stage-brief');
  const fields = brief.querySelector('.brief-summary');
  const tag = brief.querySelector('#brief-example-label');
  const caption = brief.querySelector('#brief-example-caption');
  const toQuiz = brief.querySelector('#brief-to-quiz');
  const copy = brief.querySelector('#copy-brief');
  const fallback = brief.querySelector('textarea');
  const status = brief.querySelector('[role="status"]');
  const initialBrief = fields.innerHTML;
  const initialCaption = caption.textContent;
  let briefText = '';

  const root = document.documentElement;
  const motionButton = document.getElementById('motion-switch');
  const deck = document.querySelector('.deck');
  const stageArt = journey.querySelector('.stage-art');
  const chart = document.querySelector('.metric');
  let manualReduction = false;
  const motionOff = () => manualReduction || reducedMotion.matches;
  let flight = null;
  let activeStage = 'brief';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  try { manualReduction = localStorage.getItem('media-mix-motion') === 'reduced'; } catch {}

  function showMotionPreference() {
    root.toggleAttribute('data-reduced-motion', motionOff());
    if (motionOff()) {
      deck.removeAttribute('data-intro');
      chart.removeAttribute('data-chart-intro');
      flight?.cancel();
    }
    motionButton.setAttribute('aria-pressed', String(manualReduction));
    motionButton.textContent = manualReduction ? 'Вернуть анимацию' : 'Сократить анимацию';
    motionButton.hidden = reducedMotion.matches;
  }

  showMotionPreference();
  window.addEventListener('pagehide', () => flight?.cancel());
  reducedMotion.addEventListener('change', showMotionPreference);
  motionButton.addEventListener('click', () => {
    manualReduction = !manualReduction;
    try { localStorage.setItem('media-mix-motion', manualReduction ? 'reduced' : 'default'); } catch {}
    showMotionPreference();
  });

  if (!motionOff() && !location.hash) {
    deck.setAttribute('data-intro', '');
    deck.addEventListener('animationend', (event) => {
      if (event.animationName !== 'fan-in') return;
      const last = deck.querySelector('.deck-extra-right');
      const finalCard = last.getClientRects().length ? last : deck.querySelector('.step-brief');
      if (event.target === finalCard) deck.removeAttribute('data-intro');
    });
  }

  function openStage(name, focus = false) {
    const direction = controls.findIndex((control) => control.dataset.stage === name)
      > controls.findIndex((control) => control.dataset.stage === activeStage) ? 'forward' : 'back';
    activeStage = name;
    stageArt.dataset.art = name;
    journey.dataset.step = name;
    for (const control of controls) {
      const current = control.dataset.stage === name;
      control.setAttribute('aria-selected', String(current));
      control.tabIndex = current ? 0 : -1;
      const stage = document.getElementById(control.getAttribute('aria-controls'));
      const wasHidden = stage.hidden;
      stage.hidden = !current;
      if (current && wasHidden) stage.dataset.activeTransition = direction;
      else if (!current) delete stage.dataset.activeTransition;
      if (current && focus) control.focus({ preventScroll: true });
    }
  }

  function sendCardToDemo(event, link) {
    if (event.defaultPrevented || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const name = link.dataset.openStage;
    if (motionOff() || !Element.prototype.animate || event.detail === 0) {
      openStage(name);
      return;
    }

    const card = deck.querySelector(`.step-${name} img`);
    if (!card || !card.complete || !card.naturalWidth) {
      openStage(name);
      return;
    }

    const from = card.getBoundingClientRect();
    if (from.bottom < 0 || from.top > innerHeight) {
      openStage(name);
      return;
    }

    event.preventDefault();
    flight?.cancel();
    deck.removeAttribute('data-intro');
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    openStage(name, true);
    journey.scrollIntoView({ block: 'start', behavior: 'instant' });
    const to = stageArt.getBoundingClientRect();

    const image = card.cloneNode();
    image.className = 'card-flight';
    image.setAttribute('aria-hidden', 'true');
    Object.assign(image.style, { top: `${to.top}px`, left: `${to.left}px`, width: `${to.width}px`, height: `${to.height}px` });
    document.body.append(image);
    const start = `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`;
    const currentFlight = image.animate([
      { transform: start, opacity: .92, offset: 0 },
      { opacity: 1, offset: .78 },
      { transform: 'none', opacity: .26 },
    ], { duration: 540, easing: 'cubic-bezier(.22,.74,.28,1)' });
    flight = currentFlight;
    const removeFlight = () => {
      image.remove();
      if (flight === currentFlight) flight = null;
    };
    currentFlight.finished.then(removeFlight, removeFlight);
  }

  for (const control of controls) {
    control.addEventListener('click', () => openStage(control.dataset.stage));
    control.addEventListener('keydown', (event) => {
      const index = controls.indexOf(control);
      const positions = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: controls.length - 1 };
      if (!(event.key in positions)) return;
      event.preventDefault();
      const next = controls[(positions[event.key] + controls.length) % controls.length];
      openStage(next.dataset.stage, true);
    });
  }
  document.querySelectorAll('[data-open-stage]').forEach((item) => {
    item.addEventListener('click', (event) => {
      if (item instanceof HTMLAnchorElement) sendCardToDemo(event, item);
      else openStage(item.dataset.openStage, true);
    });
  });

  if ('IntersectionObserver' in window) {
    const chartObserver = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      chartObserver.disconnect();
      if (!motionOff()) chart.setAttribute('data-chart-intro', '');
    }, { threshold: .35 });
    chartObserver.observe(chart);
  }
  journey.addEventListener('pilot:brief', (event) => {
    const { rows, text, sample } = event.detail;
    const items = rows.map(([label, answer]) => {
      const row = document.createElement('div');
      const term = document.createElement('dt');
      const description = document.createElement('dd');
      term.textContent = label;
      description.textContent = answer;
      row.append(term, description);
      return row;
    });
    fields.replaceChildren(...items);
    tag.textContent = sample ? 'Пример' : 'Из ответов';
    caption.textContent = 'Черновик готов. Его можно скопировать для обсуждения.';
    toQuiz.textContent = 'К результату';
    briefText = text;
    copy.hidden = false;
    fallback.hidden = true;
    status.textContent = '';
    openStage('brief', true);
  });
  journey.addEventListener('pilot:reset', () => {
    fields.innerHTML = initialBrief;
    tag.textContent = 'Пример';
    caption.textContent = initialCaption;
    toQuiz.textContent = 'Пройти 4 вопроса';
    copy.hidden = true;
    fallback.hidden = true;
    status.textContent = '';
  });
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(briefText);
    } catch {
      fallback.value = briefText;
      fallback.hidden = false;
      fallback.focus();
      fallback.select();
      let copied = false;
      try { copied = document.execCommand('copy'); } catch {}
      if (!copied) {
        status.textContent = 'Текст выделен. Скопируйте его с клавиатуры или через меню.';
        return;
      }
      fallback.hidden = true;
      copy.focus({ preventScroll: true });
    }
    status.textContent = 'Бриф скопирован.';
  });

  const variant = document.getElementById('variant');
  const bar = document.getElementById('variant-bar');
  const number = document.getElementById('variant-number');
  const difference = document.getElementById('difference');
  root.setAttribute('data-enhanced', '');
  variant.disabled = false;
  variant.addEventListener('input', () => {
    chart.removeAttribute('data-chart-intro');
    const value = Number(variant.value);
    const delta = value - 5;
    bar.style.setProperty('--portion', String(value / Number(variant.max)));
    number.textContent = value;
    difference.value = delta === 0 ? 'Поровну' : `${delta > 0 ? '+' : '−'}${Math.abs(delta)} к маршруту А`;
  });
})();
