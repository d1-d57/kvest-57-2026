(() => {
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
      #station-catalog { position:fixed; inset:58px 12px auto auto; margin:0; width:min(540px,calc(100% - 24px));
        max-height:calc(100dvh - 70px); box-sizing:border-box; overflow:auto; padding:.7rem 1rem;
        background:var(--bg,#fcfcf8); color:var(--ink,#202b2a); border:1px solid #9db5a8;
        border-radius:8px; box-shadow:0 6px 25px #0004; font-size:clamp(1.05rem,2.4vw,1.35rem); }
      #station-catalog:popover-open { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:.8rem 1.4rem; }
      #station-catalog h3 { margin:0 0 .24rem; padding:.38em 0; border-top:1px solid #becbc0; font-size:.8em; color:#4a605b; }
      #station-catalog .catalog-group:nth-child(-n+2) h3 { border-top:0; }
      #station-catalog ul { list-style:none; margin:0; padding:0; }
      #station-catalog .catalog-group { container-type:inline-size }
      #station-catalog .catalog-group:has(details[open]) { grid-column:1/-1 }
      #station-catalog li a, #station-catalog summary { white-space:nowrap }
      #station-catalog li a { display:block; padding:.28em 0; color:inherit; line-height:1.2; text-underline-offset:.18em; font-size:clamp(.625rem,7.2cqi,1rem) }
      #station-catalog li a:is([data-card="gorohovyj-konstruktor"],[data-card="origami-miura-uluchshennaya"]) { font-size:clamp(.60rem,6.1cqi,.86rem) }
      #station-catalog summary { width:fit-content; padding:.16em 0; font-size:clamp(.7rem,7.5cqi,1rem); cursor:pointer }
      #station-catalog details ul { padding-inline-start:.6em }
      #station-catalog li a[aria-current] { color:#236955; font-weight:700; }
      @media (max-width:380px) { #station-catalog:popover-open { gap:.7rem; font-size:1rem; } }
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
    doc.head.append(style);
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
    catalog.querySelector(`[data-card="${options.id}"]`)?.setAttribute('aria-current', 'page');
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
