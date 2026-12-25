$(async function () {
    if ($('body').data('official-only')) {
        return;
    }
    appendTopPageCommonParts();
    if ($('#top-menu').length) {
        setupTopMenuCards();
    }
    await initSetting();
    createAreaFilter();
    createFilterResetEvent();
    initDateFilter();
    initCategoryFilter();
    if ($('#recent-videos').length) {
        topRecentVideosPromise = createRecentVideos();
    }
});

let topRecentVideos = [];
let topRecentVideosPromise = Promise.resolve();

function setupTopMenuCards() {
    const menuItems = [
        { title: '公式大会', href: './official/', image: './asset/menu/official.png', background: 'has-background-primary-90' },
        { title: 'ニュースブログ', href: 'https://blog.jajapatatas.com/', image: './asset/menu/blog.png', background: 'has-background-primary-90' },
        { title: 'サーキット型大会', href: './circuit/list/', image: './asset/menu/circuit.png', background: 'has-background-primary-90' },
        { title: '動画・ライブ', href: './video/', image: './asset/menu/video.png', background: 'has-background-primary-90' },
        { title: '最近追加したイベント', href: './recent/', image: './asset/menu/recent.png', background: 'has-background-primary-90' },
        { title: 'モルックオープン大会ヒストリー【参加型】', href: './points/', image: './asset/menu/points.png', background: 'has-background-danger-90' },
        { title: '画像ジェネレーター', href: 'https://tulos.jajapatatas.com/', image: './asset/menu/tulos.png', background: 'jaja-menu-tulos', textColor: 'has-text-light' },
    ];
    renderMenuCards('#top-menu', menuItems);
}

async function initSetting() {

    const prefecture = localStorage.getItem('areaFilter');
    var dateParam = fetchDefaultDateParam();
    await fetchTopPageEvents(true, {
        'prefecture': prefecture || '00',
        'calendarFrom': dateParam['from'],
        'calendarTo': dateParam['to'],
    });
}

function appendTopPageCommonParts() {
    appendCommonEventInfoForm();
    appendCommonSiteLinks({ excludeMenuCards: $('#top-menu').length > 0 });
    appendCommonGoogleAds();
}

// detailOpenEvent is provided by script/script.js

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
    initCommonDateFilter({
        onDateSelect: showVideosForDate,
    });
}

/**
 * 都道府県フィルタの設定
 */
function createAreaFilter() {
    createCommonAreaFilter();
}

/**
 * 最近の動画リストを取得
 */
async function createRecentVideos() {
    try {
        topRecentVideos = await fetchRecentVideos();
        appendRecentVideos(topRecentVideos.slice(0, 20));
    } catch (error) {
        console.error('Error fetching events:', error);
    }
}

async function showVideosForDate(date) {
    await topRecentVideosPromise;
    const [year, month, day] = date.split('-').map(Number);
    $('#videos-title').text('この日の動画・ライブ');
    $('#videos-subtitle').html(
        `${year}年${month}月${day}日に投稿・配信された動画・ライブの一覧 <a href="https://docs.google.com/forms/d/e/1FAIpQLSdPBFs0j5rdDV8-NAwpTcJeHu7vAXMKZSLewAdbAKnwCl_UYA/viewform?usp=publish-editor" target="_blank" class="has-text-weight-bold">掲載チャンネル追加の依頼はこちらまで</a>`
    );
    $('#recent-videos tbody').empty();
    appendRecentVideos(topRecentVideos.filter(video =>
        getEventDateInJapan({ eventDate: video.uoload_date }) === date
    ));
}

/**
 * イベント一覧を取得し設定する
 * @param {boolean} isInit 
 * @param {json} param 
 */
let topEventRequestId = 0;

