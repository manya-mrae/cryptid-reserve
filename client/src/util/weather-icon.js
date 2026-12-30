// Small weather pictures for the hub, drawn in a box from -8 to 8 around the origin. Colours are in styles/hub.css.
import { svgEl } from './el.js'

const cloud = (dy = 0) =>
  svgEl('path', {
    class: 'cloud',
    d: `M-6 ${2 + dy} a3.5 3.5 0 0 1 1 -6.8 a4.5 4.5 0 0 1 8.4 -0.6 a3.5 3.5 0 0 1 2.6 7.4Z`,
  })

const drops = () => svgEl('path', { class: 'drops', d: 'M-3 5 l-1.5 3 M1 5 l-1.5 3 M5 5 l-1.5 3' })

const flakes = () =>
  svgEl(
    'g',
    { class: 'flakes' },
    ...[-4, 0, 4].map((x) => svgEl('circle', { cx: x, cy: 6.5, r: 1.1 }))
  )

const DRAW = {
  clear: () => [
    svgEl('path', {
      class: 'rays',
      d: 'M0 -8 v2.5 M0 8 v-2.5 M-8 0 h2.5 M8 0 h-2.5 M-5.7 -5.7 l1.8 1.8 M5.7 5.7 l-1.8 -1.8 M-5.7 5.7 l1.8 -1.8 M5.7 -5.7 l-1.8 1.8',
    }),
    svgEl('circle', { class: 'sun', r: 3.6 }),
  ],
  overcast: () => [cloud(2)],
  mist: () => [svgEl('path', { class: 'mist', d: 'M-7 -3 h12 M-5 1 h12 M-7 5 h11' })],
  rain: () => [cloud(-1), drops()],
  snow: () => [cloud(-1), flakes()],
}

/** A `<g>` with the picture of a weather condition, or null when there is no weather. */
export function weatherIcon(condition) {
  const draw = DRAW[condition]
  return draw ? svgEl('g', { class: `weather-icon ${condition}` }, ...draw()) : null
}

/** The same picture in its own small `<svg>`, for use in HTML. */
export function weatherSvg(condition) {
  const icon = weatherIcon(condition)
  return icon
    ? svgEl(
        'svg',
        { class: 'weather-svg', viewBox: '-9 -9 18 18', 'aria-hidden': 'true', focusable: 'false' },
        icon
      )
    : null
}
