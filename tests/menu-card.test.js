const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function renderMenu(pageScript, pathname, setup) {
    const rendered = {};
    const context = {
        $(selector) {
            if (typeof selector === 'function') return;
            return { html(content) { rendered[selector] = content; } };
        },
        location: { href: `https://jajapatatas.com${pathname}`, origin: 'https://jajapatatas.com' },
        window: {},
        JajaConstants: { pointSeasonList: [] },
        URL
    };
    for (const file of ['script.js', pageScript]) {
        const source = fs.readFileSync(path.join(__dirname, '..', 'script', file), 'utf8');
        vm.runInNewContext(source, context);
    }
    context[setup]();
    return rendered;
}

for (const [pageScript, pathname, setup, selector, image, count] of [
    ['top.js', '/', 'setupTopMenuCards', '#top-menu', './asset/menu/tulos.png', 7],
    [path.join('points', 'points.js'), '/points/', 'setupPointsMenuCards', '#points-menu', '../asset/menu/tulos.png', 5]
]) {
    test(`${pathname} のメニューに画像ジェネレーターを追加する`, () => {
        const html = renderMenu(pageScript, pathname, setup)[selector];
        assert.equal((html.match(/class="column is-half"/g) || []).length, count);
        assert.equal((html.match(/class="image is-3by1 jaja-menu-image"/g) || []).length, count);
        assert.ok(html.includes(`href="https://tulos.jajapatatas.com/" target="_blank" rel="noopener noreferrer"`));
        assert.ok(html.includes(`src="${image}"`));
        assert.match(html, /card-content[^"]*jaja-menu-tulos/);
        assert.match(html, /title is-size-6 has-text-light">画像ジェネレーター/);
    });
}
