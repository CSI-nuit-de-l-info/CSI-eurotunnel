import { museumRooms } from '../museumRooms.js';
import { missionProgress, namibChoices, stages } from '../mission/missionState.js';

export function restorePassport(saved) {
  const visited = Array.isArray(saved?.visited) ? [...new Set(saved.visited.filter(id => typeof id === 'string'))] : [];
  const standalone = saved?.standalone;
  const journal = standalone?.history;
  const valid = ['online', 'offline'].includes(standalone?.source) && Array.isArray(journal) && journal.length === 2
    && journal.every((item, index) => item?.sequence === index + 1 && item.contextKey === null
      && ['stage', 'choice', 'wording', 'consequence', 'reasoning', 'alternative'].every(key => typeof item[key] === 'string')
      && Array.isArray(item.evidence) && item.evidence.every(piece => piece &&
        ['id', 'source', 'description', 'limitations'].every(key => typeof piece[key] === 'string')))
    && typeof journal[1].ending === 'string';
  return { visited, investigation: saved?.investigation === true, standalone: valid ? standalone : null };
}

export function summarizePassport(exhibits, passport, mission) {
  const available = new Map(exhibits.map(exhibit => [exhibit.id, exhibit]));
  const visited = new Set(passport.visited);
  const discoveries = passport.visited.map(id => available.get(id)).filter(Boolean);
  const remaining = exhibits.filter(exhibit => !visited.has(exhibit.id));
  const rooms = museumRooms.map(room => {
    const collection = room.exhibits.map(id => available.get(id)).filter(Boolean);
    return { ...room, count: collection.filter(exhibit => visited.has(exhibit.id)).length, total: collection.length };
  });
  const progress = missionProgress(mission);
  const journal = mission.checkpoint?.history ?? [];
  const namib = mission.namibDecision ? {
    ...namibChoices[mission.namibDecision],
    alternative: namibChoices[mission.namibDecision === 'wait' ? 'assume' : 'wait'].label,
  } : null;
  const activities = stages.map(stage => ({
    ...stage,
    status: progress.completed.includes(stage.id) ? 'done' : stage.id === 'enquete' && journal.length ? 'started' : 'pending',
  }));
  const guidedComplete = progress.completed.includes('enquete');
  const suggestions = remaining.slice().sort((a, b) => {
    const roomCount = id => Math.min(...rooms.filter(room => room.exhibits.includes(id)).map(room => room.count));
    return roomCount(a.id) - roomCount(b.id) || a.year - b.year;
  }).slice(0, 3);
  return {
    discoveries, remaining, rooms, activities, completed: progress.completed.length, guidedComplete,
    namib, observation: mission.observation, device: mission.device, journal,
    standalone: passport.standalone, legacy: passport.investigation, suggestions,
  };
}
