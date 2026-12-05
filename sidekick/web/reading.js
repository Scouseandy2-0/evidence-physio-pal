export const readingDefaults = { size: 'standard', spacing: 'standard', motion: 'system' };
export const readingKey = 'physiosidekick.reading.v1';
export function normalizeReading(value = {}) {
  const input = value && typeof value === 'object' ? value : {};
  return { size: ['standard','larger','largest'].includes(input.size) ? input.size : 'standard', spacing: ['standard','comfortable'].includes(input.spacing) ? input.spacing : 'standard', motion: ['system','reduced'].includes(input.motion) ? input.motion : 'system' };
}
export function loadReading(storage) { try { return normalizeReading(JSON.parse(storage.getItem(readingKey))); } catch { return { ...readingDefaults }; } }
export function saveReading(settings, storage) {
  try {
    const serialized=JSON.stringify(normalizeReading(settings));
    storage.setItem(readingKey,serialized);
    // Some privacy/restricted storage adapters ignore writes without throwing.
    // The app may still apply the setting this visit, but must not claim it
    // was saved for later unless the same value can actually be read back.
    return storage.getItem(readingKey)===serialized;
  } catch { return false; }
}
// Standard should reveal the original browser/site sizing. Record any
// pre-existing inline declaration once rather than treating our own override
// as the original baseline on a later dialog visit.
const readingFontBaseline = new WeakMap();
export function applyReading(settings, root) {
  const value = normalizeReading(settings);
  const style=root.style;
  if(!readingFontBaseline.has(root)){
    readingFontBaseline.set(root,{size:style.fontSize||'',priority:typeof style.getPropertyPriority==='function' ? style.getPropertyPriority('font-size') : ''});
  }
  const original=readingFontBaseline.get(root);
  if(value.size==='standard'){
    if(original.size&&typeof style.setProperty==='function')style.setProperty('font-size',original.size,original.priority);
    else if(!original.size&&typeof style.removeProperty==='function')style.removeProperty('font-size');
    else style.fontSize=original.size;
  }else style.fontSize={larger:'112.5%',largest:'125%'}[value.size];
  root.dataset.readingSpacing = value.spacing; root.dataset.readingMotion = value.motion;
  return value;
}
