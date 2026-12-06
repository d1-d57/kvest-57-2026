"use strict";

const hongKong = ["2222", "300.", ".102", "3.2."];
const practice = [".0.", ".3.", "..."];
const zeroCells = [[1, 1], [1, 2], [2, 2]];

// Coordinates are row, column, counted from the upper left.
const horizontal = (row, column) => [row, column, row, column + 1];
const vertical = (row, column) => [row, column, row + 1, column];

function cellSides(row, column) {
  return [
    horizontal(row, column), horizontal(row + 1, column),
    vertical(row, column), vertical(row, column + 1),
  ];
}

const leftThree = [horizontal(1, 0), vertical(1, 0), horizontal(2, 0)];
const topTwos = [vertical(0, 1), horizontal(0, 1), horizontal(0, 2), vertical(0, 3)];
const rightTwo = [vertical(2, 4), horizontal(3, 3)];
const lowerCorner = [vertical(3, 0), horizontal(4, 0)];
const joinRight = [horizontal(1, 3), vertical(1, 4)];
const joinLeft = [vertical(2, 1), horizontal(3, 0)];
const joinBottom = [vertical(3, 3), horizontal(4, 1), horizontal(4, 2)];
const zeros = zeroCells.flatMap(([row, column]) => cellSides(row, column));
const deadEnds = [vertical(0, 2), horizontal(2, 3)];
const initialCrosses = [...zeros, ...deadEnds];
// After the first pieces, the occupied points, completed clues and resulting dead ends
// exclude these sides. The last three follow from the two forced turns on the left.
const remainingCrosses = [
  horizontal(0, 0), vertical(0, 0), horizontal(0, 3), vertical(0, 4),
  vertical(2, 0), vertical(3, 4), horizontal(4, 3),
  horizontal(3, 1), vertical(3, 1), vertical(3, 2),
];

const steps = [
  {
    title: "Отмечаем стороны нулей и тупики",
    copy: [
      "Отмечаем пунктиром все четыре стороны каждой клетки с нулём.",
      "В двух выделенных точках остаётся по одному отрезку. Из каждой точки линия должна выйти, поэтому эти два отрезка тоже отмечаем пунктиром.",
    ],
    cells: zeroCells,
    points: [[1, 2], [2, 3]],
    crossed: initialCrosses,
    emphasis: deadEnds,
  },
  {
    title: "Обводим левую тройку",
    copy: ["Справа от тройки стоит ноль. Их общая сторона запрещена, поэтому проводим три другие стороны тройки."],
    cells: [[1, 0]],
    draw: leftThree,
  },
  {
    title: "Проводим линии у верхних двоек",
    copy: [
      "Под обеими двойками стоят нули. Из отмеченной точки нельзя идти влево, вправо и вниз. Линия вверх оборвалась бы. Эту сторону мы уже отметили пунктиром.",
      "У каждой двойки остались верхняя и наружная боковая стороны. Проводим обе.",
    ],
    cells: [[0, 1], [0, 2]],
    points: [[1, 2]],
    crossed: [vertical(0, 2)],
    draw: topTwos,
  },
  {
    title: "Обводим правую двойку",
    copy: [
      "Левая сторона двойки граничит с нулём. Верхняя тоже запрещена: в выделенной точке она дала бы тупик.",
      "Проводим правую и нижнюю стороны.",
    ],
    cells: [[2, 3]],
    points: [[2, 3]],
    crossed: [horizontal(2, 3)],
    draw: rightTwo,
  },
  {
    title: "Начинаем угловую тройку",
    copy: ["Две стороны у края встречаются в углу. Если пропустить обе, у тройки останутся только две стороны. Одна линия оборвалась бы в углу. Проводим обе."],
    cells: [[3, 0]],
    points: [[4, 0]],
    draw: lowerCorner,
  },
  {
    title: "Соединяем справа",
    copy: ["Из верхней точки вниз и влево ведут стороны нуля. Остаётся шаг вправо. У второй точки слева запрет, справа край поля. Продлеваем её линию вверх."],
    points: [[1, 3], [2, 4]],
    draw: joinRight,
  },
  {
    title: "Соединяем слева",
    copy: [
      "От верхней тройки продолжаем вниз вдоль нуля.",
      "От нижней тройки продолжаем вправо. Шаг вверх пришёл бы в точку, где уже сходятся две линии. Два отрезка встречаются у единицы.",
    ],
    cells: [[2, 1]],
    points: [[2, 1], [3, 0]],
    crossed: [vertical(1, 1), vertical(2, 0)],
    draw: joinLeft,
  },
  {
    title: "Замыкаем по нижнему краю",
    copy: [
      "Справа линия спускается вдоль нуля. Слева от угловой тройки остаётся выход вдоль нижнего края.",
      "У единицы уже есть левая сторона, поэтому вычёркиваем её низ. Теперь из отмеченной точки нельзя идти влево, вправо и вверх. Спуск дал бы тупик. Линии соединяются по нижней стороне двойки.",
    ],
    cells: [[2, 1], [3, 2]],
    points: [[3, 2]],
    crossed: [horizontal(3, 1), vertical(3, 2), vertical(3, 1)],
    draw: joinBottom,
  },
  {
    title: "Проверяем маршрут",
    copy: [
      "Сверяем числа. Выбираем любую точку на линии и обходим петлю. За один круг проходим по всем отрезкам и возвращаемся в ту же точку.",
    ],
    finish: true,
  },
];

