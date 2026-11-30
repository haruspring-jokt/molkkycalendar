let circuitListData = [];

$(async function () {
    JajaConstants.areaSelects.forEach(option => {
        $('.filter-area').append($('<option>').val(option.key).text(option.text));
    });
    $('.filter-area, .filter-year').on('change', updateCircuitList);

    try {
        circuitListData = await fetchCircuitList();
        const years = [...new Set(circuitListData.flatMap(getCircuitYears))].sort();
        const yearSelect = $('.filter-year');
        yearSelect.append($('<option>').val('').text('すべて'));
        years.forEach(year => yearSelect.append($('<option>').val(year).text(`${year}年`)));
        const currentYear = circuitFormatDate(new Date()).slice(0, 4);
        if (years.includes(currentYear)) {
            yearSelect.val(currentYear);
        }
        appendRecentCircuits(circuitListData);
        updateCircuitList();
    } catch (error) {
        console.error('Error fetching circuit list:', error);
        $('#recent-circuits').text('サーキット大会の情報を取得できませんでした。');
        $('#circuit-list-content').append(`
            <div class="column is-full">
                <div class="notification is-danger is-light">サーキット大会の情報を取得できませんでした。</div>
            </div>
        `);
    }
});

async function fetchCircuitList() {
    return new Promise((resolve, reject) => {
        $.ajax({
            url: JajaConstants.molkkyCalendarStorage.circuit,
            type: 'GET',
            dataType: 'json'
        }).done(function (datas) {
            if (!Array.isArray(datas)) {
                reject(new Error('Invalid circuit list format.'));
                return;
            }
            resolve(datas);
        }).fail(function (jqXHR, textStatus) {
            reject(new Error(`Failed to fetch circuit list: ${textStatus}`));
        });
    });
}

function getCircuitDetailHref(circuit) {
    return `/circuit/race/?cirid=${encodeURIComponent(circuit.cirid || '')}`;
}

function appendRecentCircuits(circuits) {
    const getUpdateTime = circuit => {
        const time = circuit.updateDate ? new Date(circuit.updateDate).getTime() : NaN;
        return Number.isNaN(time) ? -Infinity : time;
    };
    const recent = circuits.slice().sort((a, b) => getUpdateTime(b) - getUpdateTime(a)).slice(0, 10);

    if (!recent.length) {
        $('#recent-circuits').text('サーキット大会はまだ登録されていません。');
        return;
    }

    $('#recent-circuits').html(recent.map(circuit => `
        <p class="mb-1">（${escapeHtml(circuitFormatDate(circuit.updateDate) || '日付不明')}）
            <a class="has-text-link" href="${getCircuitDetailHref(circuit)}">${escapeHtml(circuit.cirName || '名称未設定')}</a>が追加されました！</p>
    `).join(''));
}

function getCircuitYears(circuit) {
    return [circuit.startDate, circuit.endDate]
        .filter(value => value && !Number.isNaN(new Date(value).getTime()))
        .map(value => circuitFormatDate(value).slice(0, 4));
}

function updateCircuitList() {
    const area = $('.filter-area').val() || '00';
    const year = $('.filter-year').val() || '';
    const circuits = circuitListData.filter(circuit =>
        isEqualsPrefectureCodeAndName(area, circuit.prefecture) &&
        (!year || getCircuitYears(circuit).includes(year))
    );
    $('#circuit-list-content').empty();
    appendCircuitList(circuits);
}