async function fetchTopPageEvents(isInit, param) {
    const requestId = ++topEventRequestId;
    try {
        const events = await fetchNewEvents(isInit, param);
        if (requestId === topEventRequestId) appendEvents(events);
    } catch (error) {
        console.error('Error fetching events:', error);
        if (requestId === topEventRequestId) {
            $('#events').html('<p class="has-text-danger" role="status">イベント情報を取得できませんでした。</p>');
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
    $('#events').empty();

    // 新しいイベントを取得して表示
    await fetchTopPageEvents(false, param);
    applyCategoryFilter();
}

/**
 * 最近の動画リストを描画
 * @param {} videos 
 */
function appendRecentVideos(videos) {
    videos.sort((a, b) => b['uoload_date'] - a['uoload_date']);

    for (const i in videos) {
        const video = videos[i];

        // Format upload_date to JST (UTC+9) in yyyy-MM-dd format
        const formattedDate = getEventDateInJapan({ eventDate: video.uoload_date });

        $('#recent-videos').append(
            `<tr class="">
                <td class="is-middle" style="width: 120px;">
                    <a class="" href="${video.video_url}" target="_blank">
                        <img class="thumbnail p-0" src="${video.thumbnail_url}" />
                    </a>
                </td>
                <td class="is-middle">
                    <p class="is-size-65 m-0"><a class="" href="${video.video_url}" target="_blank">${video.video_title}</a></p>
                    <p class="subtitle is-size-7 has-text-grey m-0">
                        <i class="lar la-calendar"></i> ${formattedDate} <i class="las la-tv"></i> ${video.channel_name}
                    </p>
                </td>
            </tr>`
        );
    }

}

/**
 * イベント一覧を設定する
 * @param {json} events 
 */
function appendEvents(events, target = '#events', descending = false) {
    const container = $(target);
    let currentDate = null;
    let dateList = [];

    events.sort((a, b) => descending ? compareEventDates(b, a) : compareEventDates(a, b));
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

        // 日付が変わった場合に見出しを挿入
        if (currentDate !== formattedDate) {
            // 前の日付セクションを閉じる（最初以外）
            if (currentDate !== null) {
                container.append("</div></div>");
            }
            // 現在の日付のインデックスを取得
            const currentIndex = dateList.indexOf(formattedDate);

            // 前の日付と次の日付のリンクを作成
            const prevLink = currentIndex > 0 ?
                `<a href="javascript:void(0)" class="has-text-primary-50 is-size-65" onclick="smoothScroll('${"date-" + dateList[currentIndex - 1]}')">
                    <i class="las la-angle-left"></i>前の日
                </a>` : '';

            const nextLink = currentIndex < dateList.length - 1 ?
                `<a href="javascript:void(0)" class="has-text-primary-50 is-size-65" onclick="smoothScroll('${"date-" + dateList[currentIndex + 1]}')">
                    次の日<i class="las la-angle-right"></i>
                </a>` : '';
            const minWidth = "style='min-width: 80px;'";
            const youbiColor = youbi === '(土)' ? "has-text-info-50" : youbi === '(日)' ? "has-text-danger-50" : "";

            container.append(`
                <div id="date-${formattedDate}" class="">
                    <div class="notification is-primary is-light p-0 my-3">
                        <div class="p-2">
                            <div class="level is-mobile mb-0">
                                <div class="level-left" ${minWidth}>
                                    ${prevLink}
                                </div>
                                <div class="level-item has-text-centered">
                                    <p class="is-size-65 mb-0 has-text-weight-semibold">
                                        <i class="lar la-calendar"></i> ${formattedDate} <span class="${youbiColor}">${youbi}</span>
                                    </p>
                                </div>
                                <div class="level-right" ${minWidth}>
                                    ${nextLink}
                                </div>
                            </div>
                        </div>
                    </div>

                <div class="date-events p-0">
            `);
            lastDate = currentDate;
            currentDate = formattedDate;
        }

        container.find(`#date-${formattedDate} .date-events`).append(createEventCardHtml(event, i));
    }
    // 最後の日付セクションを閉じる
    if (currentDate !== null) {
        container.append("</div></div>");
    }
}

function createGoogleMapLink(event) {
    return event['place'] ?
        `<a class="has-text-link"
            href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event['prefecture'] + ' ' + event['place'])}"
            target="_blank"> ${event['place']}</a>` : '';
}

