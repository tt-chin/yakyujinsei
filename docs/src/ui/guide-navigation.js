export function navigateGuide(root, hash, viewport) {
  const target = [...root.querySelectorAll('[id]'), root].find(node => '#' + node.id === hash);
  if (!target) return false;
  if (target.matches('details')) target.open = true;
  const focus = target.matches('details') ? target.querySelector('summary') : target;
  if (focus.tabIndex < 0) focus.tabIndex = -1;
  focus.focus({preventScroll:true});
  if (viewport) {
    viewport.scrollTop += target.getBoundingClientRect().top - viewport.getBoundingClientRect().top;
  } else {
    target.scrollIntoView({block:'start'});
  }
  return true;
}

export function bindGuideNavigation(root, viewport) {
  root.addEventListener('click', event => {
    const href = event.target.closest('a[href^="#"]')?.getAttribute('href');
    if (!href || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!navigateGuide(root, href, viewport)) return;
    event.preventDefault();
    if (!viewport && location.hash !== href) history.pushState(null, '', href);
  });
}
