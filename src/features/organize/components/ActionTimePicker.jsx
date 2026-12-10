// src/features/organize/components/ActionTimePicker.jsx
import { useMemo, useState } from 'react';
import { Check, Clock } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '../../../components/ui/popover';
import { cn } from '../../../lib/utils';

const QUICK_TIMES = ['09:00', '12:00', '17:00', '18:30'];

const formatTimeDisplay = (time24) => {
    if (!time24) return '';
    const [hStr, mStr] = String(time24).split(':');
    if (hStr === undefined || mStr === undefined) return time24;
    let h = parseInt(hStr, 10);
    const m = mStr;
    const period = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${h}:${m} ${period}`;
};

const TIME_OPTIONS = (() => {
    const options = [];
    for (let h = 0; h < 24; h += 1) {
        for (let m = 0; m < 60; m += 15) {
            const hh = String(h).padStart(2, '0');
            const mm = String(m).padStart(2, '0');
            options.push(`${hh}:${mm}`);
        }
    }
    return options;
})();

export function ActionTimePicker({
    value,
    onChange,
    label = 'Time',
    placeholder = 'Select time',
    testId = 'action-time-input',
    errorTestId,
    error
}) {
    const [open, setOpen] = useState(false);
    const [customValue, setCustomValue] = useState('');

    const quickOptions = useMemo(() => QUICK_TIMES, []);

    const selectTime = (nextValue) => {
        onChange(nextValue);
        setOpen(false);
    };

    const applyCustomTime = () => {
        const match = customValue.trim().match(/^([01]\d|2[0-3]):([0-5]\d)$/);
        if (!match) return;
        selectTime(customValue.trim());
        setCustomValue('');
    };

    return (
        <div className="space-y-1.5">
            <label className="block font-bold text-xs text-text-secondary uppercase tracking-wider font-mono">
                {label}
            </label>
            <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger asChild>
                    <button
                        type="button"
                        data-testid={testId}
                        className={cn(
                            'flex w-full items-center justify-between rounded-xl border bg-white px-4 py-3.5 text-left text-sm font-medium text-text-primary transition-all focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 dark:bg-[#0d1117] dark:text-white',
                            error ? 'border-red-500' : 'border-black/10 dark:border-white/10'
                        )}
                    >
                        <span className={value ? '' : 'text-text-secondary/50'}>
                            {value ? formatTimeDisplay(value) : placeholder}
                        </span>
                        <Clock className="h-4 w-4 shrink-0 text-text-secondary" />
                    </button>
                </PopoverTrigger>
                <PopoverContent className="w-64 p-2 z-50 bg-white dark:bg-[#141414] border border-border dark:border-white/10 rounded-xl shadow-2xl" align="start">
                    <div className="mb-2 flex flex-wrap gap-1.5 border-b border-border pb-2 dark:border-white/10">
                        {quickOptions.map((time) => (
                            <button
                                key={time}
                                type="button"
                                onClick={() => selectTime(time)}
                                className={cn(
                                    'rounded-lg border px-2 py-1 text-[11px] font-bold transition-colors cursor-pointer',
                                    value === time
                                        ? 'border-primary-container bg-primary-container text-white'
                                        : 'border-border bg-card text-text-secondary hover:text-text-primary dark:border-white/10 dark:bg-white/5 dark:hover:text-white'
                                )}
                            >
                                {formatTimeDisplay(time)}
                            </button>
                        ))}
                    </div>

                    <div className="max-h-56 overflow-y-auto custom-scrollbar">
                        {TIME_OPTIONS.map((time) => (
                            <button
                                key={time}
                                type="button"
                                data-testid={`time-option-${time.replace(':', '-')}`}
                                onClick={() => selectTime(time)}
                                className={cn(
                                    'flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                                    value === time
                                        ? 'bg-primary-container text-white'
                                        : 'text-text-primary hover:bg-muted dark:text-white dark:hover:bg-white/5'
                                )}
                            >
                                <span>{formatTimeDisplay(time)}</span>
                                {value === time && <Check className="h-3.5 w-3.5" />}
                            </button>
                        ))}
                    </div>

                    <div className="mt-2 flex items-center gap-2 border-t border-border pt-2 dark:border-white/10">
                        <input
                            type="text"
                            value={customValue}
                            onChange={(event) => setCustomValue(event.target.value)}
                            placeholder="HH:MM"
                            className="min-w-0 flex-1 rounded-lg border border-border bg-card px-2 py-1.5 text-xs font-mono text-text-primary placeholder:text-muted-foreground focus:border-primary-container focus:outline-none dark:border-white/10 dark:bg-white/5 dark:text-white"
                        />
                        <button
                            type="button"
                            onClick={applyCustomTime}
                            className="rounded-lg bg-primary-container px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-white hover:brightness-110 cursor-pointer"
                        >
                            Set
                        </button>
                    </div>
                </PopoverContent>
            </Popover>
            {error && (
                <p data-testid={errorTestId} className="text-red-400 text-xs font-mono font-bold mt-1.5 uppercase tracking-wide select-none">
                    {error}
                </p>
            )}
        </div>
    );
}
