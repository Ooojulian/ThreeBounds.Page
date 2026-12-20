// Intro de marca: el logo con el nombre aparece al centro y viaja a su lugar en la barra.
// Mientras se ve el logo, la escena 3D se prepara (main.js avisa con 'tb-scene-ready').
// Espera como máximo ~2.6 s y solo se muestra una vez por sesión.
(function () {
  var root = document.documentElement;
  if (!root.classList.contains('intro')) {
    var unused = document.getElementById('splash');
    if (unused) unused.remove();
    return;
  }

  var splash = document.getElementById('splash');
  var brand = document.getElementById('splash-brand');
  var img = brand.querySelector('img');
  var navImg = document.getElementById('nav-logo');
  var done = false;

  function finish() {
    if (done) return;
    done = true;
    root.classList.remove('intro');
    splash.remove();
    try { sessionStorage.setItem('tb-intro', '1'); } catch (e) {}
  }

  function fly() {
    var from = img.getBoundingClientRect();
    var to = navImg.getBoundingClientRect();
    var b = brand.getBoundingClientRect();
    var s = to.width / from.width;
    // transform-origin está en la esquina superior izquierda del bloque
    var tx = to.left - b.left - (from.left - b.left) * s;
    var ty = to.top - b.top - (from.top - b.top) * s;

    // En móvil la barra muestra solo el ícono: el nombre se desvanece en el viaje
    if (getComputedStyle(document.querySelector('.nav__brand span')).display === 'none' ||
        getComputedStyle(brand).flexDirection === 'column') {
      splash.classList.add('is-hidden-name');
    }
    splash.classList.add('is-moving');
    brand.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + s + ')';
    brand.addEventListener('transitionend', function (e) {
      if (e.propertyName === 'transform') finish();
    });
    setTimeout(finish, 1400);
  }

  // Espera breve a la fuente para que el nombre no cambie de ancho en pleno viaje
  var fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  var timeout = new Promise(function (r) { setTimeout(r, 350); });
  var minShow = new Promise(function (r) { setTimeout(r, 650); });
  var noWebgl = function () { return root.classList.contains('no-webgl'); };
  var sceneReady = new Promise(function (r) {
    if (window.tbSceneReady || noWebgl()) return r();
    window.addEventListener('tb-scene-ready', r, { once: true });
    setTimeout(r, 2600); // conexión lenta o equipo modesto: no se retiene más al visitante
  });
  Promise.all([Promise.race([fontsReady, timeout]), minShow, sceneReady]).then(function () {
    requestAnimationFrame(fly);
  });
  setTimeout(finish, 4500); // red de seguridad
})();
