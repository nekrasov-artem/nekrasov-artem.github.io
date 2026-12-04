(() => {
  'use strict';
  const root = document.documentElement;
  const $ = (s, scope = document) => scope.querySelector(s);
  const $$ = (s, scope = document) => [...scope.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const motionButton = $('[data-motion-toggle]');
  let preference = false;
  try { preference = localStorage.getItem('portfolio-motion') === 'off'; } catch { /* Storage is optional. */ }
  const motionOff = () => preference || reduced.matches;
  function updateMotion() {
    root.classList.toggle('no-motion', motionOff());
    motionButton.hidden = false;
    motionButton.disabled = reduced.matches;
    motionButton.setAttribute('aria-pressed', String(motionOff()));
    motionButton.textContent = reduced.matches ? 'Анимации отключены системой' : (preference ? 'Включить анимации' : 'Выключить анимации');
    $('.phone').style.transform = '';
    if (motionOff()) {
      document.getAnimations().forEach(animation => animation.cancel());
    }
  }
  motionButton.addEventListener('click', () => {
    preference = !preference;
    try { localStorage.setItem('portfolio-motion', preference ? 'off' : 'on'); } catch { /* No persistence needed. */ }
    updateMotion();
  });
  reduced.addEventListener('change', updateMotion);
  updateMotion();

  const menuButton = $('.menu-toggle');
  const menu = $('#mobile-menu');
  menuButton.hidden = false;
  function closeMenu(restore = false) {
    menu.hidden = true;
    menuButton.setAttribute('aria-expanded', 'false');
    if (restore) menuButton.focus();
  }
  menuButton.addEventListener('click', () => {
    menu.hidden = !menu.hidden;
    menuButton.setAttribute('aria-expanded', String(!menu.hidden));
  });
  $$('a', menu).forEach(a => a.addEventListener('click', () => closeMenu()));
  document.addEventListener('click', e => {
    if (!menu.hidden && !menu.contains(e.target) && !menuButton.contains(e.target)) closeMenu();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) closeMenu(true); });
  matchMedia('(min-width: 761px)').addEventListener('change', e => { if (e.matches) closeMenu(); });

  if (new URLSearchParams(location.search).has('draft')) {
    root.classList.add('is-draft');
    $('.draftbar').hidden = false;
    $('.media-tools').hidden = false;
  }
  const caseMap = { 'case-ktm': 'details-ktm', 'case-colife': 'details-colife', 'case-bot': 'details-bot', 'irony': null };
  function revealHash() {
    const id = decodeURIComponent(location.hash.slice(1));
    const element = document.getElementById(id);
    if (!element) return;
    let parent = element.closest('details');
    while (parent) { parent.open = true; parent = parent.parentElement.closest('details'); }
    if (caseMap[id]) document.getElementById(caseMap[id]).open = true;
    if (id.startsWith('case-') || id === 'irony') element.scrollIntoView({ behavior: 'instant', block: 'start' });
  }
  window.addEventListener('hashchange', revealHash);
  revealHash();

  // One palette controller serves both the cover selector and scroll-linked chapters.
  const palettes = { overview: '#f2f1e9', ktm: '#d8efad', colife: '#ffad89', bot: '#cbd9f1' };
  const chapters = $$('[data-case-palette]');
  const hero = $('.hero--experience');
  const heroTabs = $$('[data-hero-case]');
  const workbench = $('.hero-workbench');
  let selectedHero = 'overview';
  let paletteFrame = 0;
  function applyPalette(key) {
    if (!palettes[key]) key = 'overview';
    if (root.dataset.activeCase === key) return;
    root.dataset.activeCase = key;
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = palettes[key];
    $$('[data-case-nav]').forEach(link => {
      if (link.dataset.caseNav === key) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  }
  function updatePalette() {
    paletteFrame = 0;
    const line = innerHeight * .4;
    let key = 'overview';
    if (hero && hero.getBoundingClientRect().bottom > line) key = selectedHero;
    for (const chapter of chapters) {
      const rect = chapter.getBoundingClientRect();
      if (rect.top <= line && rect.bottom > line) { key = chapter.dataset.casePalette; break; }
    }
    applyPalette(key);
  }
  function schedulePalette() {
    if (!paletteFrame) paletteFrame = requestAnimationFrame(updatePalette);
  }
  function selectHero(key, focus = false) {
    selectedHero = key;
    workbench.dataset.previewCase = key;
    $('.scene-live-label').textContent = { ktm: 'Keys To Moscow / медиабизнес', colife: 'Colife / органическое привлечение', bot: 'Telegram-бот / подписочный продукт' }[key];
    heroTabs.forEach(tab => {
      const active = tab.dataset.heroCase === key;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
      if (active && focus) tab.focus();
    });
    applyPalette(key);
    const object = $('.hero-case-panel:not([hidden]) .workbench-object');
    if (object && !motionOff()) object.animate([
      { opacity: .35, transform: 'translateY(12px) rotate(-2deg)' },
      { opacity: 1, transform: 'none' }
    ], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  heroTabs.forEach((tab, i) => {
    tab.addEventListener('click', () => selectHero(tab.dataset.heroCase));
    tab.addEventListener('keydown', event => {
      let target = i;
      if (event.key === 'ArrowRight') target = (i + 1) % heroTabs.length;
      else if (event.key === 'ArrowLeft') target = (i + heroTabs.length - 1) % heroTabs.length;
      else if (event.key === 'Home') target = 0;
      else if (event.key === 'End') target = heroTabs.length - 1;
      else return;
      event.preventDefault();
      selectHero(heroTabs[target].dataset.heroCase, true);
    });
  });
  window.addEventListener('scroll', schedulePalette, { passive: true });
  window.addEventListener('resize', schedulePalette, { passive: true });
  window.addEventListener('hashchange', schedulePalette);
  window.addEventListener('load', schedulePalette);
  $$('details').forEach(detail => detail.addEventListener('toggle', schedulePalette));
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(schedulePalette);
    chapters.forEach(chapter => observer.observe(chapter));
  }
  document.fonts?.ready.then(schedulePalette);
  updatePalette();

  $$('[data-gag]').forEach(gag => {
    const btn = $('.gag__toggle', gag);
    btn.addEventListener('click', () => {
      const active = gag.classList.toggle('is-life');
      btn.setAttribute('aria-pressed', String(active));
    });
  });
  $$('[data-copy]').forEach(btn => btn.addEventListener('click', async () => {
    const status = $('.copy-status');
    try {
      await navigator.clipboard.writeText(btn.dataset.copy);
      status.textContent = 'Почта скопирована.';
    } catch { status.textContent = `Не удалось скопировать. Почта: ${btn.dataset.copy}`; }
  }));

  // One player serves every case. No media URLs are guessed or eagerly requested.
  const library = window.PORTFOLIO_VIDEOS || {};
  const video = $('#portfolio-video');
  const videoCover = $('#video-cover');
  const placeholder = $('.video-empty');
  const phone = $('.phone');
  const area = $('.phone-area');
  const status = $('.video-status');
  const title = $('#video-title');
  const description = $('#reel-description');
  const list = $('.video-list');
  const play = $('#video-play');
  const mute = $('#video-mute');
  const fullscreen = $('#video-fullscreen');
  const previous = $('#video-prev');
  const next = $('#video-next');
  let project = 'ktm';
  let index = 0;
  let items = [];
  let loaded = false;
  let localURL = null;
  let loadEpoch = 0;
  let loadWatchdog = 0;
  let fallback = false;
  let oldFocus = null;
  let oldOverflow = '';
  video.muted = true;

  function releaseMedia() {
    loadEpoch++;
    clearTimeout(loadWatchdog);
    video.pause();
    video.removeAttribute('src');
    video.replaceChildren();
    video.load();
    video.controls = false;
    loaded = false;
    if (localURL) { URL.revokeObjectURL(localURL); localURL = null; }
  }
  function paintList() {
    list.replaceChildren();
    items.forEach((item, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('aria-pressed', String(i === index));
      if (item.poster) {
        const img = document.createElement('img');
        img.src = item.poster;
        img.alt = '';
        img.loading = 'lazy';
        btn.append(img);
      }
      const label = document.createElement('span');
      label.textContent = item.title;
      btn.append(label);
      btn.addEventListener('click', () => selectItem(i, Boolean(localURL)));
      list.append(btn);
    });
  }
  function selectItem(i, preserveURL = false) {
    // Local blob must remain alive while selected; normal transitions revoke it.
    const keep = preserveURL ? localURL : null;
    if (preserveURL) localURL = null;
    releaseMedia();
    if (keep) localURL = keep;
    index = i;
    const item = items[index];
    const valid = Boolean(item?.sources?.length);
    video.hidden = true;
    videoCover.hidden = !valid || !item.poster;
    if (item?.poster) { videoCover.src = item.poster; videoCover.alt = item.title; }
    else videoCover.removeAttribute('src');
    video.setAttribute('aria-label', item?.title || 'Видеоматериалы проекта');
    placeholder.hidden = valid;
    if (item?.poster) video.poster = item.poster; else video.removeAttribute('poster');
    title.textContent = item ? item.title : `${library[project]?.title || project} · материалы готовятся`;
    description.textContent = item?.description || 'Оригинальные видео ещё не подключены. Витрина подготовлена для MP4 и WebM.';
    play.disabled = !valid;
    mute.disabled = !valid;
    fullscreen.disabled = !valid;
    previous.disabled = items.length < 2;
    next.disabled = items.length < 2;
    status.textContent = '';
    play.textContent = 'Воспроизвести';
    mute.textContent = video.muted ? 'Включить звук' : 'Выключить звук';
    mute.setAttribute('aria-pressed', String(video.muted));
    paintList();
  }
  function selectProject(id) {
    if (!library[id]) return;
    project = id;
    items = library[id].videos || [];
    $('.empty-project').textContent = library[id].title + '.';
    placeholder.style.background = id === 'colife' ? '#e0e5da' : id === 'production' ? '#aec5e7' : '';
    $$('[data-reel-project]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.reelProject === id)));
    $('#local-video').value = '';
    selectItem(0);
  }
  $$('[data-reel-project]').forEach(btn => btn.addEventListener('click', () => selectProject(btn.dataset.reelProject)));
  $$('[data-project]').forEach(a => a.addEventListener('click', () => selectProject(a.dataset.project)));
  function loadItem() {
    if (loaded) return;
    const item = items[index];
    if (!item) return;
    let failedSources = 0;
    const epoch = loadEpoch;
    for (const source of item.sources) {
      const node = document.createElement('source');
      node.src = source.src;
      node.type = source.type;
      node.addEventListener('error', () => {
        if (epoch !== loadEpoch) return;
        failedSources++;
        if (failedSources >= item.sources.length) {
          clearTimeout(loadWatchdog);
          video.pause();
          status.textContent = 'Файл недоступен или формат не поддерживается. Можно выбрать другое видео.';
        }
      });
      video.append(node);
    }
    for (const caption of item.captions || []) {
      const track = document.createElement('track');
      track.kind = 'captions';
      track.src = caption.src;
      track.srclang = caption.srclang || 'ru';
      track.label = caption.label || 'Русский';
      video.append(track);
    }
    loaded = true;
    video.hidden = false;
    videoCover.hidden = true;
    video.controls = true;
    video.load();
    loadWatchdog = setTimeout(() => {
      if (epoch === loadEpoch && loaded && video.readyState < 2) status.textContent = 'Видео пока не загрузилось. Проверьте соединение или выберите другой файл.';
    }, 12000);
  }
  video.addEventListener('loadeddata', () => { clearTimeout(loadWatchdog); status.textContent = ''; });
  play.addEventListener('click', async () => {
    if (!video.paused) { video.pause(); return; }
    loadItem();
    const epoch = loadEpoch;
    try { await video.play(); if (epoch === loadEpoch) status.textContent = ''; }
    catch (error) {
      if (epoch === loadEpoch && error.name !== 'AbortError') status.textContent = 'Видео не удалось воспроизвести. Проверьте файл или выберите другой ролик.';
    }
  });
  video.addEventListener('play', () => { play.textContent = 'Пауза'; });
  video.addEventListener('pause', () => { play.textContent = 'Воспроизвести'; });
  video.addEventListener('ended', () => { play.textContent = 'Повторить'; });
  video.addEventListener('error', () => {
    if (loaded) status.textContent = 'Файл недоступен или формат не поддерживается. Можно выбрать другое видео.';
  });
  video.addEventListener('volumechange', () => {
    mute.textContent = video.muted ? 'Включить звук' : 'Выключить звук';
    mute.setAttribute('aria-pressed', String(video.muted));
  });
  mute.addEventListener('click', () => { video.muted = !video.muted; });
  previous.addEventListener('click', () => selectItem((index - 1 + items.length) % items.length));
  next.addEventListener('click', () => selectItem((index + 1) % items.length));

  // Native fullscreen when available, keyboard-accessible overlay otherwise.
  const exit = document.createElement('button');
  exit.type = 'button';
  exit.className = 'fullscreen-exit';
  exit.textContent = 'Закрыть полный экран';
  exit.hidden = true;
  area.append(exit);
  function closeFallback() {
    if (!fallback) return;
    fallback = false;
    area.classList.remove('video-fullscreen-fallback');
    area.removeAttribute('role');
    area.removeAttribute('aria-modal');
    area.removeAttribute('aria-label');
    exit.hidden = true;
    $$('body > :not(main), main > :not(#showreel), #showreel > :not(.showreel-grid), .showreel-grid > :not(.phone-area)').forEach(el => { el.inert = false; });
    document.body.style.overflow = oldOverflow;
    oldFocus?.focus();
  }
  exit.addEventListener('click', async () => {
    if (document.fullscreenElement) await document.exitFullscreen(); else closeFallback();
  });
  document.addEventListener('fullscreenchange', () => {
    exit.hidden = !document.fullscreenElement;
    if (!document.fullscreenElement) fullscreen.focus();
  });
  fullscreen.addEventListener('click', async () => {
    if (!loaded) {
      loadItem();
      video.play().catch(() => { status.textContent = 'Для запуска используйте управление внутри видео.'; });
    }
    if (area.requestFullscreen) {
      try { await area.requestFullscreen(); exit.hidden = false; exit.focus(); return; } catch { /* Continue with inline overlay. */ }
    }
    if (video.webkitEnterFullscreen && loaded) {
      try { video.webkitEnterFullscreen(); return; } catch { /* Continue with inline overlay. */ }
    }
    fallback = true;
    oldFocus = document.activeElement;
    oldOverflow = document.body.style.overflow;
    area.classList.add('video-fullscreen-fallback');
    area.setAttribute('role', 'dialog');
    area.setAttribute('aria-modal', 'true');
    area.setAttribute('aria-label', 'Видео на весь экран');
    $$('body > :not(main), main > :not(#showreel), #showreel > :not(.showreel-grid), .showreel-grid > :not(.phone-area)').forEach(el => { el.inert = true; });
    document.body.style.overflow = 'hidden';
    exit.hidden = false;
    exit.focus();
  });
  document.addEventListener('keydown', e => {
    if (!fallback) return;
    if (e.key === 'Escape') { e.preventDefault(); closeFallback(); }
    // Native controls live inside video's shadow DOM; cycle at the exit button.
    if (e.key === 'Tab' && document.activeElement === exit && !e.shiftKey) { e.preventDefault(); video.focus(); }
    else if (e.key === 'Tab' && document.activeElement === video && e.shiftKey) { e.preventDefault(); exit.focus(); }
  });

  $('#local-video').addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    if (!['video/mp4', 'video/webm'].includes(file.type) && !/\.(mp4|webm)$/i.test(file.name)) {
      status.textContent = 'Выберите видео MP4 или WebM.';
      return;
    }
    releaseMedia();
    localURL = URL.createObjectURL(file);
    items = [{ title: file.name, description: 'Локальная проверка: файл остаётся на вашем устройстве и не отправляется на сервер.', sources: [{ src: localURL, type: file.type || (file.name.toLowerCase().endsWith('.webm') ? 'video/webm' : 'video/mp4') }] }];
    $$('[data-reel-project]').forEach(b => b.setAttribute('aria-pressed', 'false'));
    selectItem(0, true);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) video.pause(); });
  window.addEventListener('pagehide', releaseMedia);
  if ('IntersectionObserver' in window) new IntersectionObserver(entries => {
    if (!entries[0].isIntersecting && !document.fullscreenElement && !fallback) video.pause();
  }, { threshold: 0 }).observe(area);
  let pointerFrame = 0;
  area.addEventListener('pointermove', e => {
    if (motionOff() || !finePointer.matches || fallback || document.fullscreenElement) return;
    cancelAnimationFrame(pointerFrame);
    pointerFrame = requestAnimationFrame(() => {
      if (motionOff()) return;
      const rect = area.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - .5;
      const y = (e.clientY - rect.top) / rect.height - .5;
      phone.style.transform = `rotateY(${-12 + x * 20}deg) rotateX(${5 - y * 12}deg) rotateZ(3deg)`;
    });
  });
  area.addEventListener('pointerleave', () => { cancelAnimationFrame(pointerFrame); phone.style.transform = ''; });
  if ('IntersectionObserver' in window) {
    const arrival = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting) {
        if (!motionOff()) phone.animate([{ transform: 'rotateY(-38deg) rotateX(10deg) rotateZ(6deg)' }, { transform: 'rotateY(-17deg) rotateX(7deg) rotateZ(5deg)' }], { duration: 950, easing: 'cubic-bezier(.2,.8,.2,1)' });
        arrival.disconnect();
      }
    }, { threshold: .35 });
    arrival.observe(phone);
  }
  // Covers open the same real player; no additional video instances or eager requests.
  $$('[data-play-project]').forEach(control => control.addEventListener('click', async event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button > 0) return;
    event.preventDefault();
    selectProject(control.dataset.playProject);
    const target = Number(control.dataset.playIndex || 0);
    if (!items[target]) return;
    selectItem(target);
    area.scrollIntoView({ behavior: motionOff() ? 'instant' : 'smooth', block: 'center' });
    loadItem();
    const epoch = loadEpoch;
    try { await video.play(); }
    catch (error) {
      if (epoch === loadEpoch && error.name !== 'AbortError') status.textContent = 'Нажмите «Воспроизвести», чтобы запустить ролик.';
    }
  }));
  // Small spatial response for the editorial cover. Disabled on touch and reduced motion.
  let sceneFrame = 0;
  workbench.addEventListener('pointermove', event => {
    if (motionOff() || !finePointer.matches) return;
    cancelAnimationFrame(sceneFrame);
    sceneFrame = requestAnimationFrame(() => {
      if (motionOff()) return;
      const rect = workbench.getBoundingClientRect();
      const object = $('.hero-case-panel:not([hidden]) .workbench-object');
      object.style.setProperty('--tilt-x', `${-(event.clientY - rect.top - rect.height / 2) / rect.height * 5}deg`);
      object.style.setProperty('--tilt-y', `${(event.clientX - rect.left - rect.width / 2) / rect.width * 6}deg`);
    });
  });
  workbench.addEventListener('pointerleave', () => {
    cancelAnimationFrame(sceneFrame);
    $$('.workbench-object').forEach(object => { object.style.removeProperty('--tilt-x'); object.style.removeProperty('--tilt-y'); });
  });
  if ('IntersectionObserver' in window) {
    const sceneObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        if (!motionOff()) entry.target.animate([
          { opacity: .7, translate: '0 20px' },
          { opacity: 1, translate: '0 0' }
        ], { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)' });
        sceneObserver.unobserve(entry.target);
      });
    }, { threshold: .2 });
    $$('.ktm-art, .colife-filmstrip, .bot-art, .compact-project').forEach(element => sceneObserver.observe(element));
  }
  selectProject('colife');
})();
