// Federal level, second wave: more ways to act in every part of every area.
import type { Lever } from './types';

export const NATION_MORE: Lever[] = [];

/** Which part of its area each federal measure belongs to, where its scores alone don't say. */
export const NATION_TOPIC: Record<string, string> = {
  'n-income': 'n.lowTaxes', 'n-incomeShape': 'n.lowTaxes', 'n-corporate': 'n.lowTaxes', 'n-buyAmerican': 'n.trade',
  'n-irs': 'n.lowTaxes', 'n-childCredit': 'n.lowTaxes',
  'n-defense': 'n.readiness', 'n-guns': 'n.border', 'n-nuclearModern': 'n.readiness',
  'n-health': 'n.medicare', 'n-abortion': 'n.coverage', 'n-pandemic': 'n.costs',
  'n-social': 'n.retirement', 'n-immigration': 'n.poverty', 'n-paidLeave': 'n.wages',
  'n-housing': 'n.affordability', 'n-zoning': 'n.supply', 'n-vouchers': 'n.affordability', 'n-downPayment': 'n.affordability',
  'n-schools': 'n.schools', 'n-science': 'n.research', 'n-tradeSchools': 'n.schools',
  'n-parks': 'n.parks',
  'n-roads': 'n.roads', 'n-transit': 'n.rail',
  'n-regulation': 'n.jobs', 'n-industry': 'n.industry', 'n-cannabis': 'n.jobs', 'n-fed': 'n.jobs', 'n-farmBill': 'n.industry',
};
