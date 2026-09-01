document.addEventListener('DOMContentLoaded', () => {

    // ── SPLASH SCREEN ──
    window.addEventListener('load', () => {
        const splash = document.getElementById('splash-bg');
        if (!splash) return;
        setTimeout(() => {
            splash.classList.add('hide');
            setTimeout(() => {
                splash.remove();
                document.body.classList.remove('no-scroll');
            }, 500);

            // Mostrar nav items
            document.querySelector('.nav-logo-img')?.classList.add('visible');
            document.querySelector('.nav-links')?.classList.add('visible');
            document.querySelector('.nav-cta')?.classList.add('visible');
        }, 1200);
    });

    // ── NAVBAR SCROLL ──
    const navbar = document.getElementById('navbar');
    window.addEventListener('scroll', () => {
        if (window.scrollY > 40) {
            navbar?.classList.add('scrolled');
        } else {
            navbar?.classList.remove('scrolled');
        }
    }, { passive: true });

    // ── HAMBURGER MENU ──
    const hamburger = document.getElementById('hamburger');
    let mobileMenu = null;

    if (hamburger) {
        hamburger.addEventListener('click', () => {
            if (!mobileMenu) {
                mobileMenu = document.createElement('div');
                mobileMenu.className = 'mobile-menu';
                mobileMenu.innerHTML = `
                    <a href="#problema" class="mm-link">El problema</a>
                    <a href="#servicios" class="mm-link">Servicios</a>
                    <a href="#proceso" class="mm-link">Cómo trabajamos</a>
                    <a href="#casos" class="mm-link">Casos reales</a>
                    <a href="https://wa.me/573196405681?text=Hola%2C%20quiero%20saber%20c%C3%B3mo%20pueden%20ayudarme" target="_blank" rel="noopener" class="btn-primary">Hablar por WhatsApp</a>
                `;
                document.body.appendChild(mobileMenu);

                mobileMenu.querySelectorAll('.mm-link').forEach(link => {
                    link.addEventListener('click', closeMobileMenu);
                });
            }
            mobileMenu.classList.add('open');
            document.body.style.overflow = 'hidden';
        });
    }

    function closeMobileMenu() {
        mobileMenu?.classList.remove('open');
        document.body.style.overflow = '';
    }

    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') closeMobileMenu();
    });

    // ── SCROLL REVEAL (IntersectionObserver) ──
    const revealObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;

            const target = entry.target;

            // Revelar elemento directamente si tiene clase de reveal
            if (target.classList.contains('case-study') || target.classList.contains('process-step')) {
                target.classList.add('revealed');
                revealObserver.unobserve(target);
                return;
            }

            // Revelar hijos en cascada
            const items = target.querySelectorAll(
                '.pain-card, .service-card, .process-step, .case-study'
            );

            items.forEach((el, i) => {
                setTimeout(() => el.classList.add('revealed'), i * 110);
            });

            revealObserver.unobserve(target);
        });
    }, { threshold: 0.07 });

    document.querySelectorAll(
        '.problem-section, .services-section, .process-section, .cases-section, .final-cta'
    ).forEach(section => revealObserver.observe(section));

    // También observar elementos sueltos
    document.querySelectorAll('.case-study, .process-step').forEach(el => {
        revealObserver.observe(el);
    });

    // ── PARALLAX HERO SUAVE (mouse) ──
    const heroTitle = document.querySelector('.hero-title');
    const heroBadge = document.querySelector('.hero-badge');
    if (heroTitle) {
        document.addEventListener('mousemove', (e) => {
            const ox = (e.clientX / window.innerWidth - 0.5) * 10;
            const oy = (e.clientY / window.innerHeight - 0.5) * 6;
            heroTitle.style.transform = `translate3d(${ox}px, ${oy}px, 0)`;
            if (heroBadge) heroBadge.style.transform = `translate3d(${ox * 0.5}px, ${oy * 0.5}px, 0)`;
        }, { passive: true });
    }

    // ── TYPEWRITER EN HERO (sutil, solo en el span accent) ──
    const accentSpan = document.querySelector('.hero-title--accent');
    if (accentSpan) {
        const text = accentSpan.textContent;
        accentSpan.textContent = '';
        accentSpan.style.opacity = '1';
        let i = 0;
        const type = () => {
            if (i <= text.length) {
                accentSpan.textContent = text.slice(0, i);
                i++;
                setTimeout(type, 38);
            }
        };
        // Arrancar cuando el hero sea visible
        setTimeout(type, 900);
    }

    // ── SMOOTH SCROLL para anclas ──
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', e => {
            const target = document.querySelector(anchor.getAttribute('href'));
            if (target) {
                e.preventDefault();
                const offset = target.getBoundingClientRect().top + window.scrollY - 80;
                window.scrollTo({ top: offset, behavior: 'smooth' });
                closeMobileMenu();
            }
        });
    });
});
