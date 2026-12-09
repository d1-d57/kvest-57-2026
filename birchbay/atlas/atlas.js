if (new URLSearchParams(location.search).get('stations') === '1' && window.parent !== window) document.documentElement.dataset.stationsEmbed = '';
const stationCardsByPoint = {"И1": "krestiki-noliki", "И2": "chernaya-dyra", "И3": "tochki-i-kvadraty", "Г1": "shikaku", "Г2": "akari", "Г3": "zamknutye-marshruty", "Л1": "rycari-i-lzhecy", "Л2": "perepravy", "Л3": "tri-kuvshina", "К1": "most-leonardo", "К2": "giperboloid", "К3": "vilki", "Р2": "moebius", "Р1": "snezhinki", "Р3": "odin-razrez", "Р4": "tangram", "С3": "miura", "С2": "fraktalnaya-otkrytka", "С1": "balansiruyushchaya-ptica"};
'use strict';


const assetVersion = new URL(document.currentScript.src).search;
const mapStage = document.getElementById('map-stage');
const preview = document.getElementById('map-preview');
const locations = document.getElementById('locations');
const atlasLayout = document.querySelector('.atlas');
const mapFrame = document.querySelector('.map-frame');
const placesPanel = document.querySelector('.places');
const desktopFit = window.matchMedia('(min-width: 901px)');
const stackedLayout = window.matchMedia('(max-width: 900px)');
const floorLinks = [...document.querySelectorAll('[data-floor]')];
const floorNames = {1: 'I этаж', 2: 'II этаж', 3: 'III этаж'};
const svgNamespace = 'http://www.w3.org/2000/svg';
let floor = 0;
let selectedTarget = null;
let selectedRow = null;
let linkedDistrict = null;
let previewTarget = null;
let fitRequest = 0;

function addText(parent, tag, value, className = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = value;
  parent.append(node);
  return node;
}

function hidePreview(target) {
  if (previewTarget !== target) return;
  previewTarget?.removeAttribute('aria-describedby');
  previewTarget = null;
  preview.hidden = true;
}

function positionPreview(target, pointer) {
  const map = mapStage.getBoundingClientRect();
  const marker = target.getBoundingClientRect();
  const centerX = pointer ? pointer.clientX : marker.left + marker.width / 2;
  const top = pointer ? pointer.clientY : marker.top;
  const bottom = pointer ? pointer.clientY : marker.bottom;
  const left = centerX - map.left - preview.offsetWidth / 2;
  const above = top - map.top - preview.offsetHeight - 14;
  const y = above >= 6 ? above : bottom - map.top + 14;
  preview.style.left = Math.max(6, Math.min(left, map.width - preview.offsetWidth - 6)) + 'px';
  preview.style.top = Math.max(6, Math.min(y, map.height - preview.offsetHeight - 6)) + 'px';
}

function showPreview(target, name, pointer, detail) {
  hidePreview(previewTarget);
  previewTarget = target;
  preview.replaceChildren();
  addText(preview, 'strong', name);
  if (detail) addText(preview, 'span', detail);
  preview.hidden = false;
  target.setAttribute('aria-describedby', preview.id);
  positionPreview(target, pointer);
}

function attachPreview(target, name, detail, anchor = target) {
  target.addEventListener('pointerenter', event => {
    if ((!selectedTarget || detail) && event.pointerType === 'mouse') showPreview(anchor, name, anchor === target ? event : undefined, detail);
  });
  const hideUnselected = () => {
    if (!selectedTarget || detail) hidePreview(anchor);
  };
  target.addEventListener('pointerleave', hideUnselected);
  target.addEventListener('focus', () => {
    if ((!selectedTarget || detail) && target.matches(':focus-visible')) showPreview(anchor, name, undefined, detail);
  });
  target.addEventListener('blur', hideUnselected);
}

function zoneAt(marker) {
  const box = marker.getBoundingClientRect();
  const center = new DOMPoint(box.left + box.width / 2, box.top + box.height / 2);
  return [...mapStage.querySelectorAll('.district')].find(path => {
    const localPoint = center.matrixTransform(path.getScreenCTM().inverse());
    return path.isPointInFill(localPoint);
  });
}

function dismissPreview() {
  selectedTarget?.setAttribute('aria-pressed', 'false');
  selectedRow?.setAttribute('aria-pressed', 'false');
  linkedDistrict?.removeAttribute('data-linked');
  selectedTarget = null;
  selectedRow = null;
  linkedDistrict = null;
  hidePreview(previewTarget);
}

