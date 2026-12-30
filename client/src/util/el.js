/**
 * Make an element: el('button', { class: 'secondary', onclick }, 'Text', child).
 * A name that starts with "on" adds an event listener; one that starts with "." sets a property
 * (for custom elements: el('move-form', { '.habitats': list, onmove })); anything else is an attribute.
 */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag)
  for (const [name, value] of Object.entries(props)) {
    if (name.startsWith('on')) {
      node.addEventListener(name.slice(2), value)
    } else if (name.startsWith('.')) {
      node[name.slice(1)] = value
    } else if (value === true) {
      node.setAttribute(name, '')
    } else if (value !== false && value != null) {
      node.setAttribute(name, value)
    }
  }
  node.append(...children.flat().filter((child) => child != null && child !== false))
  return node
}

/** Make an SVG element: svgEl('circle', { cx: 5, cy: 5, r: 2 }). */
export function svgEl(tag, attrs = {}, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [name, value] of Object.entries(attrs)) {
    node.setAttribute(name, value)
  }
  node.append(...children)
  return node
}
