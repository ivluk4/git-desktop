export interface IImageZoomState {
  readonly scale: number
  readonly panX: number
  readonly panY: number
}

export const DefaultImageZoomState: IImageZoomState = {
  scale: 1,
  panX: 0,
  panY: 0,
}

export const MinImageZoom = 0.5
export const MaxImageZoom = 8
export const ClickZoomScale = 2

const WheelZoomSensitivity = 0.002

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/**
 * Clamp pan offsets so the scaled image stays within the container bounds.
 */
export function clampPan(
  panX: number,
  panY: number,
  scale: number,
  containerWidth: number,
  containerHeight: number
): { readonly panX: number; readonly panY: number } {
  if (scale <= 1 || containerWidth <= 0 || containerHeight <= 0) {
    return { panX: 0, panY: 0 }
  }

  const maxPanX = Math.max(0, (containerWidth * (scale - 1)) / 2)
  const maxPanY = Math.max(0, (containerHeight * (scale - 1)) / 2)

  return {
    panX: clamp(panX, -maxPanX, maxPanX),
    panY: clamp(panY, -maxPanY, maxPanY),
  }
}

/**
 * Compute the next zoom state when zooming to `targetScale` around a focal
 * point (`clientX`, `clientY`) within `rect`.
 */
export function zoomAtPoint(
  current: IImageZoomState,
  targetScale: number,
  clientX: number,
  clientY: number,
  rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>
): IImageZoomState {
  const clampedScale = clamp(targetScale, MinImageZoom, MaxImageZoom)
  const nextScale = Math.abs(clampedScale - 1) < 0.01 ? 1 : clampedScale

  if (nextScale <= 1) {
    return { scale: nextScale, panX: 0, panY: 0 }
  }

  if (rect.width <= 0 || rect.height <= 0) {
    return { scale: nextScale, panX: 0, panY: 0 }
  }

  const dx = clientX - (rect.left + rect.width / 2)
  const dy = clientY - (rect.top + rect.height / 2)
  const ratio = nextScale / current.scale

  const rawPanX = dx - (dx - current.panX) * ratio
  const rawPanY = dy - (dy - current.panY) * ratio
  const clamped = clampPan(rawPanX, rawPanY, nextScale, rect.width, rect.height)

  return {
    scale: nextScale,
    panX: clamped.panX,
    panY: clamped.panY,
  }
}

/**
 * Compute the next zoom state from a wheel deltaY event.
 */
export function zoomByWheel(
  current: IImageZoomState,
  deltaY: number,
  clientX: number,
  clientY: number,
  rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>
): IImageZoomState {
  const factor = Math.exp(-deltaY * WheelZoomSensitivity)
  return zoomAtPoint(current, current.scale * factor, clientX, clientY, rect)
}

/**
 * Toggle between 1x and `ClickZoomScale` (or reset to 1x when already zoomed).
 */
export function toggleClickZoom(
  current: IImageZoomState,
  clientX: number,
  clientY: number,
  rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>
): IImageZoomState {
  if (current.scale !== 1) {
    return DefaultImageZoomState
  }

  return zoomAtPoint(current, ClickZoomScale, clientX, clientY, rect)
}
