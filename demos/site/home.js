// header behaviour: on phones an arrow shows there are more tabs
(() => {
  /* phones: an arrow over the last visible tab moves the row along, and goes once the last tab is in view */
  const tabs = document.querySelector('.bar .links');
  const more = document.createElement('button');
  more.type = 'button'; more.className = 'tabs-more'; more.tabIndex = -1; more.setAttribute('aria-hidden', 'true');
  more.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 12q8-1 15 0M13 6q3 4 6 6-4 3-6 6"/></svg>';
  tabs.after(more);
  more.addEventListener('click', () => tabs.scrollBy({ left: tabs.clientWidth * .7, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth' }));
  const rest = () => { more.hidden = tabs.scrollLeft + tabs.clientWidth > tabs.scrollWidth - 8; };
  tabs.addEventListener('scroll', rest, { passive: true });
  new ResizeObserver(rest).observe(tabs);
  rest();
})();
