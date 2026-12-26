$(async function () {
    const cirid = new URLSearchParams(window.location.search).get('cirid');
    if (!cirid) {
        appendCircuitNotFound();
        return;
    }

    try {
        const circuits = await fetchCircuitData();
        const circuit = circuits.find(item => String(item.cirid || '') === cirid);
        if (!circuit) {
            appendCircuitNotFound();
            return;
        }

        appendCircuitDetail(circuit);
        const events = await fetchCircuitEvents(circuit);
        appendCircuitEvents(circuit, events);
    } catch (error) {
        console.error('Error fetching circuit detail:', error);
        $('#circuit-detail-content').append(`
            <div class="notification is-danger is-light">
                サーキット大会の情報を取得できませんでした。
            </div>
        `);
    }
});

async function fetchCircuitData() {
    return fetchCircuitJson(JajaConstants.molkkyCalendarStorage.circuit, 'circuit detail');
}

async function fetchCircuitEvents(circuit) {
    const start = circuitFormatDate(circuit.startDate);
    const end = circuitFormatDate(circuit.endDate);
    const firstYear = JajaConstants.molkkyCalendarStorage.firstEventYear;
    const fromYear = /^\d{4}-\d{2}-\d{2}$/.test(start) ? Number(start.slice(0, 4)) : firstYear;
    const toYear = /^\d{4}-\d{2}-\d{2}$/.test(end) ? Number(end.slice(0, 4)) : getCurrentEventYear();
    return fetchEventsForYears(getPastEventYears(fromYear, toYear));
}

function fetchCircuitJson(url, label) {
    return new Promise((resolve, reject) => {
        $.ajax({
            url,
            type: 'GET',
            dataType: 'json'
        }).done(function (datas) {
            if (!Array.isArray(datas)) {
                reject(new Error(`Invalid ${label} format.`));
                return;
            }
            resolve(datas);
        }).fail(function (jqXHR, textStatus) {
            reject(new Error(`Failed to fetch ${label}: ${textStatus}`));
        });
    });
}

function appendCircuitNotFound() {
    $('#circuit-detail-content').append(`
        <div class="notification is-danger is-light">
            <p class="title is-size-5">サーキット大会が見つかりませんでした</p>
            <p class="is-size-65">指定されたIDの情報を取得できませんでした。</p>
        </div>
    `);
    $('#circuit-upcoming-events, #circuit-ended-events').closest('section').hide();
}

