import React, { useRef, useState } from 'react';
import { DateTime } from 'luxon';
import { RADAR_PRODUCTS, type RadarProduct } from '../radar';

interface RadarControlsProps {
  product: RadarProduct;
  playback: string | null;
  onProductChange: (product: RadarProduct) => void;
}

const BUTTON_STYLE = 'grid size-11 cursor-pointer place-items-center rounded-md bg-zinc-900/90 shadow hover:bg-zinc-800';
const CALENDAR_BUTTON = 'grid size-11 cursor-pointer place-items-center rounded-md hover:bg-zinc-800 disabled:cursor-default disabled:text-zinc-600 disabled:hover:bg-transparent';
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function RadarControls({ product, playback, onProductChange }: RadarControlsProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [month, setMonth] = useState<DateTime | null>(null);
  const today = DateTime.utc().startOf('day');
  const productQuery = product === 'composite' ? '?product=composite' : '';

  function openHistory() {
    const archivedDay = playback ? DateTime.fromFormat(playback, 'yyyyMMdd', { zone: 'utc' }) : null;
    setMonth((archivedDay?.isValid && archivedDay <= today ? archivedDay : today).startOf('month'));
    dialog.current?.showModal();
  }

  return (
    <>
      <div className="flex gap-2">
        <button
          type="button"
          aria-label="Composite radar"
          aria-pressed={product === 'composite'}
          title={`Radar: ${RADAR_PRODUCTS[product].label} (switch layer)`}
          className={`${BUTTON_STYLE} aria-pressed:bg-blue-950 aria-pressed:text-blue-100`}
          onClick={() => onProductChange(product === 'gis' ? 'composite' : 'gis')}
        >
          <svg aria-hidden="true" className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 2l1.8 5.2L16 9l-5.2 1.8L9 16l-1.8-5.2L2 9l5.2-1.8L9 2Z" />
            <path d="M17 12l1.3 3.7L22 17l-3.7 1.3L17 22l-1.3-3.7L12 17l3.7-1.3L17 12Z" />
          </svg>
        </button>
        <button type="button" aria-label="Radar history" title="Radar history" aria-haspopup="dialog" className={BUTTON_STYLE} onClick={openHistory}>
          <svg aria-hidden="true" className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
            <rect x="3" y="5" width="18" height="16" rx="2" />
            <path d="M7 3v4m10-4v4M3 10h18" />
          </svg>
        </button>
      </div>
      <dialog
        ref={dialog}
        aria-label="Radar history calendar (UTC)"
        className="fixed inset-0 m-auto h-fit max-h-[calc(100%_-_1rem)] w-[calc(100%_-_1rem)] max-w-sm overflow-y-auto rounded-xl border border-zinc-700 bg-zinc-900 p-2 text-zinc-100 shadow-xl backdrop:bg-black/60"
      >
        <div className="flex items-center">
          <button type="button" aria-label="Previous month" disabled={!month} className={CALENDAR_BUTTON} onClick={() => setMonth(value => value?.minus({ months: 1 }) ?? null)}>
            <svg aria-hidden="true" className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m15 6-6 6 6 6" /></svg>
          </button>
          <h2 aria-live="polite" className="flex-1 text-center text-sm font-medium">{month?.toFormat('LLLL yyyy', { locale: 'en' })}</h2>
          <button type="button" aria-label="Next month" disabled={!month || month >= today.startOf('month')} className={CALENDAR_BUTTON} onClick={() => setMonth(value => value?.plus({ months: 1 }) ?? null)}>
            <svg aria-hidden="true" className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 6 6 6-6 6" /></svg>
          </button>
          <button type="button" aria-label="Close calendar" className={CALENDAR_BUTTON} onClick={() => dialog.current?.close()}>
            <svg aria-hidden="true" className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 6 12 12M18 6 6 18" /></svg>
          </button>
        </div>
        {month && (
          <div className="grid grid-cols-7 text-center text-sm">
            {WEEKDAYS.map(day => <span key={day} aria-hidden="true" className="py-2 text-xs text-zinc-400">{day}</span>)}
            {Array.from({ length: month.weekday % 7 }, (_, index) => <span key={`empty-${index}`} aria-hidden="true" />)}
            {Array.from({ length: month.daysInMonth ?? 0 }, (_, index) => {
              const day = month.set({ day: index + 1 });
              const key = day.toFormat('yyyyMMdd');
              if (day > today) return <span key={key} aria-hidden="true" className="grid h-11 place-items-center text-zinc-600">{day.day}</span>;

              return (
                <a
                  key={key}
                  href={`/history/${key}${productQuery}`}
                  aria-label={day.toLocaleString(DateTime.DATE_FULL, { locale: 'en' })}
                  aria-current={key === playback ? 'page' : day.equals(today) ? 'date' : undefined}
                  className="grid h-11 touch-manipulation place-items-center rounded-md hover:bg-zinc-800 active:bg-zinc-700 aria-[current=page]:bg-blue-800 aria-[current=date]:text-blue-300"
                >
                  {day.day}
                </a>
              );
            })}
          </div>
        )}
      </dialog>
    </>
  );
}
