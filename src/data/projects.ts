// Ward projects you can fight to write into the city budget.
import type { WardProject } from '../engine/types';

export const PROJECTS: WardProject[] = [
  { id: 'repave', name: 'Repave the worst streets', line: 'Six blocks of new asphalt in your ward.', cost: 160, approval: 3, indicator: { id: 'roads', delta: 0.5 } },
  { id: 'playground', name: 'A new playground', line: 'Swings, a splash pad and shade for the corner lot.', cost: 90, approval: 2.5, indicator: { id: 'quality', delta: 0.4 } },
  { id: 'sidewalks', name: 'Sidewalk repairs', line: 'Fix the cracked sidewalks the seniors keep complaining about.', cost: 70, approval: 2 },
  { id: 'library', name: 'Longer library hours', line: 'Open the branch library evenings and Saturdays.', cost: 60, approval: 1.5, indicator: { id: 'quality', delta: 0.3 } },
  { id: 'substation', name: 'A police substation', line: 'A storefront office with officers on foot.', cost: 180, approval: 2.5, indicator: { id: 'safety', delta: 0.6 } },
];

export const projectDef = (id: string): WardProject => {
  const p = PROJECTS.find((x) => x.id === id);
  if (!p) throw new Error(`Unknown project ${id}`);
  return p;
};
