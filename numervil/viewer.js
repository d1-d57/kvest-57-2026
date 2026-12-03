"use strict";

const collection = window.numervilGallery ?? [];
const rail = document.querySelector("#rail");
const canvas = document.querySelector("#canvas");
const image = document.querySelector("#image");
const status = document.querySelector("#status");
const controls = {
  minus: document.querySelector("#minus"),
  plus: document.querySelector("#plus"),
  fit: document.querySelector("#fit"),
};
const thumbs = [];
const current = { index: 0, scale: 1, x: 0, y: 0, width: 0, height: 0 };
const maxScale = 5;
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

function paint() {
  const maxX = Math.max(0, (current.width * current.scale - canvas.clientWidth) / 2);
  const maxY = Math.max(0, (current.height * current.scale - canvas.clientHeight) / 2);
  current.x = clamp(current.x, -maxX, maxX);
  current.y = clamp(current.y, -maxY, maxY);
  image.style.transform = "translate(" + current.x + "px," + current.y + "px) scale(" + current.scale + ")";
  canvas.toggleAttribute("data-zoomed", current.scale > 1);
  controls.minus.disabled = current.scale === 1;
  controls.fit.disabled = current.scale === 1;
  controls.plus.disabled = current.scale === maxScale;
}

function fitSize() {
  const frame = collection[current.index];
  if (!frame) return;
  const ratio = Math.min(canvas.clientWidth / frame.width, canvas.clientHeight / frame.height);
  current.width = frame.width * ratio;
  current.height = frame.height * ratio;
  image.style.width = current.width + "px";
  image.style.height = current.height + "px";
  paint();
}

function resetZoom() {
  Object.assign(current, {scale: 1, x: 0, y: 0});
  paint();
}

function show(next) {
  if (!collection.length) return;
  current.index = (next + collection.length) % collection.length;
  const frame = collection[current.index];
  resetZoom();
  image.src = frame.image;
  image.alt = frame.title;
  fitSize();
  thumbs.forEach((thumb, i) => thumb.setAttribute("aria-current", i === current.index ? "true" : "false"));
  thumbs[current.index].scrollIntoView({block: "nearest", inline: "nearest"});
  status.textContent = frame.title + ", " + (current.index + 1) + " из " + collection.length;
  const adjacent = collection[(current.index + 1) % collection.length];
  if (adjacent && adjacent !== frame && matchMedia("(min-width: 661px)").matches && !navigator.connection?.saveData) {
    new Image().src = adjacent.image;
  }
}

function zoomTo(scale, clientX, clientY) {
  const b = canvas.getBoundingClientRect();
  const x = clientX === undefined ? 0 : clientX - (b.left + b.width / 2);
  const y = clientY === undefined ? 0 : clientY - (b.top + b.height / 2);
  const next = clamp(scale, 1, maxScale);
  const change = next / current.scale;
  current.x = x - (x - current.x) * change;
  current.y = y - (y - current.y) * change;
  current.scale = next;
  paint();
}

collection.forEach((frame, i) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "thumb";
  button.setAttribute("aria-label", frame.title);
  const preview = new Image();
  preview.src = frame.thumb;
  preview.alt = "";
  preview.loading = "lazy";
  button.append(preview);
  button.addEventListener("click", () => show(i));
  rail.append(button);
  thumbs.push(button);
});

document.querySelector(".previous").addEventListener("click", () => show(current.index - 1));
document.querySelector(".next").addEventListener("click", () => show(current.index + 1));
controls.minus.addEventListener("click", () => zoomTo(current.scale / 1.4));
controls.plus.addEventListener("click", () => zoomTo(current.scale * 1.4));
controls.fit.addEventListener("click", resetZoom);
window.addEventListener("resize", fitSize);
window.addEventListener("keydown", (event) => {
  if (event.altKey || event.metaKey || event.ctrlKey) return;
  const actions = {
    ArrowLeft: () => show(current.index - 1),
    ArrowRight: () => show(current.index + 1),
    Home: () => show(0),
    End: () => show(collection.length - 1),
    "+": () => zoomTo(current.scale * 1.4),
    "=": () => zoomTo(current.scale * 1.4),
    "-": () => zoomTo(current.scale / 1.4),
    "0": resetZoom,
    Escape: resetZoom,
  };
  if (actions[event.key]) {
    event.preventDefault();
    actions[event.key]();
  }
});

