// UI kit barrel (ARCHITECTURE 15.1). Exported names are frozen.
import './tokens.css';
import './kit.css';

export type { ScreenDef, UiDeps, UiPort, FocusTarget, UiAnchorId, UiScreenId } from './api';
export type { Child } from './dom';
export { Scope, h, keyedList, onTap } from './dom';
export {
  Button, Chip, CostRow, Icon, Meter, Modal, PanZoomSurface, Portrait, ResIcon, Sheet, Slider, Stepper, Swatches, Tabs, TextField, Toggle, Typewriter, WorldLabel,
  registerIcons, registerPortraits,
} from './components';
export { TOKENS, TEXT_PAIRS, contrastRatio, cssColor, luminance } from './tokens';
export type { TokenId } from './tokens';
export { BASE_ICONS } from './icons';
export { LAYERS, LIVE_FULL, createUiRoot, sheetInsets, uiLayer } from './root';
export type { LayerName } from './root';
