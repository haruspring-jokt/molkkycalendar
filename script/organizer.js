$(async function () {
    const params = new URLSearchParams(window.location.search);
    const orgId = params.get('orgId');
    await initOrganizerPage(orgId);
});

async function initOrganizerPage(orgId) {
    try {
        // `commonPageSetting()` は `script.js` の初期化で既に実行されるため重複呼び出ししない

        if (!orgId) {
            appendOrganizerNotFound('orgId が指定されていません。');
            return;
        }

        const organizer = await fetchOrganizerById(orgId);
        if (!organizer) {
            appendOrganizerNotFound(`主催者ID「${orgId}」の情報が見つかりませんでした。`);
            return;
        }

        appendOrganizerHeader(organizer);
        appendOrganizerEventSections([], []);
        const tournaments = loadOrganizerTournaments(orgId);
        try {
            await fetchEventsByOrgId(orgId, renderOrganizerEvents);
            $('#organizer-events-status').text('');
        } catch (error) {
            console.error('Error fetching organizer events:', error);
            $('#organizer-events-status').text('イベント情報を取得できませんでした。');
        }
        await tournaments;
    } catch (error) {
        console.error(error);
        appendOrganizerNotFound('主催者データの取得中にエラーが発生しました。');
    }
}

function renderOrganizerEvents(events) {
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(new Date());
    const upcoming = events.filter(event => getEventDateInJapan(event) >= today).sort(compareEventDates);
    const past = events.filter(event => {
        const date = getEventDateInJapan(event);
        return date && date < today;
    }).sort((a, b) => compareEventDates(b, a));
    $('#organizer-upcoming-count').text(upcoming.length);
    $('#organizer-past-count').text(past.length);
    $('#organizer-events-upcoming, #organizer-events-past').empty();
    appendOrganizerEventCards(upcoming, '#organizer-events-upcoming');
    appendOrganizerEventCards(past, '#organizer-events-past');
}

function appendOrganizerNotFound(message) {
    $('#organizer-page-content').append(`
        <div class="notification is-danger is-light">
            <p class="title is-size-5">主催者ページが見つかりませんでした</p>
            <p class="is-size-65">${escapeHtml(message)}</p>
        </div>
    `);
}

function appendOrganizerHeader(organizer) {
    const homepageLink = organizer.hp ? `<a href="${organizer.hp}" target="_blank" class="button is-primary is-small has-text-light"><i class="las la-home mr-2"></i>ホームページ</a>` : '';
    const youtubeLink = organizer.youtube ? `<a href="${organizer.youtube}" target="_blank" class="button is-danger is-small has-text-light"><i class="lab la-youtube mr-2"></i>YouTube</a>` : '';
    const xLink = organizer.xId ? `<a href="https://x.com/${encodeURIComponent(organizer.xId)}" target="_blank" class="button is-info is-small"><i class="lab la-twitter mr-2"></i>X(Twitter)</a>` : '';
    const prefectureTag = organizer.prefecture ? `<span class="tag is-primary is-light is-size-7">${escapeHtml(organizer.prefecture)}</span>` : '';
    const updateDate = formatOrganizerDate(organizer.updateDate);

    $('#organizer-page-content').append(`
        <div class="columns is-variable is-6 is-multiline mb-4">
            <div class="column">
                ${createOrganizerIcon(organizer)}
                <h2 class="title is-4 mb-2">${escapeHtml(organizer.orgName || '主催者情報')}</h2>
                <div class="content is-size-65">
                    <p>${prefectureTag}</p>
                    ${updateDate ? `<p class="mb-1"><strong>最終更新日：</strong>${escapeHtml(updateDate)}</p>` : ''}
                    <div class="mt-2">
                        ${homepageLink ? `<div class="mb-2">${homepageLink}</div>` : ''}
                        ${youtubeLink ? `<div class="mb-2">${youtubeLink}</div>` : ''}
                        ${xLink ? `<div class="mb-2">${xLink}</div>` : ''}
                    </div>
                </div>
            </div>
        </div>
    `);
}

function formatOrganizerDate(value) {
    if (!value) {
        return '';
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        console.error('主催者の最終更新日が不正です:', value);
        return '';
    }
    return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(date);
}