const firstPieces = [...leftThree, ...topTwos, ...rightTwo, ...lowerCorner];
const route = [...firstPieces, ...joinRight, ...joinLeft, ...joinBottom];
const practiceRoute = [
  horizontal(1, 0), horizontal(1, 2), horizontal(2, 1),
  horizontal(3, 0), horizontal(3, 1), horizontal(3, 2),
  vertical(1, 0), vertical(1, 1), vertical(1, 2), vertical(1, 3),
  vertical(2, 0), vertical(2, 3),
];

const unit = 44;
const inset = 13;
const gridPosition = index => inset + unit * index;

function sideGraphic([r1, c1, r2, c2], style, gap = 0) {
  const x = gridPosition(c1);
  const y = gridPosition(r1);
  return `<path class="${style}" d="M${x + (r1 === r2 ? gap : 0)} ${y + (c1 === c2 ? gap : 0)} ${r1 === r2 ? "h" : "v"}${unit - 2 * gap}"/>`;
}

function fieldGraphic({
  grid = hongKong, cells = [], points = [], crossed = [], newCrossed = [], draw = [], prior = [],
  connected = false, label,
}) {
  const size = grid.length;
  const extent = gridPosition(size) + inset;
  let markup = `<svg xmlns="http://www.w3.org/2000/svg" class="${connected ? "connected" : "field"}" role="img" aria-label="${label}" viewBox="0 0 ${extent} ${extent}">`;
  for (const [row, column] of cells) {
    markup += `<rect class="highlight" x="${gridPosition(column) + 3}" y="${gridPosition(row) + 3}" width="${unit - 6}" height="${unit - 6}" rx="7"/>`;
  }
  for (let index = 0; index <= size; index++) {
    const position = gridPosition(index);
    markup += `<path class="underlay" d="M${inset} ${position}h${unit * size} M${position} ${inset}v${unit * size}"/>`;
  }
  for (const [row, column] of points) {
    markup += `<circle class="point-focus" cx="${gridPosition(column)}" cy="${gridPosition(row)}" r="6.3"/>`;
  }
  const emphasized = new Set(newCrossed.map(item => item.join(",")));
  const distinctCrosses = new Map([...crossed, ...newCrossed].map(item => [item.join(","), item]));
  for (const [key, item] of distinctCrosses) {
    markup += sideGraphic(item, emphasized.has(key) ? "blocked new-blocked" : "blocked", 6);
  }
  for (const item of prior) markup += sideGraphic(item, "prior");
  for (const item of draw) markup += sideGraphic(item, "current");
  for (let row = 0; row <= size; row++) {
    for (let column = 0; column <= size; column++) {
      const x = gridPosition(column);
      const y = gridPosition(row);
      markup += `<circle class="dot" cx="${x}" cy="${y}" r="2"/>`;
      const clue = grid[row]?.[column];
      if (clue && clue !== ".") {
        markup += `<text class="clue" x="${x + unit / 2}" y="${y + unit / 2}">${clue}</text>`;
      }
    }
  }
  return markup + "</svg>";
}

