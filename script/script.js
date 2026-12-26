

$(function () {
    commonPageSetting();
    // Check for click events on the navbar burger icon
    $(".navbar-burger").click(function () {
        // Toggle the "is-active" class on both the "navbar-burger" and the "navbar-menu"
        $(".navbar-burger").toggleClass("is-active");
        $(".navbar-menu").toggleClass("is-active");
    });
    initAmazonBox();
    // 共通の詳細開閉ハンドラを初期化
    if (typeof detailOpenEvent === 'function') {
        detailOpenEvent();
    }
});

/** 全ページ共通のヘッダーとフッターを追加する。 */
function commonPageSetting() {
    appendHeader();
    appendFooter();
    renderCalendarNavigation();
}

/** カレンダー各ページの連結メニューを表示する。 */
function renderCalendarNavigation() {
    const root = getRelativePathToSiteRoot();
    const items = [
        { page: 'top', title: 'トップ', path: '' },
        { page: 'official', title: '公式大会', path: 'official/' },
        { page: 'circuit', title: 'サーキット大会', path: 'circuit/list/' },
        { page: 'simple', title: 'シンプル表示', path: 'simple/' },
        { page: 'recent', title: '新しいイベント', path: 'recent/' },
        { page: 'video', title: '動画・ライブ', path: 'video/' }
    ];

    $('.jaja-calendar-navigation').each(function () {
        const currentPage = $(this).data('current');
        const visibleItems = currentPage === 'top'
            ? items.filter(item => item.page === 'top' || item.page === 'simple')
            : items;
        $(this).html(visibleItems.map(item => {
            const current = item.page === currentPage;
            return `<a class="button is-size-65 has-text-link${current ? ' is-static' : ''}" href="${root}${item.path}"${current ? ' aria-current="page"' : ''}>${item.title}</a>`;
        }).join(''));
    });
}

/** メニューカードを表示する。 */
function renderMenuCards(selector, menuItems) {
    $(selector).html(menuItems.map(({ title, href, image, background, textColor = '' }) => {
        const externalLink = new URL(href, location.href).origin !== location.origin;
        return `
        <a class="column is-half" href="${href}"${externalLink ? ' target="_blank" rel="noopener noreferrer"' : ''}>
            <div class="card">
                <div class="card-image">
                    <figure class="image is-3by1 jaja-menu-image">
                        <img src="${image}" alt="" style="object-fit: cover;">
                    </figure>
                </div>
                <div class="card-content px-3 pt-2 pb-3 ${background}">
                    <p class="title is-size-6 ${textColor}">${title}${externalLink ? ' <i class="las la-external-link-alt" aria-hidden="true"></i>' : ''}</p>
                </div>
            </div>
        </a>
    `;
    }).join(''));
}

/** 現在のページからサイトのルートまでの相対パスを返す。 */
function getRelativePathToSiteRoot() {
    const normalizedPath = (location.pathname || '/').replace(/index\.html$/i, '').replace(/\/+$/, '');
    const segments = normalizedPath.split('/').filter(Boolean);
    return segments.length === 0 ? './' : '../'.repeat(segments.length);
}

/** イベントデータで利用可能な識別子を優先順に取得する。 */
function getEventIdentifier(event) {
    return event?.serial ?? event?.id ?? event?.event_id ?? event?.eventId ?? event?.eventID ?? '';
}

/** イベント詳細ページへのリンクを作成する。 */
function getEventDetailHref(event) {
    const serial = getEventIdentifier(event);
    if (!serial) {
        return '#';
    }
    return `${getRelativePathToSiteRoot()}article/?serial=${encodeURIComponent(serial)}`;
}

/** 自動投稿されたイベントに表示するアイコンを作成する。 */
function createAutoCreatedEventIcon(event) {
    return event['isAutoCreated'] === true
        ? ' <i class="las la-robot has-text-primary" aria-label="自動投稿"></i>'
        : '';
}

/** 詳細欄を開閉する共通のクリック操作を登録する。 */
function detailOpenEvent() {
    $(document).on('click', '.jaja-display-click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        const $click = $(this);
        const $target = $click.nextAll('.jaja-display-target').first();
        if (!$target.length) return;

        // アイコン要素（最初の .las を想定）
        const $icon = $click.find('i.las').first();

        if ($target.hasClass('jaja-display-none')) {
            // 開く
            $target.removeClass('jaja-display-none');
            if ($icon.length) {
                $icon.removeClass('la-angle-right').addClass('la-angle-down');
            }
        } else {
            // 閉じる
            $target.addClass('jaja-display-none');
            if ($icon.length) {
                $icon.removeClass('la-angle-down').addClass('la-angle-right');
            }
        }
    });
}

/** イベント画像または代替画像のHTMLを作成する。 */
function createImageDiv(event, i, href = getEventDetailHref(event)) {
    if (event['image']) {
        return `
            <figure class="image is-fullwidth jaja-card-image">
                <a class="" href="${href}">
                    <img src="${event['image']}" alt="image of ${event['eventName']}" />
                </a>
            </figure>
        `;
    } else {
        return `
            <figure class="image is-fullwidth jaja-card-image-default">
                <img src="https://bulma.io/assets/images/placeholders/1280x960.png"
                    alt="Placeholder image" />
            </figure>
        `;
    }
}

/** 特集記事がある場合に記事へのリンクを作成する。 */
function createArticleLink(article) {
    if (article) {
        return `<a href="${article}" target="_blank" class="card-footer-item is-size-65 p-2 has-text-weight-bold"><i
                class="las la-link"></i>特集</a>`;
    } else {
        return '';
    }
}

/** 特集記事または注目指定がある場合に注目ラベルを作成する。 */
function createDetailLabel(article, pickupSerial) {
    if (article || pickupSerial) {
        return `
            <span class="tag m-1 is-warning shadow has-text-weight-bold">注目</span>
        `;
    } else {
        return '';
    }
}