function appendOrganizerEventSections(upcoming, past) {
    $('#organizer-page-content').append(`
        <div class="section">
            <p id="organizer-events-status" class="is-size-65 has-text-danger" role="status">イベント情報を読み込んでいます。</p>
            <div class="buttons has-addons">
                <button type="button" id="organizer-show-upcoming" class="button is-size-65 has-text-link is-static" aria-pressed="true" aria-controls="organizer-upcoming-section">開催予定</button>
                <button type="button" id="organizer-show-past" class="button is-size-65 has-text-link" aria-pressed="false" aria-controls="organizer-past-section">終了済み</button>
                <button type="button" id="organizer-show-tournaments" class="button is-size-65 has-text-link" aria-pressed="false" aria-controls="organizer-tournaments-section">大会結果</button>
            </div>
            <div id="organizer-upcoming-section">
                <h3 class="title is-size-5">これから開催予定のイベント (<span id="organizer-upcoming-count">${upcoming.length}</span>件)</h3>
                <div id="organizer-events-upcoming" class="columns is-multiline"></div>
            </div>
            <div id="organizer-past-section" class="is-hidden">
                <h3 class="title is-size-5">過去のイベント (<span id="organizer-past-count">${past.length}</span>件)</h3>
                <div id="organizer-events-past" class="columns is-multiline"></div>
            </div>
            <div id="organizer-tournaments-section" class="is-hidden">
                <h3 class="title is-size-5">大会結果</h3>
                <p class="mb-2 is-size-65">
                    <i class="las la-ghost has-text-grey mr-1 is-size-5"></i>: システム未登録の選手・チーム<br />
                    <i class="las la-table has-text-grey mr-1 is-size-5"></i>: 結果詳細リンクあり<br />
                    <i class="las la-globe has-text-grey mr-1 is-size-5"></i>: SNSリンクあり<br />
                    ※ポイントランキングに登録された大会のみが表示されます。<br />
                    ※大会ティアは参加チーム／名数による機械的な表示であり、大会自体の規模や価値、評価を示すものではありません。
                </p>
                <p id="organizer-tournament-status" class="is-size-65" aria-live="polite">大会結果を読み込んでいます。</p>
                <div id="organizer-tournament-table" class="table-container is-hidden">
                    <table class="table is-narrow is-fullwidth">
                        <thead>
                            <tr class="has-background-danger table is-size-65">
                                <th class="has-text-light" style="min-width: 200px;"><abbr title="大会">大会</abbr></th>
                                <th class="has-text-light" style="min-width: 100px;"><abbr title="大会">日付</abbr></th>
                                <th class="has-text-light" style="min-width: 100px;"><abbr title="1位">1位</abbr></th>
                                <th class="has-text-light" style="min-width: 100px;"><abbr title="2位">2位</abbr></th>
                            </tr>
                        </thead>
                        <tbody id="organizer-tournament-list-content" class="table"></tbody>
                    </table>
                </div>
            </div>
        </div>
    `);

    appendOrganizerEventCards(upcoming, '#organizer-events-upcoming');
    appendOrganizerEventCards(past, '#organizer-events-past');

    $('#organizer-show-upcoming').on('click', () => selectOrganizerEvents('upcoming'));
    $('#organizer-show-past').on('click', () => selectOrganizerEvents('past'));
    $('#organizer-show-tournaments').on('click', () => selectOrganizerEvents('tournaments'));
}

function selectOrganizerEvents(selected) {
    ['upcoming', 'past', 'tournaments'].forEach(section => {
        const isSelected = section === selected;
        $(`#organizer-show-${section}`).toggleClass('is-static', isSelected).attr('aria-pressed', String(isSelected));
        $(`#organizer-${section}-section`).toggleClass('is-hidden', !isSelected);
    });
}

async function loadOrganizerTournaments(orgId) {
    try {
        const datas = await fetchTournaments('ALL');
        const tournaments = datas.filter(data =>
            String(data.orgId || '').toUpperCase() === String(orgId).toUpperCase()
        );
        if (tournaments.length === 0) {
            $('#organizer-tournament-status').text('該当する大会結果がありません。');
            return;
        }
        appendTournamentList(tournaments, '#organizer-tournament-list-content', datas, false);
        $('#organizer-tournament-status').text('');
        $('#organizer-tournament-table').removeClass('is-hidden');
    } catch (error) {
        console.error('Error fetching organizer tournaments:', error);
        $('#organizer-tournament-status').text('大会結果を取得できませんでした。');
    }
}

function createOrganizerIcon(organizer) {
    const iconUrl = String(organizer.orgIcon || '').trim();
    if (!iconUrl) {
        return `
            <figure class="image is-48x48">
                <div style="width:100%; height:100%; border-radius:50%; background:#dbdbdb;"></div>
            </figure>
        `;
    }
    return `
        <figure class="image is-48x48">
            <img class="is-rounded" src="${escapeHtml(iconUrl)}" alt="${escapeHtml(organizer.orgName || '主催者アイコン')}" style="width:100%; height:100%; object-fit:cover;" />
        </figure>
    `;
}

function appendOrganizerEventCards(events, target) {
    if (!events || events.length === 0) {
        $(target).append(`
            <div class="column is-full">
                <div class="notification is-warning is-light">
                    <p class="is-size-65">該当するイベントがありません。</p>
                </div>
            </div>
        `);
        return;
    }

    events.forEach((event, index) => {
        $(target).append(`
            <div class="column is-full">
                ${createEventCardHtml(event, index)}
            </div>
        `);
    });
}

function escapeHtml(text) {
    if (text === undefined || text === null) {
        return '';
    }
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
