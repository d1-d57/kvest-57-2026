(() => {
  const panel = document.querySelector('#festival-stations');
  const map = document.querySelector('.station-atlas-frame');
  const mapSlot = panel.querySelector('#station-atlas-slot');
  const reader = document.querySelector('#station-description');
  const readerClose = reader.querySelector('.description-close');
  const loading = reader.querySelector('#station-loading') || document.createElement('div');
  if (!loading.isConnected) {
    // A cached catalogue can be served with the current script.
    loading.id = 'station-loading';
    loading.hidden = true;
    loading.innerHTML = '<strong></strong><p role="status"></p>'
      + '<a target="_blank" rel="noopener">Открыть в отдельной вкладке</a>';
    reader.prepend(loading);
  }
  const loadingTitle = loading.querySelector('strong');
  const loadingStatus = loading.querySelector('[role="status"]');
  const directLink = loading.querySelector('a');
  const placeInfo = document.querySelector('#atlas-location-info');
  const groups = new Map([...panel.querySelectorAll('.station-choice-group[id]')].map(group => [group.id, group]));
  let content;
  let pending;
  let readinessTimer;
  const links = [...panel.querySelectorAll('a[data-card]')];
  const cards = new Map(links.map(link => [link.dataset.card, link]));
  const quarters = new Map([...panel.querySelectorAll('[data-atlas-district]')].map(button => [button.dataset.quarter, button]));
  const mapOrigin = location.protocol === 'file:' ? 'null' : location.origin;
  const postOrigin = location.protocol === 'file:' ? '*' : location.origin;
  const stationsHash = '#festival-stations';
  const festivalURL = location.href;
  // Callbacks on the iframe's buttons must resolve hashes against the festival
  // document. WebKit otherwise resolves location.replace() against the iframe.
  function festivalAddress(hash) {
    return new URL(hash, festivalURL).href;
  }
  let openedFrom;
  let returnTo;
  let frameReady = false;
  let fitRequest = 0;
  let atlasViewport;

  // Keep the frame outside the fitted slide: WebKit clips iframe paint when
  // an ancestor's CSS zoom scales its viewport.
  function fitAtlasFrame() {
    fitRequest = 0;
    const rect = mapSlot.getBoundingClientRect();
    map.hidden = panel.hidden || !rect.width || !rect.height;
    if (map.hidden) return;
    Object.assign(map.style, {
      left: rect.left + scrollX + 'px', top: rect.top + scrollY + 'px',
      width: rect.width + 'px', height: rect.height + 'px'
    });
    const dimensions = innerWidth + '×' + innerHeight;
    if (frameReady && dimensions !== atlasViewport) {
      atlasViewport = dimensions;
      map.contentWindow.postMessage({type:'numervil-viewport', width:innerWidth, height:innerHeight}, postOrigin);
    }
  }

  function scheduleFit() {
    if (!fitRequest) fitRequest = requestAnimationFrame(fitAtlasFrame);
  }

  const sizeObserver = new ResizeObserver(scheduleFit);
  sizeObserver.observe(mapSlot);
  sizeObserver.observe(panel);
  const fitObserver = new MutationObserver(scheduleFit);
  fitObserver.observe(panel, {attributes:true, attributeFilter:['style', 'hidden']});
  window.addEventListener('resize', scheduleFit);


  function state() {
    const hash = location.hash;
    const shortId = hash.slice(1);
    if (cards.has(shortId) || groups.has(shortId)) return {id: shortId};
    if (hash.startsWith(stationsHash + '/station/')) {
      const [, , id, quarter, floor] = hash.slice(1).split('/');
      return {id, quarter, floor};
    }
    const match = /^#(festival-stations|festival-atlas)\/(floor-[123]|stations-[a-z-]+)$/.exec(hash);
    if (match) {
      return match[2].startsWith('floor-') ? {floor: match[2].at(-1)} : {quarter: match[2]};
    }
    if (quarters.has(hash.slice(1))) return {quarter: hash.slice(1)};
    return {};
  }

  function showMap(selection) {
    if (!frameReady) return;
    const quarter = quarters.get(selection.quarter);
    const floor = Number(selection.floor || quarter?.dataset.atlasFloor);
    map.contentWindow.postMessage({
      type: 'numervil-select', floor,
      district: quarter?.dataset.atlasDistrict,
      point: selection.id ? cards.get(selection.id)?.dataset.point : undefined
    }, postOrigin);
  }


  function cancelPending() {
    clearTimeout(readinessTimer);
    pending?.remove();
    pending = undefined;
  }

  function showStationLoading(card) {
    content?.remove();
    content = undefined;
    loadingTitle.textContent = card.getAttribute('aria-label');
    loadingStatus.textContent = 'Открываем станцию…';
    directLink.href = new URL(card.dataset.description, location.href);
    loading.hidden = false;
    readerClose.hidden = false;
    reader.setAttribute('aria-busy', 'true');
    if (!reader.open) reader.showModal();
  }

  function render() {
    const selection = state();
    const group = groups.get(selection.id);
    const card = cards.get(selection.id);
    if (group) {
      selection.quarter = group.closest('.school-place').id;
      group.open = true;
      reveal(group);
    } else {
      const parentGroup = card?.closest('.station-choice-group');
      if (parentGroup) parentGroup.open = true;
    }
    if (card && !selection.quarter) selection.quarter = card.dataset.quarter;
    for (const [id, button] of quarters) {
      const active = id === selection.quarter;
      button.setAttribute('aria-pressed', String(active));
      button.closest('.school-place').toggleAttribute('data-atlas-active', active);
    }
    if (placeInfo.open) placeInfo.close();
    scheduleFit();
    showMap(selection);
    if (!card) {
      returnTo = undefined;
      cancelPending();
      loading.hidden = true;
      reader.removeAttribute('aria-busy');
      if (reader.open) {
        reader.close();
        content?.remove();
        content = undefined;
        openedFrom?.focus({preventScroll: true});
      }
      return;
    }
    const address = new URL(card.dataset.description, location.href);
    address.searchParams.set('view', 'viewport');
    if (card.dataset.version) address.searchParams.set('v', card.dataset.version);
    const source = address.href;
    if (pending?.getAttribute('src') === source) return;
    cancelPending();
    if (content?.getAttribute('src') === source) {
      reader.removeAttribute('aria-busy');
      return;
    }
    showStationLoading(card);
    const frame = document.createElement('iframe');
    pending = frame;
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.inert = true;
    frame.title = card.getAttribute('aria-label');
    const deadline = performance.now() + 7000;
    function ready() {
      if (frame !== pending) return true;
      const doc = frame.contentDocument;
      if (!doc || doc.URL === 'about:blank' || doc.readyState === 'loading'
          || !doc.querySelector('.masthead,.header-row,#ekran')) return false;
      clearTimeout(readinessTimer);
      pending = undefined;
      reader.removeAttribute('aria-busy');
      loading.hidden = true;
      content = frame;
      frame.removeAttribute('aria-hidden');
      frame.removeAttribute('tabindex');
      frame.inert = false;
      const transferFocus = document.activeElement === readerClose;
      const close = window.installStationToolbar(doc, {
        id: card.dataset.card,
        title: frame.title,
        intro: card.dataset.teacherInfo,
        address: card.dataset.address,
        template: document.querySelector('#station-reader-catalog'),
        panel,
        close: readerClose,
        onClose: closeCard,
        openCard(id) {
          if (!cards.has(id)) return;
          history.replaceState(history.state, '', festivalAddress('#' + id));
          render();
        },
      });
      if (close) {
        readerClose.hidden = true;
        if (transferFocus && !doc.querySelector('#station-teacher-info[open]')) close.focus({preventScroll:true});
      }
      return true;
    }
    function checkReady() {
      if (ready()) return;
      if (performance.now() >= deadline) {
        loadingStatus.textContent = 'Загрузка заняла больше времени.';
        return;
      }
      readinessTimer = setTimeout(checkReady, 120);
    }
    frame.addEventListener('load', ready);
    frame.src = source;
    reader.append(frame);
    readinessTimer = setTimeout(checkReady, 120);
  }

  function openCard(card, trigger) {
    const returnHash = returnTo || location.hash || stationsHash;
    returnTo = returnHash;
    const hash = '#' + card.dataset.card;
    openedFrom = trigger;
    history.pushState({returnHash}, '', festivalAddress(hash));
    render();
  }

  function closeCard() {
    const returnHash = returnTo || history.state?.returnHash;
    if (returnHash) {
      location.replace(festivalAddress(returnHash));
    } else {
      const {id,quarter,floor} = state();
      const suffix = quarter || cards.get(id)?.dataset.quarter || (floor && 'floor-' + floor);
      location.replace(festivalAddress(stationsHash + (suffix ? '/' + suffix : '')));
    }
  }

  function showPlace({name, story, address, note}) {
    const fields = {
      '#atlas-location-title': name,
      '.atlas-location-story': story,
      '.atlas-location-room': address,
      '.atlas-location-note': note,
    };
    for (const [selector, value] of Object.entries(fields)) {
      const field = placeInfo.querySelector(selector);
      field.hidden = !value;
      field.textContent = value || '';
    }
    if (!placeInfo.open) placeInfo.showModal();
  }
  placeInfo.addEventListener('close', () => map.focus({preventScroll:true}));

  const mobile = matchMedia('(max-width:740px), (max-width:960px) and (pointer:coarse)');
  function reveal(target) {
    if (mobile.matches) requestAnimationFrame(() => requestAnimationFrame(() => target.scrollIntoView({block:'start'})));
  }

  function chooseQuarter(button, fromMap) {
    const hash = stationsHash + '/' + button.dataset.quarter;
    if (location.hash === hash) render();
    else location.hash = hash;
    if (fromMap) {
      button.focus({preventScroll:true});
      reveal(button.closest('.school-place'));
    } else {
      reveal(mapSlot);
    }
  }

  for (const button of quarters.values()) {
    button.addEventListener('click', () => chooseQuarter(button, false));
  }
  for (const link of links) {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.defaultPrevented) return;
      event.preventDefault();
      openCard(link, link);
    });
  }
  readerClose.addEventListener('click', closeCard);
  reader.addEventListener('cancel', event => { event.preventDefault(); closeCard(); });

  window.addEventListener('message', event => {
    if (event.source !== map.contentWindow || event.origin !== mapOrigin) return;
    const data = event.data;
    if (data?.type === 'numervil-atlas-ready') {
      frameReady = true;
      scheduleFit();
      showMap(state());
    } else if (data?.type === 'numervil-atlas-height' && Number.isFinite(data.height) && data.height >= 100 && data.height < 5000) {
      mapSlot.style.setProperty('--atlas-mobile-height', Math.ceil(data.height) + 'px');
    } else if (data?.type === 'numervil-choose-floor' && [1,2,3].includes(data.floor)) {
      location.hash = stationsHash + '/floor-' + data.floor;
    } else if (data?.type === 'numervil-choose-district') {
      const button = [...quarters.values()].find(item =>
        Number(item.dataset.atlasFloor) === data.floor && item.dataset.atlasDistrict === data.district);
      if (button) chooseQuarter(button, true);
    } else if (data?.type === 'numervil-open-station' && groups.has(data.id)) {
      location.hash = data.id;
    } else if (data?.type === 'numervil-open-station' && cards.has(data.id)) {
      openCard(cards.get(data.id), map);
    } else if (data?.type === 'numervil-open-place' && typeof data.name === 'string') {
      showPlace(data);
    }
  });
  window.addEventListener('hashchange', render);
  window.addEventListener('popstate', render);
  render();
})();