function showBoard(id, options) {
  document.getElementById(id).innerHTML = fieldGraphic(options);
}

showBoard("start-board", {
  label: "Чистое поле 4 на 4. Строки по порядку. 2 2 2 2. 3 0 0 пусто. Пусто 1 0 2. 3 пусто 2 пусто.",
});
showBoard("zero-board", {
  cells: zeroCells, points: [[1, 2], [2, 3]], crossed: zeros, newCrossed: deadEnds,
  label: "Пунктир по всем сторонам клеток с нулями и по двум отрезкам, которые ведут в тупик.",
});
showBoard("pieces-board", {
  cells: [[1, 0], [0, 1], [0, 2], [2, 3], [3, 0]],
  crossed: initialCrosses, draw: firstPieces,
  label: "Выделены левая тройка, две верхние двойки, правая двойка и нижняя угловая тройка. Сплошные линии показывают три участка петли. Пунктир сохраняет запреты с предыдущего кадра.",
});
showBoard("finish-board", {
  crossed: initialCrosses, newCrossed: remainingCrosses,
  prior: firstPieces, draw: [...joinRight, ...joinLeft, ...joinBottom], connected: true,
  label: "Синим показаны три начальных участка, зелёным — семь новых отрезков. Пунктир отмечает стороны, которые помогают исключить лишние ходы.",
});
showBoard("practice-board", {
  grid: practice, label: "Чистое поле 3 на 3. Ноль в середине верхнего ряда, тройка в центре.",
});
showBoard("practice-solution", {
  grid: practice, draw: practiceRoute, label: "Одна петля с выемкой под нулём. Тройка обведена с трёх сторон.",
});

const panels = ["obzor", "pokaz", "polya"].map(id => document.getElementById(id));
const viewLinks = document.querySelectorAll(".header nav a");
const stepTitle = document.getElementById("step-title");
const stepCopy = document.getElementById("step-copy");
const stepProgress = document.getElementById("step-progress");
const previous = document.getElementById("previous-step");
const next = document.getElementById("next-step");

function showStep(index) {
  const step = steps[index];
  const earlier = steps.slice(0, index);
  const blocked = earlier.flatMap(item => item.crossed ?? []);
  const prior = earlier.flatMap(item => item.draw ?? []);
  showBoard("detail-board", {
    cells: step.cells,
    points: step.points,
    crossed: step.finish ? [] : blocked,
    newCrossed: step.emphasis ?? step.crossed,
    draw: step.finish ? route : step.draw,
    prior: step.finish ? [] : prior,
    label: step.title + ". " + step.copy.join(" "),
  });
  stepTitle.textContent = step.title;
  stepProgress.textContent = `${index + 1} из ${steps.length}`;
  stepCopy.replaceChildren(...step.copy.map(sentence => {
    const paragraph = document.createElement("p");
    paragraph.textContent = sentence;
    return paragraph;
  }));
  previous.hidden = index === 0;
  previous.href = `#pokaz-${index}`;
  next.href = step.finish ? "#polya" : `#pokaz-${index + 2}`;
  next.textContent = step.finish ? "К рабочему полю" : "Дальше";
}

function renderView(moveFocus = false) {
  const hash = window.location.hash;
  const match = /^#pokaz-(\d+)$/.exec(hash);
  const index = match ? Number(match[1]) - 1 : -1;
  const isStep = index >= 0 && index < steps.length;
  const view = isStep ? "pokaz" : hash === "#polya" ? "polya" : "obzor";
  for (const panel of panels) panel.hidden = panel.id !== view;
  if (view !== "polya") document.querySelector(".practice-key").open = false;
  if (view !== "pokaz") document.querySelector(".example").open = false;
  for (const link of viewLinks) {
    const current = isStep ? link.hash === "#pokaz-1" : link.hash === "#polya" && view === "polya";
    if (current) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  if (isStep) showStep(index);
  if (moveFocus) {
    document.getElementById(view).querySelector("h2").focus({preventScroll: true});
    window.scrollTo(0, 0);
  }
}

window.addEventListener("hashchange", () => renderView(true));
renderView();