function select(target, name, detail, row = null) {
  const alreadySelected = selectedTarget === target;
  dismissPreview();
  if (alreadySelected) return;
  selectedTarget = target;
  selectedRow = row;
  linkedDistrict = row ? zoneAt(target) : null;
  linkedDistrict?.setAttribute('data-linked', '');
  selectedTarget.setAttribute('aria-pressed', 'true');
  selectedRow?.setAttribute('aria-pressed', 'true');
  showPreview(target, name, null, detail);
}

function drawDistricts(data) {
  const overlay = document.createElementNS(svgNamespace, 'svg');
  overlay.setAttribute('class', 'district-layer');
  overlay.setAttribute('viewBox', data.viewBox);
  overlay.setAttribute('role', 'group');
  overlay.setAttribute('aria-label', 'Зоны фестиваля');
  const clip = document.createElementNS(svgNamespace, 'clipPath');
  clip.id = 'atlas-school-clip';
  const outline = document.createElementNS(svgNamespace, 'polygon');
  outline.setAttribute('points', data.outline);
  clip.append(outline);
  overlay.append(clip);
  const clipped = document.createElementNS(svgNamespace, 'g');
  clipped.setAttribute('clip-path', 'url(#atlas-school-clip)');
  overlay.append(clipped);
  for (const district of data.districts) {
    const path = document.createElementNS(svgNamespace, 'path');
    path.setAttribute('class', 'district');
    path.setAttribute('d', district.path);
    path.style.setProperty('--district-color', district.color);
    path.setAttribute('tabindex', '0');
    path.setAttribute('role', 'button');
    path.setAttribute('aria-label', district.name);
    path.setAttribute('aria-pressed', 'false');
    clipped.append(path);
    attachPreview(path, district.name);
    path.addEventListener('click', () => select(path, district.name));
    path.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        select(path, district.name);
      }
    });
  }
  mapStage.append(overlay);
}

function schoolAddress(place) {
  if (document.documentElement.hasAttribute('data-stations-embed') && place.code.startsWith('α')) return place.station === 'Р4' ? place.place : '';
  return place.code.startsWith('α') ? place.place : 'каб. ' + place.code;
}

function drawLocation(place, anchor, list, groupName) {
  const {code, name, station, mapLabel, note, story} = place;
  if (!anchor) {
    const row = addText(list, 'li', '');
    const card = stationCardsByPoint[station];
    const control = addText(row, card ? 'a' : 'span', name, 'location');
    if (card) {
      control.href = '../../birchbay-illustrated/#' + card;
      control.target = '_top';
      control.dataset.card = card;
    }
    addText(control, 'small', note || 'Кабинет уточняется');
    return;
  }
  const mark = station || mapLabel;
  const marker = addText(mapStage, 'button', mark, 'pin');
  marker.dataset.code = code;
  const card = stationCardsByPoint[station];
  if (card) marker.dataset.card = card;
  marker.style.setProperty('--x', anchor.x + '%');
  marker.style.setProperty('--y', anchor.y + '%');
  marker.type = 'button';

  const displayName = mark + ' · ' + name;
  const detail = [schoolAddress(place), note].filter(Boolean).join(' · ');
  const fullDetail = [story !== name ? story : '', floorNames[floor], detail].filter(Boolean).join(' · ');
  marker.setAttribute('aria-label', displayName + ' · ' + detail);
  marker.setAttribute('aria-pressed', 'false');

  const row = addText(list, 'li', '');
  const button = addText(row, 'button', '', 'location');
  button.type = 'button';
  if (card) button.dataset.card = card;
  button.setAttribute('aria-pressed', 'false');
  button.setAttribute('aria-label', displayName + ' · ' + fullDetail);
  const label = addText(button, 'span', '', 'location-name');
  addText(label, 'span', mark, 'station-code');
  addText(label, 'strong', name);
  attachPreview(marker, name, fullDetail);
  attachPreview(button, name, fullDetail, marker);
  marker.addEventListener('click', () => select(marker, displayName, fullDetail, button));
  button.addEventListener('click', () => select(marker, displayName, fullDetail, button));
}

function resetListSize() {
  locations.style.removeProperty('zoom');
  locations.style.removeProperty('min-height');
}

