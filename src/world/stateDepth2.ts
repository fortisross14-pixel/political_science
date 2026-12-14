// State level, second wave: more ways to act in every part of every area.
import type { Lever } from './types';

export const STATE_MORE: Lever[] = [];

/** Which part of its area each state measure belongs to, where its scores alone don't say. */
export const STATE_TOPIC: Record<string, string> = {
  's-income': 's.lowTaxes', 's-sales': 's.lowTaxes', 's-business': 's.bizClimate',
  's-police': 's.troopers', 's-guns': 's.crime',
  's-health': 's.publicHealth', 's-abortion': 's.coverage',
  's-social': 's.families', 's-stateContract': 's.wages',
  's-rent': 's.affordability', 's-housing': 's.affordability', 's-firstHome': 's.affordability',
  's-schools': 's.k12', 's-university': 's.university',
  's-parks': 's.stateParks',
  's-roads': 's.highways', 's-transit': 's.rail', 's-gasTax': 's.highways', 's-port': 's.rail', 's-broadband': 's.rail',
  's-regulation': 's.newBiz', 's-econdev': 's.jobs', 's-cannabis': 's.newBiz', 's-gambling': 's.jobs',
  's-immigration': 's.towns', 's-pension': 's.openness', 's-rainyDay': 's.openness',
};
