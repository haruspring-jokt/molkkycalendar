$(async function () {
    appendSimplePageCommonParts();
    await initSettingSimplePage();
});

async function initSettingSimplePage() {
    createAreaFilter();
    initDateFilter();
    const prefecture = localStorage.getItem('areaFilter');
    var dateParam = fetchDefaultDateParam();
    await fetchSimplePageEvents(true, {
        'prefecture': prefecture || '00',
        'calendarFrom': dateParam['from'],
        'calendarTo': dateParam['to'],
    });
    initCategoryFilter();
    createFilterResetEvent();
}

function appendSimplePageCommonParts() {
    appendCommonEventInfoForm();
    appendCommonSiteLinks();
    appendCommonGoogleAds();
}

function createFilterResetEvent() {
    createCommonCalenderFilterResetEvent();
}

/**
 * カテゴリフィルターボタンの設定
 */
function initCategoryFilter() {
    initCommonCategoryFilter();
}

/**
 * 日付フィルタの設定
 */
function initDateFilter() {
    initCommonDateFilter();
}

/**
 * 都道府県フィルタの設定
 */
function createAreaFilter() {
    createCommonAreaFilter();
}

/**
 * イベント一覧を取得し設定する
 * @param {boolean} isInit 
 * @param {json} param 
 */
let simpleEventRequestId = 0;

async function fetchSimplePageEvents(isInit, param) {
    const requestId = ++simpleEventRequestId;
    try {
        const events = await fetchNewEvents(isInit, param);
        if (requestId === simpleEventRequestId) appendSimpleEvents(events);
    } catch (error) {
        console.error('Error fetching events:', error);
        if (requestId === simpleEventRequestId) {
            $('#simple-events').html('<p class="has-text-danger" role="status">イベント情報を取得できませんでした。</p>');
        }
    }
}

/**
 * イベントの再取得・表示
 */
async function updateEvents() {
    const param = {
        'prefecture': $('.filter-area').val() || '00',
        'calendarFrom': $('.filter-calendar-from').val(),
        'calendarTo': $('.filter-calendar-to').val(),
    };

    // イベント一覧をクリア
    $('#simple-events').empty();

    // 新しいイベントを取得して表示
    await fetchSimplePageEvents(false, param);
    applyCategoryFilter();
}

