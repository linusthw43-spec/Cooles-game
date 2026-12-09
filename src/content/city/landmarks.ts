// content-city data file (foundation stub: re-exports the placeholder data of ./_stub).
import type { LandmarkDef, LandmarkId, VerbundDef } from '../../core';
import { stub } from './_stubData';

export const landmarks: Record<LandmarkId, LandmarkDef> = stub.landmarks;
export const verbuende: VerbundDef[] = stub.verbuende;
