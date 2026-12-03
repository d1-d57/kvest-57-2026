"use strict";

const collection = window.numervilGallery ?? [];
const rail = document.querySelector("#rail");
const canvas = document.querySelector("#canvas");
let image = document.querySelector("#image");
const message = document.querySelector("#message");
const status = document.querySelector("#status");
const controls = {
  minus: document.querySelector("#minus"),
  plus: document.querySelector("#plus"),
  fit: document.querySelector("#fit"),
};
const thumbs = [];
const current = { index: -1, scale: 1, x: 0, y: 0, width: 0, height: 0 };
let selection = 0;
let version = 0;
let fullSize = false;
let fullRequested = false;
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
  controls.plus.disabled = current.index < 0 || current.scale === maxScale;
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

function decodeImage(url, title, priority) {
  const next = new Image();
  next.id = "image";
  next.alt = title;
  next.draggable = false;
  next.fetchPriority = priority;
  next.src = url;
  return next.decode().then(() => next);
}

function setMessage(text = "") {
  message.textContent = text;
  message.hidden = !text;
}

function installImage(next) {
  image.replaceWith(next);
  image = next;
  fitSize();
}

async function show(next) {
  if (!collection.length) return;
  selection = ((next % collection.length) + collection.length) % collection.length;
  const index = selection;
  const frame = collection[index];
  const request = ++version;
  thumbs.forEach((thumb, i) => thumb.setAttribute("aria-current", i === index ? "true" : "false"));
  thumbs[index].scrollIntoView({block: "nearest", inline: "nearest"});
  canvas.setAttribute("aria-busy", "true");
  setMessage("Загружаем рисунок…");

  let nextImage;
  let usingFullSize = !frame.screen;
  try {
    try {
      nextImage = await decodeImage(frame.screen || frame.image, frame.title, "high");
    } catch (error) {
      if (!frame.screen || request !== version) throw error;
      nextImage = await decodeImage(frame.image, frame.title, "high");
      usingFullSize = true;
    }
  } catch {
    if (request === version) {
      canvas.removeAttribute("aria-busy");
      status.textContent = "Не удалось загрузить: " + frame.title;
      setMessage("Рисунок не загрузился. Нажмите на миниатюру ещё раз.");
    }
    return;
  }

  if (request !== version) return;
  Object.assign(current, {index, scale: 1, x: 0, y: 0});
  fullSize = usingFullSize;
  fullRequested = false;
  // Change the decoded image and its geometry in the same rendering turn.
  installImage(nextImage);
  canvas.removeAttribute("aria-busy");
  setMessage();
  status.textContent = frame.title + ", " + (index + 1) + " из " + collection.length;
}

async function upgradeImage() {
  if (current.index < 0 || current.index !== selection || fullSize || fullRequested) return;
  const request = version;
  const frame = collection[current.index];
  fullRequested = true;
  try {
    const original = await decodeImage(frame.image, frame.title, "auto");
    if (request !== version) return;
    fullSize = true;
    installImage(original);
  } catch {
    // The preview stays usable when the original cannot be loaded.
    if (request === version) fullRequested = false;
  }
}

function zoomTo(scale, clientX, clientY) {
  if (current.index < 0) return;
  const b = canvas.getBoundingClientRect();
  const x = clientX === undefined ? 0 : clientX - (b.left + b.width / 2);
  const y = clientY === undefined ? 0 : clientY - (b.top + b.height / 2);
  const next = clamp(scale, 1, maxScale);
  const change = next / current.scale;
  current.x = x - (x - current.x) * change;
  current.y = y - (y - current.y) * change;
  current.scale = next;
  paint();
  if (next > 1) upgradeImage();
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

document.querySelector(".previous").addEventListener("click", () => show(selection - 1));
document.querySelector(".next").addEventListener("click", () => show(selection + 1));
controls.minus.addEventListener("click", () => zoomTo(current.scale / 1.4));
controls.plus.addEventListener("click", () => zoomTo(current.scale * 1.4));
controls.fit.addEventListener("click", resetZoom);
window.addEventListener("resize", fitSize);
window.addEventListener("keydown", (event) => {
  if (event.altKey || event.metaKey || event.ctrlKey) return;
  const actions = {
    ArrowLeft: () => show(selection - 1),
    ArrowRight: () => show(selection + 1),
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
        show(selection + Math.sign(horizontalWheel));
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
    show(selection - Math.sign(dx));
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

paint();
show(0);
