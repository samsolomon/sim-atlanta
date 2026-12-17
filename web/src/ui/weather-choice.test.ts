import { describe, expect, it } from 'vitest';
import { atmosphere } from '../core/atmosphere';
import { fromWmo } from '../core/weather';
import { skyLabel } from './status';
import { parseWeather, WEATHER_CHOICES, WEATHER_SETTINGS } from './weather-choice';

describe('weather choices', () => {
  it('lists the buttons with Rain next to Storm', () => {
    expect([...WEATHER_CHOICES]).toEqual(['Auto', 'Clear', 'Overcast', 'Fog', 'Rain', 'Storm', 'Snow']);
  });
  it('reads every button back from a link, in any case', () => {
    for (const c of WEATHER_CHOICES) expect(parseWeather(c.toLowerCase())).toBe(c);
    expect(parseWeather('SNOW')).toBe('Snow');
    expect(parseWeather('hail')).toBe('Auto');
    expect(parseWeather(null)).toBe('Auto');
  });
  it('names each chosen sky on the card as its button does', () => {
    const now = new Date('2026-11-20T14:00:00-05:00');
    for (const c of WEATHER_CHOICES.filter((c) => c !== 'Auto'))
      expect(skyLabel(atmosphere(now, null, WEATHER_SETTINGS[c])).label).toBe(c);
  });
  it('draws lightning for a chosen or live thunderstorm only, not heavy rain', () => {
    const now = new Date('2026-11-20T14:00:00-05:00');
    const storm = (w: Parameters<typeof atmosphere>[1], c: (typeof WEATHER_CHOICES)[number] = 'Auto') => atmosphere(now, w, WEATHER_SETTINGS[c]).storm;
    expect(storm(fromWmo(95, 100, 3, undefined))).toBe(true);
    expect(storm(fromWmo(65, 100, 9, undefined))).toBe(false);
    expect(storm(fromWmo(95, 100, 3, undefined), 'Clear')).toBe(false);
    for (const c of WEATHER_CHOICES.filter((c) => c !== 'Auto')) expect(storm(null, c)).toBe(c === 'Storm');
  });
});
