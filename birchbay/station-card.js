(() => {
  const catalogURL = new URL('../birchbay-illustrated/', document.currentScript.src);
  const menuStyleURL = new URL('station-menu.css?v=9317411d1bd3', document.currentScript.src);
  function fillStationCatalog(catalog, panel, selected) {
    const doc = catalog.ownerDocument;
    function linkFrom(source) {
      const result = doc.createElement('a');
      result.className = 'station-card-ref';
      result.dataset.card = source.dataset.card;
      result.href = new URL('#' + source.dataset.card, catalogURL);
      result.target = '_top';
      result.textContent = source.textContent.trim();
      if (selected === source.dataset.card) result.setAttribute('aria-current', 'page');
      return result;
    }
    function appendItem(list, item) {
      const li = doc.createElement('li');
      li.append(item);
      list.append(li);
    }
    const sections = [];
    for (const zone of panel.querySelectorAll('.school-place')) {
      const sources = [...zone.querySelectorAll('.station-choice-group, a[data-card]')]
        .filter(item => item.matches('.station-choice-group') || !item.closest('.station-choice-group'));
      if (!sources.length) continue;
      const section = doc.createElement('section');
      section.className = 'catalog-group';
      const heading = doc.createElement('h3');
      heading.textContent = zone.querySelector('.district-select')?.textContent.trim();
      const list = doc.createElement('ul');
      for (const source of sources) {
        if (source.matches('a')) {
          appendItem(list, linkFrom(source));
        } else {
          const group = doc.createElement('details');
          group.className = 'station-choice-group';
          const summary = doc.createElement('summary');
          summary.className = 'station-choice';
          summary.textContent = source.querySelector('summary').textContent.trim();
          const children = doc.createElement('ul');
          children.className = 'station-choice-items';
          const links = [...source.querySelectorAll('a[data-card]')];
          for (const link of links) appendItem(children, linkFrom(link));
          group.open = links.some(link => link.dataset.card === selected);
          group.append(summary, children);
          appendItem(list, group);
        }
      }
      section.append(heading, list);
      sections.push(section);
    }
    if (sections.length) catalog.replaceChildren(...sections);
  }

  function bindStationMenu(trigger, menu) {
    if (typeof menu.showPopover !== 'function') return;
    let enter, leave;
    const clear = () => { clearTimeout(enter); clearTimeout(leave); };
    for (const element of [trigger, menu]) {
      element.addEventListener('pointerenter', event => {
        if (event.pointerType !== 'mouse') return;
        clear();
        if (!menu.matches(':popover-open')) enter = setTimeout(() => menu.showPopover(), 120);
      });
      element.addEventListener('pointerleave', event => {
        if (event.pointerType !== 'mouse') return;
        clear();
        if (menu.matches(':popover-open')) leave = setTimeout(() => menu.hidePopover(), 300);
      });
    }
    trigger.addEventListener('click', event => {
      clear();
      if (event.pointerType === 'mouse' && menu.matches(':popover-open')) event.preventDefault();
    });
  }

  function loadCatalogue(menu, selected) {
    fetch(catalogURL, {cache:'no-cache'}).then(response => response.ok ? response.text() : null).then(html => {
      if (!html) return;
      const catalogue = new DOMParser().parseFromString(html, 'text/html').querySelector('#festival-stations');
      if (catalogue) fillStationCatalog(menu, catalogue, selected);
    }).catch(() => {});
  }

  function installStationToolbar(doc, options) {
    const toolbar = doc?.querySelector('.masthead .header-row');
    if (!toolbar) return;

    const style = doc.createElement('style');
    style.textContent = `
      .numervil-reader-tools { margin-inline-start:auto; display:flex; align-items:center; gap:2px; }
      .numervil-reader-tools [hidden], #station-menu[hidden] { display:none !important; }
      .numervil-reader-tools button { flex:none; }
      .numervil-reader-tools svg { width:21px; height:21px; fill:none; stroke:currentColor; stroke-width:1.75; stroke-linecap:round; }
      .numervil-reader-tools .atlas-catalog-toggle { display:grid; place-items:center; }
      #station-teacher-info { margin:auto; box-sizing:border-box; width:min(560px,calc(100% - 2rem));
        padding:1.35rem; border:1px solid #b2c4b8; border-radius:8px; background:#fcfcf5f5; color:#202b2a;
        font:1.13rem/1.5 system-ui,sans-serif; }
      #station-teacher-info h2 { margin:0 40px 0 0; font-size:1.2em; }
      #station-teacher-info .station-info-close { position:absolute; inset:6px 6px auto auto;
        width:38px; height:38px; border:0; border-radius:4px; background:transparent;
        color:inherit; font:1.3rem/1 system-ui,sans-serif; cursor:pointer; }
      #station-teacher-info .station-info-close:hover { background:#17342b12; }
      #station-teacher-info h2:focus { outline:none; }
      #station-teacher-info p { margin:.6em 0 0; }
      #station-teacher-info::backdrop { background:#17342b55; }
      @media (max-width:440px) { .numervil-reader-tools .icon-button { min-width:36px; width:36px; } }
    `;
    const menuStyle = doc.createElement('link');
    menuStyle.rel = 'stylesheet';
    menuStyle.href = menuStyleURL;
    doc.head.append(style, menuStyle);
    const controls = doc.createElement('div');
    controls.className = 'numervil-reader-tools';
    const info = doc.createElement('button');
    info.type = 'button';
    info.className = 'icon-button';
    info.setAttribute('aria-label', 'О станции');
    info.title = 'О станции';
    info.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/></svg>';
    const intro = doc.createElement('dialog');
    intro.id = 'station-teacher-info';
    intro.setAttribute('aria-label', 'О станции');
    const heading = doc.createElement('h2');
    heading.textContent = options.title;
    heading.tabIndex = -1;
    heading.setAttribute('autofocus', '');
    const introClose = doc.createElement('button');
    introClose.type = 'button';
    introClose.className = 'station-info-close';
    introClose.setAttribute('aria-label', 'Закрыть сведения');
    introClose.textContent = '×';
    introClose.addEventListener('click', () => intro.close());
    intro.append(heading, introClose);
    if (options.address) {
      const address = doc.createElement('small');
      address.textContent = options.address;
      intro.append(address);
    }
    if (options.intro) {
      const paragraph = doc.createElement('p');
      const source = options.intro;
      let offset = 0;
      for (const match of source.matchAll(/\[([^\]]+)\]\((#ekran|https:\/\/[^)]+)\)/g)) {
        paragraph.append(source.slice(offset, match.index));
        const link = doc.createElement('a');
        link.textContent = match[1];
        link.href = match[2];
        if (match[2] === '#ekran') {
          link.addEventListener('click', event => {
            event.preventDefault();
            intro.close();
            if (doc.defaultView.location.hash) doc.defaultView.location.hash = 'ekran';
          });
        } else {
          link.target = '_blank';
          link.rel = 'noopener';
        }
        paragraph.append(link);
        offset = match.index + match[0].length;
      }
      paragraph.append(source.slice(offset));
      intro.append(paragraph);
    }
    doc.body.append(intro);
    const showInfo = () => { if (!intro.open) intro.showModal(); };
    info.addEventListener('click', showInfo);
    const title = toolbar.querySelector('h1 a');
    if (options.intro && title) {
      title.title = 'О станции';
      title.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.defaultPrevented) return;
        event.preventDefault();
        showInfo();
      });
    }
    intro.addEventListener('click', event => {
      if (event.target !== intro) return;
      const rect = intro.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) intro.close();
    });
    controls.append(info);
    const originalTools = toolbar.querySelector('.tools,.station-materials-link');
    if (originalTools) controls.append(originalTools);

    const menu = doc.importNode(options.template.content, true);
    const menuToggle = menu.querySelector('.atlas-catalog-toggle');
    menuToggle.classList.add('icon-button');
    const catalog = menu.querySelector('#station-catalog');
    catalog.classList.add('station-menu');
    bindStationMenu(menuToggle, catalog);
    if (options.panel) {
      fillStationCatalog(catalog, options.panel, options.id);
    } else {
      // The embedded list is a fallback for older offline station exports.
      loadCatalogue(catalog, options.id);
    }
    catalog.addEventListener('click', event => {
      const link = event.target.closest('[data-card]');
      if (!options.openCard || !link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      catalog.hidePopover();
      if (link.dataset.card !== options.id) {
        options.openCard(link.dataset.card);
      }
    });
    toolbar.querySelector('.station-menu-toggle')?.style.setProperty('display', 'none');
    const originalMenu = doc.getElementById('station-menu');
    const supportsPopover = typeof catalog.showPopover === 'function';
    if (supportsPopover) {
      originalMenu?.hidePopover();
      controls.append(menu);
    } else if (originalMenu) {
      originalMenu.hidden = true;
    }
    let close;
    if (options.close) {
      close = doc.importNode(options.close, true);
      close.className = 'icon-button';
      close.hidden = false;
      close.addEventListener('click', options.onClose);
      controls.append(close);
    }
    toolbar.append(controls);
    if (options.startInCatalog && supportsPopover) {
      catalog.showPopover();
    } else if (options.intro && ['', '#ekran'].includes(doc.defaultView.location.hash)) {
      showInfo();
    }
    return close;
  }
  const rootMenu = document.querySelector('#festival-station-menu');
  const rootTrigger = document.querySelector('#festival-station-menu-toggle');
  const rootPanel = document.querySelector('#festival-stations');
  if (rootMenu && rootTrigger && rootPanel) {
    rootPanel.closest("#cc").append(rootMenu);
    fillStationCatalog(rootMenu, rootPanel, location.hash.slice(1));
    bindStationMenu(rootTrigger, rootMenu);
    rootMenu.addEventListener('click', event => {
      if (event.target.closest('a[data-card]')) rootMenu.hidePopover();
    });
  }

  const atlasMenu = document.querySelector('#atlas-station-menu');
  const atlasButton = document.querySelector('[popovertarget="atlas-station-menu"]');
  if (atlasMenu && atlasButton) {
    let parentCatalogue;
    if (window.parent !== window) {
      try { parentCatalogue = window.parent.document.querySelector('#festival-stations'); }
      catch (_) { /* A standalone embed can be served on another origin. */ }
    }
    if (parentCatalogue) fillStationCatalog(atlasMenu, parentCatalogue, null);
    else loadCatalogue(atlasMenu, null);
    bindStationMenu(atlasButton, atlasMenu);
  }

  window.installStationToolbar = installStationToolbar;
  const standalone = document.querySelector('#station-standalone');
  if (standalone && window.top === window) {
    installStationToolbar(document, {
      id: standalone.dataset.card,
      title: standalone.dataset.title,
      intro: standalone.dataset.intro,
      address: standalone.dataset.address,
      template: standalone,
      startInCatalog: new URLSearchParams(location.search).has('menu'),
    });
  }
})();