function appendCircuitList(circuits) {
    if (circuits.length === 0) {
        $('#circuit-list-content').append(`
            <div class="column is-full">
                <div class="notification is-warning is-light">該当するサーキット大会はありません。</div>
            </div>
        `);
        return;
    }

    circuits.sort((a, b) => String(a.startDate || '').localeCompare(String(b.startDate || '')));
    circuits.forEach((circuit) => {
        const circuitHref = getCircuitDetailHref(circuit);
        const organizerHref = circuit.orgId
            ? `/organizer/?orgId=${encodeURIComponent(circuit.orgId)}`
            : '';
        const organizerHtml = circuit.orgName
            ? `<p class="is-size-7 has-text-grey mb-2"><i class="las la-user mr-1"></i>${organizerHref
                ? `<a href="${organizerHref}" class="has-text-link">${escapeHtml(circuit.orgName)}</a>`
                : escapeHtml(circuit.orgName)}</p>`
            : '';
        const imageUrl = getCircuitHttpUrl(circuit.img);
        const imageHtml = createImageDiv({
            image: escapeHtml(imageUrl),
            eventName: escapeHtml(circuit.cirName || 'サーキット大会')
        }, 0, circuitHref);
        const teamMembers = [circuit.minMember, circuit.maxMember]
            .filter(value => value !== '' && value !== null && value !== undefined);
        const teamSize = circuit.composition === 'チーム' && teamMembers.length
            ? `${teamMembers.join('～')}人`
            : '';
        const composition = [circuit.composition, teamSize].filter(Boolean).join(' ');
        const entryFields = getCircuitEntryFields(circuit);
        const entryHtml = entryFields.length
            ? `<p class="is-size-7 my-1"><span class="tag narrow mx-1 is-light p-1 has-text-weight-semibold">エントリー</span>${entryFields.map(field => `${escapeHtml(field.label)}：${escapeHtml(field.value)}`).join(' / ')}</p>`
            : '';
        const sourceUrl = getCircuitHttpUrl(circuit.source);
        const blogUrl = getCircuitHttpUrl(circuit.blogLink);

        $('#circuit-list-content').append(`
            <div class="column is-full">
                <div class="card mb-3 circuit-card" data-href="${circuitHref}" role="group" aria-label="${escapeHtml(circuit.cirName || '名称未設定')}の詳細" tabindex="0">
                    <div class="card-image">
                        <div class="tag-overlay jaja-tags">
                            ${circuit.prefecture ? `<span class="tag m-1 is-primary is-light shadow has-text-weight-bold">${escapeHtml(circuit.prefecture.endsWith('その他') ? circuit.prefecture.slice(0, -3) : circuit.prefecture)}</span>` : ''}
                            ${composition ? `<span class="tag m-1 is-light shadow has-text-weight-bold">${escapeHtml(composition)}</span>` : ''}
                            ${createDetailLabel(blogUrl, '')}
                        </div>
                        ${imageHtml}
                    </div>
                    <div class="card-content px-3 py-2">
                        <div class="content mb-1">
                            <p class="title is-5 mb-1"><a href="${circuitHref}">${escapeHtml(circuit.cirName || '名称未設定')}</a></p>
                            ${organizerHtml}
                            <p class="is-size-7 my-1"><span class="tag narrow mx-1 is-light p-1 has-text-weight-semibold">期間</span>${escapeHtml(circuitFormatDate(circuit.startDate))} ～ ${escapeHtml(circuitFormatDate(circuit.endDate))}</p>
                            <div class="content">
                                <button type="button" class="is-fullwidth has-text-primary is-size-65 jaja-display-click mb-1 has-text-weight-semibold" style="border: 0; background: none; text-align: left; cursor: pointer; padding: 0;">
                                    <span class="jaja-display-click-text">くわしくみる</span>
                                    <i class="las la-angle-right is-size-6 ml-2 pt-1 has-text-primary"></i>
                                </button>
                                <div class="jaja-display-none jaja-display-target">
                                    <div class="jaja-event-card-detail-list py-1 pl-1 jaja-event-detail-border">
                                        ${circuit.rule ? `<p class="is-size-7 my-1"><span class="tag narrow mx-1 is-light p-1 has-text-weight-semibold">ルール</span>${escapeHtml(circuit.rule)}</p>` : ''}
                                        ${circuit.teamNum ? `<p class="is-size-7 my-1"><span class="tag narrow mx-1 is-light p-1 has-text-weight-semibold">定員</span>${escapeHtml(circuit.teamNum)}</p>` : ''}
                                        ${entryHtml}
                                        ${circuit.remark ? `<div class="notification p-0 my-2 is-size-7 has-background-white-ter"><p class="p-2">${escapeHtml(circuit.remark)}</p></div>` : ''}
                                    </div>
                                    ${circuit.updateDate ? `<p class="is-size-8 has-text-grey mt-1 mb-0">最終更新：${escapeHtml(circuitFormatDate(circuit.updateDate))}</p>` : ''}
                                </div>
                            </div>
                        </div>
                    </div>
                    <footer class="card-footer">
                        ${sourceUrl ? `<a href="${escapeHtml(sourceUrl)}" target="_blank" rel="noopener noreferrer" class="card-footer-item is-size-65 p-2 has-text-weight-bold"><i class="las la-link mr-1"></i>ソース</a>` : ''}
                        ${blogUrl ? `<a href="${escapeHtml(blogUrl)}" target="_blank" rel="noopener noreferrer" class="card-footer-item is-size-65 p-2 has-text-weight-bold"><i class="las la-newspaper mr-1"></i>ブログ記事</a>` : ''}
                    </footer>
                </div>
            </div>
        `);
    });
}

$(document).on('click', '.circuit-card', function (event) {
    if ($(event.target).closest('a, button').length) {
        return;
    }
    window.location.href = $(this).data('href');
});

$(document).on('keydown', '.circuit-card', function (event) {
    if ((event.key === 'Enter' || event.key === ' ') && !$(event.target).closest('a, button').length) {
        event.preventDefault();
        window.location.href = $(this).data('href');
    }
});

function getCircuitEntryFields(circuit) {
    const labels = {
        entryStart: '開始',
        entryEnd: '終了',
        entryMethod: '方法',
        entryFee: '参加費',
        entryOther: 'その他'
    };
    return Object.keys(circuit)
        .filter(key => key.startsWith('entry') && circuit[key] !== null && circuit[key] !== undefined && String(circuit[key]).trim())
        .map(key => ({
            label: labels[key] || key,
            value: String(circuit[key]).trim()
        }));
}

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