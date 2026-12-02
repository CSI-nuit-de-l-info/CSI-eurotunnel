const kinds = new Set(['archive', 'challenge', 'fiction']);

const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => typeof value === 'string' && value.trim().length > 0;
const id = value => text(value) && /^[a-z0-9_-]+$/i.test(value);
const uniqueIds = items => new Set(items.map(item => item.id)).size === items.length;

function exhibitLink(value, allowAnchor = true) {
  if (!Array.isArray(value) || value.length !== 2 || !value.every(text)) return false;
  if (allowAnchor && /^#[a-z][a-z0-9_-]*$/i.test(value[1])) return true;
  try { return new URL(value[1]).protocol === 'https:'; }
  catch { return false; }
}

export function isCatalogue(value) {
  return Array.isArray(value) && value.every(item => record(item)
    && id(item.id) && Number.isInteger(item.year) && kinds.has(item.kind)
    && [item.topic, item.title, item.summary, item.body].every(text)
    && typeof item.tone === 'string' && /^#[a-f\d]{6}$/i.test(item.tone)
    && (item.impact === undefined || text(item.impact))
    && (item.link === undefined || exhibitLink(item.link))
    && (item.sources === undefined || (Array.isArray(item.sources) && item.sources.every(source => exhibitLink(source, false))))) && uniqueIds(value);
}

export function isStage(value) {
  return record(value) && id(value.id) && text(value.title) && text(value.prompt)
    && Array.isArray(value.evidence) && value.evidence.every(item => record(item)
      && id(item.id) && [item.time, item.title, item.detail].every(text)) && uniqueIds(value.evidence)
    && Array.isArray(value.choices) && value.choices.length > 0 && value.choices.every(choice =>
      record(choice) && id(choice.id) && text(choice.label) && text(choice.preview)) && uniqueIds(value.choices);
}

export function isResolution(value) {
  return record(value) && text(value.feedback) && (value.next === null
    ? text(value.outcome)
    : isStage(value.next) && value.outcome === null);
}