/** トップページ基準のイベントカードHTMLを作成する。 */
function createEventCardHtml(event, index = 0, options = {}) {
    const eventDate = new Date(event['eventDate']);
    const hasValidDate = !Number.isNaN(eventDate.getTime());
    const formattedDate = hasValidDate
        ? `${eventDate.getFullYear()}-${eventDate.getMonth() + 1}-${eventDate.getDate()}`
        : '';
    const week = ['日', '月', '火', '水', '木', '金', '土'];
    const weekday = hasValidDate ? `(${week[eventDate.getDay()]})` : '';
    const weekdayColor = weekday === '(土)' ? 'has-text-info-50' : weekday === '(日)' ? 'has-text-danger-50' : '';
    const eventTime = [event['eventStart'], event['eventEnd']].filter(Boolean).join(' - ');
    const category = event['category'];
    const categoryColor = {
        '大会': 'is-link',
        '大会（長期）': 'is-success',
        '体験会': 'is-light',
        '練習会': 'is-light',
        'ブース': 'is-light',
        'その他': 'is-light'
    }[category] || 'is-light';
    const dataTag = createDataTag(event);
    const hasCircuit = Boolean(event['circuitId'] && event['circuitName']);
    const detailHref = getEventDetailHref(event);
    const safeHref = escapeEventCardHtml(detailHref);
    const safeEvent = {
        ...event,
        image: escapeEventCardHtml(event['image']),
        eventName: escapeEventCardHtml(event['eventName'])
    };
    const imageArea = createImageDiv(safeEvent, index, safeHref);
    const prefectureName = event['prefecture']
        ? (event['prefecture'].slice(-3) === 'その他' ? event['prefecture'].slice(0, -3) : event['prefecture'])
        : '';
    const prefecture = prefectureName
        ? `<span class="tag m-1 is-primary is-light shadow has-text-weight-bold">${escapeEventCardHtml(prefectureName)}</span>`
        : '';
    const categoryLabel = category
        ? hasCircuit && isCompetition(category)
            ? `<span class="tags has-addons m-1">
                <span class="tag ${categoryColor} shadow has-text-weight-bold">${escapeEventCardHtml(category)}</span>
                <span class="tag has-background-grey has-text-light shadow has-text-weight-bold">サーキット</span>
            </span>`
            : `<span class="tag m-1 ${categoryColor} shadow has-text-weight-bold">${escapeEventCardHtml(category)}</span>`
        : '';
    const composition = event['composition'] && isCompetition(category)
        ? `<span class="tag m-1 is-light shadow has-text-weight-bold">${escapeEventCardHtml(event['composition'])}</span>`
        : '';
    const detailLabel = createDetailLabel(event['article'], event['pickupSerial']);

    const now = new Date();
    const updateDateObj = new Date(event['updateDate']);
    const hasValidUpdateDate = !Number.isNaN(updateDateObj.getTime());
    const isNew = isNewCommonEvent(event, now);
    const isUpdated = hasValidUpdateDate && isRecentCommonEvent(isNew, now, updateDateObj);
    const newEventIcon = isNew ? '<i class="las la-leaf has-text-success"></i>' : '';
    const updateIcon = isUpdated ? '<i class="las la-angle-double-up has-text-info"></i>' : '';
    const seriesName = hasCircuit
        ? `<a class="has-text-link" href="${getRelativePathToSiteRoot()}circuit/race/?cirid=${encodeURIComponent(event['circuitId'])}"><i class="las la-flag-checkered"></i> ${escapeEventCardHtml(event['circuitName'])}</a>／`
        : event['seriesName']
            ? `<span><i class="las la-scroll"></i> ${escapeEventCardHtml(event['seriesName'])}</span>／`
            : '';
    const org = event['org']
        ? event['orgId']
            ? `<a href="/organizer/?orgId=${encodeURIComponent(event['orgId'])}" class="has-text-link"><i class="las la-user"></i> ${escapeEventCardHtml(event['org'])}</a>`
            : `<i class="las la-user"></i> ${escapeEventCardHtml(event['org'])}`
        : '';
    const title = escapeEventCardHtml(event['eventName'] || '名称未設定');
    const eventTitle = `<a class="text-" href="${safeHref}">${title}${createAutoCreatedEventIcon(event)}</a>`;

    const detailRows = [];
    if (event['place']) {
        const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${event['prefecture'] || ''} ${event['place']}`)}`;
        detailRows.push(`<p class="is-size-7 my-1">${createDefaultTagClass('会場')}<a class="has-text-link" href="${mapUrl}" target="_blank">${escapeEventCardHtml(event['place'])}</a></p>`);
    }
    if (isCompetition(category)) {
        const compositionText = createComposition(
            event['composition'] || '', event['maxMember'] || '', event['minMember'] || '', event['rule'] || ''
        ).trim();
        if (compositionText) {
            detailRows.push(`<p class="is-size-7 my-1">${createDefaultTagClass('ルール')}${escapeEventCardHtml(compositionText)}</p>`);
        }
        if (event['teamNum']) {
            detailRows.push(`<p class="is-size-7 my-1">${createDefaultTagClass('定員')}${escapeEventCardHtml(event['teamNum'])}</p>`);
        }
        if (event['entryStart']) {
            detailRows.push(`<p class="is-size-7 my-1">${createDefaultTagClass('エントリー')}${escapeEventCardHtml(event['entryStart'])}</p>`);
        }
    }
    if (event['entryFee']) {
        detailRows.push(`<p class="is-size-7 my-1">${createDefaultTagClass('参加費')}${escapeEventCardHtml(event['entryFee'])}</p>`);
    }
    const remarks = [event['entryRemarks'], event['remarks']].filter(Boolean)
        .map(value => escapeEventCardHtml(value).replace(/\r\n|\r|\n/g, '<br>'))
        .join('<br>');
    if (remarks) {
        detailRows.push(`<div class="notification p-0 my-2 mx-1 is-size-7 has-background-white-ter"><p class="p-2">${remarks}</p></div>`);
    }
    if (hasValidUpdateDate) {
        const updateDate = `${updateDateObj.getFullYear()}-${updateDateObj.getMonth() + 1}-${updateDateObj.getDate()}`;
        detailRows.push(`<p class="is-size-8 has-text-grey mt-1">${isUpdated || isNew ? '<span class="has-text-success">' : ''}更新日: ${updateDate}${isUpdated || isNew ? '</span>' : ''}</p>`);
    }
    const details = detailRows.length
        ? `<div class="content">
                <p class="is-fullwidth has-text-primary is-size-65 jaja-display-click mb-1 has-text-weight-semibold">
                    <span class="jaja-display-click-text">くわしくみる</span>
                    <i class="las la-angle-right is-size-6 ml-2 pt-1 has-text-primary"></i></p>
                <div class="jaja-display-none jaja-display-target">
                    <div class="jaja-event-card-detail-list py-1 pl-1 jaja-event-detail-border">${detailRows.join('')}</div>
                </div>
            </div>`
        : '';
    const source = event['source']
        ? `<a href="${escapeEventCardHtml(event['source'])}" target="_blank" rel="noopener noreferrer" class="card-footer-item is-size-65 p-2 has-text-weight-bold"><i class="las la-link"></i>ソース</a>`
        : '';
    const gCalLink = hasValidDate
        ? `<a href="${escapeEventCardHtml(createGoogleCalendarLink(event['eventDate'], event['eventStart'], event['eventEnd'], event['eventName'], event['article'] || event['source']))}" target="_blank" rel="noopener noreferrer" class="card-footer-item is-size-65 p-2 has-text-weight-bold"><i class="las la-plus-circle"></i>カレンダー</a>`
        : '';
    const articleLink = createArticleLink(event['article']);
    const footer = source || gCalLink || articleLink
        ? `<footer class="card-footer">${source}${gCalLink}${articleLink}</footer>`
        : '';
    const extraClass = options.cardClass ? ` ${options.cardClass}` : '';
    const interactiveAttributes = options.interactive
        ? ` data-href="${safeHref}" role="group" aria-label="${title}の詳細" tabindex="0"`
        : '';

    return `
        <div class="card filter-item ${dataTag} mb-3${extraClass}" data-tag="${dataTag}"${interactiveAttributes}>
            <div class="card-image">
                <div class="tag-overlay jaja-tags">${prefecture}${categoryLabel}${composition}${detailLabel}</div>
                ${imageArea}
            </div>
            <div class="card-content px-3 py-1">
                <div class="content">
                    ${hasValidDate ? `<span class="subtitle is-size-65 is-middle"><i class="lar la-calendar"></i> ${formattedDate} <span class="${weekdayColor}">${weekday}</span> ${escapeEventCardHtml(eventTime)}</span>` : ''}
                    <p class="title is-5 mb-0 mt-1 has-text-link">${newEventIcon}${updateIcon}${eventTitle}</p>
                    ${seriesName || org ? `<p class="subtitle is-size-7 has-text-grey mb-2 mt-0">${seriesName}${org}</p>` : ''}
                    ${details}
                </div>
            </div>
            ${footer}
        </div>
    `;
}

function createDefaultTagClass(name) {
    return `<span class="tag narrow mx-1 is-light p-1 has-text-weight-semibold">${name}</span>`;
}

