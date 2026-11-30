# matigra-57-26-27

Public page of the New Year math quest game. The page is not edited here: the kitchen builds it.
Source: private repo `matigra-57-26-27-kuhnya`; page at https://d1-d57.github.io/matigra-57-26-27/

## Две версии Бёрчбея

Общие тексты программы редактируются в `_tools/birchbay-editorial.html`. После
правок запустите `python3 _tools/sync_birchbay.py` из корня репозитория. Скрипт
заполняет общие блоки обычной страницы, иллюстрированной страницы и скачиваемого
комплекта. Публикуйте сборки и источник одним коммитом.

Каталог станций копируется в блок `stations` из сборки базы станций кухни.
При изменении названий проверьте также блок `example`, где показан путь команды.
Названия вкладок и иллюстрации относятся к шаблонам. Их можно обновлять в HTML
соответствующей версии за пределами комментариев `editorial`.

`python3 _tools/sync_birchbay.py --check` проверяет, совпадает ли каждая сборка
с общим источником.
