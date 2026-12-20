// Recorrido del producto: el paso que está al centro de la pantalla
// decide qué pantalla muestra el celular. En móvil cada paso lleva su copia.
(function () {
  var steps = Array.prototype.slice.call(document.querySelectorAll('.step'));
  var screens = Array.prototype.slice.call(document.querySelectorAll('#phone .scr'));
  if (!steps.length || !screens.length) return;

  // Copia de cada pantalla dentro de su paso, para la vista móvil
  steps.forEach(function (step) {
    var i = Number(step.dataset.screen);
    var holder = document.createElement('div');
    holder.className = 'step__device';
    holder.setAttribute('aria-hidden', 'true');
    holder.innerHTML = '<div class="phone"><div class="phone__notch"></div><div class="phone__screens"></div></div>';
    var copy = screens[i].cloneNode(true);
    copy.classList.add('is-active');
    holder.querySelector('.phone__screens').appendChild(copy);
    step.appendChild(holder);
  });

  function show(i) {
    screens.forEach(function (s, j) { s.classList.toggle('is-active', j === i); });
    steps.forEach(function (s) { s.classList.toggle('is-active', Number(s.dataset.screen) === i); });
  }

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) show(Number(e.target.dataset.screen));
    });
  }, { rootMargin: '-45% 0px -45% 0px' });
  steps.forEach(function (s) { io.observe(s); });
  show(0);
})();

// Pestañas de roles: el rol elegido cambia el texto y la pantalla del celular
(function () {
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.tabs [role="tab"]'));
  var screens = document.querySelectorAll('#role-screens .scr');
  if (!tabs.length) return;
  function select(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    var role = tab.id.replace('tab-', '');
    Array.prototype.forEach.call(screens, function (s) { s.classList.toggle('is-active', s.dataset.role === role); });
    if (focus) tab.focus();
  }
  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { select(tab); });
    tab.addEventListener('keydown', function (e) {
      var k = e.key, n = tabs.length, j = null;
      if (k === 'ArrowRight') j = (i + 1) % n;
      else if (k === 'ArrowLeft') j = (i - 1 + n) % n;
      else if (k === 'Home') j = 0;
      else if (k === 'End') j = n - 1;
      if (j !== null) { e.preventDefault(); select(tabs[j], true); }
    });
  });
})();
