// Menú móvil e índice de paradas del recorrido. No depende de la escena 3D.
(function () {
  /* Menú */
  var btn = document.getElementById('menu-btn');
  var menu = document.getElementById('menu');
  function setMenu(open) {
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    menu.hidden = !open;
    document.body.classList.toggle('menu-open', open);
    if (open) { var first = menu.querySelector('a'); if (first) first.focus(); }
  }
  if (btn && menu) {
    btn.addEventListener('click', function () { setMenu(menu.hidden); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !menu.hidden) { setMenu(false); btn.focus(); }
    });
    window.addEventListener('resize', function () { if (window.innerWidth > 900 && !menu.hidden) setMenu(false); });
  }

  /* Índice de paradas */
  var stops = document.getElementById('stops');
  var chapters = Array.prototype.slice.call(document.querySelectorAll('.chapter[data-step]'));
  if (!stops || !chapters.length) return;
  var links = Array.prototype.slice.call(stops.querySelectorAll('ol a'));
  var story = document.querySelector('.story');
  var inStory = false, current = 0;

  function render() {
    stops.classList.toggle('is-visible', inStory && current >= 1);
    links.forEach(function (a, i) {
      if (i + 1 === current) a.setAttribute('aria-current', 'step');
      else a.removeAttribute('aria-current');
      a.parentNode.classList.toggle('is-done', i + 1 < current);
    });
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) current = Number(e.target.dataset.step); });
    render();
  }, { rootMargin: '-50% 0px -50% 0px' });
  chapters.forEach(function (c) { io.observe(c); });

  new IntersectionObserver(function (entries) {
    // El índice se oculta cuando las soluciones ocupan la pantalla
    inStory = entries[0].isIntersecting && entries[0].intersectionRect.height > window.innerHeight * 0.5;
    render();
  }, { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1] }).observe(story);
})();
