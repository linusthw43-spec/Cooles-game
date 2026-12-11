// Types of scripts/icon.mjs for vite.config.ts.
export function iconShapes(inset?: number): unknown;
export function renderIcon(size: number, opts?: { inset?: number; round?: boolean; corner?: number; transparent?: boolean }): Uint8Array;
export function encodePng(size: number, rgba: Uint8Array): Uint8Array;
export function iconPng(size: number, opts?: { inset?: number; round?: boolean; corner?: number; transparent?: boolean }): Uint8Array;
export function pwaIcons(): Record<string, Uint8Array>;
export function adaptiveForegroundXml(): string;
