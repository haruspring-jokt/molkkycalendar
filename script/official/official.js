$(async function () {
    appendTopPageCommonParts();
    try {
        const years = getPastEventYears(JajaConstants.molkkyCalendarStorage.firstEventYear);
        await fetchEventsForYears(years, renderOfficialEvents);
    } catch (error) {
        console.error('Error fetching official events:', error);
        $('#official-events-status').html('<p class="has-text-danger">公式大会の情報を取得できませんでした。</p>');
    }
});

function renderOfficialEvents(events, remainingYears = 0) {
    $('#official-upcoming-events').empty();
    $('#official-past-events').empty();
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(new Date());
    const upcoming = [];
    const past = [];
    let invalidDates = 0;

    events.filter(event => event.isOfficial === true).forEach(event => {
        const date = new Date(event.eventDate);
        if (!event.eventDate || Number.isNaN(date.getTime())) {
            invalidDates++;
            return;
        }
        const eventDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(date);
        (eventDate >= today ? upcoming : past).push(event);
    });

    const messages = [];
    if (remainingYears) {
        messages.push('<p>過去の大会を読み込んでいます。</p>');
    }
    if (invalidDates) {
        console.error(`${invalidDates} official events have invalid dates.`);
        messages.push(`<p class="has-text-danger">開催日を確認できない公式大会が${invalidDates}件あり、表示できません。</p>`);
    }
    $('#official-events-status').html(messages.join(''));

    if (upcoming.length) {
        appendEvents(upcoming, '#official-upcoming-events');
    } else {
        $('#official-upcoming-events').text('該当する大会はありません。');
    }
    if (past.length) {
        appendEvents(past, '#official-past-events', true);
    } else {
        $('#official-past-events').text('該当する大会はありません。');
    }
}