# matigra-57-26-27

Public page of the New Year math quest game. The page is not edited here: the kitchen builds it.
Source: private repo `matigra-57-26-27-kuhnya`; page at https://d1-d57.github.io/matigra-57-26-27/

## Нумервиль

Две подачи одного сайта: `birchbay/` и `birchbay-illustrated/`.
Общее правило квеста, названия кварталов, описания и примеры берутся из
`birchbay/volunteers/index.html`. Остальные тексты живут в
`_tools/birchbay-editorial.html`, общий шаблон — в `birchbay/index.html`.

После правки анкеты или других исходников запустите
`python3 _tools/sync_birchbay.py`. Команда обновляет стандартную,
иллюстрированную и скачиваемую версии. Проверка
`python3 _tools/sync_birchbay.py --check` выявляет сборки, отставшие от источников.

Вкладка «Карта» в обеих версиях открывает один атлас из `birchbay/atlas/`.
Подробный список, школьные адреса и контуры собираются в кухне из источников
арки фестиваля.
