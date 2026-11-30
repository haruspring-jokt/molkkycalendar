$(async function () {
    appendTopPageCommonParts();
    try {
        const events = await $.ajax({
            url: JajaConstants.molkkyCalendarStorage.events,
            type: 'GET',
            dataType: 'json'
        });
        if (!Array.isArray(events)) {
            throw new Error('Invalid event list format.');
        }
        renderOfficialEvents(events);
    } catch (error) {
        console.error('Error fetching official events:', error);
        $('#official-events-status').html('<p class="has-text-danger">公式大会の情報を取得できませんでした。</p>');
    }
});

function renderOfficialEvents(events) {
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

    if (invalidDates) {
        console.error(`${invalidDates} official events have invalid dates.`);
        $('#official-events-status').html(`<p class="has-text-danger">開催日を確認できない公式大会が${invalidDates}件あり、表示できません。</p>`);
    } else {
        $('#official-events-status').empty();
    }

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