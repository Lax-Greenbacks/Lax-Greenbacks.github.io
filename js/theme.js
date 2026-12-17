// Light / dark mode for every page. Loaded in <head> (before the page paints, so there's no flash),
// it sets <html data-theme="light|dark"> and adds the toggle button to the end of the top bar.
// The reader's pick is remembered in localStorage; until they pick, the page follows the device setting.
// Pages that draw their own colours can listen for the "themechange" event on document.
(function () {
    'use strict';
    var KEY = 'theme';
    var root = document.documentElement;
    var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    var NAV = { light: '#161a21', dark: '#0a0d11' };

    function saved() {
        try { var t = localStorage.getItem(KEY); return t === 'dark' || t === 'light' ? t : null; } catch (e) { return null; }
    }
    function current() { return saved() || (mq && mq.matches ? 'dark' : 'light'); }

    function apply(theme) {
        root.setAttribute('data-theme', theme);
        var meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', NAV[theme]);
        var button = document.querySelector('.theme-toggle');
        if (button) {
            button.setAttribute('aria-pressed', String(theme === 'dark'));
            button.title = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
        }
        document.dispatchEvent(new CustomEvent('themechange', { detail: theme }));
    }

    apply(current());
    if (mq) {
        var follow = function () { if (!saved()) apply(current()); };
        if (mq.addEventListener) mq.addEventListener('change', follow); else if (mq.addListener) mq.addListener(follow);
    }
    // Another tab changed it: match.
    window.addEventListener('storage', function (e) { if (e.key === KEY) apply(current()); });

    var ICONS =
        '<svg class="moon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>' +
        '<svg class="sun" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">' +
        '<circle cx="12" cy="12" r="4.2" fill="currentColor" stroke="none"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></g></svg>';

    function addButton() {
        var list = document.querySelector('.site-nav ul');
        if (!list || document.querySelector('.theme-toggle')) return;
        var li = document.createElement('li');
        li.className = 'theme-item';
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'theme-toggle';
        button.setAttribute('aria-label', 'Dark mode');
        button.innerHTML = ICONS;
        button.addEventListener('click', function () {
            var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
            try { localStorage.setItem(KEY, next); } catch (e) { /* private mode: still switches for this page */ }
            apply(next);
        });
        li.appendChild(button);
        list.appendChild(li);
        apply(current());
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addButton); else addButton();
})();
