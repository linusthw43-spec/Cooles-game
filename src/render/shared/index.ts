// render/shared: contracts and constants shared by the render layers (ARCHITECTURE 14.2). No layer factories here.
export type { BuildingsLayer, FrameInfo, QualityConfig, RenderContext, RenderLayer } from './api';
export type { SharedUniforms } from './uniforms';
export { createSharedUniforms } from './uniforms';
export { GLSL_COMMON_FRAG, GLSL_COMMON_VERT } from './glsl';
export { ALBEDO, PALETTE, RENDER_ORDER } from './palette';
export { QUALITY } from './quality';
