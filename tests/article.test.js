const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script', 'article', 'article.js'), 'utf8');

function renderEvent(event) {
    let html = '';
    const $ = value => {
        if (typeof value === 'function') {
            return;
        }
        if (value === '<span>') {
            return {
                text(text) {
                    return { html: () => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') };
                }
            };
        }
        return {
            append(content) { html += content; },
            on() {}
        };
    };
    const context = {
        $,
        document: {},
        getRelativePathToSiteRoot: () => '../',
        createGoogleCalendarLink: () => '#',
        createAutoCreatedEventIcon: () => ''
    };
    vm.runInNewContext(source, context);
    context.appendEventDetail({
        eventDate: '2026-12-01T00:00:00+09:00',
        eventName: '大会',
        category: '大会',
        seriesName: '既存シリーズ',
        ...event
    });
    return html;
}

test('サーキットをシリーズの代わりに表示し、詳細リンクを項目一覧にも表示する', () => {
    const html = renderEvent({ circuitId: 'CIR/1 &', circuitName: 'サーキット <例>' });
    const href = '../circuit/race/?cirid=CIR%2F1%20%26';

    assert.equal(html.split(href).length - 1, 2);
    assert.equal(html.split('サーキット &lt;例&gt;').length - 1, 2);
    assert.match(html, /la-flag-checkered/);
    assert.match(html, />サーキット<\/span>/);
    assert.doesNotMatch(html, /既存シリーズ|la-scroll/);
});

test('サーキット名がない場合はIDを明示してリンクする', () => {
    const html = renderEvent({ circuitId: 'CIR0001' });

    assert.equal(html.split('サーキット名未設定（ID: CIR0001）').length - 1, 2);
    assert.doesNotMatch(html, /既存シリーズ|la-scroll/);
});

test('サーキットIDがない場合は従来のシリーズを表示する', () => {
    const html = renderEvent({ circuitName: 'サーキット名' });

    assert.equal(html.split('既存シリーズ').length - 1, 2);
    assert.match(html, /la-scroll/);
    assert.doesNotMatch(html, /circuit\/race|la-flag-checkered/);
});
