// Assembles the ContentDB from the two content halves and the string tables (foundation).
import type { ContentDB } from '../core';
import { cityContent } from './city';
import { storyContent } from './story';
import { stringsDe } from './strings';

export const content: ContentDB = { ...cityContent, ...storyContent, strings: stringsDe };
