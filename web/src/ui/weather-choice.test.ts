import { describe, expect, it } from 'vitest';
import { atmosphere } from '../core/atmosphere';
import { skyLabel } from './status';
import { parseWeather, WEATHER_CHOICES, WEATHER_SETTINGS } from './weather-choice';

describe('weather choices', () => {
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
});
