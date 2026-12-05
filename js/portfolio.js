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
  const palettes = { overview: '#f5f6f8', ktm: '#102b23', colife: '#ffb48a', bot: '#101d45' };
  const chapters = $$('[data-case-palette]');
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
    for (const chapter of chapters) {
      const rect = chapter.getBoundingClientRect();
      if (rect.top <= line && rect.bottom > line) { key = chapter.dataset.casePalette; break; }
    }
    applyPalette(key);
  }
  function schedulePalette() {
    if (!paletteFrame) paletteFrame = requestAnimationFrame(updatePalette);
  }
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
  const screenNav = $('.screen-nav');
  const previous = $('#video-prev');
  const next = $('#video-next');
  let project = 'ktm';
  let index = 0;
  let items = [];
  let loaded = false;
  let localURL = null;
  let loadEpoch = 0;
  let loadWatchdog = 0;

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
      btn.setAttribute('aria-label', item.title);
      if (project !== 'production') {
        const label = document.createElement('span');
        label.textContent = item.title;
        btn.append(label);
      }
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
    title.hidden = project === 'production';
    description.hidden = project === 'production';
    title.textContent = item ? item.title : `${library[project]?.title || project} · материалы готовятся`;
    description.textContent = item?.description || 'Для этого проекта пока нет роликов.';
    play.disabled = !valid;
    play.hidden = !valid;
    screenNav.hidden = items.length < 2;
    $('#clip-position').textContent = (index + 1) + ' / ' + items.length;
    previous.disabled = items.length < 2;
    next.disabled = items.length < 2;
    status.textContent = '';
    paintList();
  }
  function selectProject(id) {
    if (!library[id]) return;
    project = id;
    $('#production-context').hidden = id !== 'production';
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
    play.hidden = true;
    video.load();
    loadWatchdog = setTimeout(() => {
      if (epoch === loadEpoch && loaded && video.readyState < 2) status.textContent = 'Видео пока не загрузилось. Проверьте соединение или выберите другой файл.';
    }, 12000);
  }
  video.addEventListener('loadeddata', () => { clearTimeout(loadWatchdog); status.textContent = ''; });
  play.addEventListener('click', async () => {
    if (!video.paused) { video.pause(); return; }
    loadItem();
    video.focus({preventScroll:true});
    const epoch = loadEpoch;
    try { await video.play(); if (epoch === loadEpoch) status.textContent = ''; }
    catch (error) {
      if (epoch === loadEpoch && error.name !== 'AbortError') status.textContent = 'Видео не удалось воспроизвести. Проверьте файл или выберите другой ролик.';
    }
  });
  video.addEventListener('error', () => {
    if (loaded) status.textContent = 'Файл недоступен или формат не поддерживается. Можно выбрать другое видео.';
  });
  previous.addEventListener('click', () => selectItem((index - 1 + items.length) % items.length));
  next.addEventListener('click', () => selectItem((index + 1) % items.length));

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
    if (!entries[0].isIntersecting && !document.fullscreenElement) video.pause();
  }, { threshold: 0 }).observe(area);
  let pointerFrame = 0;
  area.addEventListener('pointermove', e => {
    if (motionOff() || !finePointer.matches || document.fullscreenElement) return;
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
    video.focus({preventScroll:true});
    const epoch = loadEpoch;
    try { await video.play(); }
    catch (error) {
      if (epoch === loadEpoch && error.name !== 'AbortError') status.textContent = 'Нажмите «Воспроизвести», чтобы запустить ролик.';
    }
  }));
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
  // Audio begins only after the visitor enables interface sounds.
  const soundToggle = $('#sound-toggle');
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  let audio;
  let soundsOn = false;
  soundToggle.hidden = !AudioEngine;
  function cue(paper) {
    if (!soundsOn || !audio || audio.state !== 'running') return;
    const t = audio.currentTime;
    const gain = audio.createGain();
    const voice = audio.createOscillator();
    voice.type = paper ? 'triangle' : 'sine';
    voice.frequency.setValueAtTime(paper ? 420 : 850, t);
    voice.frequency.exponentialRampToValueAtTime(paper ? 95 : 490, t + .065);
    gain.gain.setValueAtTime(.045, t);
    gain.gain.exponentialRampToValueAtTime(.0001, t + .085);
    voice.connect(gain).connect(audio.destination);
    voice.onended = () => { voice.disconnect(); gain.disconnect(); };
    voice.start(t);
    voice.stop(t + .09);
  }
  soundToggle.addEventListener('click', async () => {
    if (!audio) audio = new AudioEngine();
    if (audio.state === 'suspended') await audio.resume();
    soundsOn = !soundsOn;
    soundToggle.setAttribute('aria-pressed', String(soundsOn));
    soundToggle.textContent = soundsOn ? 'Звук вкл.' : 'Звук выкл.';
    cue(false);
  });
  document.addEventListener('click', e => {
    const control = e.target.closest('summary, [data-case-nav], [data-reel-project], .screen-nav button, .video-list button');
    if (control) cue(control.matches('summary, [data-case-nav]'));
  });
  $$('.case-details').forEach(detail => detail.addEventListener('toggle', () => {
    if (detail.open && !motionOff()) $('.detail-body', detail).animate(
      [{opacity: .45, transform: 'translateY(-10px)'}, {opacity: 1, transform:'none'}],
      {duration: 300, easing: 'ease-out'}
    );
  }));
  const aiToggle = $('#ai-skill-toggle');
  const aiDemo = $('#ai-skill-demo');
  aiToggle.hidden = false;
  const confettiLayer = document.createElement('div');
  confettiLayer.className = 'paper-confetti-layer';
  confettiLayer.setAttribute('aria-hidden', 'true');
  document.body.append(confettiLayer);

  function throwPaperConfetti() {
    cue(false);
    if (motionOff()) return;
    for (const piece of [...confettiLayer.children]) {
      piece.getAnimations().forEach(animation => animation.cancel());
    }
    confettiLayer.replaceChildren();
    const rect = aiToggle.getBoundingClientRect();
    const originX = Math.max(24, Math.min(innerWidth - 24, rect.left + rect.width / 2));
    const originY = Math.max(24, Math.min(innerHeight - 24, rect.top + rect.height / 2));
    const colors = ['#f7cb50', '#bfe3cc', '#bdcffa', '#e7b9ce', '#44639d'];
    for (let i = 0; i < 36; i++) {
      const piece = document.createElement('i');
      piece.style.left = originX + 'px';
      piece.style.top = originY + 'px';
      piece.style.backgroundColor = colors[i % colors.length];
      piece.style.width = (7 + Math.random() * 7) + 'px';
      piece.style.height = (10 + Math.random() * 9) + 'px';
      confettiLayer.append(piece);
      const drift = (Math.random() - .5) * Math.min(innerWidth, 750);
      const rotation = (Math.random() - .5) * 900;
      const animation = piece.animate([
        {transform: 'translate(-50%, -50%) rotate(0deg)', opacity: 1},
        {transform: `translate(${drift}px, ${-100 - Math.random() * 180}px) rotate(${rotation * .4}deg)`, opacity: 1, offset: .36},
        {transform: `translate(${drift * 1.6}px, ${innerHeight - originY + 50}px) rotate(${rotation}deg)`, opacity: 0}
      ], {duration: 1400 + Math.random() * 500, easing: 'cubic-bezier(.2,.5,.5,1)'});
      animation.onfinish = animation.oncancel = () => piece.remove();
    }
  }
  const crmPieces = $$('.crm-window, .crm-sidebar, .crm-task', aiDemo);
  aiToggle.addEventListener('click', () => {
    aiDemo.hidden = !aiDemo.hidden;
    aiToggle.setAttribute('aria-expanded', String(!aiDemo.hidden));
    crmPieces.forEach(piece => piece.getAnimations().forEach(animation => animation.cancel()));
    if (!aiDemo.hidden && !motionOff()) {
      crmPieces.forEach((piece, i) => {
        piece.animate(
          [{opacity: 0, transform: 'translateY(16px) rotate(-3deg)'}, {opacity: 1, transform: 'none'}],
          {duration: 500, delay: i * 90, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.2,1)'}
        );
      });
    }
    throwPaperConfetti();
  });
  window.addEventListener('hashchange', () => {
    if (location.hash === '#auto-video') selectProject('production');
  });
  selectProject(location.hash === '#auto-video' ? 'production' : 'colife');
})();
