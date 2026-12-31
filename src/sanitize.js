import DOMPurify from 'dompurify'

DOMPurify.addHook('afterSanitizeAttributes', (el) => {
  if (el.tagName === 'A') {
    el.setAttribute('target', '_blank')
    el.setAttribute('rel', 'noopener noreferrer')
  }
})

// Notes are shown offline: no media, forms or inline styles.
export const clean = (html) =>
  DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['p', 'br', 'span', 'b', 'i', 'u', 'a', 'div', 'strong', 'em', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'blockquote', 'sub', 'sup', 'strike'],
    ALLOWED_ATTR: ['href', 'dir', 'align'],
  })
