// A draft belongs to a new note ("new:…") or to one saved note ("note:<index>"). The stamp
// makes sure it is never laid over a different note than the one it was started from.
export const draftBase = (raw) => `${raw?.timeStamp}|${raw?.title}`
export const draftFor = (drafts, id, raw) => (drafts[`note:${id}`]?.base === draftBase(raw) ? drafts[`note:${id}`] : undefined)