function appendSimpleEvents(events) {
    let currentDate = null;
    let dateList = [];

    events.sort(compareEventDates);
    // 最初に日付のリストを作成
    events.forEach(event => {
        const eventDate = new Date(event.eventDate);
        const date = `${eventDate.getFullYear()}-${eventDate.getMonth() + 1}-${eventDate.getDate()}`;
        if (!dateList.includes(date)) {
            dateList.push(date);
        }
    });

    for (i in events) {
        const event = events[i];
        const eventDate = new Date(event['eventDate']);
        const formattedDate = `${eventDate.getFullYear()}-${eventDate.getMonth() + 1}-${eventDate.getDate()}`;
        const week = ['日', '月', '火', '水', '木', '金', '土'];
        const youbi = '(' + week[eventDate.getDay()] + ')';
        const youbiColor = youbi === '(土)' ? "has-text-info-50" : youbi === '(日)' ? "has-text-danger-50" : "";

        // 日付が変わった場合にテーブルを変更
        if (currentDate !== formattedDate) {
            // 前の日付セクションを閉じる（最初以外）
            if (currentDate !== null) {
                $("#simple-events").append("</tbody></table>");
            }
            $("#simple-events").append(`
                <div id="date-${formattedDate}">
                    <section class="content mb-0 mt-6">
                        <h3 class="title is-size-5 mb-3 px-2">
                            <i class="lar la-calendar"></i> ${formattedDate} <span class="${youbiColor}">${youbi}</span>
                        </h3>
                    </section>
                    <table id="simple-table" class="table is-fullwidth is-narrow is-striped is-size-65">
                        <thead id="simple-head">
                            <tr class="is-selected has-text-light">
                                <th style="min-width:100px;">時間</th>
                                <th>イベント</th>
                            </tr>
                        </thead>
                            <tbody id="simple-body-${formattedDate}">
            `);
            lastDate = currentDate;
            currentDate = formattedDate;
        }

        // 開催日の日付フォーマット変更
        var eventTime = '';
        if (!(event['eventStart'] + event['eventEnd'])) { } else {
            eventTime = event['eventStart'] + ' - ' + event['eventEnd'];
        }

        // イベントラベルカラー
        const labelColor = {
            '大会': 'is-link', '大会（長期）': 'is-success',
            '体験会': 'is-light', '練習会': 'is-light',
            'ブース': 'is-light', 'その他': 'is-light'
        }[event['category']];
        const categoryName = event['category'] === '大会（長期）' ? '長期' : event['category'];
        // 新規・最近のイベントかの判定
        const now = new Date();
        const updateDateObj = new Date(event['updateDate']);
        const isNew = isNewCommonEvent(event, now);
        const isUpdated = isRecentCommonEvent(isNew, now, updateDateObj);
        const newEventIcon = isNew ? `<i class="las la-leaf has-text-success"></i>` : "";
        const updateIcon = isUpdated ? `<i class="las la-angle-double-up has-text-info"></i>` : "";

        // イベント種類フィルタ用data-tag値
        const dataTag = createDataTag(event);
        const eventTimeSpan = eventTime != "" ? `<span class="is-size-7">${eventTime}</span><br/>`
            : ""
        // 都道府県ラベル
        const prefecture = event['prefecture'] ? `<span class="tag narrow mb-1 mr-1 px-1 is-primary is-light has-text-weight-bold is-size-7">
            <span class="has-text-primary-20">${event['prefecture']}</span></span>` : "";
        // カテゴリーラベル
        const category = `<span class="tag narrow px-1 is-size-7 has-text-weight-medium ${labelColor}">${categoryName}</span>`;
        // 個人・チーム構成
        const composition = createComposition(
            event['composition'], "", "", "").trim();
        // 大会ルールラベル
        const compCate = (event['composition'] != "" && isCompetition(event['category'])) ?
            composition != "" ?
                `<span class="tag narrow px-1 is-size-8 has-text-weight-medium">${composition}</span>` :
                `<span class="tag narrow px-1 is-size-8 has-text-weight-medium">${event['composition']}</span>` :
            "";
        const categoryTags = `<div class="tags my-1 ${compCate ? 'has-addons' : ''} mb-0">${category}${compCate}</div>`;

        // イベントタイトル
        const eventTitle = createTitle(event);
        // 主催（orgId があれば主催者ページへリンク）
        const org = event['org'] ? (event['orgId'] ?
            `<span class="is-size-7 has-text-link">
                <i class="las la-user"></i> <a href="/organizer/?orgId=${encodeURIComponent(event['orgId'])}">${event['org']}</a>
            </span>` :
            `<span class="is-size-7 has-text-grey">
                <i class="las la-user"></i> ${event['org']}
            </span>`) : "";
        // マップリンク
        const gMapLink = event['place'] ?
            `<span class="is-size-7">
                <i class="las la-map-marker"></i><a class="has-text-link"
                    href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event['prefecture'] + ' ' + event['place'])}"
                    target="_blank">${event['place']}</a></span>`
            : '';
        const orgAndPlace = org || gMapLink
            ? `<br/>${org}${org && gMapLink ? '｜' : ''}${gMapLink}`
            : '';

        $(`#simple-body-${formattedDate}`).append(`
            <tr class="${dataTag} filter-item" data-tag="${dataTag}">
                <td class="is-middle">
                    ${eventTimeSpan}
                    ${categoryTags}
                </td>
                <td>
                    ${newEventIcon}${updateIcon}${prefecture}${eventTitle}
                    ${orgAndPlace}
                </td>
            </tr>
        `);
    }
    // 最後の日付セクションを閉じる
    if (currentDate !== null) {
        $("#simple-events").append("</tbody></table></div>");
    }
}

function createTitle(event) {
    const detailHref = getEventDetailHref(event);
    return `
        <a class="" href="${detailHref}">
            <span class="is-size-65 has-text-weight-medium">${event['eventName']}${createAutoCreatedEventIcon(event)}</span></a>
    `;
}
