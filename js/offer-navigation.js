(() => {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const offer = '/offers/sbermarketing/';
  const departureKey = 'sber-offer-departure';
  const pagePath = (value) => {
    if (!value) return null;
    const url = new URL(value, location.href);
    return url.origin === location.origin ? url.pathname.replace(/index\.html$/, '') : null;
  };

  function direction(from, to) {
    if (from === offer && to === '/') return 'portfolio';
    if (from === '/' && to === offer) return 'offer';
    return null;
  }

  function motionOff() {
    if (reduce.matches) return true;
    try {
      return localStorage.getItem('portfolio-motion') === 'off'
        || localStorage.getItem('media-mix-motion') === 'reduced';
    } catch { return false; }
  }

  function nativeMotion({ viewTransition }, activation) {
    if (!viewTransition) return;
    const movement = direction(pagePath(activation?.from?.url), pagePath(activation?.entry?.url));
    if (!movement || motionOff()) {
      viewTransition.skipTransition();
      return;
    }

    root.dataset.offerNavigation = movement;
    const clear = () => { delete root.dataset.offerNavigation; };
    viewTransition.finished.then(clear, clear);
  }

  if ('PageSwapEvent' in window && 'PageRevealEvent' in window && 'navigation' in window) {
    window.addEventListener('pageswap', (event) => nativeMotion(event, event.activation));
    window.addEventListener('pagereveal', (event) => nativeMotion(event, window.navigation.activation));
    return;
  }

  const here = pagePath(location.href);
  function showArrival(movement) {
    if (movement && !motionOff()) root.dataset.offerArrival = movement;
  }
  if (performance.getEntriesByType('navigation')[0]?.type !== 'reload') {
    showArrival(direction(pagePath(document.referrer), here));
  }

  window.addEventListener('pagehide', () => {
    delete root.dataset.offerArrival;
    try { sessionStorage.setItem(departureKey, JSON.stringify({ here, time: Date.now() })); } catch {}
  });
  window.addEventListener('pageshow', (event) => {
    let departure;
    try {
      departure = JSON.parse(sessionStorage.getItem(departureKey));
      sessionStorage.removeItem(departureKey);
    } catch {}
    if (event.persisted && departure && Date.now() - departure.time < 10000) {
      showArrival(direction(departure.here, here));
    }
  });
  document.addEventListener('animationend', (event) => {
    if (event.animationName === 'offer-arrive-up' || event.animationName === 'offer-arrive-down') {
      delete root.dataset.offerArrival;
    }
  });
})();
