const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script', 'organizer.js'), 'utf8');
const pointsSource = fs.readFileSync(path.join(__dirname, '..', 'script', 'points', 'points_common.js'), 'utf8');
const listSource = fs.readFileSync(path.join(__dirname, '..', 'script', 'points', 'tournament', 'list.js'), 'utf8');

function createPage() {
    const elements = {};
    const errors = [];
    const $ = selector => {
        if (typeof selector === 'function') {
            return;
        }
        const element = elements[selector] ||= { html: '', classes: new Set(), attributes: {}, handlers: {} };
        return {
            append(content) {
                element.html += content;
                if (selector === '#organizer-page-content') {
                    for (const match of content.matchAll(/<(?:button|div|p|tbody)\s+[^>]*?id="([^"]+)"([^>]*)>/g)) {
                        const attributes = match[2];
                        const item = elements[`#${match[1]}`] ||= { html: '', classes: new Set(), attributes: {}, handlers: {} };
                        item.classes = new Set((attributes.match(/class="([^"]*)"/)?.[1] || '').split(' ').filter(Boolean));
                        item.attributes['aria-pressed'] = attributes.match(/aria-pressed="([^"]*)"/)?.[1];
                    }
                }
            },
            empty() { element.html = ''; return this; },
            text(content) { element.html = content; return this; },
            removeClass(name) { element.classes.delete(name); return this; },
            on(event, handler) { element.handlers[event] = handler; return this; },
            toggleClass(name, enabled) {
                if (enabled) element.classes.add(name);
                else element.classes.delete(name);
                return this;
            },
            attr(name, value) { element.attributes[name] = value; return this; }
        };
    };
    const context = {
        $,
        getEventDetailHref: () => '#',
        getEventDateInJapan: event => {
            const time = new Date(event.eventDate).getTime();
            return Number.isNaN(time) ? '' : new Date(time + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
        },
        createImageDiv: () => '',
        createGoogleCalendarLink: () => '#',
        createArticleLink: () => '',
        createDetailLabel: () => '',
        createDataTag: () => '',
        createEventCardHtml: event => `<div>${event['eventName'] || ''}</div>`,
        getRelativePathToSiteRoot: () => '../',
        URL,
        JajaConstants: {
            formTournamentResult: 'https://example.com/form',
            formTournamentResultEntryParams: {
                tournamentName: 'name', tournamentDate: 'date', organizer: 'org',
                prefecture: 'prefecture', playCategory: 'category', participantCount: 'count', teamSize: 'team'
            }
        },
        console: { error(...args) { errors.push(args); } }
    };
    vm.runInNewContext(pointsSource, context);
    vm.runInNewContext(listSource, context);
    vm.runInNewContext(source, context);
    return { context, elements, errors };
}

test('主催者の最終更新日を日本時間の年月日で表示する', () => {
    const { context, elements } = createPage();
    context.appendOrganizerHeader({
        orgName: '主催者',
        updateDate: '2026-08-06T15:00:00.000Z',
        reserveL: '補足',
        reserveM: '66'
    });

    const html = elements['#organizer-page-content'].html;
    assert.match(html, /最終更新日：<\/strong>2026-08-07/);
    assert.doesNotMatch(html, /補足情報|補足|66/);
});

test('更新日が未設定または不正な場合は日付を表示しない', () => {
    const missing = createPage();
    missing.context.appendOrganizerHeader({ orgName: '主催者' });
    assert.doesNotMatch(missing.elements['#organizer-page-content'].html, /最終更新日/);
    assert.equal(missing.errors.length, 0);

    const invalid = createPage();
    invalid.context.appendOrganizerHeader({ orgName: '主催者', updateDate: 'invalid' });
    assert.doesNotMatch(invalid.elements['#organizer-page-content'].html, /最終更新日/);
    assert.equal(invalid.errors.length, 1);
});

test('主催者のリンクを指定された名前と色のボタンで表示する', () => {
    const { context, elements } = createPage();
    context.appendOrganizerHeader({
        hp: 'https://example.com/',
        youtube: 'https://youtube.com/example',
        xId: 'example/name'
    });

    const html = elements['#organizer-page-content'].html;
    assert.match(html, /<a href="https:\/\/example\.com\/" target="_blank" class="button is-primary is-small(?: has-text-light)?">(?:(?!<\/a>).)*ホームページ<\/a>/);
    assert.match(html, /<a href="https:\/\/youtube\.com\/example" target="_blank" class="button is-danger is-small(?: has-text-light)?">(?:(?!<\/a>).)*YouTube<\/a>/);
    assert.match(html, /<a href="https:\/\/x\.com\/example%2Fname" target="_blank" class="button is-info is-small">(?:(?!<\/a>).)*X\(Twitter\)<\/a>/);
});

test('主催者リンクの情報がない場合はボタンを表示しない', () => {
    const { context, elements } = createPage();
    context.appendOrganizerHeader({});

    assert.doesNotMatch(elements['#organizer-page-content'].html, /<a /);
});

