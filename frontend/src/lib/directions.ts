import type { Option } from './api'

export const atDistrictCentre = (o: Option) => /district-(centre|fallback)$/.test(o.geocode_source ?? '')

export function directions(from: { lat: number; lon: number }, o: Option) {
  return 'https://www.google.com/maps/dir/?' + new URLSearchParams({
    api: '1', travelmode: 'driving', origin: `${from.lat},${from.lon}`,
    destination: atDistrictCentre(o) ? `${o.market.replace(/\s*APMC$/, '')}, ${o.district}, Uttar Pradesh` : `${o.lat},${o.lon}`,
  })
}
