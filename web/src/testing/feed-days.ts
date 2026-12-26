/**
 * For tests: dates taken from the staged feed's own calendar. MARTA publishes a new feed every few
 * weeks with a later first day, so a written-down date stops having trains (#1207).
 */
import { existsSync, readFileSync } from 'node:fs';
import type { Service, TimetableFile } from '../model/types';
import { timeOfDayOn } from '../ui/status';
import { feedEnd, serviceRuns, weekdayOf } from '../sched/time';

const DAY = 86_400_000;
const utc = (ymd: number) => Date.UTC(Math.floor(ymd / 10000), (Math.floor(ymd / 100) % 100) - 1, ymd % 100);
const ymdOf = (ms: number) => Number(new Date(ms).toISOString().slice(0, 10).replaceAll('-', ''));

export const FRIDAY = 4;

/** The first day of the feed's weekly service. Holiday services can be dated before it. */
export const feedStart = (services: Service[]) => Math.min(...services.filter((s) => s.days).map((s) => s.start));

/** The first such weekday (0 = Monday) in the feed that runs its weekly service unchanged: a feed
 * marks a holiday by adding or removing services on its date, and those dates are passed over.
 * `skip` passes over more dates. */
export function ordinaryDay(services: Service[], weekday = FRIDAY, skip: (date: { month: number; day: number }) => boolean = () => false): number {
  const end = feedEnd(services);
  for (let ms = utc(feedStart(services)); ymdOf(ms) <= end; ms += DAY) {
    const ymd = ymdOf(ms);
    if (weekdayOf(ymd) !== weekday || skip({ month: Math.floor(ymd / 100) % 100, day: ymd % 100 })) continue;
    if (services.some((s) => s.added.includes(ymd) || s.removed.includes(ymd))) continue;
    if (services.some((s) => serviceRuns(s, { ymd, weekday }))) return ymd;
  }
  throw new Error(`No ordinary weekday ${weekday} in the feed that ends ${end}`);
}

/** An Atlanta wall-clock time ("14:02" or "14:02:30") on a feed date, in either half of the year. */
export function atlanta(ymd: number, clock: string): Date {
  const [h, m, s = '0'] = clock.split(':');
  return new Date(timeOfDayOn(utc(ymd) + 17 * 3_600_000, `${h}:${m}`) + Number(s) * 1000);
}

const file = new URL('../../public/data/ga/timetable.json', import.meta.url);
/** The staged MARTA calendar. Call it only where the data is known to be built. */
export function stagedServices(): Service[] {
  if (!existsSync(file)) throw new Error('No staged timetable: run pnpm data');
  return (JSON.parse(readFileSync(file, 'utf8')) as TimetableFile).timetables.find((t) => t.feed === 'marta')!.services;
}
