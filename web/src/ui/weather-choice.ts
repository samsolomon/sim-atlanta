/** The Time & weather panel's skies, shared with the `?weather=` link option. */
import type { AtmosphereOverride } from '../core/atmosphere';
import { PRESETS } from '../core/weather';

export const WEATHER_CHOICES = ['Auto', 'Clear', 'Overcast', 'Fog', 'Rain', 'Storm', 'Snow'] as const;
export type WeatherChoice = (typeof WEATHER_CHOICES)[number];

/** What each choice sets over the clock's own sky. Auto sets nothing. Snow is live codes 71-77's look. */
export const WEATHER_SETTINGS: Record<WeatherChoice, AtmosphereOverride> = {
  Auto: {},
  Clear: { cloud: 0, rain: 0, fog: 0, snow: 0, storm: false },
  Overcast: { cloud: PRESETS.overcast.cloud, rain: PRESETS.overcast.rain, fog: PRESETS.overcast.fog, snow: 0, storm: false },
  Rain: { cloud: 1, rain: .75, fog: .25, snow: 0, storm: false },
  Fog: { cloud: .7, rain: 0, fog: .9, snow: 0, storm: false },
  Storm: { cloud: 1, rain: 1, fog: .4, snow: 0, storm: true },
  Snow: { cloud: 1, rain: 0, fog: .4, snow: .7, storm: false },
};

/** `?weather=snow`, any case. Anything else is Auto. */
export function parseWeather(value: string | null): WeatherChoice {
  return WEATHER_CHOICES.find((c) => c.toLowerCase() === value?.toLowerCase()) ?? 'Auto';
}
