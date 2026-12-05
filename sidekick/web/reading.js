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
export function applyReading(settings, root) {
  const value = normalizeReading(settings);
  root.style.fontSize = { standard: '100%', larger: '112.5%', largest: '125%' }[value.size];
  root.dataset.readingSpacing = value.spacing; root.dataset.readingMotion = value.motion;
  return value;
}
