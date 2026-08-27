import { describe, expect, it } from 'vitest';
import {
  baseSize,
  clampGesture,
  DEFAULT_GESTURE,
  MAX_ZOOM,
  outputMainSize,
  outputThumbSize,
  sourceRect,
} from './imageGeometry';

describe('imageGeometry', () => {
  it('4032×3024 center crop exports 2400×1800', () => {
    const source = { w: 4032, h: 3024 };
    const rect = sourceRect(source, DEFAULT_GESTURE);
    expect(outputMainSize(rect)).toEqual({ w: 2400, h: 1800 });
  });

  it('1920×1080 center 4:3 crop matches expected rect and output', () => {
    const source = { w: 1920, h: 1080 };
    const rect = sourceRect(source, DEFAULT_GESTURE);
    expect(rect).toEqual({ x: 240, y: 0, w: 1440, h: 1080 });
    expect(outputMainSize(rect)).toEqual({ w: 1440, h: 1080 });
  });

  it('800×1200 center 4:3 crop matches expected rect and output', () => {
    const source = { w: 800, h: 1200 };
    const rect = sourceRect(source, DEFAULT_GESTURE);
    expect(rect).toEqual({ x: 0, y: 300, w: 800, h: 600 });
    expect(outputMainSize(rect)).toEqual({ w: 800, h: 600 });
  });

  it('1200×900 does not upscale', () => {
    const source = { w: 1200, h: 900 };
    const rect = sourceRect(source, DEFAULT_GESTURE);
    expect(outputMainSize(rect)).toEqual({ w: 1200, h: 900 });
  });

  it('clamps zoom to 3 and keeps pan inside the source', () => {
    const source = { w: 1920, h: 1080 };
    const zoomed = clampGesture(source, { x: 0.5, y: 0.5, z: 99 });
    expect(zoomed.z).toBe(MAX_ZOOM);

    const extreme = clampGesture(source, { x: 0, y: 0, z: 3 });
    const rect = sourceRect(source, extreme);
    expect(rect.x).toBeGreaterThanOrEqual(0);
    expect(rect.y).toBeGreaterThanOrEqual(0);
    expect(rect.x + rect.w).toBeLessThanOrEqual(source.w + 1e-6);
    expect(rect.y + rect.h).toBeLessThanOrEqual(source.h + 1e-6);
  });

  it('main 4:3 and thumb 1:1 share the same focal center', () => {
    const source = { w: 2000, h: 1500 };
    const gesture = clampGesture(source, { x: 0.4, y: 0.6, z: 1.5 });
    const main = sourceRect(source, gesture, 4 / 3);
    const thumb = sourceRect(source, gesture, 1);

    const mainCx = main.x + main.w / 2;
    const mainCy = main.y + main.h / 2;
    const thumbCx = thumb.x + thumb.w / 2;
    const thumbCy = thumb.y + thumb.h / 2;

    expect(mainCx / source.w).toBeCloseTo(gesture.x, 10);
    expect(mainCy / source.h).toBeCloseTo(gesture.y, 10);
    expect(thumbCx / source.w).toBeCloseTo(gesture.x, 10);
    expect(thumbCy / source.h).toBeCloseTo(gesture.y, 10);
  });

  it('thumb uses 512 for large crops and source side for small crops', () => {
    expect(outputThumbSize({ w: 800, h: 800 })).toEqual({ w: 512, h: 512 });
    expect(outputThumbSize({ w: 140, h: 100 })).toEqual({ w: 100, h: 100 });
  });

  it('baseSize covers without letterboxing', () => {
    expect(baseSize({ w: 1920, h: 1080 })).toEqual({ w: 1440, h: 1080 });
    expect(baseSize({ w: 800, h: 1200 })).toEqual({ w: 800, h: 600 });
  });
});
