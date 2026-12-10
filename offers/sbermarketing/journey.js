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
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let manualReduction = false;
  try { manualReduction = localStorage.getItem('media-mix-motion') === 'reduced'; } catch {}

  function showMotionPreference() {
    root.toggleAttribute('data-reduced-motion', manualReduction || reducedMotion.matches);
    motionButton.setAttribute('aria-pressed', String(manualReduction));
    motionButton.textContent = manualReduction ? 'Вернуть анимацию' : 'Сократить анимацию';
    motionButton.hidden = reducedMotion.matches;
  }

  showMotionPreference();
  reducedMotion.addEventListener('change', showMotionPreference);
  motionButton.addEventListener('click', () => {
    manualReduction = !manualReduction;
    try { localStorage.setItem('media-mix-motion', manualReduction ? 'reduced' : 'default'); } catch {}
    showMotionPreference();
  });

  if (!root.hasAttribute('data-reduced-motion')) {
    deck.setAttribute('data-intro', '');
    deck.addEventListener('animationend', (event) => {
      if (event.target.classList.contains('deck-extra-right') || !deck.querySelector('.deck-extra-right').getClientRects().length) {
        deck.removeAttribute('data-intro');
      }
    });
  }

  function openStage(name, focus = false) {
    for (const control of controls) {
      const current = control.dataset.stage === name;
      control.setAttribute('aria-selected', String(current));
      control.tabIndex = current ? 0 : -1;
      const stage = document.getElementById(control.getAttribute('aria-controls'));
      const wasHidden = stage.hidden;
      stage.hidden = !current;
      stage.toggleAttribute('data-active-transition', current && wasHidden);
      if (current && focus) control.focus();
    }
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
    item.addEventListener('click', () => openStage(item.dataset.openStage, item.tagName === 'BUTTON'));
  });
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
    const value = Number(variant.value);
    const delta = value - 5;
    bar.style.setProperty('--portion', String(value / Number(variant.max)));
    number.textContent = value;
    difference.value = delta === 0 ? 'Поровну' : `${delta > 0 ? '+' : '−'}${Math.abs(delta)} к маршруту А`;
  });
})();
