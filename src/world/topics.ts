// The parts of each area, as the player browses them. Most parts are an area's finer scores; a few
// areas have parts that are not scored on their own (taxes, social). Every measure belongs to one
// part, so nothing is left in a catch-all.
import type { MetricDef } from './areas';
import type { AreaId, Lever } from './types';
import { STATE_TOPIC } from './stateDepth2';
import { NATION_TOPIC } from './nationDepth2';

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
    { id: 't.budget', name: 'Borrowing and budget rules', line: 'Bonds, reserves, special districts and fees that follow a cost' },
  ],
  environment: [
    { id: 'e.waste', name: 'Trash and recycling', line: 'Pickup, bins, dumping and what goes to the landfill' },
  ],
  civic: [
    { id: 'c.running', name: 'Running city hall', line: 'Contracts, hiring, pensions, shared services and security' },
  ],
  social: [
    { id: 's.work', name: 'Work and income', line: 'Wages, training, and help between jobs' },
    { id: 's.belonging', name: 'Newcomers and belonging', line: 'Immigration, languages and fitting in' },
    { id: 's.disability', name: 'Disability and caregivers', line: 'Living independently, and help for the families who care' },
  ],
};

/** Measures whose part is not simply the finer score they move most. */
export const TOPIC: Record<string, string> = {
  recycling: 'e.waste', plastic: 'e.waste', trashPickup: 'e.waste', bulkPickup: 'e.waste', payPerBag: 'e.waste', illegalDumping: 'e.waste',
  compostSites: 'e.waste', eWaste: 'e.waste', litterCrews: 'e.waste',
  bondVote: 't.budget', reserveRule: 't.budget', stormwaterFee: 't.budget', tif: 't.budget', clawbacks: 't.budget', incomeFines: 't.budget',
  specialAssessment: 't.budget',
  procurement: 'c.running', hiringFreeze: 'c.running', pensionReform: 'c.running', consolidation: 'c.running', ombudsman: 'c.running',
  grantsOffice: 'c.running', cyber: 'c.running', audit: 'c.running', cityWorkers: 'c.running',
  respite: 's.disability', independentLiving: 's.disability', homeMods: 's.disability', companions: 's.disability', elderAbuse: 's.disability',
  disabilityJobs: 's.disability', caregiverPay: 's.disability',
  pool: 'green', splashPads: 'green', playgrounds: 'green', sportsFields: 'green', dogParks: 'green', communityCenter: 'arts', museum: 'arts',
  heritage: 'arts', parkConcessions: 'green',
  wageTheft: 's.work', summerJobs: 's.work',
  localIncomeTax: 'lowTaxes', landValueTax: 'lowTaxes', parcelTax: 'lowTaxes',
  renterCredit: 't.relief', smallBizTaxBreak: 't.relief', greenCredit: 't.relief',
  welcomeCenter: 's.belonging', cityId: 's.belonging', adultEnglish: 's.belonging', citizenship: 's.belonging',
  jobsCenter: 'jobs', crossings: 'bikes', walkways: 'bikes', elevatedPark: 'bikes', outerLoop: 'bikes',
  sewerSeparation: 'water', groceryRides: 'seniorCare', groceryDelivery: 'seniorCare', fallPrevention: 'seniorCare',
  recoveryHousing: 'mental', seniorTech: 'seniorCare', defibrillators: 'response', alerts: 'response',
  parentLeave: 'childcare', homeVisiting: 'childcare', homeDaycare: 'childcare', dualEnrollment: 'college',
  apprenticeships: 'college', tradeTracks: 'secondary', schoolVouchers: 'charter', curbRamps: 'pavement',
  streetSweeping: 'pavement', waterAssistance: 'water', hydrants: 'water', railFares: 'rail', parkAndRide: 'rail',
  streetcar: 'rail', commuterRail: 'rail', stationShops: 'stations', coolingCenters: 'climate', wetlands: 'cleanWater',
  pfas: 'cleanWater', floodBuyouts: 'climate', disabilityOffice: 'fairness', votingAccess: 'fairness', bookmobile: 'libraries',
  dentalVan: 'access', crisisLine: 'mental', schoolCounselors: 'mental', groceryStore: 'food', doubleUp: 'food',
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

/** Which part of its area a measure sits in: its own part if it has one, else the score it moves most. */
export function subOf(l: Lever, metrics: MetricDef[]): string {
  const t = TOPIC[l.id] ?? STATE_TOPIC[l.id] ?? NATION_TOPIC[l.id];
  if (t && (metrics.some((x) => x.id === t) || t.includes('.'))) return t;
  let best = 'general';
  let size = 0;
  for (const o of l.options) {
    for (const [k, v] of Object.entries(o.m ?? {})) {
      if (Math.abs(v) > size && metrics.some((x) => x.id === k)) {
        best = k;
        size = Math.abs(v);
      }
    }
  }
  return best;
}
