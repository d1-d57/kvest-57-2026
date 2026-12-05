"""Собрать две версии Нумервиля из общего текста и основной страницы."""

import argparse
from hashlib import sha256
from html import escape
from pathlib import Path
import re
from textwrap import dedent


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "_tools" / "birchbay-editorial.html"
MAIN = ROOT / "birchbay" / "index.html"
OFFLINE = ROOT / "birchbay" / "BIRCHBAY.html"
ILLUSTRATED = ROOT / "birchbay-illustrated" / "index.html"
QUESTIONNAIRE = ROOT / "birchbay" / "volunteers" / "index.html"


def edition_link(*, illustrated=False):
    if illustrated:
        target = "../birchbay/"
        label = "Версия без иллюстраций"
        icon = '<path d="M5 8h14M5 12h14M5 16h10"/>'
    else:
        target = "../birchbay-illustrated/"
        label = "Версия с иллюстрациями"
        icon = '<circle cx="8.5" cy="8.5" r="1.25"/><path d="m3.5 17 5-5 3.5 3 3.5-4 5 6"/>'
    return (
        f'<a class="festival-edition" data-edition-switch href="{target}" aria-label="{label}">'
        '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
        'stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'
        f'<rect x="3" y="4" width="18" height="16" rx="2"/>{icon}</svg>'
        f'<span class="edition-tooltip" aria-hidden="true">{label}</span></a>'
    )


ART = "../numervil/posters/art/"
MEDIA = "../birchbay/media/"
GALLERIES = {
    "story": ("Персонажи и виды Нумервиля", [
        ("../numervil/assets/01-screen-12d7550628.webp", (900, 1200), "Дед Мороз на Ниле"),
        (ART + "quay.webp", (1491, 1055), "Причал Нумервиля"),
        ("../numervil/assets/10-screen-e2a75d06dc.webp", (1200, 676), "Тот со списком подарков"),
        (ART + "caravan.webp", (1491, 1055), "Караван-сарай"),
    ]),
    "logistics": ("Кварталы Нумервиля", [
        (ART + "port.webp", (1491, 1055), "Портовый квартал"),
        (ART + "fair.webp", (1491, 1055), "Ярмарка"),
        (ART + "workshops.webp", (1491, 1055), "Мастерские во Дворце"),
    ]),
    "mechanics": ("Игры и занятия на станциях", [
        (MEDIA + "set.webp", (1536, 1024), "Игроки ищут тройку карт в SET"),
        (MEDIA + "most.webp", (1536, 1024), "Дети проверяют, какую нагрузку выдержит мост из линеек"),
        (MEDIA + "zerkalo.webp", (1536, 1024), "Ребята пробуют собрать рисунок с помощью зеркала"),
        (MEDIA + "flagi.webp", (1536, 1024), "Игроки передают знак флажками"),
        (MEDIA + "teatr-teney.webp", (1536, 1024), "Дети собирают силуэт на экране театра теней"),
    ]),
    "example": ("Начало маршрута", [
        (MEDIA + "karta-na-vhode.webp", (1536, 1024), "На регистрации детям показывают карту"),
    ]),
}


def scene_navigation():
    return (
        '<div class="scene-buttons">'
        '<button aria-label="Предыдущая иллюстрация" data-step="-1" type="button">←</button>'
        '<output aria-live="polite"></output>'
        '<button aria-label="Следующая иллюстрация" data-step="1" type="button">→</button></div>'
    )


def gallery(name):
    label, images = GALLERIES[name]
    figures = []
    for index, (source, (width, height), alt) in enumerate(images):
        hidden = " hidden" if index else ""
        alt = escape(alt, quote=True)
        figures.append(
            f'<figure{hidden}><button class="zoom-img" type="button" aria-haspopup="dialog" '
            f'aria-label="Увеличить. {alt}"><img src="{source}" '
            f'alt="{alt}" width="{width}" height="{height}" loading="lazy" decoding="async" '
            f'draggable="false"></button></figure>'
        )
    controls = scene_navigation() if len(images) > 1 else ""
    controls = controls.replace("</output>", f"1 / {len(images)}</output>")
    if name == "example":
        controls += '<p class="scene-caption">На иллюстрации — условная карта города</p>'
    return f'<div class="scene-gallery" role="region" aria-label="{label}">\n' + "\n".join(figures) + controls + "</div>"


LOCAL_URL = re.compile(r'((?:href|src)=")(?![.#/?]|[a-z][a-z0-9+.-]*:)([^"]+)(")', re.I)
BLOCK = re.compile(
    r"(<!-- editorial:(?P<name>[a-z0-9-]+) -->\n)"
    r"(?P<content>.*?)\n(<!-- /editorial:(?P=name) -->)",
    re.DOTALL,
)


QUESTIONNAIRE_SLOT = re.compile(r"<!-- questionnaire:([a-z-]+) -->")
QUESTIONNAIRE_DISTRICT = re.compile(
    r'<div class="format-row" data-district="([a-z-]+)">\s*'
    r'<label>\s*<input\b[^>]*>\s*<span>\s*<strong>([^<]+)</strong>\s*<small>([^<]+)</small>'
    r'\s*</span>\s*</label>\s*<div\b[^>]*\bclass="format-details">\s*\n(.*?)\n\s*</div>',
    re.DOTALL,
)


