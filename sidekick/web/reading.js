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
// A guarded, preference-only subscription; never read another storage key or
// re-persist a storage event (which would cause cross-tab update loops).
export function watchReadingStorage(storage, target, onChange) {
  const listener=event=>{
    if(event.storageArea!==storage||event.key!==readingKey)return;
    try{
      if(storage.getItem(readingKey)!==event.newValue)return;
      if(event.newValue===null){onChange({...readingDefaults});return;}
      const raw=JSON.parse(event.newValue);
      if(!raw||typeof raw!=='object'||Array.isArray(raw))return;
      onChange(normalizeReading(raw));
    }catch{ /* Ignore unreadable or corrupt events. */ }
  };
  target.addEventListener('storage',listener);
  return ()=>target.removeEventListener('storage',listener);
}

// Standard should reveal the original browser/site sizing. Record any
// pre-existing inline declaration once rather than treating our own override
// as the original baseline on a later dialog visit.
const readingFontBaseline = new WeakMap();
export function applyReading(settings, root) {
  const value = normalizeReading(settings);
  const style=root.style;
  if(!readingFontBaseline.has(root)){
    const size=style.fontSize||'';
    const priority=typeof style.getPropertyPriority==='function'?style.getPropertyPriority('font-size'):'';
    const measured=size?root.ownerDocument?.defaultView?.getComputedStyle?.(root)?.fontSize:'';
    readingFontBaseline.set(root,{size,priority,measured});
  }
  const original=readingFontBaseline.get(root);
  if(value.size==='standard'){
    if(original.size&&typeof style.setProperty==='function')style.setProperty('font-size',original.size,original.priority);
    else if(!original.size&&typeof style.removeProperty==='function')style.removeProperty('font-size');
    else style.fontSize=original.size;
  }else{
    const factor=value.size==='larger'?1.125:1.25;
    // With an inline baseline, enlarge relative to it instead of falling back
    // to the browser's initial size (which can actually make that text smaller).
    const scalar=input=>/^([0-9]+(?:\.[0-9]+)?|\.[0-9]+)(px|%|em|rem|pt|vw|vh|svw|svh)$/i.exec(input||'');
    const base=scalar(original.size)||scalar(original.measured);
    const size=base?`${Number(base[1])*factor}${base[2]}`:`${factor*100}%`;
    if(typeof style.setProperty==='function')style.setProperty('font-size',size,original.priority);
    else style.fontSize=size;
  }
  root.dataset.readingSpacing = value.spacing; root.dataset.readingMotion = value.motion;
  return value;
}
