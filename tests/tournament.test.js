const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script', 'points', 'tournament', 'tounament.js'), 'utf8');

function renderTournament(data) {
    let html = '';
    const $ = value => {
        if (typeof value === 'function') {
            return;
        }
        return { append(content) { html += content; } };
    };
    const context = {
        $,
        buildTournamentResultApplicationUrl: () => '#',
        getEventSizeTierDisplayClass: () => '',
        splitVodUrls: () => []
    };
    vm.runInNewContext(source, context);
    context.appendTournamentResultBaseInfo({
        event_date: '2026-12-01',
        org: '主催者',
        result_img: '',
        result_sns: '',
        ...data
    });
    return html;
}

test('主催者IDをエンコードして主催者ページにリンクする', () => {
    const html = renderTournament({ orgId: 'ORG/1 &2' });

    assert.match(html, /<a href="\/organizer\/\?orgId=ORG%2F1%20%262">主催者<\/a>/);
});

test('主催者IDがない場合は名前のみ表示する', () => {
    const html = renderTournament({ orgId: '' });

    assert.match(html, /<i class="las la-user"><\/i>主催者<br \/>/);
    assert.doesNotMatch(html, /\/organizer\/\?orgId=/);
});
