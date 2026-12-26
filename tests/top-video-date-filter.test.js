const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const scriptSource = fs.readFileSync(path.join(__dirname, '..', 'script', 'script.js'), 'utf8');
const topSource = fs.readFileSync(path.join(__dirname, '..', 'script', 'top.js'), 'utf8');
const simpleSource = fs.readFileSync(path.join(__dirname, '..', 'script', 'simple', 'simple.js'), 'utf8');
const constantsSource = fs.readFileSync(path.join(__dirname, '..', 'script', 'jaja_constants.js'), 'utf8');

function createPage() {
    const elements = new Map();
    const context = {
        document: {},
        $(selector) {
            if (typeof selector === 'function') return;
            if (!elements.has(selector)) {
                elements.set(selector, {
                    htmlValue: '',
                    textValue: '',
                    content: '',
                    empty() { this.content = ''; return this; },
                    append(content) { this.content += content; return this; },
                    html(value) { this.htmlValue = value; return this; },
                    text(value) { this.textValue = value; return this; }
                });
            }
            return elements.get(selector);
        },
        window: {}
    };
    vm.createContext(context);
    vm.runInContext(scriptSource, context);
    vm.runInContext(topSource, context);
    return { context, elements };
}

test('トップページの日付選択で該当日の動画と見出しを表示する', async () => {
    const page = createPage();
    vm.runInContext(`topRecentVideos = [
        { uoload_date: '2026-12-19T15:00:00.000Z', video_title: '当日の動画', video_url: 'https://example.com/1', thumbnail_url: 'https://example.com/1.png', channel_name: 'チャンネル' },
        { uoload_date: '2026-12-20T15:00:00.000Z', video_title: '翌日の動画', video_url: 'https://example.com/2', thumbnail_url: 'https://example.com/2.png', channel_name: 'チャンネル' }
    ];`, page.context);

    await page.context.showVideosForDate('2026-12-20');

    assert.equal(page.elements.get('#videos-title').textValue, 'この日の動画・ライブ');
    assert.match(page.elements.get('#videos-subtitle').htmlValue, /^2026年12月20日に投稿・配信された動画・ライブの一覧/);
    assert.match(page.elements.get('#recent-videos').content, /当日の動画/);
    assert.doesNotMatch(page.elements.get('#recent-videos').content, /翌日の動画/);
});

test('旧海外フィルターをB0に移行して通常・シンプル表示の初期検索に適用する', async () => {
    for (const [source, initName, fetchName] of [
        [topSource, 'initSetting', 'fetchTopPageEvents'],
        [simpleSource, 'initSettingSimplePage', 'fetchSimplePageEvents']
    ]) {
        const storage = { areaFilter: 'A0' };
        let selectedArea;
        let requestedArea;
        const context = {
            $: selector => {
                if (typeof selector === 'function') return;
                return {
                    val(value) {
                        if (selector === '.filter-area' && value !== undefined) selectedArea = value;
                        return this;
                    },
                    text() { return this; },
                    append() { return this; },
                    on() { return this; }
                };
            },
            localStorage: {
                getItem: key => storage[key] || null,
                setItem: (key, value) => { storage[key] = value; }
            },
            window: {}
        };
        vm.createContext(context);
        vm.runInContext(constantsSource, context);
        vm.runInContext(scriptSource, context);
        vm.runInContext(source, context);
        context.fetchDefaultDateParam = () => ({ from: '2026-01-01', to: '2026-12-31' });
        context[fetchName] = async (_init, params) => { requestedArea = params.prefecture; };
        context.initDateFilter = () => {};
        context.initCategoryFilter = () => {};
        context.createFilterResetEvent = () => {};

        await context[initName]();
        if (initName === 'initSetting') context.createCommonAreaFilter();

        assert.equal(storage.areaFilter, 'B0');
        assert.equal(requestedArea, 'B0');
        assert.equal(selectedArea, 'B0');
    }
});
