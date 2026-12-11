// Off-screen pausing for CSS / Web Animations.
// The rAF loop already skips JS tasks that are out of view; this does the same for declarative
// animations (loaders, spinners, marquees, borders…): every demo that leaves the viewport gets
// [data-off], which pauses its CSS animations, and its infinite Web Animations are paused too.
// Nothing changes visually: the moment a demo approaches the viewport it resumes where it was.

const paused = new WeakMap(); // demo -> Animation[] paused by us

function setOff(el, off) {
  if (off) {
    el.setAttribute('data-off', '');
    const list = [];
    for (const a of el.getAnimations({ subtree: true })) {
      // CSS animations are handled by the [data-off] rule; only pause infinite JS-driven ones.
      if (a instanceof CSSAnimation || a instanceof CSSTransition) continue;
      const t = a.effect && a.effect.getTiming ? a.effect.getTiming() : null;
      if (a.playState === 'running' && t && t.iterations === Infinity) { a.pause(); list.push(a); }
    }
    if (list.length) paused.set(el, list);
  } else {
    el.removeAttribute('data-off');
    const list = paused.get(el);
    if (list) { list.forEach((a) => { if (a.playState === 'paused') a.play(); }); paused.delete(el); }
  }
}

export function initOffscreen(selector = '.demo, .hero, #panel, .skill-cta') {
  if (!('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) setOff(e.target, !e.isIntersecting);
  }, { rootMargin: '200px 0px' });
  document.querySelectorAll(selector).forEach((el) => io.observe(el));
}
