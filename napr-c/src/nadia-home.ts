// Home-only motion. Navigation disposes observers, listeners and the hint timer.
export function mountHomeMotion(app: HTMLElement) {
  const home = app.querySelector<HTMLElement>('main.home')!;
  const cover = home.querySelector<HTMLElement>('.nadia-cover')!;
  const input = home.querySelector<HTMLInputElement>('#search-query')!;
  const field = input.parentElement!;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const listeners = new AbortController();
  const { signal } = listeners;

  // Reuse the approved placeholder, including its French punctuation spacing.
  // The full original remains in the native placeholder and aria-describedby.
  const split = input.placeholder.indexOf(':') + 1;
  const prefix = input.placeholder.slice(0, split);
  const examples = input.placeholder.slice(split).replace(/[…\.]+$/, '').split(',').map(word => word.trim());
  const hint = document.createElement('span');
  hint.className = 'nadia-placeholder';
  hint.setAttribute('aria-hidden', 'true');
  const words = examples.map((word, index) => {
    const span = document.createElement('span');
    span.className = `nadia-placeholder-example${index === 0 ? ' is-current' : ''}`;
    span.textContent = `${prefix} ${word}`;
    hint.append(span);
    return span;
  });
  field.append(hint);
  field.classList.add('has-placeholder');

  let index = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let inView = false;
  function stopHint() {
    clearTimeout(timer);
    timer = undefined;
  }
  function syncHint() {
    stopHint();
    field.classList.toggle('has-value', input.value.length > 0);
    if (motion.matches || document.hidden || !inView || input.value || document.activeElement === input) return;
    timer = setTimeout(() => {
      words[index].classList.remove('is-current');
      index = (index + 1) % words.length;
      words[index].classList.add('is-current');
      syncHint();
    }, 3400);
  }
  function syncMotion() {
    cover.classList.toggle('home-light-paused', motion.matches || document.hidden || !inView);
    syncHint();
  }
  input.addEventListener('focus', stopHint, { signal });
  input.addEventListener('blur', syncHint, { signal });
  input.addEventListener('input', syncHint, { signal });
  document.addEventListener('visibilitychange', syncMotion, { signal });
  motion.addEventListener('change', syncMotion, { signal });

  const visibility = new IntersectionObserver(entries => {
    inView = entries[0].isIntersecting;
    syncMotion();
  });
  visibility.observe(cover);

  // Animate each block once, from below. Below-fold content remains available
  // to keyboard navigation and appears when it enters the viewport.
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('home-arrived');
      reveal.unobserve(entry.target);
    }
  }, { threshold: 0.06 });
  const blocks = app.querySelectorAll<HTMLElement>(
    '.header, .route, .nadia-cover, .nadia-notes, .nadia-examples-heading, .home .nadia-grid, .nadia-examples > .link-button',
  );
  blocks.forEach((block, order) => {
    block.classList.add('home-arrival');
    block.style.setProperty('--arrival-delay', `${Math.min(order, 3) * 65}ms`);
    reveal.observe(block);
  });
  syncMotion();

  return () => {
    stopHint();
    listeners.abort();
    visibility.disconnect();
    reveal.disconnect();
  };
}
