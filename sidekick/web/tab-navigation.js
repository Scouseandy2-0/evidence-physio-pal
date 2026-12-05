// Scroll only the tab row; never move the document to reveal a tab.
export function setupScrollableTabs({
  tablist, selected, previous, next, controls, hint,
  ResizeObserverClass=globalThis.ResizeObserver,
  WindowTarget=tablist.ownerDocument?.defaultView
}) {
  const max = () => Math.max(0,tablist.scrollWidth-tablist.clientWidth);
  let addedHint=false, active=true;
  const tabNodes=()=>[...(tablist.querySelectorAll?.('[role="tab"]')||[])].filter(tab=>
    !tab.hidden&&!tab.disabled&&tab.getAttribute?.('aria-disabled')!=='true'&&
    (typeof tab.getClientRects!=='function'||tab.getClientRects().length));
  const activeTab=()=>tabNodes().find(tab=>tab.getAttribute?.('aria-selected')==='true')||selected;
  const focusedControl=()=>{
    const element=tablist.ownerDocument?.activeElement;
    return element===previous||element===next?element:null;
  };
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
    if(!active)return;
    const pager=focusedControl();
    const overflow=max()>1;
    controls.hidden=!overflow;hint.hidden=!overflow;
    describe(overflow);
    previous.disabled=tablist.scrollLeft<=1;next.disabled=tablist.scrollLeft>=max()-1;
    if(pager&&(!overflow||pager.disabled)){
      // A focused pager must not leave keyboard users on the document body
      // when it becomes disabled at an edge or hidden after a resize.
      const row=tablist.getBoundingClientRect();
      const inView=tabNodes().filter(tab=>{
        const item=tab.getBoundingClientRect();
        return item.left>=row.left-1&&item.right<=row.right+1;
      });
      const fallback=overflow?(pager===previous?inView[0]:inView.at(-1)):null;
      (fallback||activeTab())?.focus?.({preventScroll:true});
    }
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
  const refit=()=>focusedControl()?update():reveal(focusedTab(tablist.ownerDocument?.activeElement)||activeTab());
  const focus=event=>{const tab=focusedTab(event.target);if(tab)reveal(tab);};
  const page=direction=>{
    if(!active||(direction<0?previous:next).disabled)return;
    const row=tablist.getBoundingClientRect();
    const boxes=tabNodes().map(tab=>tab.getBoundingClientRect());
    const hidden=direction<0
      ?boxes.reverse().find(item=>item.left<row.left-1)
      :boxes.find(item=>item.right>row.right+1&&item.left>row.left+1);
    const delta=hidden?hidden.left-row.left:direction*tablist.clientWidth*.75;
    tablist.scrollLeft=Math.max(0,Math.min(max(),tablist.scrollLeft+delta));
    update();
  };
  const earlier=()=>page(-1),later=()=>page(1);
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
