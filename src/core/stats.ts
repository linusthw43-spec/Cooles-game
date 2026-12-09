// Modifiers (ARCHITECTURE 5.3). Frozen contract.
import type { AuraKind, BuildCategory, BuildingId, DayPhase, DistrictId, ResourceId } from './ids';
export type StatId =
  // light and energy
  | 'lightDraw' | 'lightRadius' | 'nightPhi' | 'pressure' | 'radiantBonus' | 'solarOutput' | 'energyOutput' | 'energyFlat'
  | 'buildingEnergy' | 'batteryCapacity' | 'batteryEfficiency' | 'floodFrequency' | 'floodPressure' | 'floodForecastDays'
  // economy
  | 'output' | 'workersNeeded' | 'storageCap' | 'consumption' | 'housingCapacity' | 'comfort' | 'zuversicht' | 'zuzugRate'
  | 'wissenOutput' | 'echoWissen' | 'serviceCoverage' | 'auraStrength' | 'greeneryGrowth' | 'tradeRatio' | 'tradeVolume' | 'tradeOffers'
  | 'funkenGain' | 'funkenPerMin' | 'funkenCap' | 'edictSlots' | 'researchQueue' | 'offlineHours' | 'leuchtkraft' | 'saumRate' | 'alltagChance' | 'forecastDays' | 'preserveCost'
  // construction
  | 'buildTime' | 'buildCost' | 'upgradeCost' | 'demolishRefund' | 'crews' | 'salvageYield'
  // expeditions
  | 'expTravelTime' | 'expLoot' | 'expCheck' | 'expSupplyCost' | 'expLicht' | 'expRast' | 'teamSlots' | 'specialistXp' | 'injuryTime';

export interface Modifier {
  stat: StatId; op: 'add' | 'mul' | 'min' | 'max'; value: number;  // mul 0.2 = +20 %, -0.15 = -15 %
  // optional scope; a modifier applies when every given field matches the query scope
  district?: DistrictId; building?: BuildingId; category?: BuildCategory; resource?: ResourceId;
  aura?: AuraKind; phase?: DayPhase | 'flood'; instance?: number;  // instance = BuildingInst.id
}
export interface StatScope { district?: DistrictId; building?: BuildingId; category?: BuildCategory; resource?: ResourceId; aura?: AuraKind; instance?: number }
export const STAT_IDS: readonly StatId[] = ['lightDraw', 'lightRadius', 'nightPhi', 'pressure', 'radiantBonus', 'solarOutput', 'energyOutput', 'energyFlat', 'buildingEnergy', 'batteryCapacity', 'batteryEfficiency', 'floodFrequency', 'floodPressure', 'floodForecastDays', 'output', 'workersNeeded', 'storageCap', 'consumption', 'housingCapacity', 'comfort', 'zuversicht', 'zuzugRate', 'wissenOutput', 'echoWissen', 'serviceCoverage', 'auraStrength', 'greeneryGrowth', 'tradeRatio', 'tradeVolume', 'tradeOffers', 'funkenGain', 'funkenPerMin', 'funkenCap', 'edictSlots', 'researchQueue', 'offlineHours', 'leuchtkraft', 'saumRate', 'alltagChance', 'forecastDays', 'preserveCost', 'buildTime', 'buildCost', 'upgradeCost', 'demolishRefund', 'crews', 'salvageYield', 'expTravelTime', 'expLoot', 'expCheck', 'expSupplyCost', 'expLicht', 'expRast', 'teamSlots', 'specialistXp', 'injuryTime'];