let horizontalWheel = 0;
let lastWheelTurn = 0;
canvas.addEventListener("wheel", (event) => {
  event.preventDefault();
  if (!event.ctrlKey && Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
    if (current.scale > 1) {
      current.x -= event.deltaX;
      current.y -= event.deltaY;
      paint();
    } else {
      horizontalWheel += event.deltaX;
      if (Math.abs(horizontalWheel) > 65 && performance.now() - lastWheelTurn > 360) {
        show(current.index + Math.sign(horizontalWheel));
        horizontalWheel = 0;
        lastWheelTurn = performance.now();
      }
    }
    return;
  }
  horizontalWheel = 0;
  const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
  zoomTo(current.scale * Math.exp(-delta * .0025), event.clientX, event.clientY);
}, {passive: false});

const pointers = new Map();
let swipeStart = null;
let previousPinch = null;
let lastTap = null;

function midpoint() {
  const [a, b] = pointers.values();
  return {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y)};
}
function point(e) { return {x: e.clientX, y: e.clientY}; }

canvas.addEventListener("pointerdown", (e) => {
  if (e.pointerType === "mouse" && e.button !== 0) return;
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, point(e));
  if (pointers.size === 1) swipeStart = {...point(e), time: performance.now(), fit: current.scale === 1};
  if (pointers.size === 2) {
    previousPinch = midpoint();
    swipeStart = null;
  }
});

canvas.addEventListener("pointermove", (e) => {
  const previous = pointers.get(e.pointerId);
  if (!previous) return;
  pointers.set(e.pointerId, point(e));
  if (pointers.size === 2 && previousPinch) {
    const next = midpoint();
    current.x += next.x - previousPinch.x;
    current.y += next.y - previousPinch.y;
    zoomTo(current.scale * next.d / Math.max(1, previousPinch.d), next.x, next.y);
    previousPinch = next;
  } else if (pointers.size === 1 && current.scale > 1) {
    current.x += e.clientX - previous.x;
    current.y += e.clientY - previous.y;
    paint();
  }
});

function endPointer(e) {
  if (!pointers.has(e.pointerId)) return;
  pointers.delete(e.pointerId);
  previousPinch = pointers.size === 2 ? midpoint() : null;
  if (pointers.size || !swipeStart) return;
  const start = swipeStart;
  swipeStart = null;
  if (e.type !== "pointerup") return;
  const dx = e.clientX - start.x;
  const dy = e.clientY - start.y;
  if (start.fit && current.scale === 1 && Math.abs(dx) > 45 && Math.abs(dx) > 1.3 * Math.abs(dy)) {
    show(current.index - Math.sign(dx));
  } else if (e.pointerType === "touch" && Math.hypot(dx, dy) < 14 && performance.now() - start.time < 300) {
    if (lastTap && start.time - lastTap.time < 330 && Math.hypot(start.x - lastTap.x, start.y - lastTap.y) < 40) {
      zoomTo(current.scale > 1 ? 1 : 2.4, e.clientX, e.clientY);
      lastTap = null;
    } else {
      lastTap = start;
    }
  }
}

canvas.addEventListener("pointerup", endPointer);
canvas.addEventListener("pointercancel", endPointer);
canvas.addEventListener("dblclick", (e) => {
  if (e.sourceCapabilities?.firesTouchEvents) return;
  zoomTo(current.scale > 1 ? 1 : 2.4, e.clientX, e.clientY);
});

show(0);
