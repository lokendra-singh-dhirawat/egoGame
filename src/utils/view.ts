import { clamp } from './geometry';

/** Logical screen: everything is laid out in these units and the camera zooms to fit. */
export interface View { zoom: number; w: number; h: number; portrait: boolean }

export function makeView(pxW: number, pxH: number): View {
  const portrait = pxH > pxW;
  const [baseW, baseH] = portrait ? [900, 1180] : [1180, 800];
  const zoom = Math.min(pxW / baseW, pxH / baseH);
  return { zoom, w: pxW / zoom, h: pxH / zoom, portrait };
}

export const pixelRatio = () => clamp(window.devicePixelRatio || 1, 1, 2);
