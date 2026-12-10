// src/features/organize/actionSchedule.js

const isValidDate = (value) => value instanceof Date && !Number.isNaN(value.getTime());

const parseDate = (value) => {
    if (!value) return null;
    const parsed = new Date(value);
    return isValidDate(parsed) ? parsed : null;
};

const formatDay = (date) =>
    date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

const formatTime = (date) =>
    date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });

export function formatActionSchedule(action) {
    const start = parseDate(action?.start_time || action?.startsAt || action?.startTime);
    const end = parseDate(action?.end_time || action?.endsAt || action?.endTime);

    if (start && end) {
        if (formatDay(start) === formatDay(end)) {
            return `${formatDay(start)} • ${formatTime(start)} – ${formatTime(end)}`;
        }
        return `${formatDay(start)}, ${formatTime(start)} – ${formatDay(end)}, ${formatTime(end)}`;
    }

    if (start) {
        return `${formatDay(start)} • ${formatTime(start)}`;
    }

    return action?.time || 'Date TBD';
}

export function formatActionScheduleRange(startDate, startTime, endDate, endTime) {
    if (!startDate || !startTime) return 'TBD';

    const start = new Date(`${startDate}T${startTime}`);
    const end = endDate && endTime ? new Date(`${endDate}T${endTime}`) : null;

    if (!isValidDate(start)) return 'TBD';

    if (!isValidDate(end)) {
        return `${formatDay(start)} • ${formatTime(start)}`;
    }

    if (formatDay(start) === formatDay(end)) {
        return `${formatDay(start)} • ${formatTime(start)} – ${formatTime(end)}`;
    }

    return `${formatDay(start)}, ${formatTime(start)} – ${formatDay(end)}, ${formatTime(end)}`;
}

export function actionScheduleDateParts(action) {
    const start = parseDate(action?.start_time || action?.startsAt || action?.startTime);
    const end = parseDate(action?.end_time || action?.endsAt || action?.endTime);

    const datePart = (date) => {
        if (!date) return '';
        const yyyy = date.getFullYear();
        const mm = String(date.getMonth() + 1).padStart(2, '0');
        const dd = String(date.getDate()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd}`;
    };

    const timePart = (date) => {
        if (!date) return '';
        const hh = String(date.getHours()).padStart(2, '0');
        const mm = String(date.getMinutes()).padStart(2, '0');
        return `${hh}:${mm}`;
    };

    return {
        startDate: datePart(start),
        startTime: timePart(start),
        endDate: datePart(end),
        endTime: timePart(end)
    };
}
