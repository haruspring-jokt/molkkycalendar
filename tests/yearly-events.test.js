const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const commonSource = fs.readFileSync(path.join(__dirname, '..', 'script', 'script.js'), 'utf8');
const articleSource = fs.readFileSync(path.join(__dirname, '..', 'script', 'article', 'article.js'), 'utf8');
const circuitSource = fs.readFileSync(path.join(__dirname, '..', 'script', 'circuit', 'race', 'circuitRace.js'), 'utf8');
const topSource = fs.readFileSync(path.join(__dirname, '..', 'script', 'top.js'), 'utf8');

function createPage(data) {
    const requests = [];
    const $ = value => {
        if (typeof value === 'function') return;
        return {
            length: 0,
            on() {},
            html() {},
            val() { return '00'; }
        };
    };
    $.ajax = ({ url }) => {
        requests.push(url);
        let success;
        return {
            done(callback) { success = callback; return this; },
            fail(callback) {
                queueMicrotask(() => {
                    if (data[url] instanceof Error || !(url in data)) callback({}, 'error');
                    else success(data[url]);
                });
                return this;
            }
        };
    };
    const year = Number(new Intl.DateTimeFormat('en', { timeZone: 'Asia/Tokyo', year: 'numeric' }).format(new Date()));
    const context = {
        $, document: {}, window: {}, console, URL,
        JajaConstants: { molkkyCalendarStorage: {
            events: 'events.json',
            eventsForYear: value => `events_${value}.json`,
            firstEventYear: year - 3
        } },
        localStorage: { getItem() { return null; } }
    };
    vm.runInNewContext(commonSource, context);
    vm.runInNewContext(articleSource, context);
    vm.runInNewContext(circuitSource, context);
    return { context, requests, year };
}

function event(serial, year, sortKey = 1) {
    return { serial, eventDate: `${year}-06-01T00:00:00+09:00`, sortKey, orgId: 'ORG' };
}

test('指定期間の過去年のみ取得し、重複を除いてキャッシュする', async () => {
    const data = {};
    const { context, requests, year } = createPage(data);
    data['events.json'] = [event('current', year), event('duplicate', year - 1)];
    data[`events_${year - 1}.json`] = [event('duplicate', year - 1), event('past', year - 1)];
    data[`events_${year - 2}.json`] = [event('older', year - 2)];

    await context.fetchNewEvents(false, { prefecture: '00', calendarFrom: `${year}-01-01`, calendarTo: `${year}-12-31` });
    assert.deepEqual(requests, ['events.json']);
    const result = await context.fetchNewEvents(false, {
        prefecture: '00', calendarFrom: `${year - 2}-01-01`, calendarTo: `${year}-12-31`
    });
    assert.deepEqual(requests, ['events.json', `events_${year - 1}.json`, `events_${year - 2}.json`]);
    assert.deepEqual(Array.from(result, item => item.serial), ['current', 'duplicate', 'past', 'older']);
    await context.fetchNewEvents(false, { prefecture: '00', calendarFrom: `${year - 1}-01-01`, calendarTo: `${year}-12-31` });
    assert.equal(requests.length, 3);
    assert.ok(context.compareEventDates(event('a', year - 1, 999), event('b', year, 1)) < 0);
});

test('詳細は新しい年から検索し、見つかった年で停止する', async () => {
    const data = {};
    const { context, requests, year } = createPage(data);
    data['events.json'] = [event('current', year)];
    data[`events_${year - 1}.json`] = [];
    data[`events_${year - 2}.json`] = [event('target', year - 2)];
    const found = await context.fetchEventDetail('target');
    assert.equal(found[0].serial, 'target');
    assert.deepEqual(requests, ['events.json', `events_${year - 1}.json`, `events_${year - 2}.json`]);
});

test('主催者は年ごとに表示を更新し、取得失敗後は再試行できる', async () => {
    const data = {};
    const { context, requests, year } = createPage(data);
    data['events.json'] = [event('current', year)];
    data[`events_${year - 1}.json`] = [event('past', year - 1)];
    data[`events_${year - 2}.json`] = new Error('missing');
    data[`events_${year - 3}.json`] = [];
    const updates = [];
    await assert.rejects(context.fetchEventsByOrgId('org', events => updates.push(Array.from(events, item => item.serial))));
    assert.deepEqual(updates, [['current'], ['current', 'past']]);
    data[`events_${year - 2}.json`] = [event('older', year - 2)];
    const result = await context.fetchEventsByOrgId('ORG');
    assert.equal(result.length, 3);
    assert.equal(requests.filter(url => url === `events_${year - 2}.json`).length, 2);
});

test('サーキットの開催期間に含まれる過去年だけ取得する', async () => {
    const data = {};
    const { context, requests, year } = createPage(data);
    data['events.json'] = [];
    data[`events_${year - 1}.json`] = [event('past', year - 1)];
    const result = await context.fetchCircuitEvents({
        startDate: `${year - 1}-11-01T00:00:00+09:00`,
        endDate: `${year}-02-01T00:00:00+09:00`
    });
    assert.equal(result.length, 1);
    assert.deepEqual(requests, ['events.json', `events_${year - 1}.json`]);
});

test('遅れて完了した古い日付検索で新しい結果を上書きしない', async () => {
    const { context } = createPage({});
    vm.runInNewContext(topSource, context);
    let finishOld;
    const old = new Promise(resolve => { finishOld = resolve; });
    const rendered = [];
    context.fetchNewEvents = async (initial, param) => param.old ? old : ['new'];
    context.appendEvents = events => rendered.push(...events);
    const oldRequest = context.fetchTopPageEvents(false, { old: true });
    await context.fetchTopPageEvents(false, { old: false });
    finishOld(['old']);
    await oldRequest;
    assert.deepEqual(rendered, ['new']);
});
