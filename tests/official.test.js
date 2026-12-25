const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script', 'official', 'official.js'), 'utf8');

function createPage(ajax) {
    let initialize;
    const elements = {};
    const rendered = [];
    const errors = [];
    const $ = value => {
        if (typeof value === 'function') {
            initialize = value;
            return;
        }
        return {
            html(content) { elements[value] = content; },
            text(content) { elements[value] = content; },
            empty() { elements[value] = ''; }
        };
    };
    $.ajax = ajax;

    vm.runInNewContext(source, {
        $,
        JajaConstants: { molkkyCalendarStorage: { events: 'events.json' } },
        getPastEventYears: () => [],
        fetchEventsForYears: async (years, onUpdate) => {
            const events = await ajax({ url: 'events.json', type: 'GET', dataType: 'json' });
            onUpdate(events);
        },
        appendTopPageCommonParts() {},
        appendEvents(events, target, descending = false) {
            rendered.push({ events: Array.from(events), target, descending });
        },
        console: { error(...args) { errors.push(args); } },
        Date,
        Intl,
        localStorage: new Proxy({}, {
            get() { throw new Error('公式大会ページで保存済みフィルタを参照しました'); }
        })
    });
    return { initialize, elements, rendered, errors };
}

test('公式大会を全期間から取得し、本日以降と過去に分ける', async () => {
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(new Date());
    const midnight = new Date(`${today}T00:00:00+09:00`).getTime();
    const date = days => new Date(midnight + days * 86400000).toISOString();
    const events = [
        { eventName: '本日', eventDate: date(0), isOfficial: true, sk: '3' },
        { eventName: '未来', eventDate: date(1), isOfficial: true },
        { eventName: '過去', eventDate: date(-1), isOfficial: true },
        { eventName: '非公式', eventDate: date(0), isOfficial: false },
        { eventName: '日付不明', eventDate: 'invalid', isOfficial: true }
    ];
    let request;
    const page = createPage(options => {
        request = options;
        return Promise.resolve(events);
    });

    await page.initialize();

    assert.equal(request.url, 'events.json');
    assert.deepEqual(page.rendered.map(result => result.target), ['#official-upcoming-events', '#official-past-events']);
    assert.deepEqual(page.rendered[0].events.map(event => event.eventName), ['本日', '未来']);
    assert.deepEqual(page.rendered[1].events.map(event => event.eventName), ['過去']);
    assert.equal(page.rendered[0].descending, false);
    assert.equal(page.rendered[1].descending, true);
    assert.match(page.elements['#official-events-status'], /開催日を確認できない公式大会が1件/);
    assert.equal(page.errors.length, 1);
});

test('公式大会がない場合は両方のブロックに表示する', async () => {
    const page = createPage(() => Promise.resolve([]));

    await page.initialize();

    assert.equal(page.elements['#official-events-status'], '');
    assert.equal(page.elements['#official-upcoming-events'], '該当する大会はありません。');
    assert.equal(page.elements['#official-past-events'], '該当する大会はありません。');
    assert.equal(page.rendered.length, 0);
});

test('取得に失敗した場合はエラーを表示する', async () => {
    const page = createPage(() => Promise.reject(new Error('network error')));

    await page.initialize();

    assert.match(page.elements['#official-events-status'], /公式大会の情報を取得できませんでした/);
    assert.equal(page.errors.length, 1);
    assert.equal(page.rendered.length, 0);
});
