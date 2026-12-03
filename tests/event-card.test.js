const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script', 'script.js'), 'utf8');

function createPage() {
    const context = {
        $() {},
        location: { pathname: '/organizer/' },
        window: {}
    };
    vm.runInNewContext(source, context);
    context.createImageDiv = () => '<figure></figure>';
    context.getEventDetailHref = () => '/article/?serial=event-1';
    context.createGoogleCalendarLink = () => 'https://calendar.example/';
    return context;
}

test('共通イベントカードはデータがない項目を省略する', () => {
    const html = createPage().createEventCardHtml({
        serial: 'event-1',
        eventDate: '2026-12-10',
        eventName: 'イベント'
    });

    assert.match(html, /イベント/);
    assert.match(html, /カレンダー/);
    assert.doesNotMatch(html, /undefined|null|都道府県|会場|ルール|定員|エントリー|参加費|更新日|ソース|特集/);
    assert.doesNotMatch(html, /jaja-display-click/);
});

test('共通イベントカードは利用可能な大会情報をトップ形式で表示する', () => {
    const html = createPage().createEventCardHtml({
        serial: 'event-1',
        eventDate: '2026-12-10',
        eventStart: '09:00',
        eventEnd: '17:00',
        eventName: '大会',
        category: '大会',
        prefecture: '東京都',
        composition: 'チーム',
        minMember: '2',
        maxMember: '4',
        rule: '通常ルール',
        teamNum: '32チーム',
        entryStart: '2026-10-01',
        entryFee: '1,000円',
        place: '会場',
        remarks: '補足',
        updateDate: '2026-12-01',
        source: 'https://source.example/',
        article: 'https://article.example/'
    });

    assert.match(html, /東京都/);
    assert.match(html, /09:00 - 17:00/);
    assert.match(html, /チーム（2～4） 通常ルール/);
    assert.match(html, /32チーム/);
    assert.match(html, /2026-10-01/);
    assert.match(html, /1,000円/);
    assert.match(html, /会場/);
    assert.match(html, /補足/);
    assert.match(html, /更新日: 2026-12-1/);
    assert.match(html, /ソース/);
    assert.match(html, /特集/);
});
