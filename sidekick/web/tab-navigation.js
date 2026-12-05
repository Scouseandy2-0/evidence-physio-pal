// Scroll only the tab row; never move the document to reveal a tab.
export function setupScrollableTabs({
  tablist, selected, previous, next, controls, hint,
  ResizeObserverClass=globalThis.ResizeObserver,
  WindowTarget=tablist.ownerDocument?.defaultView
}) {
  const max = () => Math.max(0,tablist.scrollWidth-tablist.clientWidth);
  let addedHint=false, active=true;
  const describe = show => {
    if(!hint.id)return;
    const ids=(tablist.getAttribute?.('aria-describedby')||'').split(/\s+/).filter(Boolean);
    if(show&&!ids.includes(hint.id)){
      tablist.setAttribute('aria-describedby',[...ids,hint.id].join(' '));
      addedHint=true;
    }else if(!show&&addedHint){
      const remaining=ids.filter(id=>id!==hint.id);
      if(remaining.length)tablist.setAttribute('aria-describedby',remaining.join(' '));
      else tablist.removeAttribute('aria-describedby');
      addedHint=false;
    }
  };
  const update = () => {
    const overflow=max()>1;
    controls.hidden=!overflow;hint.hidden=!overflow;
    describe(overflow);
    previous.disabled=tablist.scrollLeft<=1;next.disabled=tablist.scrollLeft>=max()-1;
  };
  const focusedTab = target => {
    const tab=target?.closest?.('[role="tab"]');
    return tab&&tablist.contains?.(tab)?tab:null;
  };
  const reveal = tab => {
    if(!active)return;
    if(tablist.clientWidth>0&&tab){
      const row=tablist.getBoundingClientRect(),item=tab.getBoundingClientRect();
      // If large type makes a tab wider than the row, give it a stable left
      // edge instead of alternating which end is clipped on each resize.
      const oversized=item.right-item.left>row.right-row.left;
      const delta=oversized||item.left<row.left?item.left-row.left:item.right>row.right?item.right-row.right:0;
      tablist.scrollLeft=Math.max(0,Math.min(max(),tablist.scrollLeft+delta));
    }
    update();
  };
  const refit=()=>reveal(focusedTab(tablist.ownerDocument?.activeElement)||selected);
  const focus=event=>{const tab=focusedTab(event.target);if(tab)reveal(tab);};
  const earlier=()=>{tablist.scrollLeft=Math.max(0,tablist.scrollLeft-tablist.clientWidth*.75);update();};
  const later=()=>{tablist.scrollLeft=Math.min(max(),tablist.scrollLeft+tablist.clientWidth*.75);update();};
  previous.addEventListener('click',earlier);next.addEventListener('click',later);
  tablist.addEventListener('scroll',update,{passive:true});
  tablist.addEventListener('focusin',focus);
  const observer=ResizeObserverClass?new ResizeObserverClass(refit):null;
  if(observer){
    observer.observe(tablist);
    // The row's viewport can keep its width while its tabs widen with text.
    for(const tab of tablist.querySelectorAll?.('[role="tab"]')||[])observer.observe(tab);
  }else WindowTarget?.addEventListener?.('resize',refit);
  refit();
  return ()=>{
    active=false;
    observer?.disconnect();
    if(!observer)WindowTarget?.removeEventListener?.('resize',refit);
    previous.removeEventListener('click',earlier);next.removeEventListener('click',later);
    tablist.removeEventListener('scroll',update);tablist.removeEventListener('focusin',focus);
    describe(false);
  };
}
