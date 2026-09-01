(() => {
  const slides = Array.from(document.querySelectorAll('.slide'));
  const progress = document.getElementById('progress');
  const gridView = document.getElementById('gridView');
  const notesToggle = document.getElementById('notesToggle');
  const presenterNotes = document.getElementById('presenterNotes');

  let current = 0;
  let notesOn = false;

  // Build progress dots
  slides.forEach((s, i) => {
    const dot = document.createElement('div');
    dot.className = 'dot';
    dot.title = s.id;
    dot.addEventListener('click', () => goTo(i));
    progress.appendChild(dot);
  });
  const dots = Array.from(progress.children);

  // Build grid overview
  slides.forEach((s, i) => {
    const item = document.createElement('div');
    item.className = 'gv-item';
    const note = s.dataset.note || '';
    const time = note.split(' — ')[0] || '';
    item.innerHTML = `<span class="gv-num">${String(i + 1).padStart(2, '0')}</span><span>${s.id}</span><span class="gv-time">${time}</span>`;
    item.addEventListener('click', () => { goTo(i); toggleGrid(false); });
    gridView.appendChild(item);
  });

  function render() {
    slides.forEach((s, i) => s.classList.toggle('active', i === current));
    dots.forEach((d, i) => d.classList.toggle('active', i === current));
    presenterNotes.textContent = slides[current].dataset.note || '';
    const id = slides[current].id;
    if (history.replaceState) history.replaceState(null, '', '#' + id);
  }

  function goTo(i) {
    current = Math.max(0, Math.min(slides.length - 1, i));
    render();
  }

  function next() { goTo(current + 1); }
  function prev() { goTo(current - 1); }

  function toggleGrid(force) {
    const show = force !== undefined ? force : !gridView.classList.contains('visible');
    gridView.classList.toggle('visible', show);
  }

  function toggleNotes(force) {
    notesOn = force !== undefined ? force : !notesOn;
    presenterNotes.classList.toggle('visible', notesOn);
  }

  notesToggle.addEventListener('click', () => toggleNotes());

  document.addEventListener('keydown', (e) => {
    if (gridView.classList.contains('visible')) {
      if (e.key === 'Escape' || e.key === 'g' || e.key === 'G') toggleGrid(false);
      return;
    }
    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowDown':
      case 'PageDown':
      case ' ':
        e.preventDefault(); next(); break;
      case 'ArrowLeft':
      case 'ArrowUp':
      case 'PageUp':
        e.preventDefault(); prev(); break;
      case 'Home':
        goTo(0); break;
      case 'End':
        goTo(slides.length - 1); break;
      case 'g':
      case 'G':
        toggleGrid(true); break;
      case 'p':
      case 'P':
        toggleNotes(); break;
      default:
        if (e.key >= '1' && e.key <= '9') {
          const idx = parseInt(e.key, 10) - 1;
          if (idx < slides.length) goTo(idx);
        }
    }
  });

  // Scroll wheel with debounce
  let wheelLock = false;
  window.addEventListener('wheel', (e) => {
    if (wheelLock || gridView.classList.contains('visible')) return;
    if (Math.abs(e.deltaY) < 20) return;
    wheelLock = true;
    if (e.deltaY > 0) next(); else prev();
    setTimeout(() => { wheelLock = false; }, 700);
  }, { passive: true });

  // Touch swipe
  let touchStartY = null;
  window.addEventListener('touchstart', (e) => { touchStartY = e.touches[0].clientY; }, { passive: true });
  window.addEventListener('touchend', (e) => {
    if (touchStartY === null) return;
    const dy = touchStartY - e.changedTouches[0].clientY;
    if (Math.abs(dy) > 60) { dy > 0 ? next() : prev(); }
    touchStartY = null;
  }, { passive: true });

  // Init from hash if present
  const initialId = location.hash.replace('#', '');
  const initialIdx = slides.findIndex(s => s.id === initialId);
  current = initialIdx >= 0 ? initialIdx : 0;
  render();
})();
