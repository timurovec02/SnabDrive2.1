// Редактирование прямо в <td contenteditable>: без вложенного input/textarea.
// Blazor получает текст через read(), а клавиши Enter/Escape обрабатываются здесь,
// чтобы Enter не добавлял лишнюю строку до сохранения.
(function () {
    'use strict';

    function directCell(target) {
        if (!target || typeof target.closest !== 'function') {
            return null;
        }
        return target.closest('td[data-direct-edit="true"]');
    }

    function isDirect(element) {
        return element && element.getAttribute('data-direct-edit') === 'true';
    }

    function focus(id) {
        var element = document.getElementById(id);
        if (!isDirect(element)) {
            return;
        }

        element.focus();
        var selection = window.getSelection();
        if (!selection) {
            return;
        }

        // После двойного клика ставим курсор в конец, не выделяя весь текст.
        var range = document.createRange();
        range.selectNodeContents(element);
        range.collapse(false);
        selection.removeAllRanges();
        selection.addRange(range);
    }

    function read(id) {
        var element = document.getElementById(id);
        if (!isDirect(element)) {
            return null;
        }

        // innerText даёт plain text даже если браузер вставил разметку при правке.
        return element.innerText
            .replace(/\u00a0/g, ' ')
            .replace(/\r\n/g, '\n');
    }

    function consumeCancel(id) {
        var element = document.getElementById(id);
        if (!element) {
            return false;
        }

        var cancelled = element.getAttribute('data-cancel-edit') === 'true';
        element.removeAttribute('data-cancel-edit');
        return cancelled;
    }

    function keydown(event) {
        var element = directCell(event.target);
        if (!element) {
            return;
        }

        if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            element.blur();
        } else if (event.key === 'Escape') {
            event.preventDefault();
            element.setAttribute('data-cancel-edit', 'true');
            element.blur();
        }
        // Shift+Enter оставляем для многострочных заметок.
    }

    function paste(event) {
        var element = directCell(event.target);
        if (!element || !event.clipboardData) {
            return;
        }

        // Не даём вставить HTML, скрипты или форматирование из чужого документа.
        event.preventDefault();
        var text = event.clipboardData.getData('text/plain');
        if (!text) {
            return;
        }

        var inserted = typeof document.execCommand === 'function'
            && document.execCommand('insertText', false, text);
        if (!inserted) {
            var selection = window.getSelection();
            if (selection && selection.rangeCount > 0) {
                var range = selection.getRangeAt(0);
                range.deleteContents();
                var node = document.createTextNode(text);
                range.insertNode(node);
                range.setStartAfter(node);
                range.collapse(true);
                selection.removeAllRanges();
                selection.addRange(range);
            }
        }
    }

    // Пока ячейка редактируется, клик не должен выбирать строку и перерисовывать таблицу.
    // capture нужен, потому что Blazor тоже слушает события на document.
    function absorbClick(event) {
        if (directCell(event.target)) {
            event.stopPropagation();
        }
    }

    document.addEventListener('keydown', keydown);
    document.addEventListener('paste', paste);
    document.addEventListener('click', absorbClick, true);
    document.addEventListener('dblclick', absorbClick, true);

    window.SnabDriveDirectEdit = {
        focus: focus,
        read: read,
        consumeCancel: consumeCancel
    };
})();
