// The parts of each area, as the player browses them. Most parts are an area's finer scores; a few
// areas have parts that are not scored on their own (taxes, social). Every measure belongs to one
// part, so nothing is left in a catch-all.
import type { AreaId } from './types';

export interface Topic {
  id: string;
  name: string;
  line: string;
}

/** Parts that are not a finer score. */
export const EXTRA_TOPICS: Partial<Record<AreaId, Topic[]>> = {
  taxes: [
    { id: 't.targeted', name: 'Targeted taxes and fees', line: 'On visitors, commuters, builders, sugar and fines' },
    { id: 't.relief', name: 'Tax breaks and credits', line: 'Who pays less, and what the place gets for it' },
  ],
  social: [
    { id: 's.work', name: 'Work and income', line: 'Wages, training, and help between jobs' },
    { id: 's.belonging', name: 'Newcomers and belonging', line: 'Immigration, languages and fitting in' },
  ],
};

/** Measures whose part is not simply the finer score they move most. */
export const TOPIC: Record<string, string> = {
  // taxes
  propertyTax: 'lowTaxes', salesTax: 'lowTaxes', businessTax: 'lowTaxes',
  hotelTax: 't.targeted', commuterTax: 't.targeted', impactFees: 't.targeted', sodaTax: 't.targeted', fees: 't.targeted',
  seniorFreeze: 't.relief', homestead: 't.relief', hiringCredit: 't.relief',
  // safety
  neighborWatch: 'policeTrust', police: 'street', policing: 'street', cameras: 'street', fire: 'response',
  // health
  health: 'access', addiction: 'mental',
  // social
  social: 'food', minWage: 's.work', jobTraining: 's.work', basicIncome: 's.work', workFirst: 's.work',
  sanctuary: 's.belonging', newcomers: 's.belonging',
  // housing
  housingFund: 'affordability', rent: 'affordability', inclusion: 'affordability', str: 'affordability', downPayment: 'affordability',
  tenantLawyers: 'affordability', vacancyTax: 'affordability', rentRelief: 'affordability', publicHousing: 'affordability', vouchers: 'affordability', landTrust: 'affordability',
  zoning: 'supply', adu: 'supply', permitFastTrack: 'supply', parkingRules: 'supply', publicLand: 'supply',
  buildingCode: 'homeQuality', retrofits: 'homeQuality', blight: 'homeQuality',
  homeless: 'shelter', campingBan: 'shelter', outreach: 'shelter', tinyHomes: 'shelter',
  // education
  schools: 'elementary', youth: 'secondary', schoolSafety: 'secondary', classSize: 'elementary',
  // parks
  parks: 'green', culture: 'libraries', nightlife: 'arts',
  // streets
  roads: 'pavement', streets: 'traffic', calming: 'traffic',
  // transit
  transit: 'bus', reducedFares: 'bus',
  // economy
  econdev: 'jobs', regulation: 'smallBiz', cannabis: 'smallBiz',
  // environment
  green: 'climate',
  // civic
  open: 'openness', curfew: 'fairness', equity: 'fairness',
};
