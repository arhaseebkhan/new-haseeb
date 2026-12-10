/* Public site: everything on the page comes from /api/content and /api/projects,
   which are edited in the admin panel. */
(() => {
  'use strict';

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  const esc = (v) =>
    String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /** Only allow normal web/relative image URLs. */
  const img = (u) => {
    const s = String(u || '').trim();
    return /^(https?:)?\/\//i.test(s) || s.startsWith('/') || /^(assets|uploads)\//.test(s) ? esc(s) : '';
  };
  /** Only allow safe link types. */
  const href = (u) => {
    const s = String(u || '').trim();
    return /^(https?:|mailto:|tel:|#|\/)/i.test(s) ? esc(s) : '#';
  };
  const ext = (u) => (/^https?:/i.test(String(u || '')) ? ' target="_blank" rel="noopener"' : '');
  const paragraphs = (t) =>
    String(t || '')
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`)
      .join('');
  const pad = (n) => String(n).padStart(2, '0');
  const list = (a) => (Array.isArray(a) ? a : []);
  const on = (sec) => sec && sec.enabled !== false;
  const fallbackImg = 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=80';

  let C = {};
  let projects = [];

  /* ------------------------------------------------------------ Load */
  async function load() {
    try {
      const [c, p] = await Promise.all([
        fetch('/api/content').then((r) => r.json()),
        fetch('/api/projects').then((r) => r.json()).catch(() => ({ data: [] })),
      ]);
      C = c.data || {};
      projects = list(p.data);
      render();
    } catch (err) {
      $('#sections').innerHTML = `<section class="section"><div class="wrap"><p class="lead">The site could not load its content. Please refresh the page.</p></div></section>`;
      console.error(err);
    } finally {
      $('#loader').classList.add('is-done');
    }
  }

  /* ---------------------------------------------------------- Render */
  function render() {
    const site = C.site || {};
    document.documentElement.dataset.theme = site.theme === 'light' ? 'light' : 'dark';
    if (/^#[0-9a-f]{3,8}$/i.test(site.accent || '')) document.documentElement.style.setProperty('--accent', site.accent);

    renderNav();
    $('#sections').innerHTML = [hero(), stats(), about(), work(), services(), process(), publications(), testimonials(), contact()].join('');
    renderFooter();

    bindHero();
    bindProjects();
    bindContact();
    bindReveal();
    bindScrollSpy();
  }

  function navItems() {
    const items = [];
    const add = (id, sec, cond = true) => on(sec) && cond && items.push({ id, label: sec.navLabel || id });
    add('about', C.about);
    add('projects', C.projects, projects.length > 0);
    add('services', C.services, list(C.services && C.services.items).length > 0);
    add('process', C.process, list(C.process && C.process.items).length > 0);
    add('publications', C.publications, list(C.publications && C.publications.items).length > 0);
    add('testimonials', C.testimonials, list(C.testimonials && C.testimonials.items).length > 0);
    add('contact', C.contact);
    return items;
  }

  function renderNav() {
    const site = C.site || {};
    $('#brand').innerHTML = site.logoImage
      ? `<img src="${img(site.logoImage)}" alt="${esc(site.name)}">`
      : `<span><span class="brand__name">${esc(site.name)}</span><span class="brand__tag">${esc(site.tagline)}</span></span>`;
    $('#navLinks').innerHTML = navItems().map((n) => `<a href="#${n.id}">${esc(n.label)}</a>`).join('');
    const cta = $('#navCta');
    const nav = C.nav || {};
    cta.style.display = nav.ctaLabel ? '' : 'none';
    cta.href = href(nav.ctaLink || '#contact');
    cta.innerHTML = `${esc(nav.ctaLabel)} <i class="fa-solid fa-arrow-right"></i>`;
  }

  function head(sec, center = false) {
    return `
      <div class="section__head ${center ? 'section__head--center' : ''} reveal">
        <div>
          ${sec.eyebrow ? `<span class="eyebrow">${esc(sec.eyebrow)}</span>` : ''}
          <h2 class="display">${esc(sec.heading)}${sec.accent ? ` <em>${esc(sec.accent)}</em>` : ''}</h2>
        </div>
        ${sec.text ? `<p class="lead">${esc(sec.text)}</p>` : ''}
      </div>`;
  }

  function hero() {
    const h = C.hero || {};
    if (!on(h)) return '<div style="height:var(--nav-h)"></div>';
    const slides = list(h.slides).filter((s) => s.image);
    const p = C.profile || {};
    return `
      <section class="hero" id="hero" style="--hero-interval:${Math.max(3, Number(h.interval) || 7)}s">
        <div class="hero__slides">
          ${slides.map((s, i) => `<div class="hero__slide ${i === 0 ? 'is-active' : ''}" style="background-image:url('${img(s.image)}')"></div>`).join('')}
        </div>
        <div class="wrap hero__content">
          ${h.eyebrow ? `<span class="eyebrow">${esc(h.eyebrow)}</span>` : ''}
          <h1 class="hero__title">${esc(h.title)}${h.accent ? `<em>${esc(h.accent)}</em>` : ''}</h1>
          ${h.text ? `<p class="hero__text">${esc(h.text)}</p>` : ''}
          <div class="hero__actions">
            ${h.primaryLabel ? `<a class="btn btn--accent" href="${href(h.primaryLink)}"${ext(h.primaryLink)}>${esc(h.primaryLabel)} <i class="fa-solid fa-arrow-right"></i></a>` : ''}
            ${h.secondaryLabel ? `<a class="btn btn--light" href="${href(h.secondaryLink)}"${ext(h.secondaryLink)}>${esc(h.secondaryLabel)}</a>` : ''}
          </div>
          <div class="hero__bar">
            <div class="profile-chip">
              ${p.photo ? `<img src="${img(p.photo)}" alt="${esc(p.name)}">` : ''}
              <div><b>${esc(p.name)}</b><span>${esc(p.role)}</span></div>
            </div>
            <div class="hero__caption" id="heroCaption"></div>
            ${slides.length > 1 ? `
            <div class="hero__controls">
              <div class="hero__dots" id="heroDots">${slides.map((_, i) => `<button aria-label="Slide ${i + 1}" data-i="${i}" class="${i === 0 ? 'is-active' : ''}"></button>`).join('')}</div>
              <button class="hero__arrow" id="heroPrev" aria-label="Previous slide"><i class="fa-solid fa-arrow-left"></i></button>
              <button class="hero__arrow" id="heroNext" aria-label="Next slide"><i class="fa-solid fa-arrow-right"></i></button>
            </div>` : ''}
          </div>
        </div>
        <div class="hero__scroll">Scroll</div>
      </section>`;
  }

  function stats() {
    const s = C.stats || {};
    const items = list(s.items);
    if (!on(s) || !items.length) return '';
    return `
      <section class="stats">
        <div class="wrap stats__grid" style="--cols:${Math.min(items.length, 4)}">
          ${items.map((it, i) => `
            <div class="stat reveal" style="--d:${i * 0.08}s">
              <div class="stat__value">${esc(it.value)}</div>
              <div class="stat__label">${esc(it.label)}</div>
            </div>`).join('')}
        </div>
      </section>`;
  }

  function about() {
    const a = C.about || {};
    if (!on(a)) return '';
    return `
      <section class="section" id="about">
        <div class="wrap about">
          <div class="reveal">
            ${a.eyebrow ? `<span class="eyebrow">${esc(a.eyebrow)}</span>` : ''}
            <h2 class="display">${esc(a.heading)}${a.accent ? `<br><em>${esc(a.accent)}</em>` : ''}</h2>
            <div class="about__body" style="margin-top:28px">${paragraphs(a.body)}</div>
            ${list(a.highlights).length ? `
              <div class="about__highlights">
                ${list(a.highlights).map((h) => `<div><small>${esc(h.label)}</small><b>${esc(h.value)}</b></div>`).join('')}
              </div>` : ''}
          </div>
          ${a.image ? `
          <div class="about__media reveal" style="--d:.15s">
            <img src="${img(a.image)}" alt="${esc(a.heading)}" loading="lazy">
            ${a.badgeTitle ? `<div class="about__badge"><i class="fa-solid fa-cube"></i><div><b>${esc(a.badgeTitle)}</b>${a.badgeText ? `<span>${esc(a.badgeText)}</span>` : ''}</div></div>` : ''}
          </div>` : ''}
        </div>
      </section>`;
  }

  function work() {
    const s = C.projects || {};
    if (!on(s) || !projects.length) return '';
    return `
      <section class="section section--alt" id="projects">
        <div class="wrap">
          ${head(s)}
          <div id="projectArea"></div>
        </div>
      </section>`;
  }

  /** Categories in the order set in the admin panel, then any others in project order. */
  function categoryList() {
    const s = C.projects || {};
    const other = s.otherLabel || 'Other';
    const catOf = (p) => (p.category || '').trim() || other;
    const names = [...new Set(projects.map(catOf))];
    const custom = list(s.categories).filter((c) => c && c.name);
    const find = (n) => custom.find((c) => c.name.trim().toLowerCase() === n.toLowerCase());
    const ordered = [
      ...custom.map((c) => names.find((n) => n.toLowerCase() === c.name.trim().toLowerCase())).filter(Boolean),
      ...names.filter((n) => !find(n)),
    ];
    return [...new Set(ordered)].map((name) => {
      const items = projects.filter((p) => catOf(p) === name);
      const extra = find(name) || {};
      const cover = extra.image || (items.find((p) => p.featured && p.image) || items.find((p) => p.image) || {}).image;
      return { name, items, cover, text: extra.text || '' };
    });
  }

  function categoryCards(cats) {
    return `<div class="cats">${cats.map((c, i) => `
      <a class="cat reveal" style="--d:${(i % 3) * 0.08}s" href="#projects/${encodeURIComponent(c.name)}" data-cat="${esc(c.name)}">
        <div class="cat__media"><img src="${img(c.cover) || fallbackImg}" alt="${esc(c.name)}" loading="lazy"></div>
        <div class="cat__body">
          <span class="cat__count">${c.items.length} ${c.items.length === 1 ? 'project' : 'projects'}</span>
          <h3 class="cat__name">${esc(c.name)}</h3>
          ${c.text ? `<p class="cat__text">${esc(c.text)}</p>` : ''}
        </div>
        <span class="cat__go"><i class="fa-solid fa-arrow-right"></i></span>
      </a>`).join('')}</div>`;
  }

  function projectCards(shown) {
    if (!shown.length) return `<p class="projects__empty">No projects in this category yet.</p>`;
    return shown
      .map((p, i) => {
        const size = shown.length <= 2 ? 'md' : 'sm';
        const meta = [p.location, p.status].filter(Boolean).join(' · ');
        return `
          <button class="project project--${size} reveal" style="--d:${(i % 3) * 0.08}s" data-id="${esc(p._id)}" aria-label="Open ${esc(p.title)}">
            <div class="project__media">
              <img src="${img(p.image) || fallbackImg}" alt="${esc(p.title)}" loading="lazy">
              <span class="project__open"><i class="fa-solid fa-arrow-up-right-from-square"></i></span>
            </div>
            <div class="project__info">
              <div>
                <h3 class="project__title">${esc(p.title)}</h3>
                ${meta ? `<div class="project__meta">${esc(meta)}</div>` : ''}
              </div>
              ${p.year ? `<span class="project__year">${esc(p.year)}</span>` : ''}
            </div>
          </button>`;
      })
      .join('');
  }

  function services() {
    const s = C.services || {};
    const items = list(s.items);
    if (!on(s) || !items.length) return '';
    return `
      <section class="section" id="services">
        <div class="wrap">
          ${head(s)}
          <div class="services">
            ${items.map((it, i) => `
              <article class="service reveal" style="--d:${(i % 3) * 0.08}s">
                <div class="service__top">
                  <span class="service__icon"><i class="${esc(it.icon || 'fa-solid fa-compass-drafting')}"></i></span>
                  <span class="service__num">${pad(i + 1)}</span>
                </div>
                <h3>${esc(it.title)}</h3>
                <p>${esc(it.text)}</p>
              </article>`).join('')}
          </div>
        </div>
      </section>`;
  }

  function process() {
    const s = C.process || {};
    const items = list(s.items);
    if (!on(s) || !items.length) return '';
    return `
      <section class="section section--alt" id="process">
        <div class="wrap">
          ${head(s)}
          <div class="process" style="--cols:${Math.min(items.length, 4)}">
            ${items.map((it, i) => `
              <div class="step reveal" style="--d:${i * 0.1}s">
                <div class="step__num">${pad(i + 1)}</div>
                <h3>${esc(it.title)}</h3>
                <p>${esc(it.text)}</p>
              </div>`).join('')}
          </div>
        </div>
      </section>`;
  }

  function publications() {
    const s = C.publications || {};
    const items = list(s.items);
    if (!on(s) || !items.length) return '';
    return `
      <section class="section" id="publications">
        <div class="wrap">
          ${head(s)}
          <div class="books">
            ${items.map((b, i) => `
              <article class="book reveal" style="--d:${(i % 3) * 0.08}s">
                ${b.cover ? `<div class="book__cover"><img src="${img(b.cover)}" alt="${esc(b.title)}" loading="lazy"></div>` : ''}
                <div class="book__body">
                  <div class="book__meta"><span>${esc(b.tag)}</span><span>${esc(b.year)}</span></div>
                  <h3>${esc(b.title)}</h3>
                  <p>${esc(b.text)}</p>
                  ${b.linkLabel ? `<a class="book__link" href="${href(b.link)}"${ext(b.link)}>${esc(b.linkLabel)} <i class="fa-solid fa-arrow-right"></i></a>` : ''}
                </div>
              </article>`).join('')}
          </div>
        </div>
      </section>`;
  }

  function testimonials() {
    const s = C.testimonials || {};
    const items = list(s.items).filter((q) => q.quote);
    if (!on(s) || !items.length) return '';
    return `
      <section class="section section--alt" id="testimonials">
        <div class="wrap">
          ${head(s, true)}
          <div class="quotes">
            ${items.map((q, i) => `
              <figure class="quote reveal" style="--d:${(i % 3) * 0.08}s">
                <blockquote>${esc(q.quote)}</blockquote>
                <footer>
                  ${q.photo ? `<img src="${img(q.photo)}" alt="${esc(q.name)}" loading="lazy">` : ''}
                  <div><b>${esc(q.name)}</b><span>${esc(q.role)}</span></div>
                </footer>
              </figure>`).join('')}
          </div>
        </div>
      </section>`;
  }

  function contact() {
    const s = C.contact || {};
    if (!on(s)) return '';
    const p = C.profile || {};
    const wa = String(p.whatsapp || '').replace(/[^0-9]/g, '');
    const rows = [
      p.phone && `<li><a href="tel:${esc(String(p.phone).replace(/[^+0-9]/g, ''))}"><i class="fa-solid fa-phone"></i><span><small>Call</small><b>${esc(p.phone)}</b></span></a></li>`,
      wa && `<li><a href="https://wa.me/${wa}" target="_blank" rel="noopener"><i class="fa-brands fa-whatsapp"></i><span><small>WhatsApp</small><b>Message on WhatsApp</b></span></a></li>`,
      p.email && `<li><a href="mailto:${esc(p.email)}"><i class="fa-regular fa-envelope"></i><span><small>Email</small><b>${esc(p.email)}</b></span></a></li>`,
      p.location && `<li><div><i class="fa-solid fa-location-dot"></i><span><small>Studio</small><b>${esc(p.location)}</b></span></div></li>`,
    ].filter(Boolean);
    const types = list(s.typologies).filter(Boolean);
    return `
      <section class="section" id="contact">
        <div class="wrap contact">
          <div class="reveal">
            ${s.eyebrow ? `<span class="eyebrow">${esc(s.eyebrow)}</span>` : ''}
            <h2 class="display">${esc(s.heading)}${s.accent ? ` <em>${esc(s.accent)}</em>` : ''}</h2>
            ${s.text ? `<p class="lead" style="margin-top:22px">${esc(s.text)}</p>` : ''}
            <ul class="contact__list">${rows.join('')}</ul>
          </div>
          <form class="form reveal" id="contactForm" style="--d:.12s" novalidate>
            ${s.formTitle ? `<h3>${esc(s.formTitle)}</h3>` : ''}
            <div class="form__grid">
              <div class="field"><label for="f-name">Full name</label><input id="f-name" name="name" required autocomplete="name"></div>
              <div class="field"><label for="f-email">Email</label><input id="f-email" name="email" type="email" required autocomplete="email"></div>
              <div class="field"><label for="f-phone">Phone / WhatsApp</label><input id="f-phone" name="phone" autocomplete="tel"></div>
              ${types.length ? `
              <div class="field"><label for="f-type">Project type</label>
                <select id="f-type" name="typology">${types.map((t) => `<option>${esc(t)}</option>`).join('')}</select>
              </div>` : ''}
              <div class="field field--full"><label for="f-msg">About your project</label>
                <textarea id="f-msg" name="message" required placeholder="Site, size, location, timeline and what you need…"></textarea>
              </div>
              <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
            </div>
            <div class="form__foot">
              <button class="btn btn--accent" type="submit">${esc(s.buttonLabel || 'Send')} <i class="fa-solid fa-paper-plane"></i></button>
              <span class="form__msg" id="formMsg" role="status"></span>
            </div>
          </form>
        </div>
      </section>`;
  }

  function renderFooter() {
    const site = C.site || {};
    const f = C.footer || {};
    const socials = list(C.socials).filter((s) => s.url);
    const copy = String(site.copyright || '').replace(/\{year\}/g, new Date().getFullYear());
    $('#footer').innerHTML = `
      <div class="wrap">
        <div class="footer__top">
          <div>
            <div class="footer__brand">${esc(site.name)}</div>
            ${f.text ? `<p class="footer__text">${esc(f.text)}</p>` : ''}
          </div>
          <div>
            <h4>Explore</h4>
            <ul class="footer__links">${navItems().map((n) => `<li><a href="#${n.id}">${esc(n.label)}</a></li>`).join('')}</ul>
          </div>
          <div>
            <h4>Connect</h4>
            ${socials.length ? `<div class="socials">${socials.map((s) => `<a href="${href(s.url)}"${ext(s.url)} aria-label="${esc(s.label)}" title="${esc(s.label)}"><i class="${esc(s.icon || 'fa-solid fa-link')}"></i></a>`).join('')}</div>` : ''}
            ${C.profile && C.profile.email ? `<p style="margin-top:18px"><a class="to-top" href="mailto:${esc(C.profile.email)}">${esc(C.profile.email)}</a></p>` : ''}
          </div>
        </div>
        <div class="footer__bottom">
          <span>${esc(copy)}</span>
          <a href="#top" class="to-top">Back to top <i class="fa-solid fa-arrow-up"></i></a>
        </div>
      </div>`;
  }

  /* ----------------------------------------------------------- Hero */
  function bindHero() {
    const h = C.hero || {};
    const slides = list(h.slides).filter((s) => s.image);
    const els = $$('.hero__slide');
    const caption = $('#heroCaption');
    if (!els.length) return;
    let i = 0;
    let timer;
    const ms = Math.max(3, Number(h.interval) || 7) * 1000;

    const show = (n) => {
      i = (n + els.length) % els.length;
      els.forEach((el, k) => el.classList.toggle('is-active', k === i));
      $$('#heroDots button').forEach((b, k) => {
        b.classList.remove('is-active');
        if (k === i) { void b.offsetWidth; b.classList.add('is-active'); }
      });
      const s = slides[i] || {};
      if (caption) {
        caption.style.opacity = 0;
        setTimeout(() => {
          caption.innerHTML = s.title ? `<b>${esc(s.title)}</b><span>${esc(s.meta)}</span>` : '';
          caption.style.opacity = 1;
        }, 250);
      }
    };
    const restart = () => {
      clearInterval(timer);
      if (els.length > 1) timer = setInterval(() => show(i + 1), ms);
    };
    $('#heroNext')?.addEventListener('click', () => { show(i + 1); restart(); });
    $('#heroPrev')?.addEventListener('click', () => { show(i - 1); restart(); });
    $$('#heroDots button').forEach((b) => b.addEventListener('click', () => { show(+b.dataset.i); restart(); }));
    show(0);
    restart();
  }

  /* ------------------------------------------------------- Projects */
  function bindProjects() {
    const area = $('#projectArea');
    if (!area) return;
    const s = C.projects || {};
    const cats = categoryList();

    const show = (name, scroll) => {
      const cat = name && cats.find((c) => c.name.toLowerCase() === name.toLowerCase());
      if (!cat) {
        area.innerHTML = categoryCards(cats);
      } else {
        area.innerHTML = `
          <div class="catbar reveal">
            <a class="catbar__back" href="#projects"><i class="fa-solid fa-arrow-left"></i> ${esc(s.allLabel || 'All categories')}</a>
            <div class="catbar__title"><h3>${esc(cat.name)}</h3><span>${cat.items.length} ${cat.items.length === 1 ? 'project' : 'projects'}</span></div>
          </div>
          ${cat.text ? `<p class="lead catbar__text">${esc(cat.text)}</p>` : ''}
          <div class="projects">${projectCards(cat.items)}</div>`;
      }
      bindReveal(area);
      if (scroll) $('#projects').scrollIntoView({ behavior: 'smooth' });
    };

    const fromHash = (scroll) => {
      const m = location.hash.match(/^#projects\/(.+)$/);
      if (m) show(decodeURIComponent(m[1]), scroll);
      else if (location.hash === '#projects' || area.querySelector('.catbar')) show(null, scroll && location.hash === '#projects');
    };

    area.addEventListener('click', (e) => {
      const card = e.target.closest('.project');
      if (card) openViewer(card.dataset.id);
    });
    window.addEventListener('hashchange', () => fromHash(true));
    show(null, false);
    fromHash(true);
  }

  let vIndex = 0;
  let vCount = 0;
  function openViewer(id) {
    const p = projects.find((x) => x._id === id);
    if (!p) return;
    const images = [...new Set([p.image, ...list(p.gallery)].filter(Boolean))];
    if (!images.length) images.push(fallbackImg);
    vIndex = 0;
    vCount = images.length;
    $('#viewerTrack').innerHTML = images.map((u) => `<img src="${img(u)}" alt="${esc(p.title)}">`).join('');
    $('#viewerPrev').style.display = $('#viewerNext').style.display = vCount > 1 ? '' : 'none';
    const facts = [
      ['Category', p.category], ['Location', p.location], ['Year', p.year],
      ['Status', p.status], ['Client', p.client], ['Area', p.area],
    ].filter(([, v]) => v);
    $('#viewerBody').innerHTML = `
      ${p.category ? `<span class="eyebrow">${esc(p.category)}</span>` : ''}
      <h2 id="viewerTitle">${esc(p.title)}</h2>
      ${p.desc ? `<p>${esc(p.desc)}</p>` : ''}
      ${facts.length ? `<div class="facts">${facts.map(([k, v]) => `<div><small>${k}</small><b>${esc(v)}</b></div>`).join('')}</div>` : ''}
      ${p.details ? `<p>${esc(p.details)}</p>` : ''}
      <a class="btn btn--accent btn--sm" href="#contact" data-close>Discuss a similar project <i class="fa-solid fa-arrow-right"></i></a>`;
    moveViewer(0);
    const dlg = $('#viewer');
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.setAttribute('open', '');
    document.body.style.overflow = 'hidden';
  }
  function moveViewer(n) {
    vIndex = (n + vCount) % vCount;
    $('#viewerTrack').style.transform = `translateX(-${vIndex * 100}%)`;
    $('#viewerCount').textContent = vCount > 1 ? `${pad(vIndex + 1)} / ${pad(vCount)}` : '';
  }
  function closeViewer() {
    const dlg = $('#viewer');
    if (dlg.open && typeof dlg.close === 'function') dlg.close();
    else dlg.removeAttribute('open');
    document.body.style.overflow = '';
  }

  /* -------------------------------------------------------- Contact */
  function bindContact() {
    const form = $('#contactForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = $('#formMsg');
      const btn = form.querySelector('button[type=submit]');
      const data = Object.fromEntries(new FormData(form).entries());
      msg.className = 'form__msg';
      if (!data.name || !data.email || !data.message) {
        msg.classList.add('is-err');
        msg.textContent = 'Please fill in your name, email and project details.';
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
        msg.classList.add('is-err');
        msg.textContent = 'Please enter a valid email address.';
        return;
      }
      btn.disabled = true;
      msg.textContent = 'Sending…';
      try {
        const res = await fetch('/api/inquiries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        const out = await res.json();
        if (!res.ok || !out.success) throw new Error(out.message || 'Could not send');
        form.reset();
        msg.classList.add('is-ok');
        msg.textContent = (C.contact && C.contact.successMessage) || 'Thank you!';
      } catch (err) {
        msg.classList.add('is-err');
        msg.textContent = err.message || 'Something went wrong. Please try again.';
      } finally {
        btn.disabled = false;
      }
    });
  }

  /* --------------------------------------------- Scroll and reveal */
  let io;
  function bindReveal(root = document) {
    if (!('IntersectionObserver' in window)) {
      $$('.reveal', root).forEach((el) => el.classList.add('is-in'));
      return;
    }
    io = io || new IntersectionObserver(
      (entries) => entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add('is-in');
          io.unobserve(en.target);
        }
      }),
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
    );
    $$('.reveal:not(.is-in)', root).forEach((el) => io.observe(el));
  }

  function bindScrollSpy() {
    const links = $$('#navLinks a');
    const secs = links.map((a) => $(a.getAttribute('href'))).filter(Boolean);
    if (!('IntersectionObserver' in window) || !secs.length) return;
    const spy = new IntersectionObserver(
      (entries) => entries.forEach((en) => {
        if (en.isIntersecting) {
          links.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === `#${en.target.id}`));
        }
      }),
      { rootMargin: '-45% 0px -50% 0px' }
    );
    secs.forEach((s) => spy.observe(s));
  }

  /* ------------------------------------------------------- Global */
  const nav = $('#nav');
  const onScroll = () => nav.classList.toggle('is-solid', window.scrollY > 40 || !$('.hero'));
  window.addEventListener('scroll', onScroll, { passive: true });

  $('#navToggle').addEventListener('click', () => {
    const open = nav.classList.toggle('is-open');
    $('#navToggle').setAttribute('aria-expanded', open);
    document.body.style.overflow = open ? 'hidden' : '';
  });
  nav.addEventListener('click', (e) => {
    if (e.target.closest('#navLinks a') && nav.classList.contains('is-open')) {
      nav.classList.remove('is-open');
      $('#navToggle').setAttribute('aria-expanded', 'false');
      document.body.style.overflow = '';
    }
  });

  const dlg = $('#viewer');
  $('#viewerPrev').addEventListener('click', () => moveViewer(vIndex - 1));
  $('#viewerNext').addEventListener('click', () => moveViewer(vIndex + 1));
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg || e.target.closest('[data-close]')) closeViewer();
  });
  dlg.addEventListener('close', () => { document.body.style.overflow = ''; });
  document.addEventListener('keydown', (e) => {
    if (!dlg.open) return;
    if (e.key === 'ArrowRight') moveViewer(vIndex + 1);
    if (e.key === 'ArrowLeft') moveViewer(vIndex - 1);
  });

  load().then(onScroll);
})();
