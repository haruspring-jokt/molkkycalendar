const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script', 'script.js'), 'utf8');

function createPage(events = [], target = 'events') {
    const values = {
        '.filter-calendar-from': '2026-12-01',
        '.filter-calendar-to': '2026-12-31'
    };
    const handlers = {};
    let html = '';
    let updates = 0;
    let scrollTarget;
    const $ = value => {
        if (typeof value === 'function') return;
        if (typeof value === 'object') {
            return {
                data(name) { return value[name]; },
                attr(name) { return value[name]; }
            };
        }
        return {
            length: 1,
            val(next) {
                if (next === undefined) return values[value];
                values[value] = next;
                return this;
            },
            html(next) { html = next; return this; },
            attr(name) {
                if (value === '.jaja-calendar-date-picker-wrapper' && name === 'data-events-target') return target;
            },
            on(event, selector, handler) {
                if (typeof selector === 'string') handlers[selector] = handler;
                return this;
            }
        };
    };
    $.ajax = () => ({
        done(callback) {
            callback(events);
            return { fail() {} };
        }
    });
    const context = {
        $,
        JajaConstants: { molkkyCalendarStorage: { events: 'events.json' } },
        localStorage: { getItem() { return null; } },
        window: {},
        updateEvents: async () => { updates++; }
    };
    vm.runInNewContext(source, context);
    context.window.smoothScroll = id => { scrollTarget = id; };
    return { context, values, handlers, get html() { return html; }, get updates() { return updates; }, get scrollTarget() { return scrollTarget; } };
}

test('月曜始まりのカレンダーで月移動し、日付を選択できる', async () => {
    const page = createPage([
        { eventDate: '2026-12-20T00:00:00+09:00' },
        { eventDate: '2028-02-29T00:00:00+09:00' }
    ]);
    await page.context.fetchNewEvents(false, {
        prefecture: '00', calendarFrom: '2026-12-01', calendarTo: '2026-12-31'
    });
    page.context.initDateFilterCalendar();
    assert.match(page.html, /2026年12月/);
    assert.match(page.html, /<tr><td><\/td>[\s\S]*?<span class="is-block p-1">1<\/span>/);
    assert.equal((page.html.match(/data-calendar-date=/g) || []).length, 1);
    assert.match(page.html, /class="jaja-calendar-day-link is-block p-1" data-calendar-date="2026-12-20"/);
    assert.match(page.html, /href="#events" class="jaja-calendar-day-link/);
    assert.ok(page.html.indexOf('jaja-calendar-month-nav') < page.html.indexOf('<table'));
    assert.ok(page.html.indexOf('jaja-calendar-today') < page.html.indexOf('<table'));
    assert.ok(page.html.indexOf('data-offset="-1"') < page.html.indexOf('2026年12月</p>'));
    assert.ok(page.html.indexOf('2026年12月</p>') < page.html.indexOf('jaja-calendar-today'));
    assert.ok(page.html.indexOf('jaja-calendar-today') < page.html.indexOf('data-offset="1"'));

    page.handlers['.jaja-calendar-month-nav'].call({ offset: 1 });
    assert.match(page.html, /2027年01月/);
    page.handlers['.jaja-calendar-month-nav'].call({ offset: -1 });
    let prevented = false;
    await page.handlers['.jaja-calendar-day-link'].call(
        { 'data-calendar-date': '2026-12-20' },
        { preventDefault() { prevented = true; } }
    );
    assert.equal(prevented, true);
    assert.equal(page.values['.filter-calendar-from'], '2026-12-20');
    assert.equal(page.values['.filter-calendar-to'], '2026-12-20');
    assert.equal(page.updates, 1);
    assert.equal(page.scrollTarget, 'events');
    assert.match(page.html, /data-calendar-date="2026-12-20"[\s\S]*?aria-current="date"/);

    page.context.showDateFilterCalendarMonth('2028-02-29');
    assert.match(page.html, /2028年02月/);
    assert.match(page.html, /data-calendar-date="2028-02-29"/);
    page.handlers['.jaja-calendar-today'].call({});
    const today = new Date();
    assert.match(page.html, new RegExp(`${today.getFullYear()}年${String(today.getMonth() + 1).padStart(2, '0')}月`));
});

test('シンプル表示では対応するイベント一覧へ移動する', async () => {
    const page = createPage([{ eventDate: '2026-12-20T00:00:00+09:00' }], 'simple-events');
    await page.context.fetchNewEvents(false, {
        prefecture: '00', calendarFrom: '2026-12-01', calendarTo: '2026-12-31'
    });
    page.context.initDateFilterCalendar();
    assert.match(page.html, /href="#simple-events" class="jaja-calendar-day-link/);
    await page.handlers['.jaja-calendar-day-link'].call(
        { 'data-calendar-date': '2026-12-20' },
        { preventDefault() {} }
    );
    assert.equal(page.scrollTarget, 'simple-events');
});

test('選択した日本時間の日付とエリアでイベントを絞り込む', async () => {
    const page = createPage([
        { eventName: '前日', eventDate: '2026-12-19T14:59:59Z', prefecture: '東京都' },
        { eventName: '当日開始', eventDate: '2026-12-19T15:00:00Z', prefecture: '東京都' },
        { eventName: '当日終了', eventDate: '2026-12-20T14:59:59Z', prefecture: '東京都' },
        { eventName: '翌日', eventDate: '2026-12-20T15:00:00Z', prefecture: '東京都' },
        { eventName: '別エリア', eventDate: '2026-12-20T00:00:00+09:00', prefecture: '大阪府' },
        { eventName: '不正な日付', eventDate: 'invalid', prefecture: '東京都' }
    ]);
    page.context.isEqualsPrefectureCodeAndName = (code, name) => code === '13' && name === '東京都';
    const result = await page.context.fetchNewEvents(false, {
        prefecture: '13',
        calendarFrom: '2026-12-20',
        calendarTo: '2026-12-20'
    });
    assert.deepEqual(Array.from(result, event => event.eventName), ['当日開始', '当日終了']);
});
