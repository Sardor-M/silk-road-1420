/**
 * pixelRatio: most pixels per point in the finished picture. scale: least, first and most share of them that is really
 * drawn in each direction; src/core/picture/pace.js moves between the ends and the rest is gathered over time.
 */
export const QUALITY = {
  low: {
    pixelRatio: 1.25,
    scale: [0.5, 0.64, 0.8],
    temporal: false,
    ao: false,
    bloom: true,
    sharpen: 0.5,
    shadowSize: 1024,
    cascades: 2,
    softShadows: false,
    crowd: 0.35,
    detail: 0,
  },
  medium: {
    pixelRatio: 1.5,
    scale: [0.5, 0.66, 1],
    temporal: true,
    ao: false,
    bloom: true,
    sharpen: 0.8,
    shadowSize: 2048,
    cascades: 2,
    softShadows: false,
    crowd: 0.65,
    detail: 1,
  },
  high: {
    pixelRatio: 2,
    scale: [0.5, 0.72, 1],
    temporal: true,
    ao: true,
    bloom: true,
    sharpen: 0.8,
    shadowSize: 2048,
    cascades: 3,
    softShadows: true,
    crowd: 1,
    detail: 2,
  },
  film: {
    pixelRatio: 2,
    scale: [1, 1, 1],
    temporal: true,
    ao: true,
    bloom: true,
    sharpen: 0.6,
    shadowSize: 4096,
    cascades: 3,
    softShadows: true,
    crowd: 1,
    detail: 2,
  },
};

/** The choice for a visitor who has made none. `gpu` is what WebGPU tells about the graphics chip. */
export function pickQuality(requested, { isWebGPU, gpu }) {
  if (requested && Object.hasOwn(QUALITY, requested)) return requested;
  if (!isWebGPU || matchMedia('(pointer: coarse)').matches) return 'low';
  const small = /intel|qualcomm|arm|imagination/i.test(gpu?.vendor ?? '') || gpu?.isFallbackAdapter;
  return !small && (navigator.hardwareConcurrency || 4) >= 8 ? 'high' : 'medium';
}
