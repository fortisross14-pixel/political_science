import type { GroupDef, GroupId, IndicatorId } from './types';

export const GROUP_IDS: GroupId[] = ['workers', 'middle', 'affluent', 'seniors', 'young', 'business'];

export const GROUPS: Record<GroupId, GroupDef> = {
  workers: {
    id: 'workers', name: 'Working families', short: 'Workers',
    line: 'Hourly workers and renters. Jobs, rent and services.',
    econ: -0.5, soc: 0.1, owner: 0.25, fatigue: 0.8, sales: 1.2, income: 0.5, lean: -0.15,
    care: { economy: 0.22, safetyNet: 0.2, safety: 0.14, schools: 0.14, health: 0.12, transit: 0.1, cohesion: 0.08 },
  },
  middle: {
    id: 'middle', name: 'Middle-class homeowners', short: 'Homeowners',
    line: 'Families with a mortgage. Schools, safety, taxes and home values.',
    econ: 0.2, soc: 0.2, owner: 0.8, fatigue: 1, sales: 0.8, income: 1, lean: 0.1,
    care: { schools: 0.25, safety: 0.25, roads: 0.15, parks: 0.13, economy: 0.12, health: 0.1 },
  },
  affluent: {
    id: 'affluent', name: 'Affluent households', short: 'Affluent',
    line: 'Professionals and executives. Quality of life, safety, low taxes.',
    econ: 0.5, soc: -0.2, owner: 0.9, fatigue: 0.9, sales: 0.4, income: 1.6, lean: 0.05,
    care: { parks: 0.25, safety: 0.23, schools: 0.2, environment: 0.17, roads: 0.15 },
  },
  seniors: {
    id: 'seniors', name: 'Retirees', short: 'Retirees',
    line: 'On fixed incomes. Health, safety, the property tax, and no surprises.',
    econ: 0.2, soc: 0.6, owner: 0.8, fatigue: 1.5, sales: 0.8, income: 0.5, lean: 0.3,
    care: { health: 0.3, safety: 0.25, roads: 0.14, parks: 0.13, transit: 0.1, safetyNet: 0.08 },
  },
  young: {
    id: 'young', name: 'Young adults', short: 'Young',
    line: 'Students and people starting out. Rent, jobs, things to do, the climate.',
    econ: -0.5, soc: -0.8, owner: 0.1, fatigue: 0.5, sales: 1, income: 0.6, lean: -0.45,
    care: { economy: 0.24, parks: 0.18, transit: 0.18, environment: 0.14, safetyNet: 0.1, safety: 0.08, cohesion: 0.08 },
  },
  business: {
    id: 'business', name: 'Business owners', short: 'Business',
    line: 'Shops, landlords and employers. The economy, taxes and red tape.',
    econ: 0.8, soc: 0.1, owner: 0.7, fatigue: 0.8, sales: 1, income: 1.4, lean: 0.35,
    care: { economy: 0.45, roads: 0.2, safety: 0.2, schools: 0.15 },
  },
};

export const INDICATOR_IDS: IndicatorId[] = [
  'economy', 'safety', 'health', 'schools', 'roads', 'parks', 'transit', 'environment', 'safetyNet', 'cohesion', 'trust', 'standing',
];

export const INDICATORS: Record<IndicatorId, { name: string; line: string }> = {
  economy: { name: 'Economy', line: 'Jobs, wages and business activity' },
  safety: { name: 'Safety', line: 'Crime, emergency response, how safe people feel' },
  health: { name: 'Health', line: 'Clinics, ambulances, public health' },
  schools: { name: 'Schools', line: 'Classrooms, teachers, results' },
  roads: { name: 'Roads & utilities', line: 'Streets, water, sewers, plowing' },
  parks: { name: 'Parks & amenities', line: 'Parks, culture, things to do' },
  transit: { name: 'Transit', line: 'Buses, trains, getting around without a car' },
  environment: { name: 'Environment', line: 'Air, water, green space' },
  safetyNet: { name: 'Safety net', line: 'Help for people who fall on hard times' },
  cohesion: { name: 'Cohesion', line: 'Whether the place feels like one community' },
  trust: { name: 'Trust in government', line: 'Whether people believe their government' },
  standing: { name: 'Standing in the world', line: 'Allies, rivals, trade and the risk of war' },
};
