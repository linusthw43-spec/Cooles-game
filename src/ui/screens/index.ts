// Screens entry (ARCHITECTURE 13.5, 15.5): registers every full-screen, sheet and modal screen owned by ui-screens,
// the screen icons and the generated speaker portraits.
import './screens.css';
import { registerIcons, registerPortraits } from '../kit';
import type { UiPort } from '../kit';
import { registerEvents } from './event';
import { registerExpeditions } from './expeditions';
import { SCREEN_ICONS } from './icons';
import { portrait } from './portraits';
import { registerResearch } from './research';
import { registerSettings } from './settings';
import { registerSpecialists } from './specialists';
import { registerStadt } from './stadt';
import { registerStory } from './story';
import { registerTitle } from './title';
import { registerWachbuch } from './wachbuch';

export function registerScreens(ui: UiPort): void {
  registerIcons(SCREEN_ICONS);
  registerPortraits(portrait);
  registerTitle(ui);
  registerExpeditions(ui);
  registerEvents(ui);
  registerResearch(ui);
  registerWachbuch(ui);
  registerSpecialists(ui);
  registerStadt(ui);
  registerSettings(ui);
  registerStory(ui);
}