function fitList() {
  resetListSize();
  if (floor === 1 && document.documentElement.hasAttribute('data-embedded')) return;
  const height = placesPanel.clientHeight;
  function apply(scale) {
    locations.style.zoom = String(scale);
    locations.style.minHeight = height / scale + 'px';
    return placesPanel.scrollHeight <= height + 1;
  }
  if (apply(1)) return;

  let low = 0.8;
  let high = 1;
  for (let step = 0; step < 7; step++) {
    const scale = (low + high) / 2;
    if (apply(scale)) low = scale;
    else high = scale;
  }
  apply(low);
}

function fitMap() {
  if (!floor) return;
  if (document.documentElement.hasAttribute('data-stations-embed')) return fitEmbeddedStationAtlas();
  const {width, height} = festivalAtlas[floor];
  if (stackedLayout.matches) {
    resetListSize();
    mapStage.style.setProperty('--map-max-width', '100%');
    if (previewTarget) positionPreview(previewTarget);
    return;
  }
  if (desktopFit.matches) {
    fitList();
    mapStage.style.setProperty('--map-max-width', mapFrame.clientHeight * width / height + 'px');
  } else {
    resetListSize();
    const layoutStyle = getComputedStyle(atlasLayout);
    const listSpace = stackedLayout.matches ? placesPanel.offsetHeight + parseFloat(layoutStyle.rowGap) : 0;
    const available = atlasLayout.clientHeight - listSpace - parseFloat(layoutStyle.paddingBottom);
    mapStage.style.setProperty('--map-max-width', Math.max(0, available) * width / height + 'px');
  }
  if (previewTarget) positionPreview(previewTarget);
}

function scheduleFit() {
  if (fitRequest) return;
  fitRequest = requestAnimationFrame(() => {
    fitRequest = 0;
    fitMap();
  });
}

