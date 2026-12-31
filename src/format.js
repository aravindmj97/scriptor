export const day = (n) => (n.date ? n.date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : n.stamp)
