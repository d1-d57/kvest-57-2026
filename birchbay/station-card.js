(() => {
  function installStationToolbar(doc, options) {
    const toolbar = doc?.querySelector('.masthead .header-row');
    if (!toolbar) return;

    const style = doc.createElement('style');
    style.textContent = `
      .numervil-reader-tools { margin-inline-start:auto; display:flex; align-items:center; gap:2px; }
      .numervil-reader-tools [hidden] { display:none !important; }
      .numervil-reader-tools button { flex:none; }
      .numervil-reader-tools svg { width:21px; height:21px; fill:none; stroke:currentColor; stroke-width:1.75; stroke-linecap:round; }
      .numervil-reader-tools .atlas-catalog-toggle { display:grid; place-items:center; }
      #station-catalog { position:fixed; inset:58px 12px auto auto; margin:0; width:min(540px,calc(100% - 24px));
        max-height:calc(100dvh - 70px); box-sizing:border-box; overflow:auto; padding:.7rem 1rem;
        background:var(--bg,#fcfcf8); color:var(--ink,#202b2a); border:1px solid #9db5a8;
        border-radius:8px; box-shadow:0 6px 25px #0004; font-size:clamp(1.05rem,2.4vw,1.35rem); }
      #station-catalog details + details { border-top:1px solid #becbc0; }
      #station-catalog summary { padding:.42em; font-weight:650; cursor:pointer; }
      #station-catalog .group-story { display:inline-block; margin-inline-start:.55em; font-size:.82em; font-weight:400; color:#4a605b; }
      #station-catalog ul { list-style:none; margin:0 0 .4em; padding:0; }
      #station-catalog li a { display:block; padding:.32em .45em .32em 1.4em; color:inherit; }
      #station-teacher-info { margin:auto; box-sizing:border-box; width:min(560px,calc(100% - 2rem));
        padding:1.35rem; border:1px solid #b2c4b8; border-radius:8px; background:#fcfcf5f5; color:#202b2a;
        font:1.13rem/1.5 system-ui,sans-serif; }
      #station-teacher-info h2 { margin:0; font-size:1.2em; }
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
    intro.append(heading);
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
          link.addEventListener('click', event => { event.preventDefault(); intro.close(); });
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
    info.addEventListener('click', () => intro.showModal());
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
    catalog.querySelector(`[data-card="${options.id}"]`)?.closest('details').setAttribute('open', '');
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
    doc.querySelector('#station-menu:popover-open')?.hidePopover();
    controls.append(menu);
    let close;
    if (options.close) {
      close = doc.importNode(options.close, true);
      close.className = 'icon-button';
      close.hidden = false;
      close.addEventListener('click', options.onClose);
      controls.append(close);
    }
    toolbar.append(controls);
    if (options.startInCatalog) {
      catalog.showPopover();
    } else if (options.intro) {
      const key = 'numervil:intro:' + options.id;
      try {
        if (!doc.defaultView.sessionStorage.getItem(key)) {
          doc.defaultView.sessionStorage.setItem(key, 'seen');
          intro.showModal();
        }
      } catch {
        intro.showModal();
      }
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