test('主催者の開催予定、終了済み、大会結果をボタンで切り替える', () => {
    const { context, elements } = createPage();
    context.appendOrganizerEventSections(
        [{ eventDate: '2026-12-10', eventName: '開催予定の大会' }],
        [{ eventDate: '2026-11-10', eventName: '終了済みの大会' }]
    );

    const upcoming = elements['#organizer-show-upcoming'];
    const past = elements['#organizer-show-past'];
    const tournaments = elements['#organizer-show-tournaments'];
    const upcomingSection = elements['#organizer-upcoming-section'];
    const pastSection = elements['#organizer-past-section'];
    const tournamentsSection = elements['#organizer-tournaments-section'];
    assert.match(elements['#organizer-page-content'].html, /開催予定<\/button>[\s\S]*終了済み<\/button>[\s\S]*大会結果<\/button>/);
    assert.match(elements['#organizer-page-content'].html, /これから開催予定のイベント \(<span id="organizer-upcoming-count">1<\/span>件\)[\s\S]*過去のイベント \(<span id="organizer-past-count">1<\/span>件\)/);
    assert.match(elements['#organizer-events-upcoming'].html, /開催予定の大会/);
    assert.match(elements['#organizer-events-past'].html, /終了済みの大会/);

    function assertSelected(selected) {
        [[upcoming, upcomingSection, 'upcoming'], [past, pastSection, 'past'], [tournaments, tournamentsSection, 'tournaments']]
            .forEach(([button, section, name]) => {
                assert.equal(button.classes.has('is-static'), selected === name);
                assert.equal(button.attributes['aria-pressed'], String(selected === name));
                assert.equal(section.classes.has('is-hidden'), selected !== name);
            });
    }

    assertSelected('upcoming');
    past.handlers.click();
    assertSelected('past');
    tournaments.handlers.click();
    assertSelected('tournaments');
    upcoming.handlers.click();
    assertSelected('upcoming');
});

test('イベントがない場合も切り替え先に該当なしを表示する', () => {
    const { context, elements } = createPage();
    context.appendOrganizerEventSections([], []);

    assert.match(elements['#organizer-events-upcoming'].html, /該当するイベントがありません/);
    assert.match(elements['#organizer-events-past'].html, /該当するイベントがありません/);
    elements['#organizer-show-past'].handlers.click();
    assert.equal(elements['#organizer-past-section'].classes.has('is-hidden'), false);
});

test('主催者IDで大会結果を絞り込み、既存の大会一覧形式で開催日降順に表示する', async () => {
    const { context, elements, errors } = createPage();
    const tournament = (id, orgId, date, name) => ({
        event_id: id, orgId, event_date: date, event_name: name,
        play_category: '個人戦', player_num: 32, event_size_tier: 'Ⅰ',
        prefecture: '東京都', series_id: 'series/1', series_name: 'シリーズ',
        position_1_pid: 'P1', position_1_pname: '選手', position_1_point: 100,
        position_2_pother: '未登録選手', result_sheet: 'https://example.com/result'
    });
    const datas = [
        tournament('old', 'org1', '2025-01-01', '古い大会'),
        tournament('other', 'ORG2', '2027-01-01', '別主催者'),
        tournament('new', 'ORG1', '2026-01-01', '新しい大会'),
        tournament('missing', '', '2028-01-01', 'IDなし')
    ];
    let fetchedId;
    context.fetchOrganizerById = async () => ({ orgName: '主催者' });
    context.fetchEventsByOrgId = async () => [];
    context.fetchTournaments = async id => { fetchedId = id; return datas; };

    await context.initOrganizerPage('ORG1');

    const html = elements['#organizer-tournament-list-content'].html;
    assert.equal(fetchedId, 'ALL');
    assert.ok(html.indexOf('新しい大会') < html.indexOf('古い大会'));
    assert.match(html, /新しい大会/);
    assert.match(html, /古い大会/);
    assert.doesNotMatch(html, /別主催者|IDなし/);
    assert.match(html, /href="\.\.\/points\/tournament\/\?id=new"/);
    assert.match(html, /href="\.\.\/points\/player\/\?pid=P1">選手<\/a>/);
    assert.match(html, /href="\.\.\/points\/tournament\/list\/\?series=series%2F1"/);
    assert.match(html, /結果スプレッドシートを開く/);
    assert.match(html, /100pts/);
    assert.match(elements['#organizer-page-content'].html, /<abbr title="1位">1位<\/abbr>/);
    assert.equal(elements['#organizer-tournament-table'].classes.has('is-hidden'), false);
    assert.equal(elements['#organizer-tournament-status'].html, '');
    assert.equal(errors.length, 0);
});

test('該当する大会結果がない場合と取得失敗を区別して表示する', async () => {
    const empty = createPage();
    empty.context.appendOrganizerEventSections([], []);
    empty.context.fetchTournaments = async () => [{ orgId: 'OTHER' }];
    await empty.context.loadOrganizerTournaments('ORG1');
    assert.match(empty.elements['#organizer-tournament-status'].html, /該当する大会結果がありません/);
    assert.equal(empty.elements['#organizer-tournament-table'].classes.has('is-hidden'), true);

    const failure = createPage();
    failure.context.appendOrganizerEventSections([], []);
    failure.context.fetchTournaments = async () => { throw new Error('network error'); };
    await failure.context.loadOrganizerTournaments('ORG1');
    assert.match(failure.elements['#organizer-tournament-status'].html, /大会結果を取得できませんでした/);
    assert.equal(failure.errors.length, 1);
    assert.equal(failure.elements['#organizer-tournament-table'].classes.has('is-hidden'), true);
});

test('大会一覧ページではシリーズの絞り込みボタンを維持する', () => {
    const { context, elements } = createPage();
    const data = {
        event_id: 'event', event_name: '大会', event_date: '2026-01-01',
        play_category: '個人戦', series_id: 'series1', series_name: 'シリーズ'
    };
    context.appendTournamentList([data], '#tournament-list-content', [data, data]);
    const html = elements['#tournament-list-content'].html;
    assert.match(html, /<button[^>]*series-filter-trigger/);
    assert.match(html, /href="\.\.\/points\/tournament\/\?id=event"/);
});