function appendCircuitDetail(circuit) {
    const organizerHref = circuit.orgId
        ? `/organizer/?orgId=${encodeURIComponent(circuit.orgId)}`
        : '';
    const organizerHtml = circuit.orgName
        ? `<p class="subtitle is-size-65 has-text-grey mb-4"><i class="las la-user mr-1"></i>${organizerHref
            ? `<a href="${organizerHref}" class="has-text-link">${escapeHtml(circuit.orgName)}</a>`
            : escapeHtml(circuit.orgName)}</p>`
        : '';
    const imageUrl = getCircuitHttpUrl(circuit.img);
    const imageHtml = imageUrl
        ? `<div class="mb-4"><a href="${escapeHtml(imageUrl)}" class="circuit-detail-image-link" role="button" aria-label="大会画像を拡大">
                <figure class="image is-16by9" style="overflow: hidden; border-radius: 8px;">
                    <img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(circuit.cirName || 'サーキット大会')}" style="object-fit: cover; width: 100%; height: 100%;" />
                </figure>
            </a></div>`
        : '';
    const sourceUrl = getCircuitHttpUrl(circuit.source);
    const blogUrl = getCircuitHttpUrl(circuit.blogLink);
    const composition = circuit.composition === 'チーム'
        ? `チーム${circuit.minMember || circuit.maxMember ? `（${circuit.minMember || ''}${circuit.minMember && circuit.maxMember ? '～' : ''}${circuit.maxMember || ''}人）` : ''}`
        : circuit.composition;
    const itemFields = [];
    const addItem = (label, value) => {
        if (value === undefined || value === null || !String(value).trim()) {
            return;
        }
        itemFields.push({ label, value: escapeHtml(String(value).trim()).replace(/\r\n|\r|\n/g, '<br>') });
    };

    addItem('主催', circuit.orgName);
    addItem('都道府県', circuit.prefecture);
    addItem('開始日', circuitFormatDate(circuit.startDate));
    addItem('終了日', circuitFormatDate(circuit.endDate));
    addItem('構成', composition);
    addItem('定員', circuit.teamNum);
    addItem('ルール', circuit.rule);
    addItem('イベント数', circuit.eventNum);
    const entryLabels = {
        entryStart: '開始',
        entryEnd: '終了',
        entryMethod: 'エントリー方法',
        entryFee: '参加費',
        entryOther: 'その他',
        entryRemarks: '備考'
    };
    const entryDetails = Object.keys(circuit)
        .filter(key => key.startsWith('entry') && circuit[key] !== null && circuit[key] !== undefined && String(circuit[key]).trim())
        .map(key => `<p class="mb-1"><span class="has-text-weight-semibold">${escapeHtml(entryLabels[key] || key)}：</span>${escapeHtml(String(circuit[key]).trim()).replace(/\r\n|\r|\n/g, '<br>')}</p>`);
    if (entryDetails.length) {
        itemFields.push({ label: 'エントリー', value: `<div class="pl-0 mt-1">${entryDetails.join('')}</div>` });
    }
    addItem('備考', circuit.remark);

    const verticalLabels = new Set(['エントリー', '備考', 'ルール']);
    const itemHtml = itemFields.map(item => verticalLabels.has(item.label)
        ? `<div class="mb-3"><div class="mb-1"><span class="tag is-light has-text-weight-semibold is-small is-size-7">${escapeHtml(item.label)}</span></div><div class="has-text-grey-dark is-size-65 pl-3">${item.value}</div></div>`
        : `<div class="py-0 mb-2"><div class="columns is-mobile is-vcentered is-gapless"><div class="column is-narrow"><span class="tag is-light has-text-weight-semibold is-small is-size-7 mr-2">${escapeHtml(item.label)}</span></div><div class="column has-text-grey-dark is-size-65 pl-3">${item.value}</div></div></div>`
    ).join('');
    const linksHtml = [
        sourceUrl ? `<a href="${escapeHtml(sourceUrl)}" target="_blank" rel="noopener noreferrer" class="button is-small is-link is-light"><i class="las la-external-link-alt mr-1"></i>ソース</a>` : '',
        blogUrl ? `<a href="${escapeHtml(blogUrl)}" target="_blank" rel="noopener noreferrer" class="button is-small is-primary is-light"><i class="las la-newspaper mr-1"></i>ブログ記事</a>` : ''
    ].filter(Boolean).join('');
    const tagsHtml = [
        circuit.prefecture ? `<span class="tag is-primary is-light">${escapeHtml(circuit.prefecture)}</span>` : '',
        composition ? `<span class="tag is-success is-light">${escapeHtml(composition)}</span>` : ''
    ].filter(Boolean).join('');

    $('#circuit-detail-content').append(`
        <article class="message is-warning mb-4">
            <div class="message-body is-size-65">
                イベントに参加しようと思っている場合は、必ず主催者が発表する最新の情報を確認してください。以下に表示している内容は古いものである可能性があります。
            </div>
        </article>
        ${imageHtml}
        <div class="tags mb-3">${tagsHtml}</div>
        <h2 class="title is-size-4 mb-2">${escapeHtml(circuit.cirName || '名称未設定')}</h2>
        ${organizerHtml}
        <div class="content">
            ${linksHtml ? `<div class="buttons are-small">${linksHtml}</div>` : ''}
            <div class="p-1 has-background-white">${itemHtml}</div>
            ${circuit.registerDate ? `<p class="is-size-7 has-text-grey mt-4 mb-1"><strong>追加日：</strong>${escapeHtml(circuitFormatDate(circuit.registerDate))}</p>` : ''}
            ${circuit.updateDate ? `<p class="is-size-7 has-text-grey ${circuit.registerDate ? '' : 'mt-4'} mb-0"><strong>最終更新：</strong>${escapeHtml(circuitFormatDate(circuit.updateDate))}</p>` : ''}
        </div>
        ${imageUrl ? `<div id="circuit-image-modal" class="modal" role="dialog" aria-modal="true" aria-label="大会画像">
            <div class="modal-background"></div>
            <div class="modal-content has-text-centered">
                <img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(circuit.cirName || 'サーキット大会')}" style="max-height: 80vh; max-width: 100%; object-fit: contain; border-radius: 8px; background: white;" />
            </div>
            <button type="button" class="modal-close is-large" aria-label="閉じる"></button>
        </div>` : ''}
    `);
}

