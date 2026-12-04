'use strict';

const mapStage = document.getElementById('map-stage');
const districts = document.getElementById('districts');
const locations = document.getElementById('locations');
const selection = document.getElementById('selection');
const floorLinks = [...document.querySelectorAll('[data-floor]')];
const pins = new Map();
const rows = new Map();
const floorNames = {1: 'I этаж', 2: 'II этаж', 3: 'III этаж'};
let floor = 0;
let currentPlaces = new Map();

function addText(parent, tag, value, className = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = value;
  parent.append(node);
  return node;
}

function selectPlace(code, fromList) {
  const place = currentPlaces.get(code);
  if (!place) return;
  for (const [address, button] of pins) {
    button.setAttribute('aria-pressed', String(address === code));
  }
  for (const [address, button] of rows) {
    button.setAttribute('aria-pressed', String(address === code));
  }
  selection.replaceChildren();
  addText(selection, 'strong', code + ' · ' + place.name);
  addText(selection, 'span', place.task + (code.startsWith('α') ? ' · ' + place.place : ''));
  if (fromList && window.matchMedia('(max-width: 790px)').matches) {
    document.querySelector('.intro').scrollIntoView({block: 'start'});
  }
}

function showFloor(number) {
  if (number === floor) return;
  const data = festivalAtlas[number];
  floor = number;
  for (const link of floorLinks) {
    if (Number(link.dataset.floor) === floor) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  currentPlaces = new Map(data.locations.map(place => [place.code, place]));
  pins.clear();
  rows.clear();
  mapStage.replaceChildren();
  locations.replaceChildren();
  districts.replaceChildren();
  selection.replaceChildren();
  addText(selection, 'span', 'Выберите локацию на плане или в списке.');

  const map = document.createElement('img');
  map.src = 'floor-' + number + '.svg';
  map.width = data.width;
  map.height = data.height;
  map.alt = 'План школы, ' + floorNames[number];
  mapStage.style.setProperty('--floor-ratio', data.width / data.height);
  mapStage.append(map);
  mapStage.parentElement.scrollLeft = 0;

  for (const district of data.districts) {
    const row = document.createElement('li');
    const swatch = document.createElement('i');
    swatch.style.setProperty('--zone', district.color);
    swatch.setAttribute('aria-hidden', 'true');
    row.append(swatch, district.name);
    districts.append(row);
  }

  for (const [code, anchor] of Object.entries(data.anchors)) {
    const place = currentPlaces.get(code);
    const marker = addText(mapStage, place ? 'button' : 'span', code, place ? 'pin' : 'unassigned');
    marker.style.setProperty('--x', anchor.x + '%');
    marker.style.setProperty('--y', anchor.y + '%');
    if (!place) continue;
    marker.type = 'button';
    marker.setAttribute('aria-label', code + ' · ' + place.name + '. ' + place.task);
    marker.setAttribute('aria-pressed', 'false');
    marker.title = place.name + ' · ' + place.task;
    pins.set(code, marker);
    marker.addEventListener('click', () => selectPlace(code, false));
    marker.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') selectPlace(code, false);
    });
  }

  for (const place of data.locations) {
    const row = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'location';
    button.setAttribute('aria-pressed', 'false');
    addText(button, 'span', place.code, 'address');
    const details = document.createElement('span');
    addText(details, 'strong', place.name);
    addText(details, 'small', place.task);
    button.append(details);
    row.append(button);
    locations.append(row);
    rows.set(place.code, button);
    button.addEventListener('click', () => selectPlace(place.code, true));
  }
  locations.scrollTop = 0;
}

function floorFromUrl() {
  const match = /^#floor-([123])$/.exec(location.hash);
  showFloor(match ? Number(match[1]) : 1);
}
window.addEventListener('hashchange', floorFromUrl);
floorFromUrl();
