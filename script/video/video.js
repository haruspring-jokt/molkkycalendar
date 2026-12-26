$(async function () {
    appendVideoPageCommonParts();
    initVideoFilter();
    createRecentVideos();
});

let videoTypeFilter = 'all';
let recentVideoList = [];

function appendVideoPageCommonParts() {
    appendCommonEventInfoForm();
    appendCommonSiteLinks();
    appendCommonGoogleAds();
}

function initVideoFilter() {
    $('.video-type-filter').click(function () {
        videoTypeFilter = $(this).data('video-filter');
        $('.video-type-filter')
            .removeClass('is-primary')
            .addClass('is-light')
            .attr('aria-pressed', 'false');
        $(this)
            .removeClass('is-light')
            .addClass('is-primary')
            .attr('aria-pressed', 'true');

        applyVideoFilter(videoTypeFilter);
    });
}

function applyVideoFilter(filter) {
    const videos = $('#recent-videos tbody tr');
    if (filter === 'video') {
        videos.show().filter('.short-video').hide();
    } else if (filter === 'short') {
        videos.hide().filter('.short-video').show();
    } else {
        videos.show();
    }
}

function getVideoDurationInSeconds(duration) {
    const parts = String(duration || '').split(':').map(Number);
    if (parts.length === 2) {
        const [minutes, seconds] = parts;
        return Number.isInteger(minutes) && minutes >= 0
            && Number.isInteger(seconds) && seconds >= 0 && seconds < 60
            ? minutes * 60 + seconds
            : null;
    }
    if (parts.length === 3) {
        const [hours, minutes, seconds] = parts;
        return Number.isInteger(hours) && hours >= 0
            && Number.isInteger(minutes) && minutes >= 0 && minutes < 60
            && Number.isInteger(seconds) && seconds >= 0 && seconds < 60
            ? hours * 3600 + minutes * 60 + seconds
            : null;
    }
    return null;
}

/**
 * 最近の動画リストを取得
 */
async function createRecentVideos() {
    try {
        recentVideoList = await fetchRecentVideos();
        appendRecentVideos(recentVideoList.slice(0, 100));
        initDateFilterCalendar({
            initialDate: getEventDateInJapan({ eventDate: new Date().toISOString() }),
            eventDates: new Set(recentVideoList
                .map(video => getEventDateInJapan({ eventDate: video.uoload_date }))
                .filter(Boolean)),
            selectedDate: '',
            itemLabel: '動画・ライブ',
            clearLabel: '日付選択を解除',
            onDateSelect: showVideosForDate,
            onClear: showRecentVideos,
            skipEventUpdate: true,
            scrollTarget: 'videos',
        });
    } catch (error) {
        console.error('Error fetching events:', error);
    }
}

function showVideosForDate(date) {
    const [year, month, day] = date.split('-').map(Number);
    $('#videos-title').text('この日の動画・ライブ');
    $('#videos-subtitle').html(
        `${year}年${month}月${day}日に投稿・配信された動画・ライブの一覧 <a href="https://docs.google.com/forms/d/e/1FAIpQLSdPBFs0j5rdDV8-NAwpTcJeHu7vAXMKZSLewAdbAKnwCl_UYA/viewform?usp=publish-editor" target="_blank" class="has-text-weight-bold">掲載チャンネル追加の依頼はこちらまで</a>`
    );
    renderVideoList(recentVideoList.filter(video =>
        getEventDateInJapan({ eventDate: video.uoload_date }) === date
    ));
}

function showRecentVideos() {
    $('#videos-title').text('モルック動画・ライブ');
    $('#videos-subtitle').html(
        '最近投稿された動画やライブ配信を表示 <a href="https://docs.google.com/forms/d/e/1FAIpQLSdPBFs0j5rdDV8-NAwpTcJeHu7vAXMKZSLewAdbAKnwCl_UYA/viewform?usp=publish-editor" target="_blank" class="has-text-weight-bold">掲載チャンネル追加の依頼はこちらまで</a>'
    );
    renderVideoList(recentVideoList.slice(0, 100));
}

/**
 * 最近の動画リストを描画
 * @param {} videos 
 */
function appendRecentVideos(videos) {
    renderVideoList(videos);
}

function renderVideoList(videos) {
    $('#recent-videos tbody').empty();
    videos.sort((a, b) => b['uoload_date'] - a['uoload_date']);

    for (const i in videos) {
        const video = videos[i];
        const durationSeconds = getVideoDurationInSeconds(video.video_duration);
        const isShort = /#shorts/i.test(String(video.video_title || ''))
            || (durationSeconds !== null && durationSeconds <= 60);
        const rowClass = isShort ? 'short-video' : '';

        // Format upload_date to JST (UTC+9) in yyyy-MM-dd format
        const formattedDate = getEventDateInJapan({ eventDate: video.uoload_date });

        $('#recent-videos').append(
            `<tr class="${rowClass}">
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
    applyVideoFilter(videoTypeFilter);
}
