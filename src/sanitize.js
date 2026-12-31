import DOMPurify from 'dompurify'

DOMPurify.addHook('afterSanitizeAttributes', (el) => {
  if (el.tagName === 'A') {
    el.setAttribute('target', '_blank')
    el.setAttribute('rel', 'noopener noreferrer')
  }
})

// Only text styling survives from a style attribute: nothing that can move, cover or load things.
const STYLES = ['color', 'background-color', 'font-family', 'text-decoration-line']

DOMPurify.addHook('afterSanitizeAttributes', (el) => {
  if (!el.hasAttribute('style')) return
  const kept = STYLES.map((name) => [name, el.style.getPropertyValue(name)])
    .filter(([, value]) => value && !/url|var|expression/i.test(value))
    // Plain black or white text would vanish on one of the themes, so it follows the theme.
    .filter(([name, value]) => !(name === 'color' && /^(black|white|rgb\((0, 0, 0|255, 255, 255)\))$/i.test(value)))
    .map(([name, value]) => `${name}: ${value}`)
  if (kept.length) el.setAttribute('style', kept.join('; '))
  else el.removeAttribute('style')
})

// Notes are shown offline: no media or forms.
export const clean = (html) =>
  DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['p', 'br', 'span', 'b', 'i', 'u', 'a', 'div', 'strong', 'em', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'blockquote', 'sub', 'sup', 'strike', 's'],
    ALLOWED_ATTR: ['href', 'dir', 'align', 'style'],
  })
