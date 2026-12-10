import { describe, it, expect } from 'vitest';
import { formatActionSchedule, formatActionScheduleRange } from './actionSchedule';

describe('actionSchedule helpers', () => {
    it('formats a single-day range with both times', () => {
        const label = formatActionScheduleRange('2026-12-24', '18:00', '2026-12-24', '20:00');
        expect(label).toBe('Dec 24 • 6:00 PM – 8:00 PM');
    });

    it('formats a multi-day range with both dates', () => {
        const label = formatActionScheduleRange('2026-12-24', '18:00', '2026-12-25', '14:00');
        expect(label).toBe('Dec 24, 6:00 PM – Dec 25, 2:00 PM');
    });

    it('falls back to the start time when the end is missing', () => {
        expect(formatActionScheduleRange('2026-12-24', '18:00', '', '')).toBe('Dec 24 • 6:00 PM');
    });

    it('reads start and end from an action payload', () => {
        const label = formatActionSchedule({
            start_time: '2026-12-24T18:00:00Z',
            end_time: '2026-12-24T20:00:00Z'
        });

        expect(label).toContain('–');
        expect(label).toMatch(/• \d{1,2}:\d{2} [AP]M – \d{1,2}:\d{2} [AP]M/);
    });

    it('falls back to the legacy time string when timestamps are absent', () => {
        expect(formatActionSchedule({ time: 'Dec 24 • 6:00 PM' })).toBe('Dec 24 • 6:00 PM');
        expect(formatActionSchedule(null)).toBe('Date TBD');
    });
});
