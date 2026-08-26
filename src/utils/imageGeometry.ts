/** Pure crop geometry — no DOM. Preview and export must use the same helpers. */

export type Size = { w: number; h: number };

/** Focal point in source (0–1) and zoom (1–3). */
export type Gesture = { x: number; y: number; z: number };

/** Crop rectangle in source image pixels. */
export type Rect = { x: number; y: number; w: number; h: number };

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 3;
export const MAIN_ASPECT = 4 / 3;
export const THUMB_ASPECT = 1;

/** Main export: max 1600×1200, never upscale. */
export const MAIN_MAX_WIDTH = 1600;
export const MAIN_MAX_HEIGHT = 1200;

/** Thumb export: max 192×192, never upscale. */
export const THUMB_MAX_SIDE = 192;

export const DEFAULT_GESTURE: Gesture = { x: 0.5, y: 0.5, z: 1 };

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Largest crop that fits in the source with the given aspect (cover, no letterbox).
 */
export function baseSize(source: Size, aspect: number = MAIN_ASPECT): Size {
  if (source.w / source.h > aspect) {
    return { w: source.h * aspect, h: source.h };
  }
  return { w: source.w, h: source.w / aspect };
}

export function clampGesture(
  source: Size,
  gesture: Gesture,
  aspect: number = MAIN_ASPECT,
): Gesture {
  const z = clamp(gesture.z, MIN_ZOOM, MAX_ZOOM);
  const base = baseSize(source, aspect);
  const cropW = base.w / z;
  const cropH = base.h / z;
  const x = clamp(gesture.x, cropW / 2 / source.w, 1 - cropW / 2 / source.w);
  const y = clamp(gesture.y, cropH / 2 / source.h, 1 - cropH / 2 / source.h);
  return { x, y, z };
}

export function sourceRect(
  source: Size,
  gesture: Gesture,
  aspect: number = MAIN_ASPECT,
): Rect {
  const g = clampGesture(source, gesture, aspect);
  const base = baseSize(source, aspect);
  const w = base.w / g.z;
  const h = base.h / g.z;
  return {
    x: g.x * source.w - w / 2,
    y: g.y * source.h - h / 2,
    w,
    h,
  };
}

/**
 * Pan from pointer delta on the draggable 4:3 frame.
 * `dx`/`dy` are CSS pixels; `frameSize` is the visible canvas size.
 */
export function panGesture(
  source: Size,
  gesture: Gesture,
  dx: number,
  dy: number,
  frameSize: Size,
): Gesture {
  const rect = sourceRect(source, gesture, MAIN_ASPECT);
  return clampGesture(source, {
    ...gesture,
    x: gesture.x - (dx * rect.w) / frameSize.w / source.w,
    y: gesture.y - (dy * rect.h) / frameSize.h / source.h,
  });
}

export function outputMainSize(cropRect: Size): Size {
  const h = Math.max(1, Math.min(MAIN_MAX_HEIGHT, Math.floor(Math.min(MAIN_MAX_WIDTH, cropRect.w) * (3 / 4))));
  return { w: Math.max(1, Math.floor(h * (4 / 3))), h };
}

export function outputThumbSize(cropRect: Size): Size {
  const n = Math.max(1, Math.min(THUMB_MAX_SIDE, Math.floor(Math.min(cropRect.w, cropRect.h))));
  return { w: n, h: n };
}