$(document).on('click', '.circuit-detail-image-link', function (event) {
    event.preventDefault();
    $('#circuit-image-modal').addClass('is-active').find('.modal-close').trigger('focus');
});

function closeCircuitImageModal() {
    $('#circuit-image-modal').removeClass('is-active');
    $('.circuit-detail-image-link').trigger('focus');
}

$(document).on('click', '#circuit-image-modal .modal-background, #circuit-image-modal .modal-close', closeCircuitImageModal);
$(document).on('keydown', function (event) {
    if (event.key === 'Escape' && $('#circuit-image-modal').hasClass('is-active')) {
        closeCircuitImageModal();
    }
});

function appendCircuitEvents(circuit, events) {
    const eventIds = String(circuit.eventIds || '')
        .split(',')
        .map(id => id.trim())
        .filter(Boolean);
    const eventIdSet = new Set(eventIds);
    const circuitEvents = events.filter(event => eventIdSet.has(String(getEventIdentifier(event))));
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(new Date());
    const upcomingEvents = [];
    const endedEvents = [];

    circuitEvents.forEach(event => {
        const eventDate = circuitFormatDate(event.eventDate);
        if (!eventDate) {
            return;
        }
        (eventDate >= today ? upcomingEvents : endedEvents).push(event);
    });
    upcomingEvents.sort((a, b) => new Date(a.eventDate) - new Date(b.eventDate));
    endedEvents.sort((a, b) => new Date(b.eventDate) - new Date(a.eventDate));

    appendCircuitEventCards('#circuit-upcoming-events', upcomingEvents);
    appendCircuitEventCards('#circuit-ended-events', endedEvents);
}

function selectCircuitEvents(selected) {
    ['upcoming', 'ended'].forEach(section => {
        const isSelected = section === selected;
        $(`#circuit-show-${section}`).toggleClass('is-static', isSelected).attr('aria-pressed', String(isSelected));
        $(`#circuit-${section}-section`).toggleClass('is-hidden', !isSelected);
    });
}

$(document).on('click', '#circuit-show-upcoming', () => selectCircuitEvents('upcoming'));
$(document).on('click', '#circuit-show-ended', () => selectCircuitEvents('ended'));

function appendCircuitEventCards(target, events) {
    if (events.length === 0) {
        $(target).append(`
            <div class="column is-full">
                <div class="notification is-light is-size-65">該当するイベントはありません。</div>
            </div>
        `);
        return;
    }

    events.forEach((event, index) => {
        const cardEvent = {
            ...event,
            image: getCircuitHttpUrl(event.image),
            source: getCircuitHttpUrl(event.source),
            article: getCircuitHttpUrl(event.article)
        };
        $(target).append(`
            <div class="column is-full">
                ${createEventCardHtml(cardEvent, index, { cardClass: 'circuit-event-card', interactive: true })}
            </div>
        `);
    });
}

$(document).on('click', '.circuit-event-card', function (event) {
    if (!$(event.target).closest('a, button').length && $(this).data('href') !== '#') {
        window.location.href = $(this).data('href');
    }
});

$(document).on('keydown', '.circuit-event-card', function (event) {
    if ((event.key === 'Enter' || event.key === ' ') && !$(event.target).closest('a, button').length && $(this).data('href') !== '#') {
        event.preventDefault();
        window.location.href = $(this).data('href');
    }
});

function circuitFormatDate(value) {
    if (!value) {
        return '';
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        return String(value);
    }
    return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(date);
}

function getCircuitHttpUrl(value) {
    if (!value) {
        return '';
    }
    try {
        const url = new URL(String(value), window.location.origin);
        return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
    } catch (error) {
        return '';
    }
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