function showFloor(number) {
  if (number === floor) return;
  const data = festivalAtlas[number];
  floor = number;
  if (window.parent !== window) {
    const targetOrigin = location.protocol === 'file:' ? '*' : location.origin;
    window.parent.postMessage({type:'numervil-floor', floor}, targetOrigin);
  }
  atlasLayout.dataset.activeFloor = number;
  for (const link of floorLinks) {
    if (Number(link.dataset.floor) === floor) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  dismissPreview();
  mapStage.replaceChildren();
  locations.replaceChildren();

  const map = document.createElement('img');
  map.src = 'floor-' + number + '.svg' + assetVersion;
  map.width = data.width;
  map.height = data.height;
  map.alt = 'План школы, ' + floorNames[number];
  mapStage.append(map);
  drawDistricts(data);

  for (const group of data.groups) {
    const section = addText(locations, 'section', '', 'location-group');
    if (group.secondary) {
      section.classList.add('atlas-landmarks');
      section.setAttribute('aria-label', group.name);
    } else {
      const heading = addText(section, 'h3', group.name);
      const district = data.districts.find(item => item.name === group.name);
      if (district) heading.style.setProperty('--quarter-color', district.color);
    }
    const list = addText(section, 'ul', '');
    for (const place of group.places) drawLocation(place, data.anchors[place.code], list, group.name);
  }
  mapStage.append(preview);
  scheduleFit();
}

function floorFromUrl() {
  const hall = location.hash === '#floor-3/aktovyj-zal';
  const match = /^#floor-([123])$/.exec(location.hash);
  dismissPreview();
  showFloor(hall ? 3 : match ? Number(match[1]) : 1);
  if (hall) mapStage.querySelector('.pin[data-code="α10"]')?.click();
}
document.addEventListener('pointerdown', event => {
  if (!event.target.closest('.pin, .district, .location')) dismissPreview();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') dismissPreview();
});

const resize = new ResizeObserver(scheduleFit);
for (const element of [atlasLayout, mapFrame, placesPanel]) resize.observe(element);
window.addEventListener('resize', scheduleFit);
document.fonts.ready.then(scheduleFit);
window.addEventListener('hashchange', floorFromUrl);
floorFromUrl();

const compactStationAtlas = matchMedia('(max-width:740px) and (pointer:coarse)');
const atlasParentOrigin = location.protocol === 'file:' ? 'null' : location.origin;
const atlasPostOrigin = location.protocol === 'file:' ? '*' : location.origin;

function fitEmbeddedStationAtlas() {
  const {width, height} = festivalAtlas[floor];
  if (compactStationAtlas.matches) {
    mapStage.style.setProperty('--map-max-width', '100%');
    const page = document.querySelector('main.page');
    const fullHeight = Math.ceil(page.getBoundingClientRect().height);
    if (fullHeight > 0) window.parent.postMessage({type:'numervil-atlas-height', height:fullHeight}, atlasPostOrigin);
  } else {
    const available = atlasLayout.querySelector('.plan-pane').clientHeight;
    if (available > 0) mapStage.style.setProperty('--map-max-width', available * width / height + 'px');
  }
  if (previewTarget) positionPreview(previewTarget);
}

if (document.documentElement.hasAttribute('data-stations-embed')) {
  const menu = document.querySelector('#station-catalog');
  const menuToggle = document.querySelector('.atlas-catalog-toggle');
  const sizeObserver = new ResizeObserver(scheduleFit);
  sizeObserver.observe(document.querySelector('main.page'));
  sizeObserver.observe(locations);

  window.addEventListener('message', event => {
    if (event.source !== window.parent || event.origin !== atlasParentOrigin) return;
    const data = event.data;
    if (data?.type === 'numervil-viewport' && Number.isFinite(data.width) && Number.isFinite(data.height)) {
      document.documentElement.style.setProperty('--screen-vw', data.width / 100 + 'px');
      document.documentElement.style.setProperty('--screen-vh', data.height / 100 + 'px');
      return;
    }
    if (data?.type !== 'numervil-select') return;
    if ([1, 2, 3].includes(data.floor)) showFloor(data.floor);
    const district = [...mapStage.querySelectorAll('.district')].find(item => item.getAttribute('aria-label') === data.district);
    const pin = [...mapStage.querySelectorAll('.pin')].find(item => item.textContent === data.point);
    const selected = pin || district;
    if (selected) {
      if (selected.getAttribute('aria-pressed') !== 'true') select(selected, selected.getAttribute('aria-label'));
      if (selected === district) hidePreview(district);
    } else {
      dismissPreview();
    }
  });

  function send(message) {
    window.parent.postMessage(message, atlasPostOrigin);
  }

  function chooseDistrict(district) {
    send({type:'numervil-choose-district', floor, district:district.getAttribute('aria-label')});
  }

  mapStage.addEventListener('keydown', event => {
    const district = event.target.closest('.district');
    if (district && (event.key === 'Enter' || event.key === ' ')) chooseDistrict(district);
  });

  window.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const floorLink = event.target.closest('.floors a[data-floor]');
    if (floorLink) {
      event.preventDefault();
      const next = Number(floorLink.dataset.floor);
      showFloor(next);
      send({type:'numervil-choose-floor', floor:next});
      return;
    }
    const district = event.target.closest('.district');
    if (district) {
      chooseDistrict(district);
      return;
    }
    const menuLink = event.target.closest('#station-catalog a[data-card]');
    const pin = event.target.closest('.pin');
    const room = event.target.closest('.location');
    const code = pin?.textContent || room?.querySelector('.station-code')?.textContent;
    const unplacedLink = room?.matches('a[data-card]') ? room : null;
    const card = menuLink?.dataset.card || room?.dataset.card || pin?.dataset.card;
    if (unplacedLink) event.preventDefault();
    if (menuLink) {
      event.preventDefault();
      menu.hidePopover();
      menuToggle.focus({preventScroll:true});
    }
    if (card) {
      dismissPreview();
      send({type:'numervil-open-station', id:card});
    } else if (code) {
      const place = festivalAtlas[floor].groups.flatMap(group => group.places)
        .find(item => (item.station || item.mapLabel) === code);
      if (place) {
        hidePreview(previewTarget);
        send({
          type:'numervil-open-place',
          name: place.name,
          story: place.story !== place.name ? place.story : '',
          address: [floorNames[floor], schoolAddress(place)].filter(Boolean).join(' · '),
          note: place.note,
        });
      }
    }
  });
  scheduleFit();
  window.parent.postMessage({type:'numervil-atlas-ready'}, atlasPostOrigin);
}

if (window.parent === window) {
  document.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.defaultPrevented) return;
    const pin = event.target.closest('.pin');
    const room = event.target.closest('button.location');
    const card = pin?.dataset.card || room?.dataset.card;
    if (card) location.assign('../../birchbay-illustrated/#' + card);
  });
}
