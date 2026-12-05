'use strict';

const assetVersion = new URL(document.currentScript.src).search;
const mapStage = document.getElementById('map-stage');
const preview = document.getElementById('map-preview');
const locations = document.getElementById('locations');
const atlasLayout = document.querySelector('.atlas');
const mapFrame = document.querySelector('.map-frame');
const placesPanel = document.querySelector('.places');
const desktopFit = window.matchMedia('(min-width: 901px)');
const stackedLayout = window.matchMedia('(max-width: 760px)');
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

function attachPreview(target, name) {
  target.addEventListener('pointerenter', event => {
    if (!selectedTarget && event.pointerType === 'mouse') showPreview(target, name, event);
  });
  const hideUnselected = () => {
    if (!selectedTarget) hidePreview(target);
  };
  target.addEventListener('pointerleave', hideUnselected);
  target.addEventListener('focus', () => {
    if (!selectedTarget && target.matches(':focus-visible')) showPreview(target, name);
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
  outline.setAttribute('points', festivalSchool.outline);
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
  return place.code.startsWith('α') ? place.place : 'каб. ' + place.code;
}

function drawLocation(place, anchor, list, groupName) {
  const {code, name, station, mapLabel, note, story} = place;
  const mark = station || mapLabel;
  const marker = addText(mapStage, 'button', mark, 'pin');
  marker.dataset.code = code;
  marker.style.setProperty('--x', anchor.x + '%');
  marker.style.setProperty('--y', anchor.y + '%');
  marker.type = 'button';

  const displayName = mark + ' · ' + name;
  const detail = [schoolAddress(place), note].filter(Boolean).join(' · ');
  const fullDetail = [story !== name ? story : '', detail].filter(Boolean).join(' · ');
  marker.setAttribute('aria-label', displayName + ' · ' + detail);
  marker.setAttribute('aria-pressed', 'false');

  const row = addText(list, 'li', '');
  const button = addText(row, 'button', '', 'location');
  button.type = 'button';
  button.setAttribute('aria-pressed', 'false');
  button.setAttribute('aria-label', displayName + ' · ' + fullDetail);
  button.title = displayName + ' · ' + fullDetail;
  const label = addText(button, 'span', '', 'location-name');
  addText(label, 'span', mark, 'station-code');
  addText(label, 'strong', name);
  if (story !== name) addText(label, 'span', story, 'story-name');
  addText(button, 'small', schoolAddress(place));

  const markerHint = mark + ' · ' + (station ? groupName : name);
  attachPreview(marker, markerHint);
  marker.addEventListener('click', () => select(marker, displayName, fullDetail, button));
  button.addEventListener('click', () => select(marker, displayName, fullDetail, button));
}

function resetListSize() {
  locations.style.removeProperty('zoom');
  locations.style.removeProperty('min-height');
}

function fitList() {
  resetListSize();
  if (floor === 1) return;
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
  const {width, height} = festivalAtlas[floor];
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
    addText(section, 'h3', group.name);
    const list = addText(section, 'ul', '');
    for (const place of group.places) drawLocation(place, data.anchors[place.code], list, group.name);
  }
  mapStage.append(preview);
  scheduleFit();
}

function floorFromUrl() {
  const match = /^#floor-([123])$/.exec(location.hash);
  showFloor(match ? Number(match[1]) : 1);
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
