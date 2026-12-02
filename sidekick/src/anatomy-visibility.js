// Display choices only: no inferred anatomical layers or laterality.
export function createAnatomyVisibility(ids) {
  const known = new Set(ids), hidden = new Set();
  let selected = null, allowed = null, isolated = false;
  return {
    select(id) { selected = known.has(id) ? id : null; if (!selected) isolated = false; },
    allow(ids) { allowed = ids ? new Set(ids.filter(id => known.has(id))) : null; isolated = false; },
    hide(id) { if (known.has(id)) hidden.add(id); },
    restore() { hidden.clear(); isolated = false; },
    isolate(value) { isolated = !!value && !!selected; if (isolated) hidden.delete(selected); },
    visible(id) { return known.has(id) && !hidden.has(id) && (!allowed || allowed.has(id)) && (!isolated || id === selected); },
    get hiddenCount() { return hidden.size; }
  };
}
