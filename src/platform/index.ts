// Platform factory (ARCHITECTURE 13.4): Capacitor when running natively, otherwise the web implementation.
import { Capacitor } from '@capacitor/core';
import type { Platform } from '../core/ports';
import { createWebPlatform } from './web';

export async function createPlatform(): Promise<Platform> {
  if (Capacitor.isNativePlatform()) {
    const mod = await import('./capacitor');
    return mod.createCapacitorPlatform();
  }
  return createWebPlatform();
}
