// One small inline SVG scene per habitat type. Colours come from CSS (styles/habitats.css), so both themes work.
const SCENES = {
  bog: `<rect class="sky" width="240" height="100"/>
    <path class="far" d="M0 56 Q40 44 80 54 T160 52 T240 50 V100 H0Z"/>
    <rect class="ground" y="62" width="240" height="38"/>
    <ellipse class="water" cx="70" cy="78" rx="42" ry="9"/><ellipse class="water" cx="176" cy="86" rx="34" ry="7"/>
    <path class="reed" d="M20 72 V50 M26 74 V54 M32 72 V48 M130 70 V52 M136 72 V46 M214 74 V54 M220 72 V50"/>
    <ellipse class="near" cx="110" cy="92" rx="16" ry="5"/><ellipse class="near" cx="30" cy="94" rx="14" ry="4"/>
    <ellipse class="mist" cx="60" cy="58" rx="50" ry="4"/><ellipse class="mist drift" cx="170" cy="64" rx="44" ry="4"/>
    <circle class="fly" cx="90" cy="52" r="1.6"/><circle class="fly f2" cx="150" cy="58" r="1.6"/><circle class="fly f3" cx="40" cy="60" r="1.6"/>`,
  lake: `<rect class="sky" width="240" height="100"/>
    <ellipse class="cloud drift" cx="60" cy="26" rx="26" ry="4"/><ellipse class="cloud drift slow" cx="170" cy="20" rx="20" ry="3"/>
    <path class="far" d="M0 46 L40 30 L80 44 L130 26 L190 42 L240 32 V60 H0Z"/>
    <rect class="water" y="48" width="240" height="38"/>
    <path class="ripple" d="M30 60 q8 -4 16 0 M120 66 q10 -5 20 0 M180 56 q8 -4 16 0 M70 74 q8 -4 16 0"/>
    <path class="ground" d="M0 84 Q60 76 120 86 T240 82 V100 H0Z"/>
    <path class="reed" d="M18 86 V62 M24 88 V66 M30 86 V60 M206 86 V66 M212 88 V62"/>
    <circle class="glint" cx="150" cy="58" r="2"/><circle class="glint g2" cx="60" cy="68" r="2"/>`,
  forest: `<rect class="sky" width="240" height="100"/>
    <path class="far" d="M0 60 L20 36 L40 60 L66 30 L92 60 L120 34 L148 60 L176 32 L204 60 L226 38 L240 60 V100 H0Z"/>
    <rect class="ground" y="76" width="240" height="24"/>
    <rect class="trunk" x="48" y="72" width="5" height="16"/><rect class="trunk" x="118" y="70" width="6" height="18"/><rect class="trunk" x="188" y="72" width="5" height="16"/>
    <path class="near" d="M50 20 L72 74 H28Z M121 12 L148 72 H94Z M190 22 L212 74 H168Z"/>
    <path class="near" d="M12 46 L26 84 H-2Z M228 44 L242 84 H214Z"/>
    <circle class="fly" cx="80" cy="60" r="1.6"/><circle class="fly f2" cx="160" cy="52" r="1.6"/><circle class="fly f3" cx="130" cy="66" r="1.6"/>
    <path class="leaf" d="M100 22 q4 -4 8 0 q-4 4 -8 0Z"/><path class="leaf l2" d="M180 14 q4 -4 8 0 q-4 4 -8 0Z"/>`,
}
const FALLBACK = `<rect class="sky" width="240" height="100"/><rect class="ground" y="62" width="240" height="38"/>`

/** A picture of a habitat. Set the attribute `type` to bog, lake or forest (other types get a plain field). */
export class HabitatArt extends HTMLElement {
  static observedAttributes = ['type']

  connectedCallback() {
    this.render()
  }

  attributeChangedCallback() {
    if (this.isConnected) {
      this.render()
    }
  }

  render() {
    const type = this.getAttribute('type')
    this.setAttribute('role', 'img')
    this.setAttribute('aria-label', `${type ?? 'habitat'} habitat`)
    this.innerHTML = `<svg viewBox="0 10 240 90" aria-hidden="true">${SCENES[type] ?? FALLBACK}</svg>`
  }
}

customElements.define('habitat-art', HabitatArt)
