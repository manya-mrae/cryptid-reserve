// One small inline SVG per species. Colours and motion live in styles/creatures.css, so the
// pictures follow the design variables. Unknown species get a fallback picture (a server may add its own).
const FIGURES = {
  nacken: `
    <g class="wave back"><path d="M-12 86 q10 -7 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 V100 H-12Z"/></g>
    <g class="figure">
      <path class="hair" d="M44 34 Q36 56 38 76 M52 30 Q46 52 48 72 M76 30 Q84 52 82 74 M68 30 Q72 52 70 70"/>
      <path class="c1" d="M36 90 Q34 52 60 50 Q86 52 84 90Z"/>
      <circle class="head c2" cx="60" cy="36" r="15"/>
      <g class="fiddle"><ellipse class="wood" cx="82" cy="68" rx="8" ry="11" transform="rotate(-25 82 68)"/>
        <path class="string" d="M78 58 L90 44"/></g>
      <path class="bow" d="M62 78 L104 58"/>
    </g>
    <g class="wave front"><path d="M-12 92 q10 -7 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 V100 H-12Z"/></g>`,
  skogsra: `
    <ellipse class="shadow" cx="60" cy="94" rx="32" ry="4"/>
    <g class="figure">
      <path class="c1" d="M60 18 L96 92 L86 86 L78 94 L68 86 L60 94 L52 86 L42 94 L34 86 L24 92Z"/>
      <path class="c2" d="M60 18 Q36 26 38 46 Q60 38 82 46 Q84 26 60 18Z"/>
      <ellipse class="face" cx="60" cy="42" rx="10" ry="11"/>
      <path class="leaf" d="M72 24 q10 -8 16 2 q-8 8 -16 -2Z"/>
      <circle class="berry" cx="48" cy="72" r="4.5"/><circle class="berry b2" cx="68" cy="80" r="4.5"/>
      <circle class="berry b3" cx="60" cy="62" r="3.5"/><circle class="berry b2" cx="76" cy="66" r="3"/>
    </g>`,
  lindorm: `
    <ellipse class="shadow" cx="62" cy="94" rx="46" ry="4"/>
    <g class="figure">
      <path class="c1" d="M14 82 Q30 50 48 70 T80 60 T104 42" fill="none" stroke-width="15" stroke-linecap="round"/>
      <path class="scales" d="M14 82 Q30 50 48 70 T80 60 T104 42" fill="none" stroke-width="15" stroke-linecap="round"/>
      <path class="belly" d="M16 86 Q32 56 48 76 T80 66 T102 50" fill="none" stroke-width="3" stroke-linecap="round"/>
      <ellipse class="head c1" cx="107" cy="38" rx="13" ry="11"/>
      <path class="crest" d="M100 28 L104 20 L108 28 L112 21 L114 30"/>
      <path class="tongue" d="M118 41 L127 41 M127 41 L131 38 M127 41 L131 44"/>
    </g>`,
  backahast: `
    <ellipse class="shadow" cx="62" cy="95" rx="40" ry="3.5"/>
    <g class="tail"><path d="M26 52 Q8 56 10 80 Q14 64 28 62Z"/></g>
    <path class="leg" d="M34 74 L32 94 M52 74 L52 94 M76 74 L76 94 M92 74 L94 94"/>
    <path class="hoof" d="M30 94 h5 M50 94 h5 M74 94 h5 M92 94 h5"/>
    <path class="c1" d="M24 56 Q24 44 50 44 L82 44 Q96 44 100 28 L108 30 Q110 40 104 52 L100 76 L28 76 Q24 70 24 56Z"/>
    <g class="mane"><path d="M82 42 Q90 22 104 22 Q96 28 98 34 Q90 30 88 42Z"/><path d="M70 44 Q76 36 82 42Z"/></g>
    <path class="head c1" d="M96 28 L104 14 L112 22 L120 40 Q116 48 104 46Z"/>
    <path class="ear" d="M102 18 L104 8 L108 17Z"/>`,
}
// The rare species of the hub's wilderness: showier than the others, with a glow that moves.
FIGURES.norrskensvarg = `
    <g class="aurora"><path d="M10 40 Q40 10 64 30 T118 24 V44 Q90 58 64 46 T10 62Z"/></g>
    <ellipse class="shadow" cx="62" cy="95" rx="38" ry="4"/>
    <g class="figure">
      <path class="c1" d="M22 90 L30 60 Q34 42 56 40 L84 40 Q96 40 100 30 L104 18 L110 30 L116 22 L116 42 Q112 52 98 56 L96 90 L86 90 L80 68 L44 68 L38 90Z"/>
      <path class="glow" d="M34 58 Q60 46 92 54"/>
      <path class="tail c2" d="M22 62 Q4 54 8 34 Q16 50 30 54Z"/>
    </g>`