function escapeEventCardHtml(value) {
    if (value === undefined || value === null) {
        return '';
    }
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/*
 * ===================================================
 * 全ページの共通設定
 * ===================================================
 */

/**
 * ヘッダー追加
 */
function appendHeader() {
    // リンク設定をオブジェクトに統一
    const links = {
        top: "./",
        logo: "./asset/logo.png",
        recent: "./recent/",
        simple: "./simple/",
        video: "./video/",
        circuit: "./circuit/list/",
        official: "./official/",
        points: "./points/",
        jajablog: JajaConstants.blog,
        twitter: JajaConstants.twitter,
        youtube: JajaConstants.youtube,
        suzuri: JajaConstants.suzuri,
        tulos: JajaConstants.tulos,
        archive2026: JajaConstants.archive2026,
        archive2025: JajaConstants.archive2025,
        archive2024: JajaConstants.archive2024,
        archive2023: JajaConstants.archive2023,
        formFormat: JajaConstants.formFormat,
        formFree: JajaConstants.formFree,
        scoresheet: JajaConstants.scoresheet,
        molkkyprime: JajaConstants.molkkyprime,
    };

    // 階層調整処理
    const addPath = getRelativePathToSiteRoot();
    Object.keys(links).forEach((key) => {
        if (!links[key].startsWith("http")) {
            links[key] = addPath + links[key];
        }
    });

    // ヘッダーHTMLをテンプレートリテラルで定義
    const headerHtml = `
        <nav class="navbar is-fixed-top is-primary" role="navigation" aria-label="main navigation">
            <div class="navbar-brand">
                <a class="navbar-item" href="${links.top}">
                    <img src="${links.logo}" alt="jajapatatas logo" />
                </a>
                <a role="button" class="navbar-burger" aria-label="menu" aria-expanded="false" data-target="navbarBasicExample">
                    <span aria-hidden="true" class="has-text-light"></span>
                    <span aria-hidden="true" class="has-text-light"></span>
                    <span aria-hidden="true" class="has-text-light"></span>
                    <span aria-hidden="true" class="has-text-light"></span>
                </a>
            </div>
            <div id="navbarBasicExample" class="navbar-menu">
                <div class="navbar-start">
                    <a class="navbar-item has-text-light" href="${links.recent}">新規イベント</a>
                    <a class="navbar-item has-text-light" href="${links.points}">OP大会ヒストリー</a>
                    <a class="navbar-item has-text-light" href="${links.tulos}">画像作成</a>
                    <div class="navbar-item has-dropdown is-hoverable">
                        <a class="navbar-link has-text-light">More</a>
                        <div class="navbar-dropdown">
                            <a class="navbar-item has-text-primary-50" href="${links.jajablog}" target="_blank">全国モルックカレンダーニュースブログ</a>
                            <a class="navbar-item has-text-primary-50" href="${links.official}" target="_blank">公式大会</a>
                            <a class="navbar-item has-text-primary-50" href="${links.circuit}" target="_blank">サーキット型大会</a>
                            <a class="navbar-item has-text-primary-50" href="${links.simple}" target="_blank">シンプル版</a>
                            <a class="navbar-item has-text-primary-50" href="${links.video}" target="_blank">動画・ライブ</a>
                            <a class="navbar-item has-text-primary-50" href="${links.formFormat}" target="_blank">掲載申請フォーム</a>
                            <a class="navbar-item has-text-primary-50" href="${links.formFree}" target="_blank">掲載申請フォーム（フリーフォーマット）</a>
                            <a class="navbar-item has-text-primary-50" href="${links.formOther}" target="_blank">その他お問い合わせ</a>
                            <a class="navbar-item has-text-primary-50" href="${links.archive2026}" target="_blank">過去のイベント 2026年版</a>
                            <a class="navbar-item has-text-primary-50" href="${links.archive2025}" target="_blank">過去のイベント 2025年版</a>
                            <a class="navbar-item has-text-primary-50" href="${links.archive2024}" target="_blank">過去のイベント 2024年版</a>
                            <a class="navbar-item has-text-primary-50" href="${links.archive2023}" target="_blank">過去のイベント 2023年版</a>
                        </div>
                    </div>
                </div>
                <div class="navbar-end">
                    <div class="navbar-item">
                        <div class="buttons columns">
                            <a class="column button is-info" target="_blank" href="${links.twitter}">Twitter(X)</a>
                            <a class="column button is-danger" target="_blank" href="${links.youtube}"><span class="has-text-light">YouTube</span></a>
                            <a class="column button is-dark" target="_blank" href="${links.suzuri}">SUZURI</a>
                        </div>
                    </div>
                </div>
            </div>
        </nav>
    `;

    // ヘッダーを追加
    $("#jaja-header").append(headerHtml);
}

/**
 * フッター追加
 */
function appendFooter() {
    // 基本リンク設定
    const links = {
        top: "./",
        logo: "./asset/logo.png",
        recent: "./recent/",
        simple: "./simple/",
        video: "./video/",
        circuit: "./circuit/list/",
        official: "./official/",
        points: "./points/",
        jajablog: JajaConstants.blog,
        twitter: JajaConstants.twitter,
        youtube: JajaConstants.youtube,
        suzuri: JajaConstants.suzuri,
        tulos: JajaConstants.tulos,
        archive2026: JajaConstants.archive2026,
        archive2025: JajaConstants.archive2025,
        archive2024: JajaConstants.archive2024,
        archive2023: JajaConstants.archive2023,
        formFormat: JajaConstants.formFormat,
        formFree: JajaConstants.formFree,
        scoresheet: JajaConstants.scoresheet,
        molkkyprime: JajaConstants.molkkyprime,
    };

    // 階層によるパス調整
    const addPath = getRelativePathToSiteRoot();
    Object.keys(links).forEach((key) => {
        if (!links[key].startsWith("http")) {
            links[key] = addPath + links[key];
        }
    });

    const textSize = "is-size-65";
    const textClass = "has-text-light";
    // フッターHTMLを一括生成
    const footerHtml = `
        <div class="columns" id="site-map">
            <ul class="content column has-text-light"><strong class="has-text-weight-bold has-text-light">全国モルックカレンダー</strong>
                <li><a class="content ${textSize} ${textClass}" href="${links.top}">トップ</a></li>
                <li><a class="content ${textSize} ${textClass}" href="${links.recent}">新規イベント</a></li>
                <li><a class="content ${textSize} ${textClass}" href="${links.simple}">シンプル版</a></li>
                <li><a class="content ${textSize} ${textClass}" href="${links.video}">動画・ライブ</a></li>
                <li><a class="content ${textSize} ${textClass}" href="${links.circuit}">サーキット型大会</a></li>
                <li><a class="content ${textSize} ${textClass}" href="${links.official}">公式大会</a></li>
                <li><a class="content ${textSize} ${textClass}" href="${links.points}">OP大会ヒストリー</a></li>
                <li><a class="content ${textSize} ${textClass}" href="${links.tulos}">モルック画像ジェネレーター</a></li>
                <li><a class="content ${textSize} ${textClass}" href="${links.archive2026}" target="_blank">過去のイベント 2026年版</a></li>
                <li><a class="content ${textSize} ${textClass}" href="${links.archive2025}" target="_blank">過去のイベント 2025年版</a></li>
                <li><a class="content ${textSize} ${textClass}" href="${links.archive2024}" target="_blank">過去のイベント 2024年版</a></li>
                <li><a class="content ${textSize} ${textClass}" href="${links.archive2023}" target="_blank">過去のイベント 2023年版</a></li>
            </ul>
            <ul class="content column has-text-light"><strong class="has-text-weight-bold has-text-light">主催者向けイベント掲載申請</strong>
                <li><a class="content ${textSize} ${textClass}" href="${links.formFormat}" target="_blank">掲載申請フォーム</a></li>
                <li><a class="content ${textSize} ${textClass}" href="${links.formFree}" target="_blank">掲載申請フォーム（フリーフォーマット）</a></li>
                <li><a class="content ${textSize} ${textClass}" href="${links.formOther}" target="_blank">その他お問い合わせ</a></li>
            </ul>
            <ul class="content column has-text-light"><strong class="has-text-weight-bold has-text-light">リンク</strong>
                <li><a class="content ${textSize} ${textClass}" href="${links.youtube}" target="_blank">YouTube</a></li>
                <li><a class="content ${textSize} ${textClass}" href="${links.twitter}" target="_blank">Twitter(X)</a></li>
                <li><a class="content ${textSize} ${textClass}" href="${links.suzuri}" target="_blank">SUZURI</a></li>
                <li><a class="content ${textSize} ${textClass}" href="${links.jajablog}" target="_blank">全国モルックカレンダーニュースブログ</a></li>
                <li><a class="content ${textSize} ${textClass}" href="${links.scoresheet}" target="_blank">モルック用スコアシートPDF</a></li>
                <li><a class="content ${textSize} ${textClass}" href="${links.molkkyprime}" target="_blank">モルック関東プライムリーグ</a></li>
            </ul>
        </div>
        <p class="content is-size-7 has-text-light is-pulled-right">2024 全国モルックカレンダー Mölkky clan jaja patatas</p>
    `;

    // フッターに追加
    $("#jaja-footer").append(footerHtml);
    $('.footer').addClass('has-background-primary');
}

/** イベント掲載申請とお問い合わせへの共通導線を追加する。 */
function appendCommonEventInfoForm() {
    $(".jaja-calendar-event-info-form").append(`
            <p class="m-2">
                <button type="button" class="button is-success has-text-white-bis is-fullwidth is-small" id="open-immediate-event-post-modal">
                    <i class="las la-bolt mx-1 is-size-5"></i>イベント掲載（認証済み主催者向け）
                </button>
            </p>
            <p class="m-2">
                <a class=""
                    href="${JajaConstants.formFormat}"
                    target="_blank"><button class="button is-success is-fullwidth is-outlined is-small">
                        <i class="las la-file-upload mx-1 is-size-5 has-text-success"></i>イベント掲載申請（項目別）</button></a>
            </p>
            <p class="m-2">
                <a class=""
                    href="${JajaConstants.formFree}"
                    target="_blank"><button class="button is-success is-fullwidth is-outlined is-small">
                        <i class="las la-file-upload mx-1 is-size-5 has-text-success"></i>イベント掲載申請（フリーフォーム）</button></a>
            </p>
            <p class="m-2">
                <a class=""
                    href="${JajaConstants.formOther}"
                    target="_blank"><button class="button is-success is-fullwidth is-outlined is-small">
                        <i class="las la-file-upload mx-1 is-size-5 has-text-success"></i>その他各種お問い合わせ</button></a>
            </p>
        `);
    appendImmediateEventPostModal();
}

/** ポイントランキングページに共通リンクを追加する。 */
function appendCommonPointsSiteLinks() {
    const depth = location.pathname.split("/").length - 1;
    const addPath = (depth === 2 ? "../" : depth === 3 ? "../../" : "");
    $(".jaja-calendar-points-site-links").append(`
            <p class="m-2">
                <a class="" href="${addPath}"><button class="button is-primary is-fullwidth is-small">
                        <i class="las la-calendar-check mx-1 is-size-5 has-text-light"></i>
                        <span class="has-text-light">全国モルックカレンダートップ</span></button></a>
            </p>
            <p class="m-2">
                <a class="" href="${JajaConstants.blog}" target="_blank"><button
                        class="button is-primary is-fullwidth is-small"><i
                            class="las la-newspaper mx-1 is-size-5 has-text-light"></i>
                        <span class="has-text-light">全国モルックカレンダーニュースブログ</span></button></a>
            </p>
            <p class="m-2">
                <a class="" href="${JajaConstants.twitter}" target="_blank"><button
                        class="button is-info is-fullwidth is-small"><i
                            class="lab la-twitter mx-1 is-size-5"></i><span class="">X（Twitter）
                            @molkkycalendar</span></button></a>
            </p>
            <p class="m-2">
                <a class="" href="${JajaConstants.scoresheet}"
                    target="_blank"><button class="button is-info is-fullwidth is-small">
                        <i class="las la-file-pdf mx-1 is-size-5"></i>
                        <span class="">モルック用スコアシートPDF</span></button></a>
            </p>
        `);
}

/** ポイントランキング向けの申請フォームへのリンクを追加する。 */
function appendCommonPointsInfoForm() {
    $(".jaja-calendar-points-info-form").append(`
            <p class="m-2">
                <a class="" href="https://forms.gle/Kx1eHh6WjE5MMCJL9" target="_blank"><button
                        class="button is-danger is-fullwidth is-small"><i
                            class="las la-file-upload mx-1 is-size-5 has-text-light"></i>
                        <span class="has-text-light">大会結果申請フォーム</span></button></a>
            </p>
            <p class="m-2">
                <a class="" href="${document.location.origin}/points/tournament/list"><button
                        class="button is-dark is-fullwidth is-small is-outlined"><i
                            class="las la-medal mx-1 is-size-5"></i>
                        <span class="">大会結果一覧</span></button></a>
            </p>
            <p class="m-2">
                <a class="" href="https://blog.jajapatatas.com/entry/announce/pointsystem"
                    target="_blank"><button class="button is-dark is-fullwidth is-small is-outlined">
                        <i class="las la-question mx-1 is-size-5"></i>申請方法について</button></a>
            </p>
        `);
    $('.jaja-calendar-points-info-form[data-show-contact]').append(`
            <p class="m-2">
                <a href="${JajaConstants.formOther}" target="_blank"><button
                        class="button is-dark is-fullwidth is-small is-outlined">
                        <i class="las la-file-upload mx-1 is-size-5"></i>その他各種お問い合わせ</button></a>
            </p>
        `);
}

/** カレンダーに共通の関連サイトへのリンクを追加する。 */
function appendCommonSiteLinks({ excludeMenuCards = false } = {}) {
    const depth = location.pathname.split("/").length - 1;
    const addPath = (depth === 2 ? "../." : depth === 3 ? "../../." : "") + "/points";
    const cardLinks = excludeMenuCards ? '' : `
            <p class="m-2">
                <a class="" href="${addPath}"><button class="button is-danger is-fullwidth is-small">
                        <i class="las la-trophy has-text-light mx-1 is-size-5"></i>
                        <span class="has-text-light">モルックオープン大会ヒストリー</span></button></a>
            </p>
            <p class="m-2">
                <a class="" href="${JajaConstants.blog}" target="_blank"><button
                        class="button is-primary is-fullwidth is-small"><i
                            class="las la-newspaper mx-1 is-size-5 has-text-light"></i>
                        <span class="has-text-light">全国モルックカレンダーニュースブログ</span></button></a>
            </p>
        `;
    $(".jaja-calendar-site-links").append(`
            ${cardLinks}
            <p class="m-2">
                <a class="" href="${JajaConstants.twitter}" target="_blank"><button
                        class="button is-info is-fullwidth is-small"><i
                            class="lab la-twitter mx-1 is-size-5"></i><span class="">X（Twitter）
                            @molkkycalendar</span></button></a>
            </p>
            <p class="m-2">
                <a class="" href="${JajaConstants.scoresheet}"
                    target="_blank"><button class="button is-info is-fullwidth is-small">
                        <i class="las la-file-pdf mx-1 is-size-5"></i>
                        <span class="">モルック用スコアシートPDF</span></button></a>
            </p>
        `);
}

/** 共通の広告表示欄を追加する。 */
function appendCommonGoogleAds() {
    $(".jaja-calendar-google-ads").append(`
            <script async
                src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8922718369591652"
                crossorigin="anonymous"></script>
            <!-- 横長 タイプA -->
            <ins class="adsbygoogle" style="display:ruby-text" data-ad-client="ca-pub-8922718369591652"
                data-ad-slot="9630561909" data-ad-format="horizontal" data-full-width-responsive="false"></ins>
            <script>
                (adsbygoogle = window.adsbygoogle || []).push({});
            </script>
        `);
}

/**
 * 共通Amazonリンク作成
 * @returns 
 */
function initAmazonBox() {
    const amazons = JajaConstants.amazonBoxList;
    if (!amazons || amazons.length === 0) {
        return;
    }
    const randIndex = Math.floor(Math.random() * amazons.length);
    const item = amazons[randIndex];
    $(".amazon-box").append(`
        <article class="media">
            <div class="media-left">
                <figure class="image is-96x96">
                    <img src="${item.img}"
                        alt="${item.title}"
                        title="${item.title}" />
                </figure>
            </div>
            <div class="media-content">
                <div class="content">
                    <p class="is-size-65">
                        <a href="${item.link}"
                            target="_blank" rel="sponsored noopener">${item.title}</a>
                        <br /><span>${item.org}</span>
                        <br /><span class="is-size-65 subtitle">
                            <a href="${item.link}"
                                target="_blank" rel="sponsored noopener">Amazon</a></span>
                    </p>
                </div>
            </div>
        </article>`);
}

/*
 * ===================================================
 * Google Cloud Storageからの取得処理
 * ===================================================
 */

const eventJsonRequests = new Map();
let dateFilterEventRequestId = 0;

function getCurrentEventYear() {
    return Number(new Intl.DateTimeFormat('en', { timeZone: 'Asia/Tokyo', year: 'numeric' }).format(new Date()));
}

/** 同じJSONの重複取得を防ぎ、失敗した場合は再試行できるようにする。 */
function fetchEventJson(year) {
    const key = year === undefined ? 'current' : String(year);
    if (!eventJsonRequests.has(key)) {
        const url = year === undefined
            ? JajaConstants.molkkyCalendarStorage.events
            : JajaConstants.molkkyCalendarStorage.eventsForYear(year);
        const request = new Promise((resolve, reject) => {
            $.ajax({ url, type: 'GET', dataType: 'json' })
                .done(datas => {
                    if (!Array.isArray(datas)) {
                        reject(new Error(`Invalid event list format: ${url}`));
                        return;
                    }
                    resolve(datas);
                })
                .fail((jqXHR, textStatus) => reject(new Error(`Failed to fetch ${url}: ${textStatus}`)));
        });
        eventJsonRequests.set(key, request);
        request.catch(() => eventJsonRequests.delete(key));
    }
    return eventJsonRequests.get(key);
}

function getPastEventYears(fromYear, toYear = getCurrentEventYear() - 1) {
    const years = [];
    for (let year = Math.min(toYear, getCurrentEventYear() - 1);
        year >= Math.max(fromYear, JajaConstants.molkkyCalendarStorage.firstEventYear); year--) {
        years.push(year);
    }
    return years;
}

/** 同一イベントが移行中に複数のJSONにある場合は、先に読み込んだデータを優先する。 */
function mergeEventLists(...lists) {
    const seen = new Set();
    return lists.flat().filter(event => {
        const id = getEventIdentifier(event);
        if (id === '' || id === null || id === undefined) {
            return true;
        }
        const key = String(id);
        if (seen.has(key)) {
            return false;
        }
        seen.add(key);
        return true;
    });
}

async function fetchEventsForYears(years, onUpdate) {
    let events = await fetchEventJson();
    if (onUpdate) onUpdate(events, years.length);
    for (const [index, year] of years.entries()) {
        events = mergeEventLists(events, await fetchEventJson(year));
        if (onUpdate) onUpdate(events, years.length - index - 1);
    }
    return events;
}

function compareEventDates(a, b) {
    return getEventDateInJapan(a).localeCompare(getEventDateInJapan(b))
        || (Number(a.sortKey) - Number(b.sortKey) || 0);
}

/**
 * 最近のカレンダーイベント取得
 * @param {*} isInit 
 * @param {*} param 
 * @returns 
 */
async function fetchRecentEvents(isInit, param) {
    const publicUrl = JajaConstants.molkkyCalendarStorage.recent;
    return new Promise((resolve, reject) => {
        $.ajax({
            url: publicUrl,
            type: 'GET',
            dataType: 'json'
        }).done(function (datas) {
            const filteredDatas = datas.filter((event) => {
                return true;
            });
            resolve(filteredDatas);
        })
            .fail(function (jqXHR, textStatus, errorThrown) {
                reject(new Error(`Failed to fetch events: ${textStatus}`));
            });
    });
}

/**
 * 新規追加されたカレンダーイベントの取得
 * @param {*} isInit 
 * @param {*} param 
 * @returns 
 */
async function fetchNewEvents(isInit, param) {
    const requestId = ++dateFilterEventRequestId;
    try {
        const fromYear = Number(String(param.calendarFrom || '').slice(0, 4));
        const toYear = Number(String(param.calendarTo || '').slice(0, 4));
        const years = fromYear && toYear ? getPastEventYears(fromYear, toYear) : [];
        const datas = await fetchEventsForYears(years);
        if (requestId === dateFilterEventRequestId) {
            dateFilterCalendarEvents = mergeEventLists(datas, dateFilterCalendarEvents || []);
            refreshDateFilterCalendar();
        }
        return datas.filter(event => {
            const isCorrectSk = isInit ? event.sk.slice(0, 1) == "0" : true;
            const eventDate = getEventDateInJapan(event);
            const isPrefectureMatch = param.prefecture === "00" || isEqualsPrefectureCodeAndName(param.prefecture, event.prefecture);
            return isCorrectSk && eventDate && param.calendarFrom && param.calendarTo
                && eventDate >= param.calendarFrom && eventDate <= param.calendarTo && isPrefectureMatch;
        });
    } catch (error) {
        if (requestId === dateFilterEventRequestId) {
            dateFilterCalendarEvents = null;
            refreshDateFilterCalendar();
        }
        throw error;
    }
}

/** 開催日時を日本時間の yyyy-MM-dd に変換する。不正な日時は空文字を返す。 */
function getEventDateInJapan(event) {
    const eventTime = new Date(event.eventDate).getTime();
    return Number.isNaN(eventTime)
        ? ''
        : new Date(eventTime + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** 主催者IDに一致する主催者情報を取得する。 */
async function fetchOrganizerById(orgId) {
    const publicUrl = JajaConstants.molkkyCalendarStorage.org;
    return new Promise((resolve, reject) => {
        $.ajax({
            url: publicUrl,
            type: 'GET',
            dataType: 'json'
        }).done(function (datas) {
            const organizer = datas.find((item) => String(item.orgId || '').toUpperCase() === String(orgId || '').toUpperCase());
            resolve(organizer);
        }).fail(function (jqXHR, textStatus, errorThrown) {
            reject(new Error(`Failed to fetch organizer: ${textStatus}`));
        });
    });
}

/** 主催者IDに一致するイベントを取得する。 */
async function fetchEventsByOrgId(orgId, onUpdate) {
    const filterEvents = events => events.filter(event => String(event.orgId || '').toUpperCase() === String(orgId || '').toUpperCase());
    const years = getPastEventYears(JajaConstants.molkkyCalendarStorage.firstEventYear);
    const events = await fetchEventsForYears(years, onUpdate && (datas => onUpdate(filterEvents(datas))));
    return filterEvents(events);
}

/**
 * 最近の動画リスト取得
 * @returns 
 */
async function fetchRecentVideos(num) {
    const publicUrl = JajaConstants.molkkyCalendarStorage.recentVideos;
    return new Promise((resolve, reject) => {
        $.ajax({
            url: publicUrl,
            type: 'GET',
            dataType: 'json'
        }).done(function (datas) {
            const filteredDatas = datas.filter((event) => {
                return true;
            });
            if (filteredDatas.length > num) {
                resolve(filteredDatas.slice(0, num));
            } else {
                resolve(filteredDatas)
            }
        })
            .fail(function (jqXHR, textStatus, errorThrown) {
                reject(new Error(`Failed to fetch events: ${textStatus}`));
            });
    });
}

/**
 * ポイントランキングページの順位表データを返す
 * @param {String} season シーズンキー。例: 2526, 2627
 * @returns 順位表データ
 */
async function fetchStandings(season = JajaConstants.currentSeason) {
    const publicUrl = JajaConstants.molkkyCalendarStorage.points.getSeasonUrl(season);
    return new Promise((resolve, reject) => {
        $.ajax({
            url: publicUrl,
            type: 'GET',
            dataType: 'json'
        }).done(function (datas) {
            const filteredDatas = datas.filter((event) => {
                return true;
            });
            resolve(filteredDatas);
        })
            .fail(function (jqXHR, textStatus, errorThrown) {
                reject(new Error(`Failed to fetch standings for season ${season}: ${textStatus}`));
            });
    });
}

/**
 * ポイントランキング 選手別結果一覧取得
 * @param {*} playerId 
 * @returns 
 */
async function fetchPointsDetailByPlayer(playerId) {
    const publicUrl = JajaConstants.molkkyCalendarStorage.points.results;
    return new Promise((resolve, reject) => {
        $.ajax({
            url: publicUrl,
            type: 'GET',
            dataType: 'json'
        }).done(function (datas) {
            const filteredDatas = datas.filter((record) => {
                if (playerId != "") {
                    return record['player_id'] === playerId;
                } else {
                    return true;
                }
            });
            resolve(filteredDatas);
        })
            .fail(function (jqXHR, textStatus, errorThrown) {
                reject(new Error(`Failed to fetch events: ${textStatus}`));
            });
    });
}

/**
 * ポイントランキング 選手情報の取得
 * @param {*} playerId 設定されている場合1件取得 設定無しですべて取得
 * @returns 
 */
async function fetchPlayerDetail(playerId) {
    const publicUrl = JajaConstants.molkkyCalendarStorage.points.players;
    return new Promise((resolve, reject) => {
        $.ajax({
            url: publicUrl,
            type: 'GET',
            dataType: 'json'
        }).done(function (datas) {
            const filteredDatas = datas.filter((record) => {
                if (playerId != "") {
                    return record['player_id'] === playerId;
                } else {
                    return true;
                }
            });
            resolve(filteredDatas);
        })
            .fail(function (jqXHR, textStatus, errorThrown) {
                reject(new Error(`Failed to fetch events: ${textStatus}`));
            });
    });
}

/**
 * ポイントランキング 大会結果の取得
 * @param {*} id 設定されている場合1件取得 設定無しですべて取得
 * @returns 
 */
async function fetchTournaments(eventId) {
    const publicUrl = JajaConstants.molkkyCalendarStorage.points.tournaments;
    return new Promise((resolve, reject) => {
        $.ajax({
            url: publicUrl,
            type: 'GET',
            dataType: 'json'
        }).done(function (datas) {
            const filteredDatas = datas.filter((record) => {
                if (eventId === "ALL") {
                    return true;
                } else if (eventId != "") {
                    return String(record['event_id'] || '') === String(eventId);
                } else {
                    return true;
                }
            });
            resolve(filteredDatas);
        })
            .fail(function (jqXHR, textStatus, errorThrown) {
                reject(new Error(`Failed to fetch events: ${textStatus}`));
            });
    });
}

/**
 * ポイントランキング 大会結果の取得（シリーズIDで絞り込み）
 * @param {*} seriesId シリーズID
 * @returns 
 */
async function fetchTournamentsBySeriesId(seriesId) {
    const publicUrl = JajaConstants.molkkyCalendarStorage.points.tournaments;
    return new Promise((resolve, reject) => {
        $.ajax({
            url: publicUrl,
            type: 'GET',
            dataType: 'json'
        }).done(function (datas) {
            const filteredDatas = datas.filter((record) => {
                if (seriesId === "ALL") {
                    return true;
                } else if (seriesId != "") {
                    return String(record['series_id'] || '') === String(seriesId);
                } else {
                    return true;
                }
            });
            resolve(filteredDatas);
        })
            .fail(function (jqXHR, textStatus, errorThrown) {
                reject(new Error(`Failed to fetch events: ${textStatus}`));
            });
    });
}

/**
 * ポイントランキング 大会結果の取得 イベントIDリストで絞り込み
 * @param {*} id 設定されている場合1件取得 設定無しですべて取得
 * @returns 
 */
async function fetchTournamentsByEventIdList(eventIdList) {
    const publicUrl = JajaConstants.molkkyCalendarStorage.points.tournaments;
    return new Promise((resolve, reject) => {
        $.ajax({
            url: publicUrl,
            type: 'GET',
            dataType: 'json'
        }).done(function (datas) {
            const filteredDatas = datas.filter((record) => {
                // event_idがeventIdListに該当するものにフィルタする
                return eventIdList.includes(record['event_id']);
            });
            resolve(filteredDatas);
        })
            .fail(function (jqXHR, textStatus, errorThrown) {
                reject(new Error(`Failed to fetch events: ${textStatus}`));
            });
    });
}

/*
 * ===================================================
 * カレンダーのフィルター関連共通処理
 * ===================================================
 */

/**
 * カテゴリフィルターボタンの初期設定
 */
function initCommonCategoryFilter() {
    appendCategoryFilter();
    categoryFilterEvent();
    applyCategoryFilter();
}

/** カテゴリフィルターの選択ボタンを追加する。 */
function appendCategoryFilter() {
    const filters = JajaConstants.categoryFilters;
    filters.forEach(filter => {
        $(".jaja-calendar-filter-category").append(`
            <button class="button is-rounded is-light is-small m-1 filter-category filter-category-${filter.key}">
                ${filter.name}</button>
        `);
    });
}

/**
 * カテゴリフィルターボタンのクリックイベント
 */
function categoryFilterEvent() {
    // カテゴリーフィルターボタンのクリックイベント
    $('.filter-category').click(function () {
        $('.filter-category').addClass('is-light').removeClass('is-primary');
        $(this).addClass('is-primary').removeClass('is-light');

        // カテゴリー番号に応じてイベントカードをフィルタリング
        const categoryNum = $(this).attr('class').match(/filter-category-(\d+)/)[1];
        if (categoryNum === '0') {
            // 「すべて」が選択された場合
            $('.filter-item').show();
            // すべての日付インデックスを表示
            $('[id^="date-"]').show();
        } else {
            // 特定のカテゴリーが選択された場合
            $('.filter-item').hide();
            $(`.filter-item[data-tag*="event-tag-${categoryNum}"]`).show();
            // 各日付インデックスについて、表示すべきイベントがあるかチェック
            $('[id^="date-"]').each(function () {
                const dateId = $(this).attr('id');
                // この日付インデックス内の表示されているイベント数をカウント
                const visibleEvents = $(this).find(`.filter-item[data-tag*="event-tag-${categoryNum}"]`).length;
                // イベントの有無に応じて日付インデックスの表示/非表示を切り替え
                $(this).toggle(visibleEvents > 0);
            });
        }
        localStorage.setItem('categoryFilter', categoryNum);
        // 種類の変更に合わせて、リンク可能な日付を更新する。
        refreshDateFilterCalendar();
    });
}

/**
 * カテゴリフィルターの追加
 */
function applyCategoryFilter() {
    // 初期表示時に localStorage の categoryFilter があればそれを適用する
    const storedCategory = localStorage.getItem('categoryFilter');
    if (storedCategory && $(`.filter-category-${storedCategory}`).length) {
        // categoryFilterEventを発火させる
        $(`.filter-category-${storedCategory}`).trigger('click');
    } else {
        resetCommonCategoryFilter();
    }
}

/**
 * カテゴリフィルターのリセット
 */
function resetCommonCategoryFilter() {
    const def = JajaConstants.defaultCalendarFilterParam.category;
    $(`.filter-category-${def}`).addClass('is-primary').removeClass('is-light');
    localStorage.setItem('categoryFilter', def);
    // categoryFilterEventを発火させる
    $(`.filter-category-${def}`).trigger('click');
}

/**
 * 共通日付フィルターの初期化
 */
function initCommonDateFilter(calendarOptions = {}) {
    resetCommonDateFilter(false);
    dateChangeEvent();
    initDateFilterCalendar(calendarOptions);
}

let dateFilterCalendarMonth; // 現在表示している月
let dateFilterCalendarEvents = null; // 取得した全イベント。null は未取得または取得失敗

/** 表示中の月を、現在のイベントとフィルター条件で再描画する。 */
function refreshDateFilterCalendar() {
    if (dateFilterCalendarMonth) {
        renderDateFilterCalendar(dateFilterCalendarMonth);
    }
}

/** 指定した月のカレンダーと、その月のイベントへの日付リンクを描画する。 */
function renderDateFilterCalendar(monthDate, options = {}) {
    if (!$('.jaja-calendar-date-picker-wrapper').length) {
        return;
    }
    dateFilterCalendarMonth = monthDate;
    const viewYear = monthDate.getFullYear();
    const viewMonth = monthDate.getMonth();
    // 月曜日を先頭として、月初の空欄と末尾の空欄を含むセル数を求める。
    const firstWeekday = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const totalCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
    const fromDate = $('.filter-calendar-from').val();
    const selectedDate = options.selectedDate ?? (fromDate === $('.filter-calendar-to').val() ? fromDate : '');
    const area = $('.filter-area').val() || '00';
    const category = localStorage.getItem('categoryFilter') || '0';
    // 日付範囲には依存せず、エリアと種類に一致するイベントの開催日を集める。
    const eventDates = options.eventDates ?? new Set((dateFilterCalendarEvents || [])
        .filter(event => (area === '00' || isEqualsPrefectureCodeAndName(area, event.prefecture))
            && (category === '0' || createDataTag(event).includes(`event-tag-${category}`)))
        .map(getEventDateInJapan));
    const errorMessage = options.errorMessage ?? (!options.eventDates && dateFilterCalendarEvents === null
        ? 'イベント情報を取得できませんでした。'
        : '');
    const allDays = [];

    for (let index = 0; index < totalCells; index++) {
        const day = index - firstWeekday + 1;
        if (day >= 1 && day <= daysInMonth) {
            const dateString = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const isSelected = dateString === selectedDate;
            // イベントがある日はセル全体をリンクにし、ない日は文字だけを表示する。
            const content = eventDates.has(dateString)
                ? `<a href="#${$('.jaja-calendar-date-picker-wrapper').attr('data-events-target')}" class="jaja-calendar-day-link is-block p-1" data-calendar-date="${dateString}"
                        aria-label="${viewYear}年${viewMonth + 1}月${day}日の${options.itemLabel || 'イベント'}"${isSelected ? ' aria-current="date"' : ''}>${day}</a>`
                : `<span class="is-block p-1">${day}</span>`;
            allDays.push(`<td class="has-text-centered p-0${isSelected ? ' has-background-primary-90' : ''}">${content}</td>`);
        } else {
            allDays.push('<td></td>');
        }
    }

    // 7日ずつまとめて週の行を作る。
    const calendarRows = [];
    for (let index = 0; index < allDays.length; index += 7) {
        calendarRows.push(`<tr>${allDays.slice(index, index + 7).join('')}</tr>`);
    }

    $('.jaja-calendar-date-picker-wrapper').html(`
        <div class="box p-3 mb-4">
            <div class="mb-2" style="display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center;">
                <div><button type="button" class="button is-ghost is-small px-1 jaja-calendar-month-nav" style="font-size: 0.65rem;" data-offset="-1" aria-label="前の月">« 前月</button></div>
                <p class="has-text-centered is-size-7 mb-0" aria-live="polite">${viewYear}年${String(viewMonth + 1).padStart(2, '0')}月</p>
                <div class="is-flex is-justify-content-flex-end">
                    <button type="button" class="button is-ghost is-small px-1 jaja-calendar-today" style="font-size: 0.65rem;">今日</button>
                    <button type="button" class="button is-ghost is-small px-1 jaja-calendar-month-nav" style="font-size: 0.65rem;" data-offset="1" aria-label="次の月">次月 »</button>
                </div>
            </div>
            <table class="table is-bordered is-fullwidth is-narrow is-size-7 mb-2" style="table-layout: fixed;">
                <thead>
                    <tr>
                        ${['月', '火', '水', '木', '金', '土', '日'].map(day => `<th scope="col" class="has-text-centered">${day}</th>`).join('')}
                    </tr>
                </thead>
                <tbody>${calendarRows.join('')}</tbody>
            </table>
            ${options.clearLabel ? `<button type="button" class="button is-small jaja-calendar-clear"${selectedDate ? '' : ' disabled'}>${options.clearLabel}</button>` : ''}
            ${errorMessage ? `<p class="has-text-danger is-size-7" role="status">${errorMessage}</p>` : ''}
        </div>`);
}

/** 日付入力の値から年月を取り出し、その月を表示する。 */
function showDateFilterCalendarMonth(dateString) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
        return;
    }
    const [year, month] = dateString.split('-').map(Number);
    renderDateFilterCalendar(new Date(year, month - 1, 1));
}

/** カレンダーを初期表示し、月移動と日付選択の操作を登録する。 */
function initDateFilterCalendar(options = {}) {
    const wrapper = $('.jaja-calendar-date-picker-wrapper');
    const renderCalendar = month => renderDateFilterCalendar(month, options);
    const initialDate = options.initialDate || $('.filter-calendar-from').val();
    if (/^\d{4}-\d{2}-\d{2}$/.test(initialDate)) {
        const [year, month] = initialDate.split('-').map(Number);
        renderCalendar(new Date(year, month - 1, 1));
    }
    wrapper.on('click', '.jaja-calendar-month-nav', async function () {
        const offset = Number($(this).data('offset'));
        const month = new Date(dateFilterCalendarMonth.getFullYear(), dateFilterCalendarMonth.getMonth() + offset, 1);
        renderCalendar(month);
        const year = month.getFullYear();
        if (!options.eventDates && getPastEventYears(year, year).length) {
            try {
                const events = await fetchEventJson(year);
                dateFilterCalendarEvents = mergeEventLists(dateFilterCalendarEvents || [], events);
                refreshDateFilterCalendar();
            } catch (error) {
                console.error('Error fetching calendar events:', error);
                if (dateFilterCalendarMonth.getFullYear() === year) {
                    dateFilterCalendarEvents = null;
                    refreshDateFilterCalendar();
                }
            }
        }
    });
    wrapper.on('click', '.jaja-calendar-today', function () {
        // 絞り込み条件は変えず、表示する月だけを現在の月に戻す。
        const today = new Date();
        renderCalendar(new Date(today.getFullYear(), today.getMonth(), 1));
    });
    wrapper.on('click', '.jaja-calendar-day-link', async function (event) {
        event.preventDefault();
        const selectedDate = $(this).attr('data-calendar-date');
        if (!options.skipEventUpdate) {
            // 開始日と終了日を同日にして、選択した日のイベントに絞り込む。
            $('.filter-calendar-from').val(selectedDate);
            $('.filter-calendar-to').val(selectedDate);
            showDateFilterCalendarMonth(selectedDate);
            await updateEvents();
        }
        if (options.onDateSelect) {
            options.selectedDate = selectedDate;
            const [year, month] = selectedDate.split('-').map(Number);
            renderCalendar(new Date(year, month - 1, 1));
            await options.onDateSelect(selectedDate);
        }
        window.smoothScroll(options.scrollTarget || wrapper.attr('data-events-target'));
    });
    wrapper.on('click', '.jaja-calendar-clear', async function () {
        options.selectedDate = '';
        renderCalendar(dateFilterCalendarMonth);
        if (options.onClear) await options.onClear();
    });
}

/**
 * 日付変更イベント
 */
function dateChangeEvent() {
    // fromの日付が変更された時のイベントハンドラ
    $('.filter-calendar-from').on('change', async function () {
        const fromDate = new Date($(this).val());
        const diffDays = parseInt(localStorage.getItem('dateFilterDiff')) || 30;

        const toDate = new Date(fromDate);
        toDate.setDate(fromDate.getDate() + diffDays);

        const toDateString = toDate.toISOString().split('T')[0];
        $('.filter-calendar-to').val(toDateString);
        showDateFilterCalendarMonth($(this).val());
        await updateEvents();
    });
    // toの日付が変更された時のイベントハンドラ
    $('.filter-calendar-to').on('change', async function () {
        const fromDate = new Date($('.filter-calendar-from').val());
        const toDate = new Date($(this).val());
        const diffDays = Math.floor((toDate - fromDate) / (1000 * 60 * 60 * 24));
        localStorage.setItem('dateFilterDiff', diffDays.toString());
        showDateFilterCalendarMonth($(this).val());

        await updateEvents();
    });
}

/**
 * 日付フィルターリセット
 * @param {boolean} isForceReset デフォルトの日付差分でリセットする
 */
function resetCommonDateFilter(isForceReset) {
    if (isForceReset) {
        localStorage.setItem('dateFilterDiff', JajaConstants.defaultCalendarFilterParam.dateDiff);
    }
    var dateParam = fetchDefaultDateParam();
    $('.filter-calendar-from').val(dateParam['from']);
    $('.filter-calendar-to').val(dateParam['to']);
    const fromDate = new Date($('.filter-calendar-from').val());
    const toDate = new Date($('.filter-calendar-to').val());
    const diffDays = Math.floor((toDate - fromDate) / (1000 * 60 * 60 * 24));
    localStorage.setItem('dateFilterDiff', diffDays.toString());
    showDateFilterCalendarMonth(dateParam['from']);
}

/**
 * 初期表示時の日付フィルター値を取得する
 * @returns 
 */
function fetchDefaultDateParam() {
    var defaultDiff = parseInt(localStorage.getItem('dateFilterDiff'))
        || JajaConstants.defaultCalendarFilterParam.dateDiff;
    if (defaultDiff < 1) {
        localStorage.setItem('dateFilterDiff', JajaConstants.defaultCalendarFilterParam.dateDiff.toString());
        defaultDiff = JajaConstants.defaultCalendarFilterParam.dateDiff;
    }

    const fromDate = new Date();
    var y = fromDate.getFullYear();
    var m = ("00" + (fromDate.getMonth() + 1)).slice(-2);
    var d = ("00" + fromDate.getDate()).slice(-2);
    var calendarFrom = y + "-" + m + "-" + d;

    const toDate = new Date();
    toDate.setDate(toDate.getDate() + defaultDiff);
    y = toDate.getFullYear();
    m = ("00" + (toDate.getMonth() + 1)).slice(-2);
    d = ("00" + toDate.getDate()).slice(-2);
    var calendarTo = y + "-" + m + "-" + d;

    return {
        'from': calendarFrom,
        'to': calendarTo
    };
}

/** 保存済みの旧海外コードを移行して返す。 */
function getStoredAreaFilter() {
    const areaFilter = localStorage.getItem('areaFilter');
    if (areaFilter === 'A0') {
        localStorage.setItem('areaFilter', 'B0');
        return 'B0';
    }
    return areaFilter;
}

/**
 * 都道府県フィルターの設定
 */
function createCommonAreaFilter() {
    areaOptions = JajaConstants.areaSelects;
    for (i in areaOptions) {
        opt = areaOptions[i];
        $(".filter-area").append($("<option>").val(opt["key"]).text(opt["text"]));
    }
    // ローカルストレージにエリアフィルタ入力履歴がある場合、デフォルト値に設定する
    const areaFilter = getStoredAreaFilter();
    if (areaFilter) {
        $(".filter-area").val(areaFilter);
    }
    areaFilterEvent();
}

/**
 * 都道府県フィルター変更イベント
 */
function areaFilterEvent() {
    $('.filter-area').on('change', async function () {
        // ローカルストレージに選択したエリアフィルタを保存
        localStorage.setItem('areaFilter', $(this).val());
        refreshDateFilterCalendar();
        await updateEvents();
    });
}

/**
 * 都道府県フィルターリセット
 */
function resetCommonCalendarAreaFilter() {
    const param = JajaConstants.defaultCalendarFilterParam;
    localStorage.setItem('areaFilter', param.area);
    $(".filter-area").val(param.area);
}

/**
 * 全フィルターリセットイベント
 */
function createCommonCalenderFilterResetEvent() {
    $('.jaja-calendar-filter-reset').on('click', async () => {
        resetCommonCalendarAreaFilter();
        resetCommonDateFilter(true);
        resetCommonCategoryFilter();
        await updateEvents();
    });
}

/*
 * ===================================================
 * ユーティリティー
 * ===================================================
 */

/**
 * 最近作成されたイベントであるか
 * @param {*} event 
 * @param {*} now 
 * @returns 
 */
function isNewCommonEvent(event, now) {
    const registerDateObj = new Date(event['registerDate']);
    return (now - registerDateObj) / (1000 * 60 * 60 * 24) <= 7;
}

/**
 * 最近更新されたイベントであるか
 * @param {*} isNewEvent 
 * @param {*} now 
 * @param {*} updateDateObj 
 * @returns 
 */
function isRecentCommonEvent(isNewEvent, now, updateDateObj) {
    return !isNewEvent && (now - updateDateObj) / (1000 * 60 * 60 * 24) <= 7;
}

/**
 * エリアの設定値が適切か判定する
 * @param {} code 
 * @param {*} name 
 * @returns 
 */
function isEqualsPrefectureCodeAndName(code, name) {
    if (code == '00') {
        return true;
    }
    const normalizedName = normalizePrefectureName(name);
    const areaList = JajaConstants.areaList;
    if (areaList[code]) {
        return areaList[code].includes(normalizedName);
    }
    var prefectureList = JajaConstants.prefectureList;
    return prefectureList[code] == normalizedName;
}

/** 都道府県名をフィルターとの照合に使う形式に整える。 */
function normalizePrefectureName(name) {
    if (!name) {
        return name;
    }
    return name === 'その他・海外' ? '海外' : name;
}

/**
 * イベントのデータタグを設定する
 * @param {} event 
 * @returns 
 */
function createDataTag(event) {
    if (!event['category']) {
        return 'event-tag-99';
    }
    if (!['大会', '大会（長期）', '体験会', '練習会', 'ブース', 'その他'].includes(event['category'])) {
        return 'event-tag-99';
    }
    var tag = 'event-tag-0 ' + {
        '大会': 'event-tag-1 event-tag-7', '大会（長期）': 'event-tag-2 event-tag-7',
        '体験会': 'event-tag-3', '練習会': 'event-tag-3',
        'ブース': 'event-tag-5', 'その他': 'event-tag-6'
    }[event['category']];
    if (event['article'] || event['pickupSerial']) {
        tag = tag + ' event-tag-9';
    }
    return tag;
}

/**
 * イベント種類が大会のいずれかであるか
 * @param {*} category 
 * @returns 
 */
function isCompetition(category) {
    return ['大会', '大会（長期）'].includes(category);
}

/**
 * イベント詳細の大会構成を作成する
 * @param {*} composition 
 * @param {*} maxMember 
 * @param {*} minMember 
 * @param {*} rule 
 * @returns 
 */
function createComposition(composition, maxMember, minMember, rule) {
    const compositionText = String(composition || '').trim();
    const ruleText = String(rule || '').trim();
    const memberCounts = [minMember, maxMember].filter(value => value !== '' && value !== null && value !== undefined);
    const teamSize = compositionText === 'チーム' && memberCounts.length
        ? `（${memberCounts.join('～')}）`
        : '';
    return [compositionText ? `${compositionText}${teamSize}` : '', ruleText].filter(Boolean).join(' ');
}

/**
 * Googleカレンダー登録URLを作成する
 * @param {*} eventDate イベント日付
 * @param {*} eventStart イベント開始時間
 * @param {*} eventEnd イベント終了時間
 * @param {*} eventName イベント名
 * @param {*} source イベントソースURL
 * @returns Googleカレンダー登録URL
 */
function createGoogleCalendarLink(eventDate, eventStart, eventEnd, eventName, source) {
    const gCalUrl = 'https://www.google.com/calendar/render?action=TEMPLATE';
    const gCalDetails = '情報取得元: ' + (source) + '\n全国モルックカレンダーにより追加されたイベントです。 詳細は主催者にお問い合わせください。';

    // 指定DateオブジェクトをUTC形式 YYYYMMDDTHHMMSSZ に変換
    function formatUtc(dt) {
        const Y = dt.getUTCFullYear();
        const M = String(dt.getUTCMonth() + 1).padStart(2, '0');
        const D = String(dt.getUTCDate()).padStart(2, '0');
        const h = String(dt.getUTCHours()).padStart(2, '0');
        const m = String(dt.getUTCMinutes()).padStart(2, '0');
        const s = String(dt.getUTCSeconds()).padStart(2, '0');
        return `${Y}${M}${D}T${h}${m}${s}Z`;
    }

    // 日付要素から YYYY,MM,DD をゼロ埋めで取得
    const ed = new Date(eventDate);
    const y = ed.getFullYear();
    const M = String(ed.getMonth() + 1).padStart(2, '0');
    const D = String(ed.getDate()).padStart(2, '0');
    const calendarDate = `${y}${M}${D}`; // YYYYMMDD for all-day

    // 時刻文字列を "HH:MM" 形式に正規化
    function normalizeTime(t) {
        if (!t) return null;
        const parts = String(t).trim().split(':');
        const hh = String(parseInt(parts[0] || 0, 10)).padStart(2, '0');
        const mm = String(parseInt(parts[1] || 0, 10)).padStart(2, '0');
        return `${hh}:${mm}`;
    }

    const startNorm = normalizeTime(eventStart);
    const endNorm = normalizeTime(eventEnd);

    // 時刻がある場合は JST(+09:00) として Date を作り、UTC 表記に変換する（結果として9時間引く処理相当）
    let gCalLink;
    if (startNorm || endNorm) {
        // start がない場合は end を使い、end がない場合は start を使う（双方ないなら到達しない）
        const sTime = startNorm || endNorm;
        const eTime = endNorm || startNorm;

        const startIso = `${y}-${M}-${D}T${sTime}:00+09:00`;
        const endIso = `${y}-${M}-${D}T${eTime}:00+09:00`;

        const startUtc = formatUtc(new Date(startIso));
        const endUtc = formatUtc(new Date(endIso));

        gCalLink = gCalUrl
            + '&text=' + encodeURIComponent(eventName)
            + '&dates=' + startUtc + '/' + endUtc
            + '&details=' + encodeURIComponent(gCalDetails);
    } else {
        // 終日イベント
        gCalLink = gCalUrl
            + '&text=' + encodeURIComponent(eventName)
            + '&dates=' + calendarDate + '/' + calendarDate
            + '&details=' + encodeURIComponent(gCalDetails);
    }
    return gCalLink;
}

// smoothScroll関数をグローバルスコープで定義
window.smoothScroll = function (targetId) {
    const SCROLL_OFFSET = 72;
    const element = document.getElementById(targetId);
    if (element) {
        const targetPosition = element.getBoundingClientRect().top + window.pageYOffset - SCROLL_OFFSET;
        window.scrollTo({
            top: targetPosition,
            behavior: 'instant'
        });
    }
};

/**
 * トップスクロール
 */
var vGoTop = {};
function goTop() {

    vGoTop["coef"] = 10;  // ←滑らか係数（大きいほど滑らか）
    vGoTop["cnt"] = 0;

    // --- 現在のスクロール位置取得 -----
    var startX = document.body.scrollLeft || document.documentElement.scrollLeft;
    var startY = document.body.scrollTop || document.documentElement.scrollTop;

    // --- スクロールの単位計算 ---------
    var moveSplitCnt = 0;
    for (var i = 1; i <= vGoTop["coef"]; i++) {
        moveSplitCnt += i * i;
    }
    vGoTop["unitH"] = startY / (moveSplitCnt * 2);

    vGoTop["nextX"] = startX;
    vGoTop["nextY"] = startY;

    // --- スクロール開始 ---------------
    goTopLoop();
}

/**
 * トップスクロース制御
 */
function goTopLoop() {
    // ============================================================================
    //  スクロール実行
    // ============================================================================

    vGoTop["cnt"]++;

    // --- 次のスクロール位置計算 -------
    var Coef = 0;
    if (vGoTop["cnt"] <= vGoTop["coef"]) {
        Coef = vGoTop["cnt"];
    } else {
        Coef = ((vGoTop["coef"] * 2) + 1) - vGoTop["cnt"];
    }
    vGoTop["nextY"] = vGoTop["nextY"] - Math.round(vGoTop["unitH"] * (Coef * Coef));
    if ((vGoTop["cnt"] >= (vGoTop["coef"] * 2)) || (vGoTop["nextY"] <= 0)) {
        vGoTop["nextY"] = 0;
    }

    // --- スクロール実行 ---------------
    window.scrollTo(vGoTop["nextX"], vGoTop["nextY"]);

    // --- 次のスクロールを設定 ---------
    if (vGoTop["nextY"] <= 0) {
        clearTimeout(vGoTop["timer"]);                   // 終了：タイマクリア
    } else {
        vGoTop["timer"] = setTimeout("goTopLoop()", 10);  // 次のループ
    }
}