def questionnaire_copy(stations, questionnaire):
    guide = re.search(r'<div class="station-intro">\s*\n(.*?)\n\s*</div>', questionnaire, re.DOTALL)
    if not guide or not guide[1].strip():
        raise ValueError("В анкете нет общего описания станций.")
    fragments = {"guide": dedent(guide[1]).strip()}
    for key, title, quarter, details in QUESTIONNAIRE_DISTRICT.findall(questionnaire):
        if not details.strip() or f"{key}-details" in fragments:
            raise ValueError(f"В анкете пустое или повторное описание: {key}.")
        fragments.update({
            f"{key}-title": title,
            f"{key}-quarter": quarter,
            f"{key}-details": dedent(details).strip(),
        })

    def fill(match):
        if match[1] not in fragments:
            raise ValueError(f"В анкете нет текста для вставки: {match[1]}.")
        return fragments[match[1]]

    return QUESTIONNAIRE_SLOT.sub(fill, stations)


def editorial_blocks(html):
    blocks = {}
    for match in BLOCK.finditer(html):
        name = match["name"]
        if name in blocks or "<!-- editorial:" in match["content"]:
            raise ValueError(f"Повтор или вложение блока: {name}")
        blocks[name] = match["content"]
    if html.count("<!-- editorial:") != len(blocks) or html.count("<!-- /editorial:") != len(blocks):
        raise ValueError("У редакционного блока нет парного комментария")
    return blocks


def render(html, blocks, *, offline=False):
    slots = editorial_blocks(html)
    if not blocks or slots.keys() != blocks.keys():
        missing = ", ".join(sorted(blocks.keys() - slots.keys()))
        extra = ", ".join(sorted(slots.keys() - blocks.keys()))
        raise ValueError(f"Набор редакционных блоков изменился. Пропущены: {missing}. Лишние: {extra}.")

    def fill(match):
        name = match["name"]
        content = blocks[name]
        if offline:
            content = content.replace(
                'href="#festival-atlas"',
                'href="https://d1-d57.github.io/kvest-57-2026/birchbay/#festival-atlas"',
            )
        return match[1] + content + "\n" + match[4]

    return BLOCK.sub(fill, html)


def illustrated_edition(main):
    if main.count(edition_link()) != 1 or main.count('<html lang="ru">') != 1:
        raise ValueError("В основном шаблоне нужен один переключатель редакций.")
    html = LOCAL_URL.sub(r"\1../birchbay/\2\3", main)
    html = html.replace('<html lang="ru">', '<html lang="ru" data-edition="illustrated">', 1)
    html = html.replace(edition_link(), edition_link(illustrated=True))
    nav_items = (
        ("city", "Сюжет"), ("school", "Город"),
        ("festival-stations", "Локации"),
        ("example", "Пример"), ("festival-atlas", "Карта"),
    )
    nav = '<nav aria-label="Разделы фестиваля" class="festival-nav">\n'
    nav += "\n".join(f'<a href="#{section}">{label}</a>' for section, label in nav_items) + "\n</nav>"
    html, count = re.subn(r'<nav aria-label="Разделы фестиваля" class="festival-nav">.*?</nav>',
                          lambda _: nav, html, count=1, flags=re.DOTALL)
    if count != 1:
        raise ValueError("В основном шаблоне отсутствует навигация фестиваля.")
    html = html.replace('id="school" role="region"', 'id="school-directory" role="region"')
    html = html.replace('<section aria-label="Город"', '<section aria-label="Сюжет"', 1)
    fragments = {
        "story-art": gallery("story"),
        "story-split": '</section>\n'
                       '<section aria-label="Город" class="festival-panel" id="school" hidden>'
                       + gallery("logistics"),
        "mechanics-art": gallery("mechanics"),
        "example-art": gallery("example"),
        "picture": '<dialog id="picture" aria-label="Увеличенная иллюстрация">'
                   '<button class="picture-close" aria-label="Закрыть" type="button" autofocus>×</button>'
                   '<img class="picture-full" alt="">' + scene_navigation() + '</dialog>',
    }
    for name, fragment in fragments.items():
        marker = f"<!-- edition:{name} -->"
        if html.count(marker) != 1:
            raise ValueError(f"В основном шаблоне нужен один маркер {marker}")
        html = html.replace(marker, fragment)
    gallery_version = sha256(ILLUSTRATED.with_name("gallery.js").read_bytes()).hexdigest()[:12]
    html = html.replace('</body>', f'<script defer src="gallery.js?v={gallery_version}"></script>\n</body>', 1)
    return '<!-- Собрано _tools/sync_birchbay.py из основной страницы. -->\n' + html


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="проверить сборки без записи")
    args = parser.parse_args()


    try:
        blocks = editorial_blocks(SOURCE.read_text(encoding="utf-8"))
        blocks["stations"] = questionnaire_copy(blocks["stations"], QUESTIONNAIRE.read_text(encoding="utf-8"))
        main_page = render(MAIN.read_text(encoding="utf-8"), blocks)
        offline_page = render(OFFLINE.read_text(encoding="utf-8"), blocks, offline=True)
        outputs = {MAIN: main_page, OFFLINE: offline_page, ILLUSTRATED: illustrated_edition(main_page)}
    except ValueError as error:
        parser.exit(1, f"{error}\n")
    changed = {
        path: html for path, html in outputs.items()
        if not path.is_file() or path.read_text(encoding="utf-8") != html
    }

    if args.check and changed:
        paths = ", ".join(str(path.relative_to(ROOT)) for path in changed)
        parser.exit(1, f"Соберите устаревшие страницы: {paths}. Запустите python3 _tools/sync_birchbay.py\n")
    for path, html in changed.items():
        path.write_text(html, encoding="utf-8")


if __name__ == "__main__":
    main()