FIGURES.stjarnuggla = `
    <g class="stars"><path d="M14 20 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2Z"/><path d="M108 16 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2Z"/><path d="M100 70 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5Z"/></g>
    <g class="figure">
      <path class="wing left c2" d="M42 50 Q10 54 12 86 Q30 76 44 76Z"/>
      <path class="wing right c2" d="M78 50 Q110 54 108 86 Q90 76 76 76Z"/>
      <ellipse class="c1" cx="60" cy="64" rx="22" ry="30"/>
      <path class="glow" d="M60 42 l4 9 10 1 -8 6 3 10 -9 -6 -9 6 3 -10 -8 -6 10 -1Z"/>
      <circle class="head c1" cx="60" cy="34" r="17"/>
      <path class="c2" d="M46 22 L44 8 L56 18Z M74 22 L76 8 L64 18Z"/>
      <path class="beak" d="M56 40 L60 48 L64 40Z"/>
    </g>`
FIGURES.regnbagsgadda = `
    <g class="wave back"><path d="M-12 84 q10 -7 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 V100 H-12Z"/></g>
    <g class="figure">
      <path class="bow1" d="M8 70 Q64 -6 120 70"/><path class="bow2" d="M14 72 Q64 4 114 72"/><path class="bow3" d="M20 74 Q64 14 108 74"/>
      <path class="c1" d="M16 66 Q40 44 80 52 Q104 56 112 66 Q104 78 80 78 Q40 84 16 66Z"/>
      <path class="c2" d="M16 66 L2 52 L4 80Z"/>
      <path class="fin" d="M50 52 L58 38 L72 52Z"/>
      <path class="teeth" d="M96 70 L112 66 M98 74 L110 70"/>
    </g>
    <g class="wave front"><path d="M-12 90 q10 -7 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 V100 H-12Z"/></g>`
FIGURES.frostalg = `
    <ellipse class="shadow" cx="62" cy="95" rx="38" ry="4"/>
    <path class="leg" d="M36 70 L34 94 M50 70 L50 94 M76 70 L76 94 M88 70 L90 94"/>
    <g class="figure">
      <path class="c1" d="M28 56 Q28 42 50 42 L80 42 Q90 42 94 34 L100 30 Q110 32 110 42 L104 48 Q98 50 96 56 L94 72 L30 72 Q26 66 28 56Z"/>
      <path class="antlers" d="M98 30 L92 14 M94 20 L86 14 M96 24 L90 6 M102 30 L108 12 M106 18 L114 12 M104 22 L112 6"/>
      <path class="crystal" d="M90 6 l2 -4 2 4 -2 4Z M112 6 l2 -4 2 4 -2 4Z M86 14 l2 -3 2 3 -2 3Z M114 12 l2 -3 2 3 -2 3Z"/>
      <path class="glow" d="M40 50 Q62 44 88 50"/>
    </g>
    <g class="breath"><circle cx="116" cy="46" r="3"/><circle cx="122" cy="40" r="2"/><circle cx="125" cy="33" r="1.5"/></g>`
