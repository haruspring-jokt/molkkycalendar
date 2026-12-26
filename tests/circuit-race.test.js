const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script', 'circuit', 'race', 'circuitRace.js'), 'utf8');
const pageHtml = fs.readFileSync(path.join(__dirname, '..', 'circuit', 'race', 'index.html'), 'utf8');

function createPage() {
    const elements = {};
    const handlers = {};
    const document = {};
    let sectionsHidden = false;
    for (const match of pageHtml.matchAll(/<(?:button|div)\s+[^>]*?id="(circuit-[^"]+)"([^>]*)>/g)) {
        const attrs = match[2];
        elements[`#${match[1]}`] = {
            html: '',
            classes: new Set((attrs.match(/class="([^"]*)"/)?.[1] || '').split(' ').filter(Boolean)),
            attributes: { 'aria-pressed': attrs.match(/aria-pressed="([^"]*)"/)?.[1] }
        };
    }
    const $ = selector => {
        if (typeof selector === 'function') return;
        if (selector === document) {
            return { on(event, target, handler) { if (typeof target === 'string') handlers[`${event} ${target}`] = handler; } };
        }
        const element = elements[selector] ||= { html: '', classes: new Set(), attributes: {} };
        return {
            append(content) { element.html += content; return this; },
            toggleClass(name, enabled) {
                if (enabled) element.classes.add(name);
                else element.classes.delete(name);
                return this;
            },
            attr(name, value) { element.attributes[name] = value; return this; },
            closest() { return { hide() { sectionsHidden = true; } }; }
        };
    };
    const context = {
        $, document, URL,
        window: { location: { origin: 'https://example.com' } },
        getEventIdentifier: event => event.serial,
        createEventCardHtml: event => `<article>${event.eventName}</article>`
    };
    vm.runInNewContext(source, context);
    return { context, elements, handlers, areSectionsHidden: () => sectionsHidden };
}

test('開催予定と終了済みを連結ボタンで切り替える', () => {
    const { elements, handlers } = createPage();
    const upcomingButton = elements['#circuit-show-upcoming'];
    const endedButton = elements['#circuit-show-ended'];
    const upcomingSection = elements['#circuit-upcoming-section'];
    const endedSection = elements['#circuit-ended-section'];

    assert.match(pageHtml, /class="buttons has-addons"/);
    assert.match(pageHtml, /aria-controls="circuit-upcoming-section">開催予定<\/button>/);
    assert.match(pageHtml, /aria-controls="circuit-ended-section">終了済み<\/button>/);

    function assertSelected(upcoming) {
        assert.equal(upcomingButton.classes.has('is-static'), upcoming);
        assert.equal(endedButton.classes.has('is-static'), !upcoming);
        assert.equal(upcomingButton.attributes['aria-pressed'], String(upcoming));
        assert.equal(endedButton.attributes['aria-pressed'], String(!upcoming));
        assert.equal(upcomingSection.classes.has('is-hidden'), !upcoming);
        assert.equal(endedSection.classes.has('is-hidden'), upcoming);
    }
    assertSelected(true);
    handlers['click #circuit-show-ended']();
    assertSelected(false);
    handlers['click #circuit-show-upcoming']();
    assertSelected(true);
});

test('関連イベントは当日以降と過去に分類し、従来の順序で表示する', () => {
    const { context, elements } = createPage();
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(new Date());
    context.appendCircuitEvents({ eventIds: '1,2,3,4,5' }, [
        { serial: '1', eventDate: '2000-01-01T00:00:00+09:00', eventName: '古い過去' },
        { serial: '2', eventDate: '2099-01-01T00:00:00+09:00', eventName: '未来' },
        { serial: '3', eventDate: `${today}T00:00:00+09:00`, eventName: '本日' },
        { serial: '4', eventDate: '2001-01-01T00:00:00+09:00', eventName: '新しい過去' },
        { serial: '5', eventDate: '', eventName: '日付なし' },
        { serial: 'other', eventDate: '2099-01-01', eventName: '無関係' }
    ]);
    const upcoming = elements['#circuit-upcoming-events'].html;
    const ended = elements['#circuit-ended-events'].html;
    assert.match(upcoming, /本日/);
    assert.match(upcoming, /未来/);
    assert.ok(upcoming.indexOf('本日') < upcoming.indexOf('未来'));
    assert.ok(ended.indexOf('新しい過去') < ended.indexOf('古い過去'));
    assert.doesNotMatch(upcoming + ended, /無関係|日付なし/);
});

test('該当イベントがない場合とサーキットが見つからない場合の表示を維持する', () => {
    const { context, elements, areSectionsHidden } = createPage();
    context.appendCircuitEvents({ eventIds: '' }, []);
    assert.match(elements['#circuit-upcoming-events'].html, /該当するイベントはありません/);
    assert.match(elements['#circuit-ended-events'].html, /該当するイベントはありません/);
    context.appendCircuitNotFound();
    assert.equal(areSectionsHidden(), true);
});
