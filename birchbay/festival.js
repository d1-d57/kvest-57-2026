
(() => {
  const presentation = document.getElementById('cc');
  const nav = presentation.querySelector('.festival-nav');
  const links = [...nav.querySelectorAll('a')];
  const stationIds = new Set([...presentation.querySelectorAll('#festival-stations [data-card]')]
    .map(link => link.dataset.card));
  const pages = [...presentation.querySelectorAll('.festival-panel')];
  const slideHeader = presentation.querySelector('.festival-header');
  const editionLink = slideHeader.querySelector('[data-edition-switch]');
  const editionURL = editionLink ? new URL(editionLink.href) : null;
  const desktopSlides = window.matchMedia('(min-width: 901px), (min-width: 741px) and (orientation: landscape) and (hover: hover) and (pointer: fine)');
  const exampleOnLocations = null;
  const screenOrder = [{hash:'#format', textContent:'Главная'}, ...links];
  for (const [index, screen] of screenOrder.entries()) {
    const next = screenOrder[index + 1];
    const page = document.getElementById(screen.hash.slice(1));
    const forward = document.createElement('a');
    forward.className = 'mobile-forward';
    forward.href = next?.hash ?? '#format';
    forward.textContent = next ? 'Вперед' : 'К началу';
    if (next) {
      const destination = document.createElement('span');
      destination.textContent = next.textContent;
      forward.append(destination);
    }
    page.append(forward);
  }
  const supportsPopover = typeof HTMLElement.prototype.showPopover === 'function';
  // Older Chromium returns unscaled bounds for elements with CSS zoom.
  const zoomProbe = document.createElement('div');
  zoomProbe.style.cssText = 'position:fixed;visibility:hidden;width:100px;zoom:1';
  document.body.append(zoomProbe);
  const originalWidth = zoomProbe.getBoundingClientRect().width;
  zoomProbe.style.zoom = '.5';
  const measuredRatio = zoomProbe.getBoundingClientRect().width / originalWidth;
  const measuresZoom = Math.abs(measuredRatio - .5) < .02;
  zoomProbe.remove();
  let fitRequest = 0;

  function clearFit(page) {
    delete page.dataset.fit;
    delete page.dataset.fitCompact;
    for (const name of ['zoom', 'width', 'min-height']) page.style.removeProperty(name);
  }

  function fitSlide() {
    if (!measuresZoom || presentation.hidden) return;
    const page = pages.find(item => !item.hidden);
    if (!page || ['guide', 'festival-atlas', 'festival-people'].includes(page.id)) return;
    const isStations = page.id === 'festival-stations';
    if ((isStations && !desktopStationFit.matches) || mobileNavigation.matches || !desktopSlides.matches || (page.id === 'format' && window.matchMedia('(max-width:960px) and (max-height:500px)').matches)) {
      clearFit(page);
      return;
    }

    // Measure the real header, fonts and wrapped text in this particular window.
    // At a smaller scale give the grid more layout width so both columns still fill the screen.
    const viewport = document.documentElement;
    const height = Math.max(1, viewport.clientHeight - slideHeader.getBoundingClientRect().height);
    const width = viewport.clientWidth;
    page.dataset.fit = '';
    delete page.dataset.fitCompact;
    function apply(scale) {
      page.style.zoom = String(scale);
      page.style.width = (width / scale) + 'px';
      page.style.minHeight = (Math.max(0,height - 0.75) / scale) + 'px';
      return page.getBoundingClientRect().height <= height + 0.1;
    }
    if (apply(1)) return;
    let low = Math.min(0.95, height / page.getBoundingClientRect().height);
    let high = 1;
    if (isStations) {
      // Prefer scrolling when fitting stations would make their text too small.
      low = 0.8;
      if (!apply(low)) {
        page.dataset.fitCompact = '';
        if (apply(1)) return;
        if (!apply(low)) {
          clearFit(page);
          return;
        }
      }
    } else {
      while (!apply(low) && low > 0.125) low /= 2;
    }
    for (let step = 0; step < 8; step++) {
      const trial = (low + high) / 2;
      if (apply(trial)) low = trial;
      else high = trial;
    }
    apply(low);
  }

  function scheduleFit() {
    if (fitRequest) return;
    fitRequest = requestAnimationFrame(() => {fitRequest = 0; fitSlide();});
  }
  window.addEventListener('resize', scheduleFit);
  if (window.ResizeObserver) new ResizeObserver(scheduleFit).observe(slideHeader);
  if (document.fonts) {
    document.fonts.ready.then(scheduleFit);
    document.fonts.addEventListener('loadingdone', scheduleFit);
  }

  const desktopStationFit = window.matchMedia('(hover: hover) and (pointer: fine)');
  const mobileNavigation = window.matchMedia('(max-width: 740px), (max-width: 960px) and (pointer: coarse)');
  const mapFrame = presentation.querySelector('.festival-map-frame');
  let atlasFloor = null;
  window.addEventListener('message', event => {
    const atlasOrigin = location.protocol === 'file:' ? 'null' : location.origin;
    if (event.source !== mapFrame?.contentWindow || event.origin !== atlasOrigin) return;
    if (event.data?.type === 'numervil-floor' && [1, 2, 3].includes(event.data.floor)) {
      atlasFloor = event.data.floor;
    }
  });
  editionLink?.addEventListener('click', () => {
    if (!location.hash.startsWith('#festival-atlas') || !atlasFloor) return;
    editionURL.hash = 'festival-atlas/floor-' + atlasFloor;
    editionLink.href = editionURL.href;
  });

  function showPage(scroll) {
    if (editionURL) {
      editionURL.hash = /^#games?$/.test(location.hash)
        ? '#festival-stations'
        : location.hash || '#format';
      editionLink.href = editionURL.href;
    }
    const [section, mapFloor] = location.hash.slice(1).split('/');
    const openExampleOnLocations = section === 'example' && exampleOnLocations;
    const id = stationIds.has(section) || ['game', 'games', 'festival-atlas', 'example'].includes(section) || openExampleOnLocations
      ? 'festival-stations'
      : section === 'fabula' ? 'city' : section;
    if (id === 'festival-atlas' && /^floor-[123]$/.test(mapFloor)) {
      const url = new URL(mapFrame.src);
      url.hash = mapFloor;
      if (mapFrame.src !== url.href) mapFrame.src = url.href;
    }
    const keepStationScroll = id === 'festival-stations' && (stationIds.has(section) || location.hash.includes('/')) && !document.getElementById(id).hidden;
    const target = document.getElementById(id);
    const zone = target?.matches('#festival-stations .school-place') ? target : null;
    const requested = target?.closest('.festival-panel')?.id;
    const index = pages.findIndex(page => page.id === requested);
    for (const place of presentation.querySelectorAll('.school-place')) {
      place.toggleAttribute('data-selected', place === zone);
    }
    const active = Math.max(index, 0);
    for (const [i, page] of pages.entries()) {
      page.hidden = i !== active;
    }
    const activePage = pages[active];
    presentation.toggleAttribute('data-map-open', activePage.id === 'festival-atlas');
    for (const link of links) {
      if (link.hash === '#' + activePage.id) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    fitSlide();
    if (scroll) requestAnimationFrame(() => {
      if (zone) zone.focus({preventScroll:true});
      if (!desktopSlides.matches && openExampleOnLocations) exampleOnLocations.scrollIntoView({block:'start'});
      else if (!desktopSlides.matches && (zone || (id === 'school' && target !== activePage))) target.scrollIntoView({block:'start'});
      else if (!keepStationScroll) window.scrollTo(0, 0);
    });
  }

  presentation.addEventListener('toggle', event => {
    if (event.target.tagName === 'DETAILS') scheduleFit();
  }, true);

  // Measure in viewport pixels. The cards sit outside the scaled slide.
  let exampleButton = null;
  let exampleCard = null;
  function positionExample() {
    if (!exampleCard || !exampleCard.matches(':popover-open')) return;
    const anchor = exampleButton.getBoundingClientRect();
    const width = document.documentElement.clientWidth;
    const height = document.documentElement.clientHeight;
    if (anchor.bottom < 0 || anchor.top > height) {
      exampleCard.hidePopover();
      return;
    }
    const below = height - anchor.bottom - 16;
    const above = anchor.top - 16;
    exampleCard.style.maxHeight = '';
    const openAbove = exampleCard.offsetHeight > below && above > below;
    exampleCard.style.maxHeight = Math.max(60, openAbove ? above : below) + 'px';
    const left = Math.min(anchor.right - exampleCard.offsetWidth, width - exampleCard.offsetWidth - 8);
    const top = openAbove ? anchor.top - exampleCard.offsetHeight - 6 : anchor.bottom + 6;
    exampleCard.style.left = Math.max(8, left) + 'px';
    exampleCard.style.top = Math.max(8, Math.min(top, height - exampleCard.offsetHeight - 8)) + 'px';
  }
  let hoverExample = null;
  let closePreviewTimer = 0;
  function cancelPreviewClose() {
    clearTimeout(closePreviewTimer);
  }
  function leavePreview(card, event) {
    if (event.pointerType !== 'mouse' || card !== hoverExample) return;
    cancelPreviewClose();
    closePreviewTimer = setTimeout(() => {
      if (card === hoverExample) card.hidePopover();
    }, 220);
  }
  const previewButtons = supportsPopover ? document.querySelectorAll('.mechanic-trigger') : [];
  for (const button of previewButtons) {
    const card = document.getElementById(button.getAttribute('popovertarget'));
    button.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse') return;
      if (exampleCard && exampleCard !== hoverExample) return;
      cancelPreviewClose();
      if (exampleCard === card) return;
      if (hoverExample) hoverExample.hidePopover();
      hoverExample = card;
      // A pointer preview must leave the reader's keyboard focus and scroll position alone.
      const autofocus = card.hasAttribute('autofocus');
      card.removeAttribute('autofocus');
      card.showPopover({source:button});
      if (autofocus) card.setAttribute('autofocus', '');
      positionExample();
    });
    button.addEventListener('pointerleave', event => leavePreview(card, event));
    card.addEventListener('pointerenter', () => {
      if (hoverExample === card) cancelPreviewClose();
    });
    card.addEventListener('pointerleave', event => leavePreview(card, event));
    button.addEventListener('click', event => {
      if (card !== hoverExample) return;
      // The native toggle would close an already visible mouse preview.
      event.preventDefault();
      cancelPreviewClose();
      hoverExample = null;
      if (event.detail === 0) card.focus({preventScroll:true});
      else button.focus({preventScroll:true});
    });
    card.addEventListener('keydown', event => {
      if (event.key === 'Escape') button.focus({preventScroll:true});
    });
    card.addEventListener('beforetoggle', event => {
      const opening = event.newState === 'open';
      button.setAttribute('aria-expanded', String(opening));
      if (opening) {
        exampleButton = button;
        exampleCard = card;
        requestAnimationFrame(positionExample);
      } else {
        if (card === hoverExample) {
          cancelPreviewClose();
          hoverExample = null;
        }
        if (card === exampleCard) {
          exampleButton = null;
          exampleCard = null;
        }
      }
    });
  }
  window.addEventListener('scroll', positionExample, {passive:true});
  window.addEventListener('resize', positionExample);
  window.addEventListener('hashchange', () => exampleCard?.hidePopover());

  const zoneList = document.querySelector('#school .zone-list');
  const zoneCard = document.getElementById('zone-directory-note');
  const zoneBody = zoneCard.querySelector('.zone-card-inner');
  const zoneClose = zoneCard.querySelector('.zone-close');
  let zoneButton = null;

  function positionZoneCard() {
    if (!zoneButton || !zoneCard.matches(':popover-open')) return;
    const list = zoneList.getBoundingClientRect();
    const anchor = zoneButton.getBoundingClientRect();
    const width = document.documentElement.clientWidth;
    const height = document.documentElement.clientHeight;
    if (anchor.bottom < 0 || anchor.top > height) { zoneCard.hidePopover(); return; }
    const below = height - anchor.bottom - 14;
    const above = anchor.top - 14;
    const cardWidth = Math.min(435, list.width, width - 16);
    const left = Math.max(8, Math.min(anchor.left, width - cardWidth - 8));
    zoneCard.style.width = cardWidth + 'px';
    zoneCard.style.left = left + 'px';
    const style = getComputedStyle(zoneCard);
    const inset = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) +
      parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
    const ideal = Math.min(400,inset + Math.max(zoneBody.scrollHeight,zoneClose.offsetHeight));
    const flip = below < ideal && above > below;
    const available = Math.max(100, Math.min(400,flip ? above : below));
    const total = Math.min(ideal,available);
    zoneCard.style.height = total + 'px';
    zoneBody.style.maxHeight = (total - inset) + 'px';
    const top = flip ? anchor.top - zoneCard.offsetHeight - 5 : anchor.bottom + 5;
    zoneCard.style.top = Math.max(8,Math.min(top,height-zoneCard.offsetHeight-8)) + 'px';
  }
  zoneList.addEventListener('click', event => {
    const button = event.target.closest('.zone-trigger');
    if (!supportsPopover || !button) return;
    event.preventDefault();
    if (zoneButton === button) {
      zoneCard.hidePopover();
      button.focus({preventScroll:true});
      return;
    }
    zoneButton?.setAttribute('aria-expanded','false');
    zoneButton = button;
    zoneButton.setAttribute('aria-expanded','true');
    zoneCard.setAttribute('aria-label',button.textContent.trim());
    zoneBody.replaceChildren();
    for (const id of button.dataset.places.split(' ')) {
      const source = document.getElementById(id);
      if (!source?.matches('#festival-stations .school-place')) continue;
      const section = document.createElement('article');
      for (const item of source.children) section.append(item.cloneNode(true));
      for (const copy of section.querySelectorAll('[id]')) copy.removeAttribute('id');
      zoneBody.append(section);
    }
    if (!zoneCard.matches(':popover-open')) zoneCard.showPopover({source:button});
    positionZoneCard();
    zoneBody.scrollTop = 0;
    zoneClose.focus({preventScroll:true});
  });
  function dismissZoneCard() {
    const button = zoneButton;
    zoneCard.hidePopover();
    button?.focus({preventScroll:true});
  }
  zoneClose.addEventListener('click',dismissZoneCard);
  zoneCard.addEventListener('keydown',event => {
    if (event.key === 'Escape') { event.preventDefault(); dismissZoneCard(); }
  });
  zoneCard.addEventListener('beforetoggle',event => {
    if (event.newState === 'closed') {
      zoneButton?.setAttribute('aria-expanded','false');
      zoneButton = null;
    }
  });
  window.addEventListener('resize',positionZoneCard);
  window.addEventListener('scroll',positionZoneCard,{passive:true});
  window.addEventListener('hashchange', () => {
    if (supportsPopover && zoneCard.matches(':popover-open')) zoneCard.hidePopover();
  });


  nav.addEventListener('keydown', changeSection);
  document.addEventListener('keydown', event => {
    if (!nav.contains(event.target)) changeSection(event);
  });

  function changeSection(event) {
    if (supportsPopover && zoneCard.matches(':popover-open')) return;
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.target.isContentEditable || event.target.closest?.('input, textarea, select')) return;
    if (exampleCard && exampleCard !== hoverExample) return;
    if (document.querySelector('dialog[open]')) return;
    const step = {ArrowLeft: -1, ArrowRight: 1}[event.key];
    if (!step) return;
    const focused = links.indexOf(event.target);
    const active = focused >= 0 ? focused : links.findIndex(link => link.hasAttribute('aria-current'));
    if (active < 0) return;
    event.preventDefault();
    const next = links[(active + step + links.length) % links.length];
    next.focus({preventScroll:true});
    location.hash = next.hash;
  }
  window.addEventListener('hashchange', () => showPage(true));
  showPage(!!location.hash);
})();
