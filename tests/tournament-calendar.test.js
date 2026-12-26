const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const commonSource = fs.readFileSync(path.join(__dirname, '..', 'script', 'script.js'), 'utf8');
const constantsSource = fs.readFileSync(path.join(__dirname, '..', 'script', 'jaja_constants.js'), 'utf8');
const listSource = fs.readFileSync(path.join(__dirname, '..', 'script', 'points', 'tournament', 'list.js'), 'utf8');

function createPage(data) {
    const values = {
        '.filter-area': '00',
        'input[name="filter-play-type"]:checked': 'all',
        '.filter-yearmonth': '',
        '.filter-series': '',
        '.filter-season': ''
    };
    const handlers = {};
    let html = '';
    let displayed = [];
    let scrollTarget = '';
    const $ = selector => {
        if (typeof selector === 'function') return;
        if (typeof selector === 'object') {
            return { data: name => selector[name], attr: name => selector[name], val: () => selector.value };
        }
        return {
            length: 1,
            val(value) {
                if (value === undefined) return values[selector];
                selector.split(', ').forEach(key => { values[key] = value; });
                return this;
            },
            html(value) { html = value; return this; },
            text() { return this; },
            attr(name) { return name === 'data-events-target' ? 'tounament-list' : undefined; },
            on(event, delegate, handler) {
                handlers[typeof delegate === 'string' ? delegate : `${selector}:${event}`] = handler || delegate;
                return this;
            },
            append() { return this; }
        };
    };
    const context = {
        $, window: {}, console,
        localStorage: { getItem: () => '3' }
    };
    vm.runInNewContext(constantsSource, context);
    vm.runInNewContext(commonSource, context);
    vm.runInNewContext(listSource, context);
    context.window.smoothScroll = target => { scrollTarget = target; };
    context.appendTournamentList = result => { displayed = Array.from(result, item => item.event_name); };
    context.testData = data;
    vm.runInNewContext('tournamentListData = testData', context);
    context.initTournamentListFilter();
    return { context, values, handlers, get html() { return html; }, get displayed() { return displayed; }, get scrollTarget() { return scrollTarget; } };
}

const tournaments = [
    { event_name: '東京A', event_date: '2026-12-19T15:00:00Z', prefecture: '東京', play_category: '個人戦', series_id: 'a', season: '2627' },
    { event_name: '東京B', event_date: '2026-12-20T14:59:59Z', prefecture: '東京', play_category: '個人戦', series_id: 'a', season: '2627' },
    { event_name: '翌日', event_date: '2026-12-20T15:00:00Z', prefecture: '東京', play_category: '個人戦', series_id: 'a', season: '2627' },
    { event_name: '大阪', event_date: '2026-12-20', prefecture: '大阪', play_category: 'チーム戦', series_id: 'b', season: '2526' },
    { event_name: '不正', event_date: 'invalid', prefecture: '東京', play_category: '個人戦', series_id: 'a', season: '2627' }
];

test('他の条件を反映したカレンダーから日本時間の日付を選び、選択を解除できる', async () => {
    const page = createPage(tournaments);
    Object.assign(page.values, {
        '.filter-area': '13',
        'input[name="filter-play-type"]:checked': 'individual',
        '.filter-yearmonth': '2026-12',
        '.filter-series': 'a',
        '.filter-season': '2627'
    });
    vm.runInNewContext('tournamentCalendarMonth = new Date(2026, 11, 1)', page.context);
    await page.context.updateTournamentList();
    assert.match(page.html, /data-calendar-date="2026-12-20"/);
    assert.match(page.html, /data-calendar-date="2026-12-21"/);
    assert.doesNotMatch(page.html, /data-calendar-date="2026-12-19"/);

    await page.handlers['.jaja-calendar-day-link'].call(
        { 'data-calendar-date': '2026-12-20' }, { preventDefault() {} }
    );
    assert.deepEqual(page.displayed, ['東京A', '東京B']);
    assert.equal(page.scrollTarget, 'tounament-list');
    assert.match(page.html, /data-calendar-date="2026-12-20"[\s\S]*?aria-current="date"/);
    assert.match(page.html, /data-calendar-date="2026-12-21"/);

    page.handlers['.jaja-calendar-clear']();
    assert.deepEqual(page.displayed, ['東京A', '東京B', '翌日']);
    assert.match(page.html, /jaja-calendar-clear" disabled/);
});

test('海外のB0で海外大会だけを絞り込み、シーズンも適用する', async () => {
    const page = createPage([
        { event_name: '海外', event_date: '2026-12-20', prefecture: '海外', season: '2627' },
        { event_name: '旧表記', event_date: '2026-12-21', prefecture: 'その他・海外', season: '2526' },
        { event_name: '東京', event_date: '2026-12-22', prefecture: '東京', season: '2627' }
    ]);
    page.values['.filter-area'] = 'B0';
    await page.context.updateTournamentList();
    assert.deepEqual(page.displayed, ['海外', '旧表記']);
    page.values['.filter-season'] = '2627';
    await page.context.updateTournamentList();
    assert.deepEqual(page.displayed, ['海外']);
    assert.equal(vm.runInNewContext("JajaConstants.prefectureList.B0", page.context), '海外');
    assert.equal(page.context.isEqualsPrefectureCodeAndName('A2', '東京'), true);
    assert.equal(page.context.isEqualsPrefectureCodeAndName('13', '東京'), true);
    assert.equal(page.context.isEqualsPrefectureCodeAndName('B0', '東京'), false);
});

test('月移動と今日、および日本時間の月・シーズン境界', async () => {
    const page = createPage(tournaments);
    vm.runInNewContext('tournamentCalendarMonth = new Date(2026, 11, 1)', page.context);
    page.handlers['.jaja-calendar-month-nav'].call({ offset: 1 });
    assert.match(page.html, /2027年01月/);
    page.handlers['.jaja-calendar-today'].call({});
    const [year, month] = page.context.getTournamentDateInJapan(new Date().toISOString()).split('-');
    assert.match(page.html, new RegExp(`${year}年${month}月`));

    assert.equal(page.context.getYearMonth('2026-11-30T15:00:00Z'), '2026-12');
    assert.equal(page.context.getYearMonth('2026-12-01T00:00:00'), '2026-12');
    assert.equal(page.context.getCurrentSeason(new Date('2026-08-31T15:00:00Z')), '2627');
});

test('大会取得に失敗した場合、操作後もカレンダーにエラーを表示する', async () => {
    const page = createPage([]);
    page.context.console = { error() {} };
    page.context.fetchTournaments = async () => { throw new Error('network error'); };
    await page.context.fetchTournamentList();
    await page.context.updateTournamentList();
    assert.match(page.html, /大会情報を取得できませんでした/);
    page.handlers['.jaja-calendar-month-nav'].call({ offset: 1 });
    assert.match(page.html, /大会情報を取得できませんでした/);
});