FIGURES.dimrav = `
    <g class="mist"><path d="M-4 70 Q14 58 30 66 Q20 78 -4 80Z"/><path d="M-6 54 Q8 46 20 52 Q10 60 -6 62Z"/></g>
    <ellipse class="shadow" cx="68" cy="95" rx="34" ry="4"/>
    <path class="leg" d="M48 74 L46 94 M60 74 L60 94 M82 74 L82 94 M92 74 L94 94"/>
    <g class="figure">
      <path class="tail c2" d="M44 64 Q22 74 14 58 Q22 50 32 56 Q38 46 46 56Z"/>
      <path class="c1" d="M40 62 Q42 50 62 50 L86 50 Q94 50 98 44 L96 30 L104 40 L110 30 L110 44 Q118 50 120 56 L106 60 Q100 62 98 68 L96 76 L44 76 Q38 72 40 62Z"/>
      <path class="chest" d="M98 58 Q104 66 98 74 Q94 66 98 58Z"/>
    </g>`
FIGURES.manmal = `
    <g class="figure">
      <g class="wing left"><path class="c1" d="M60 50 Q30 14 10 26 Q4 46 30 56 Q8 66 18 84 Q40 88 60 60Z"/>
        <circle class="spot" cx="30" cy="38" r="6"/><circle class="spot" cx="30" cy="72" r="4"/></g>
      <g class="wing right"><path class="c1" d="M68 50 Q98 14 118 26 Q124 46 98 56 Q120 66 110 84 Q88 88 68 60Z"/>
        <circle class="spot" cx="98" cy="38" r="6"/><circle class="spot" cx="98" cy="72" r="4"/></g>
      <ellipse class="c2" cx="64" cy="58" rx="6" ry="22"/>
      <path class="antenna" d="M62 36 Q56 24 48 18 M66 36 Q72 24 80 18"/>
      <circle class="head c2" cx="64" cy="38" r="6"/>
    </g>
    <g class="dust"><circle cx="20" cy="94" r="1.5"/><circle cx="64" cy="92" r="1.2"/><circle cx="108" cy="94" r="1.5"/></g>`
const FALLBACK = `<ellipse class="shadow" cx="60" cy="90" rx="26" ry="4"/>
  <g class="figure"><circle class="c1" cx="60" cy="56" r="30"/><text x="60" y="68" text-anchor="middle" font-size="36">?</text></g>`

// Where the eyes go on each figure, as [x, y] points.
const EYES = {
  nacken: [
    [54, 35],
    [66, 35],
  ],
  skogsra: [
    [56, 41],
    [64, 41],
  ],
  lindorm: [
    [104, 35],
    [111, 35],
  ],
  backahast: [[108, 28]],
}
EYES.norrskensvarg = [[100, 34]]
EYES.stjarnuggla = [
  [53, 33],
  [67, 33],
]
EYES.regnbagsgadda = [[98, 62]]
EYES.frostalg = [[102, 37]]
EYES.dimrav = [[108, 47]]
EYES.manmal = [
  [62, 37],
  [66, 37],
]
const eyes = (species) =>
  EYES[species]
    ? `<g class="eyes">${EYES[species].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8"/>`).join('')}</g>`
    : ''

/** A picture of a species. Attributes: `species` (id) and `mood` (content, calm, restless...). */
export class CreatureArt extends HTMLElement {
  static observedAttributes = ['species', 'mood']

  connectedCallback() {
    this.render()
  }

  attributeChangedCallback() {
    if (this.isConnected) {
      this.render()
    }
  }

  render() {
    const species = this.getAttribute('species')
    const mood = this.getAttribute('mood') ?? 'content'
    const known = Boolean(FIGURES[species])
    this.className = `creature-art species-${known ? species : 'unknown'} mood-${mood}`
    this.setAttribute('role', 'img')
    this.setAttribute('aria-label', `${species ?? 'creature'}, ${mood}`)
    // The eyes are drawn last so they sit on top of the figure.
    this.innerHTML = `<svg viewBox="0 0 128 100" aria-hidden="true">${known ? FIGURES[species] : FALLBACK}${eyes(species)}</svg>`
  }
}

customElements.define('creature-art', CreatureArt)
