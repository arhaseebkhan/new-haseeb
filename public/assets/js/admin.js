/* Admin panel: edits /api/content (all page text, images and settings),
   /api/projects and /api/inquiries. */
(() => {
  'use strict';

  /* ================================================================
   * Helpers
   * ============================================================== */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const TOKEN_KEY = 'hu_admin_token';

  /** Tiny DOM builder: h('div', {class: 'x', onclick: fn}, child, 'text') */
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === false || v == null) continue;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k in el && typeof v !== 'string') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) {
      if (kid == null || kid === false) continue;
      el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    }
    return el;
  }
  const icon = (cls) => h('i', { class: cls.includes(' ') ? cls : `fa-solid ${cls}` });
  const esc = (v) =>
    String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const cssUrl = (u) => (u ? `url("${String(u).replace(/["\\\n]/g, '')}")` : '');
  const fmtDate = (d) =>
    new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  function toast(msg, bad = false) {
    const t = h('div', { class: `toast ${bad ? 'toast--err' : ''}` }, icon(bad ? 'fa-circle-exclamation' : 'fa-circle-check'), msg);
    $('#toasts').append(t);
    setTimeout(() => t.remove(), bad ? 6000 : 3200);
  }

  /* ================================================================
   * API
   * ============================================================== */
  let token = localStorage.getItem(TOKEN_KEY) || '';

  async function api(path, { method = 'GET', body, raw } = {}) {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body && !raw) headers['Content-Type'] = 'application/json';
    const res = await fetch(`/api${path}`, { method, headers, body: raw ? body : body ? JSON.stringify(body) : undefined });
    let data = {};
    try { data = await res.json(); } catch (e) { /* empty body */ }
    if (res.status === 401 && path !== '/admin/login') {
      signOut('Your session has ended. Please sign in again.');
      throw new Error('Signed out');
    }
    if (!res.ok || data.success === false) throw new Error(data.message || `Request failed (${res.status})`);
    return data;
  }

  /** Shrinks large photos in the browser before upload (keeps uploads fast and under hosting limits). */
  async function compress(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
    const MAX = 2400;
    const bmp = await createImageBitmap(file).catch(() => null);
    if (!bmp) return file;
    const scale = Math.min(1, MAX / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size < 900 * 1024) return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/webp', 0.86));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.webp', { type: 'image/webp' });
  }

  async function uploadImage(file) {
    const small = await compress(file);
    if (small.size > 4.3 * 1024 * 1024) throw new Error('Image is too large (max about 4 MB). Try a smaller file.');
    const fd = new FormData();
    fd.append('file', small);
    const out = await api('/uploads', { method: 'POST', body: fd, raw: true });
    return out.url;
  }

  function pickFiles(multiple = false) {
    return new Promise((resolve) => {
      const input = h('input', { type: 'file', accept: 'image/*', multiple });
      input.addEventListener('change', () => resolve([...input.files]));
      input.click();
    });
  }

  /* ================================================================
   * State
   * ============================================================== */
  let content = null; // working copy of site content
  let savedJSON = ''; // last saved version, to detect changes
  let info = {};
  let projects = [];
  let inquiries = [];

  const isDirty = () => content && JSON.stringify(content) !== savedJSON;
  function refreshSavebar() {
    $('#savebar').hidden = !isDirty();
  }
  const touch = () => refreshSavebar();

  /* ================================================================
   * Field builders
   * ============================================================== */
  const ICONS = [
    'fa-solid fa-compass-drafting', 'fa-solid fa-cube', 'fa-solid fa-cubes', 'fa-solid fa-vr-cardboard', 'fa-solid fa-couch',
    'fa-solid fa-leaf', 'fa-solid fa-helmet-safety', 'fa-solid fa-building', 'fa-solid fa-city', 'fa-solid fa-house',
    'fa-solid fa-house-chimney', 'fa-solid fa-landmark', 'fa-solid fa-ruler-combined', 'fa-solid fa-pen-ruler', 'fa-solid fa-draw-polygon',
    'fa-solid fa-layer-group', 'fa-solid fa-lightbulb', 'fa-solid fa-sun', 'fa-solid fa-tree', 'fa-solid fa-seedling',
    'fa-solid fa-camera', 'fa-solid fa-film', 'fa-solid fa-chart-line', 'fa-solid fa-handshake', 'fa-solid fa-users',
    'fa-solid fa-award', 'fa-solid fa-book', 'fa-solid fa-graduation-cap', 'fa-solid fa-hammer', 'fa-solid fa-trowel-bricks',
    'fa-solid fa-paint-roller', 'fa-solid fa-map-location-dot', 'fa-solid fa-clipboard-check', 'fa-solid fa-gears',
    'fa-brands fa-whatsapp', 'fa-brands fa-linkedin-in', 'fa-brands fa-instagram', 'fa-brands fa-facebook-f', 'fa-brands fa-behance',
    'fa-brands fa-youtube', 'fa-brands fa-x-twitter', 'fa-brands fa-pinterest-p', 'fa-brands fa-tiktok', 'fa-solid fa-globe',
    'fa-regular fa-envelope', 'fa-solid fa-phone', 'fa-solid fa-link',
  ];
  const SWATCHES = ['#c9a46a', '#d4af37', '#b87333', '#e07a5f', '#9ca986', '#6b8f71', '#7aa2c9', '#8b7cf6', '#e5e5e5', '#111111'];

  /**
   * Builds one form control bound to obj[def.k].
   * Types: text, textarea, url, number, toggle, select, seg, color, image, gallery, icon, lines, list
   */
  function field(obj, def, onChange = touch) {
    const id = `f${Math.random().toString(36).slice(2, 9)}`;
    const set = (v) => { obj[def.k] = v; onChange(); };
    const val = obj[def.k];
    let control;

    switch (def.type) {
      case 'textarea':
        control = h('textarea', { class: 'textarea', id, rows: def.rows || 4, placeholder: def.placeholder || '', oninput: (e) => set(e.target.value) });
        control.value = val || '';
        break;
      case 'number':
        control = h('input', { class: 'input', id, type: 'number', min: def.min, max: def.max, oninput: (e) => set(Number(e.target.value)) });
        control.value = val ?? '';
        break;
      case 'toggle':
        control = h('label', { class: 'switch' },
          h('input', { type: 'checkbox', id, checked: val !== false && !!(val ?? def.default ?? true), onchange: (e) => set(e.target.checked) }),
          def.on || 'Show');
        break;
      case 'select':
        control = h('select', { class: 'select', id, onchange: (e) => set(e.target.value) },
          def.options.map((o) => h('option', { value: o.v ?? o, selected: (o.v ?? o) === val }, o.label ?? o)));
        break;
      case 'seg': {
        control = h('div', { class: 'seg' });
        def.options.forEach((o) => {
          const b = h('button', { type: 'button', class: o.v === val ? 'is-on' : '' }, o.icon ? icon(o.icon) : null, o.label);
          b.addEventListener('click', () => {
            $$('button', control).forEach((x) => x.classList.remove('is-on'));
            b.classList.add('is-on');
            set(o.v);
          });
          control.append(b);
        });
        break;
      }
      case 'color': {
        const text = h('input', { class: 'input', value: val || '', style: { maxWidth: '130px' }, maxlength: 9 });
        const pick = h('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(val) ? val : '#c9a46a' });
        const apply = (v) => { text.value = v; if (/^#[0-9a-f]{6}$/i.test(v)) pick.value = v; set(v); };
        pick.addEventListener('input', () => apply(pick.value));
        text.addEventListener('input', () => set(text.value.trim()));
        control = h('div', { class: 'f' },
          h('div', { class: 'color' }, pick, text),
          h('div', { class: 'swatches' }, SWATCHES.map((c) => h('button', { type: 'button', title: c, style: { background: c }, onclick: () => apply(c) }))));
        break;
      }
      case 'image':
        control = imageField(val, set);
        break;
      case 'gallery':
        if (!Array.isArray(obj[def.k])) obj[def.k] = [];
        control = galleryField(obj[def.k], onChange);
        break;
      case 'icon':
        control = iconField(val, set);
        break;
      case 'lines':
        control = h('textarea', { class: 'textarea', id, rows: def.rows || 5, oninput: (e) => set(e.target.value.split('\n')) });
        control.value = Array.isArray(val) ? val.join('\n') : '';
        break;
      case 'list':
        if (!Array.isArray(obj[def.k])) obj[def.k] = [];
        control = listField(obj[def.k], def, onChange);
        break;
      default:
        control = h('input', {
          class: 'input', id, type: def.type === 'url' ? 'text' : def.type || 'text',
          placeholder: def.placeholder || '', list: def.datalist || false, oninput: (e) => set(e.target.value),
        });
        control.value = val ?? '';
    }

    const wide = def.full || ['textarea', 'image', 'gallery', 'list', 'lines', 'icon'].includes(def.type);
    return h('div', { class: `f ${wide ? 'f--full' : ''}` },
      def.label && def.type !== 'list' ? h('label', { class: 'lbl', for: id }, def.label) : null,
      def.type === 'list' && def.label ? h('div', { class: 'lbl' }, def.label) : null,
      control,
      def.hint ? h('p', { class: 'hint' }, def.hint) : null);
  }

  function imageField(val, set) {
    const preview = h('div', { class: 'imgf__preview' }, icon('fa-regular fa-image'));
    const url = h('input', { class: 'input', placeholder: 'Paste an image link, or upload', value: val || '' });
    const show = (u) => {
      preview.style.backgroundImage = cssUrl(u);
      preview.classList.toggle('has-img', !!u);
    };
    show(val);
    url.addEventListener('input', () => { set(url.value.trim()); show(url.value.trim()); });
    const upload = h('button', { type: 'button', class: 'b b--sm' }, icon('fa-arrow-up-from-bracket'), 'Upload');
    upload.addEventListener('click', async () => {
      const [file] = await pickFiles();
      if (!file) return;
      preview.classList.add('is-busy');
      upload.disabled = true;
      try {
        const u = await uploadImage(file);
        url.value = u;
        set(u);
        show(u);
        toast('Image uploaded');
      } catch (err) {
        toast(err.message, true);
      } finally {
        preview.classList.remove('is-busy');
        upload.disabled = false;
      }
    });
    const clear = h('button', { type: 'button', class: 'b b--sm b--danger', onclick: () => { url.value = ''; set(''); show(''); } }, icon('fa-xmark'), 'Remove');
    return h('div', { class: 'imgf' }, preview, h('div', { class: 'imgf__ctrl' }, url, h('div', { class: 'imgf__btns' }, upload, clear)));
  }

  function galleryField(arr, onChange) {
    const wrap = h('div', { class: 'gallery' });
    const draw = () => {
      wrap.innerHTML = '';
      arr.forEach((u, i) => {
        wrap.append(h('div', { class: 'gallery__item', style: { backgroundImage: cssUrl(u) }, tabindex: 0 },
          h('div', { class: 'gallery__tools' },
            h('button', { type: 'button', title: 'Move left', disabled: i === 0, onclick: () => { [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]; onChange(); draw(); } }, icon('fa-arrow-left')),
            h('button', { type: 'button', title: 'Move right', disabled: i === arr.length - 1, onclick: () => { [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]]; onChange(); draw(); } }, icon('fa-arrow-right')),
            h('button', { type: 'button', title: 'Remove', onclick: () => { arr.splice(i, 1); onChange(); draw(); } }, icon('fa-trash-can')))));
      });
      const add = h('button', { type: 'button', class: 'gallery__add' }, icon('fa-plus'), 'Upload photos');
      add.addEventListener('click', async () => {
        const files = await pickFiles(true);
        if (!files.length) return;
        add.disabled = true;
        for (const [n, f] of files.entries()) {
          add.lastChild.textContent = `Uploading ${n + 1}/${files.length}…`;
          try {
            arr.push(await uploadImage(f));
            onChange();
          } catch (err) {
            toast(err.message, true);
          }
        }
        draw();
      });
      const link = h('button', { type: 'button', class: 'gallery__add' }, icon('fa-link'), 'Add by link');
      link.addEventListener('click', () => {
        const u = prompt('Paste the image link (https://…)');
        if (u && u.trim()) { arr.push(u.trim()); onChange(); draw(); }
      });
      wrap.append(add, link);
    };
    draw();
    return wrap;
  }

  function iconField(val, set) {
    const preview = h('span', { class: 'icon-input__preview' }, h('i', { class: val || '' }));
    const input = h('input', { class: 'input', value: val || '', placeholder: 'e.g. fa-solid fa-cube' });
    const grid = h('div', { class: 'icons', hidden: true });
    const apply = (v) => {
      input.value = v;
      preview.firstChild.className = v;
      $$('button', grid).forEach((b) => b.classList.toggle('is-on', b.dataset.v === v));
      set(v);
    };
    ICONS.forEach((c) => grid.append(h('button', { type: 'button', 'data-v': c, title: c, class: c === val ? 'is-on' : '', onclick: () => apply(c) }, h('i', { class: c }))));
    input.addEventListener('input', () => apply(input.value.trim()));
    const toggle = h('button', { type: 'button', class: 'b b--sm', onclick: () => { grid.hidden = !grid.hidden; } }, icon('fa-icons'), 'Choose');
    return h('div', {}, h('div', { class: 'icon-input' }, preview, input, toggle), grid,
      h('p', { class: 'hint', html: 'More icons at <a href="https://fontawesome.com/search?o=r&m=free" target="_blank" rel="noopener">fontawesome.com</a>. Copy the class, e.g. <code>fa-solid fa-tree</code>.' }));
  }

  function listField(arr, def, onChange) {
    const wrap = h('div', { class: 'list' });
    const openSet = new Set();
    const title = (it, i) => (def.itemLabel && it[def.itemLabel]) || `${def.itemName || 'Item'} ${i + 1}`;

    const draw = () => {
      wrap.innerHTML = '';
      if (!arr.length) {
        wrap.append(h('div', { class: 'empty' }, icon(def.emptyIcon || 'fa-layer-group'), def.empty || 'Nothing here yet.'));
      }
      arr.forEach((it, i) => {
        const item = h('div', { class: `item ${openSet.has(it) ? 'is-open' : ''}` });
        let thumb = null;
        if (def.thumb) thumb = h('span', { class: 'item__thumb', style: { backgroundImage: cssUrl(it[def.thumb]) } });
        if (def.iconKey) thumb = h('span', { class: 'item__thumb item__thumb--icon' }, h('i', { class: it[def.iconKey] || 'fa-solid fa-circle' }));
        const titleEl = h('span', { class: 'item__title' }, title(it, i), def.subLabel && it[def.subLabel] ? h('small', {}, it[def.subLabel]) : null);
        const stop = (fn) => (e) => { e.stopPropagation(); fn(); };
        const head = h('div', { class: 'item__head' },
          h('span', { class: 'item__num' }, String(i + 1).padStart(2, '0')),
          thumb, titleEl,
          h('div', { class: 'item__tools' },
            h('button', { type: 'button', class: 'icon-b', title: 'Move up', disabled: i === 0, onclick: stop(() => { [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]; onChange(); draw(); }) }, icon('fa-arrow-up')),
            h('button', { type: 'button', class: 'icon-b', title: 'Move down', disabled: i === arr.length - 1, onclick: stop(() => { [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]]; onChange(); draw(); }) }, icon('fa-arrow-down')),
            h('button', { type: 'button', class: 'icon-b', title: 'Duplicate', onclick: stop(() => { const c = clone(it); arr.splice(i + 1, 0, c); openSet.add(c); onChange(); draw(); }) }, icon('fa-regular fa-copy')),
            h('button', { type: 'button', class: 'icon-b icon-b--danger', title: 'Delete', onclick: stop(() => { if (confirm(`Delete “${title(it, i)}”?`)) { arr.splice(i, 1); onChange(); draw(); } }) }, icon('fa-trash-can'))),
          h('span', { class: 'item__chev' }, icon('fa-chevron-down')));
        head.addEventListener('click', () => {
          if (openSet.has(it)) openSet.delete(it); else openSet.add(it);
          item.classList.toggle('is-open');
        });
        const refreshHead = () => {
          titleEl.firstChild.textContent = title(it, i);
          if (def.thumb && thumb) thumb.style.backgroundImage = cssUrl(it[def.thumb]);
          if (def.iconKey && thumb) thumb.firstChild.className = it[def.iconKey] || '';
          onChange();
        };
        const body = h('div', { class: 'item__body' }, h('div', { class: 'grid' }, def.fields.map((fd) => field(it, fd, refreshHead))));
        item.append(head, body);
        wrap.append(item);
      });
      wrap.append(h('button', {
        type: 'button', class: 'list__add',
        onclick: () => { const n = clone(def.newItem || {}); arr.push(n); openSet.add(n); onChange(); draw(); },
      }, icon('fa-plus'), def.addLabel || 'Add item'));
    };
    draw();
    return wrap;
  }

  /* ================================================================
   * Content pages (everything stored in /api/content)
   * ============================================================== */
  const sectionTextFields = (withAccent = false) => [
    { k: 'eyebrow', label: 'Small label above the heading' },
    { k: 'navLabel', label: 'Menu label', hint: 'Name of this section in the top menu.' },
    { k: 'heading', label: 'Heading', full: !withAccent },
    withAccent ? { k: 'accent', label: 'Highlighted part of heading', hint: 'Shown in italic accent colour.' } : null,
    { k: 'text', label: 'Intro text', type: 'textarea', rows: 2 },
  ].filter(Boolean);

  const CONTENT_PAGES = {
    hero: {
      title: 'Hero banner', sub: 'The first screen visitors see.', base: 'hero', toggle: true,
      cards: [
        { title: 'Headline & buttons', icon: 'fa-heading', fields: [
          { k: 'eyebrow', label: 'Small label', full: true },
          { k: 'title', label: 'Headline' },
          { k: 'accent', label: 'Headline, highlighted line', hint: 'Shown on its own line in italic accent colour.' },
          { k: 'text', label: 'Intro paragraph', type: 'textarea', rows: 3 },
          { k: 'primaryLabel', label: 'Main button text' }, { k: 'primaryLink', label: 'Main button link', hint: 'e.g. #projects, #contact or https://…' },
          { k: 'secondaryLabel', label: 'Second button text', hint: 'Leave empty to hide.' }, { k: 'secondaryLink', label: 'Second button link' },
        ] },
        { title: 'Background slideshow', icon: 'fa-images', desc: 'Large photos that fade behind the headline.', fields: [
          { k: 'interval', label: 'Seconds per slide', type: 'number', min: 3, max: 30 },
          { k: 'slides', type: 'list', itemName: 'Slide', itemLabel: 'title', subLabel: 'meta', thumb: 'image', addLabel: 'Add slide', emptyIcon: 'fa-images',
            newItem: { image: '', title: '', meta: '' },
            fields: [
              { k: 'image', label: 'Photo', type: 'image', hint: 'Landscape photo, at least 1920 px wide works best.' },
              { k: 'title', label: 'Caption title' }, { k: 'meta', label: 'Caption details', hint: 'e.g. Residential · Completed' },
            ] },
        ] },
      ],
    },
    about: {
      title: 'About / Studio', sub: 'Your story and studio introduction.', base: 'about', toggle: true,
      cards: [
        { title: 'Text', icon: 'fa-align-left', fields: [
          { k: 'eyebrow', label: 'Small label' }, { k: 'navLabel', label: 'Menu label' },
          { k: 'heading', label: 'Heading' }, { k: 'accent', label: 'Highlighted second line' },
          { k: 'body', label: 'Body text', type: 'textarea', rows: 8, hint: 'Leave an empty line between paragraphs.' },
        ] },
        { title: 'Image & badge', icon: 'fa-image', fields: [
          { k: 'image', label: 'Image', type: 'image', hint: 'Portrait (tall) photos look best.' },
          { k: 'badgeTitle', label: 'Badge title', hint: 'Leave empty to hide the badge.' }, { k: 'badgeText', label: 'Badge text' },
        ] },
        { title: 'Highlights', icon: 'fa-list-check', fields: [
          { k: 'highlights', type: 'list', itemName: 'Highlight', itemLabel: 'value', subLabel: 'label', addLabel: 'Add highlight', newItem: { label: '', value: '' },
            fields: [{ k: 'label', label: 'Label' }, { k: 'value', label: 'Text' }] },
        ] },
      ],
    },
    stats: {
      title: 'Numbers strip', sub: 'Key figures under the hero banner.', base: 'stats', toggle: true,
      cards: [
        { title: 'Numbers', icon: 'fa-chart-simple', desc: 'Up to 4 per row.', fields: [
          { k: 'items', type: 'list', itemName: 'Number', itemLabel: 'value', subLabel: 'label', addLabel: 'Add number', newItem: { value: '', label: '' },
            fields: [{ k: 'value', label: 'Number', hint: 'e.g. 50+ or 12 yrs' }, { k: 'label', label: 'Label' }] },
        ] },
      ],
    },
    projectsSection: {
      title: 'Project categories', sub: 'Heading, category cards and their order on the home page.', base: 'projects', toggle: true,
      cards: [
        { title: 'Section text', icon: 'fa-heading', fields: [
          ...sectionTextFields(),
          { k: 'allLabel', label: 'Back button text', hint: 'Shown above a category\'s projects, e.g. All categories.' },
          { k: 'otherLabel', label: 'Name for projects without a category' },
        ] },
        { title: 'Categories', icon: 'fa-shapes', desc: 'The home page shows one card per category; clicking it opens that category\'s projects. Categories come from your projects automatically. Add one here only to give it a cover photo, a short text, or to set the order.', fields: [
          { k: 'categories', type: 'list', itemName: 'Category', itemLabel: 'name', thumb: 'image', addLabel: 'Add category settings', emptyIcon: 'fa-shapes',
            empty: 'Using automatic categories. Cover photos come from each category\'s featured (or first) project.',
            newItem: { name: '', image: '', text: '' },
            fields: [
              { k: 'name', label: 'Category name', hint: 'Must match the category typed on your projects, e.g. Residential.' },
              { k: 'text', label: 'Short description (optional)' },
              { k: 'image', label: 'Cover photo (optional)', type: 'image', hint: 'Leave empty to use a project photo.' },
            ] },
        ] },
      ],
    },
    services: {
      title: 'Services', sub: 'What you offer.', base: 'services', toggle: true,
      cards: [
        { title: 'Section text', icon: 'fa-heading', fields: sectionTextFields() },
        { title: 'Services', icon: 'fa-briefcase', fields: [
          { k: 'items', type: 'list', itemName: 'Service', itemLabel: 'title', iconKey: 'icon', addLabel: 'Add service',
            newItem: { icon: 'fa-solid fa-compass-drafting', title: '', text: '' },
            fields: [{ k: 'title', label: 'Title', full: true }, { k: 'text', label: 'Description', type: 'textarea', rows: 3 }, { k: 'icon', label: 'Icon', type: 'icon' }] },
        ] },
      ],
    },
    process: {
      title: 'Process', sub: 'How you work, step by step. Steps are numbered automatically.', base: 'process', toggle: true,
      cards: [
        { title: 'Section text', icon: 'fa-heading', fields: sectionTextFields() },
        { title: 'Steps', icon: 'fa-route', fields: [
          { k: 'items', type: 'list', itemName: 'Step', itemLabel: 'title', addLabel: 'Add step', newItem: { title: '', text: '' },
            fields: [{ k: 'title', label: 'Title', full: true }, { k: 'text', label: 'Description', type: 'textarea', rows: 3 }] },
        ] },
      ],
    },
    publications: {
      title: 'Publications', sub: 'E-books, papers and guides.', base: 'publications', toggle: true,
      cards: [
        { title: 'Section text', icon: 'fa-heading', fields: sectionTextFields() },
        { title: 'Publications', icon: 'fa-book', fields: [
          { k: 'items', type: 'list', itemName: 'Publication', itemLabel: 'title', subLabel: 'year', thumb: 'cover', addLabel: 'Add publication', emptyIcon: 'fa-book',
            newItem: { title: '', tag: 'E-book', year: String(new Date().getFullYear()), text: '', cover: '', link: '#contact', linkLabel: 'Request a copy' },
            fields: [
              { k: 'title', label: 'Title', full: true }, { k: 'tag', label: 'Type', hint: 'e.g. E-book, Research paper' }, { k: 'year', label: 'Year' },
              { k: 'text', label: 'Description', type: 'textarea', rows: 3 }, { k: 'cover', label: 'Cover image', type: 'image' },
              { k: 'linkLabel', label: 'Button text', hint: 'Leave empty to hide.' }, { k: 'link', label: 'Button link', hint: 'A PDF, store page or #contact' },
            ] },
        ] },
      ],
    },
    testimonials: {
      title: 'Testimonials', sub: 'Client quotes. The section is hidden until you add one.', base: 'testimonials', toggle: true,
      cards: [
        { title: 'Section text', icon: 'fa-heading', fields: sectionTextFields() },
        { title: 'Quotes', icon: 'fa-quote-left', fields: [
          { k: 'items', type: 'list', itemName: 'Quote', itemLabel: 'name', subLabel: 'role', thumb: 'photo', addLabel: 'Add testimonial', emptyIcon: 'fa-quote-left',
            empty: 'No testimonials yet. Add your first client quote.',
            newItem: { quote: '', name: '', role: '', photo: '' },
            fields: [{ k: 'quote', label: 'Quote', type: 'textarea', rows: 3 }, { k: 'name', label: 'Client name' }, { k: 'role', label: 'Role / project' }, { k: 'photo', label: 'Photo (optional)', type: 'image' }] },
        ] },
      ],
    },
    contact: {
      title: 'Contact section', sub: 'Text and form on the contact section. Phone and email are under Profile.', base: 'contact', toggle: true,
      cards: [
        { title: 'Text', icon: 'fa-heading', fields: [
          { k: 'eyebrow', label: 'Small label' }, { k: 'navLabel', label: 'Menu label' },
          { k: 'heading', label: 'Heading' }, { k: 'accent', label: 'Highlighted part' },
          { k: 'text', label: 'Intro text', type: 'textarea', rows: 3 },
        ] },
        { title: 'Form', icon: 'fa-rectangle-list', fields: [
          { k: 'formTitle', label: 'Form title' }, { k: 'buttonLabel', label: 'Button text' },
          { k: 'successMessage', label: 'Message after sending', type: 'textarea', rows: 2 },
          { k: 'typologies', label: 'Project type options', type: 'lines', hint: 'One option per line. Leave empty to hide the dropdown.' },
        ] },
      ],
    },
    brand: {
      title: 'Brand & SEO', sub: 'Name, logo, colours and how the site appears on Google.', base: 'site',
      cards: [
        { title: 'Identity', icon: 'fa-signature', fields: [
          { k: 'name', label: 'Site / studio name' }, { k: 'tagline', label: 'Tagline' },
          { k: 'logoImage', label: 'Logo (optional)', type: 'image', hint: 'If set, replaces the name in the top bar. Use a transparent PNG or SVG.' },
          { k: 'favicon', label: 'Browser tab icon (favicon)', type: 'image', hint: 'Square image, e.g. 512×512.' },
        ] },
        { title: 'Look & feel', icon: 'fa-palette', fields: [
          { k: 'theme', label: 'Theme', type: 'seg', options: [{ v: 'dark', label: 'Dark', icon: 'fa-moon' }, { v: 'light', label: 'Light', icon: 'fa-sun' }] },
          { k: 'accent', label: 'Accent colour', type: 'color' },
        ] },
        { title: 'Search & sharing', icon: 'fa-magnifying-glass', fields: [
          { k: 'seoTitle', label: 'Page title (Google & browser tab)', full: true },
          { k: 'seoDescription', label: 'Description (shown on Google)', type: 'textarea', rows: 3, hint: 'Aim for 140–160 characters.' },
          { k: 'ogImage', label: 'Share image', type: 'image', hint: 'Shown when the link is shared on WhatsApp, Facebook, LinkedIn. 1200×630 works best.' },
        ] },
        { title: 'Top menu button', icon: 'fa-hand-pointer', base: 'nav', fields: [
          { k: 'ctaLabel', label: 'Button text', hint: 'Leave empty to hide.' }, { k: 'ctaLink', label: 'Button link' },
        ] },
      ],
    },
    profile: {
      title: 'Profile & social links', sub: 'Your name, photo and contact details used across the site.', base: 'profile',
      cards: [
        { title: 'Profile', icon: 'fa-id-card', fields: [
          { k: 'name', label: 'Name' }, { k: 'role', label: 'Role / title' },
          { k: 'photo', label: 'Profile photo', type: 'image' },
        ] },
        { title: 'Contact details', icon: 'fa-address-book', fields: [
          { k: 'phone', label: 'Phone' }, { k: 'whatsapp', label: 'WhatsApp number', hint: 'With country code, digits only, e.g. 923130961515' },
          { k: 'email', label: 'Email' }, { k: 'location', label: 'Location' },
        ] },
        { title: 'Social links', icon: 'fa-share-nodes', root: 'socials', fields: [
          { k: 'socials', type: 'list', itemName: 'Link', itemLabel: 'label', subLabel: 'url', iconKey: 'icon', addLabel: 'Add social link',
            newItem: { label: '', icon: 'fa-solid fa-link', url: 'https://' },
            fields: [{ k: 'label', label: 'Name' }, { k: 'url', label: 'Link' }, { k: 'icon', label: 'Icon', type: 'icon' }] },
        ] },
      ],
    },
    footer: {
      title: 'Footer', sub: 'Bottom of every page.', base: 'footer',
      cards: [
        { title: 'Footer', icon: 'fa-grip-lines', fields: [{ k: 'text', label: 'Short description', type: 'textarea', rows: 3 }] },
        { title: 'Copyright', icon: 'fa-copyright', base: 'site', fields: [{ k: 'copyright', label: 'Copyright line', full: true, hint: '{year} is replaced with the current year.' }] },
      ],
    },
  };

  function renderContentPage(key) {
    const page = CONTENT_PAGES[key];
    const view = $('#view');
    view.innerHTML = '';
    const sec = content[page.base] || (content[page.base] = {});

    if (page.toggle) {
      const tgl = h('label', { class: 'switch' },
        h('input', { type: 'checkbox', checked: sec.enabled !== false, onchange: (e) => { sec.enabled = e.target.checked; touch(); } }),
        'Show on website');
      view.append(h('div', { class: 'card' },
        h('div', { class: 'vis', style: { borderRadius: 'var(--radius)', borderBottom: 0 } },
          h('p', {}, icon('fa-eye'), ' Turn this section on or off without losing its content.'), tgl)));
    }

    page.cards.forEach((card) => {
      const target = card.root ? content : content[card.base || page.base] || (content[card.base || page.base] = {});
      view.append(h('div', { class: 'card' },
        h('div', { class: 'card__head' }, h('div', {}, h('h2', {}, icon(card.icon), card.title), card.desc ? h('p', {}, card.desc) : null)),
        h('div', { class: 'card__body' }, h('div', { class: 'grid' }, card.fields.map((f) => field(target, f))))));
    });
  }

  async function saveContent() {
    const btn = $('#saveBtn');
    btn.disabled = true;
    try {
      const out = await api('/content', { method: 'PUT', body: { data: content } });
      content = out.data;
      savedJSON = JSON.stringify(content);
      refreshSavebar();
      $('#sideName').textContent = content.site.name || 'Studio';
      toast('Saved. Your website is updated');
    } catch (err) {
      toast(err.message, true);
    } finally {
      btn.disabled = false;
    }
  }

  /* ================================================================
   * Dashboard
   * ============================================================== */
  async function renderDashboard() {
    const view = $('#view');
    view.innerHTML = '<div class="spinner"></div>';
    let st = { projects: projects.length, inquiries: 0, newInquiries: 0 };
    try { st = (await api('/admin/stats')).data; } catch (e) { /* shown below */ }
    updateBadge(st.newInquiries);
    view.innerHTML = '';

    if (info.passwordSource === 'default') {
      view.append(h('div', { class: 'alert alert--warn' }, icon('fa-triangle-exclamation'),
        h('div', {}, h('b', {}, 'You are using the default password. '), 'Anyone who knows it can change your site. ',
          h('a', { href: '#/security' }, 'Set your own password now'))));
    }
    if (st.newInquiries) {
      view.append(h('div', { class: 'alert alert--info' }, icon('fa-inbox'),
        h('div', {}, `You have ${st.newInquiries} new ${st.newInquiries === 1 ? 'inquiry' : 'inquiries'}. `, h('a', { href: '#/inquiries' }, 'Open inbox'))));
    }

    const metric = (n, label, ic, link) => h(link ? 'a' : 'div', { class: 'metric', href: link || false }, h('div', {}, h('b', {}, n), h('span', {}, label)), icon(ic));
    const visible = ['hero', 'about', 'stats', 'projects', 'services', 'process', 'publications', 'testimonials', 'contact'].filter((k) => content[k] && content[k].enabled !== false).length;
    view.append(h('div', { class: 'metrics' },
      metric(st.projects, 'Projects', 'fa-layer-group', '#/projects'),
      metric(st.newInquiries, 'New inquiries', 'fa-bell', '#/inquiries'),
      metric(st.inquiries, 'All inquiries', 'fa-inbox', '#/inquiries'),
      metric(`${visible}/9`, 'Sections visible', 'fa-eye')));

    const sc = (ic, title, text, link) => h('a', { class: 'shortcut', href: link, style: { textDecoration: 'none' } }, icon(ic), h('div', {}, h('b', {}, title), h('span', {}, text)));
    view.append(h('div', { class: 'card' },
      h('div', { class: 'card__head' }, h('h2', {}, icon('fa-bolt'), 'Quick edits')),
      h('div', { class: 'card__body' }, h('div', { class: 'shortcuts' },
        sc('fa-plus', 'Add a project', 'Photos, details, gallery', '#/projects/new'),
        sc('fa-panorama', 'Hero banner', 'Headline & slideshow', '#/hero'),
        sc('fa-user-tie', 'About text', 'Your studio story', '#/about'),
        sc('fa-briefcase', 'Services', 'What you offer', '#/services'),
        sc('fa-palette', 'Colours & theme', 'Accent colour, dark/light', '#/brand'),
        sc('fa-id-card', 'Contact details', 'Phone, email, socials', '#/profile')))));

    view.append(h('div', { class: 'card' },
      h('div', { class: 'card__head' }, h('h2', {}, icon('fa-circle-info'), 'How it works')),
      h('div', { class: 'card__body' },
        h('p', { style: { margin: '0 0 8px' } }, 'Edit any section from the menu on the left. When you change something, a bar appears at the bottom. Click ', h('b', {}, 'Save & publish'), ' and the live website updates immediately.'),
        h('p', { class: 'muted', style: { margin: 0 } }, 'Projects and inquiries save on their own as soon as you click Save in their editor.'))));
  }

  function updateBadge(n) {
    const link = $('.side__link[data-page="inquiries"]');
    if (!link) return;
    $('.side__badge', link)?.remove();
    if (n) link.append(h('span', { class: 'side__badge' }, n));
  }

  /* ================================================================
   * Projects
   * ============================================================== */
  let pFilter = { q: '', cat: '' };

  async function loadProjects() {
    projects = (await api('/projects?all=1')).data;
  }

  async function renderProjects() {
    const view = $('#view');
    view.innerHTML = '<div class="spinner"></div>';
    try { await loadProjects(); } catch (err) { view.innerHTML = ''; toast(err.message, true); return; }
    view.innerHTML = '';

    const cats = [...new Set(projects.map((p) => p.category).filter(Boolean))].sort();
    const search = h('input', { class: 'input', placeholder: 'Search projects…', value: pFilter.q });
    const catSel = h('select', { class: 'select', style: { width: 'auto' } },
      h('option', { value: '' }, 'All categories'), cats.map((c) => h('option', { value: c, selected: c === pFilter.cat }, c)));
    const listEl = h('div', { class: 'plist' });
    view.append(h('div', { class: 'toolbar' }, h('div', { class: 'search' }, icon('fa-magnifying-glass'), search), catSel), listEl);

    const draw = () => {
      listEl.innerHTML = '';
      const q = pFilter.q.toLowerCase();
      const filtered = projects.filter((p) =>
        (!pFilter.cat || p.category === pFilter.cat) &&
        (!q || [p.title, p.location, p.client, p.category].join(' ').toLowerCase().includes(q)));
      const canSort = !q && !pFilter.cat;
      if (!filtered.length) {
        listEl.append(h('div', { class: 'empty' }, icon('fa-layer-group'), projects.length ? 'No projects match your search.' : 'No projects yet. Click “New project” to add your first one.'));
        return;
      }
      filtered.forEach((p) => {
        const i = projects.indexOf(p);
        listEl.append(h('div', { class: `prow ${p.published === false ? 'is-hidden' : ''}` },
          h('div', { class: 'prow__order' },
            h('button', { title: 'Move up', disabled: !canSort || i === 0, onclick: () => move(i, -1) }, icon('fa-chevron-up')),
            h('button', { title: 'Move down', disabled: !canSort || i === projects.length - 1, onclick: () => move(i, 1) }, icon('fa-chevron-down'))),
          h('div', { class: 'prow__img', style: { backgroundImage: cssUrl(p.image) } }),
          h('div', { class: 'prow__main' },
            h('b', {}, p.title),
            h('div', { class: 'prow__meta' },
              p.category ? h('span', { class: 'tag tag--accent' }, p.category) : null,
              p.year ? h('span', { class: 'tag' }, p.year) : null,
              p.status ? h('span', { class: 'tag' }, p.status) : null,
              p.featured ? h('span', { class: 'tag tag--ok' }, icon('fa-star'), 'Featured') : null,
              p.published === false ? h('span', { class: 'tag tag--warn' }, icon('fa-eye-slash'), 'Hidden') : null,
              h('span', { class: 'tag tag--muted' }, icon('fa-regular fa-images'), 1 + (p.gallery || []).filter((g) => g !== p.image).length))),
          h('div', { class: 'prow__tools' },
            h('button', { class: 'icon-b', title: p.published === false ? 'Show on website' : 'Hide from website', onclick: () => quickUpdate(p, { published: p.published === false }) },
              icon(p.published === false ? 'fa-eye-slash' : 'fa-eye')),
            h('button', { class: 'b b--sm', onclick: () => openProject(p) }, icon('fa-pen'), 'Edit'),
            h('button', { class: 'icon-b icon-b--danger', title: 'Delete', onclick: () => removeProject(p) }, icon('fa-trash-can')))));
      });
    };
    search.addEventListener('input', () => { pFilter.q = search.value; draw(); });
    catSel.addEventListener('change', () => { pFilter.cat = catSel.value; draw(); });

    async function move(i, d) {
      const j = i + d;
      [projects[i], projects[j]] = [projects[j], projects[i]];
      draw();
      try {
        await api('/projects/reorder', { method: 'PUT', body: { ids: projects.map((p) => p._id) } });
      } catch (err) { toast(err.message, true); }
    }
    async function quickUpdate(p, patch) {
      try {
        const out = await api(`/projects/${p._id}`, { method: 'PUT', body: patch });
        Object.assign(p, out.data);
        draw();
        toast(patch.published === false ? 'Hidden from website' : patch.published ? 'Visible on website' : 'Saved');
      } catch (err) { toast(err.message, true); }
    }
    async function removeProject(p) {
      if (!confirm(`Delete “${p.title}” permanently?`)) return;
      try {
        await api(`/projects/${p._id}`, { method: 'DELETE' });
        projects = projects.filter((x) => x !== p);
        draw();
        toast('Project deleted');
      } catch (err) { toast(err.message, true); }
    }
    draw();
    renderProjects.redraw = draw;
  }

  const STATUSES = ['Concept stage', 'Schematic design', 'Design development', 'BIM LOD 400', 'Under construction', 'Completed'];

  function openProject(existing) {
    const isNew = !existing;
    const p = isNew
      ? { title: '', category: '', status: 'Completed', year: String(new Date().getFullYear()), location: '', client: '', area: '', desc: '', details: '', image: '', gallery: [], featured: false, published: true }
      : clone(existing);
    const startJSON = JSON.stringify(p);
    const cats = [...new Set(['Residential', 'Commercial', 'Interior', 'Heritage', 'Landscape', 'Urban', ...projects.map((x) => x.category).filter(Boolean)])];

    const body = $('#drawerBody');
    body.innerHTML = '';
    body.append(
      h('datalist', { id: 'dlCats' }, cats.map((c) => h('option', { value: c }))),
      h('datalist', { id: 'dlStatus' }, STATUSES.map((c) => h('option', { value: c }))));

    const noop = () => {};
    const card = (title, ic, fields) => h('div', { class: 'card' },
      h('div', { class: 'card__head' }, h('h2', {}, icon(ic), title)),
      h('div', { class: 'card__body' }, h('div', { class: 'grid' }, fields.map((f) => field(p, f, noop)))));

    body.append(
      card('Details', 'fa-pen-ruler', [
        { k: 'title', label: 'Project title *', full: true },
        { k: 'category', label: 'Category', datalist: 'dlCats', hint: 'Pick or type a new one. It becomes a filter on the site.' },
        { k: 'status', label: 'Status', datalist: 'dlStatus' },
        { k: 'location', label: 'Location' }, { k: 'year', label: 'Year' },
        { k: 'client', label: 'Client' }, { k: 'area', label: 'Area / size', hint: 'e.g. 4,500 sq ft' },
      ]),
      card('Photos', 'fa-images', [
        { k: 'image', label: 'Cover photo *', type: 'image', hint: 'Shown on the project card.' },
        { k: 'gallery', label: 'Gallery', type: 'gallery', hint: 'Extra photos shown when someone opens the project. Hover a photo to reorder or remove it.' },
      ]),
      card('Description', 'fa-align-left', [
        { k: 'desc', label: 'Short description', type: 'textarea', rows: 3, hint: 'One or two sentences.' },
        { k: 'details', label: 'Full story (optional)', type: 'textarea', rows: 6, hint: 'Concept, materials, challenges. Shown in the project view.' },
      ]),
      card('Visibility', 'fa-eye', [
        { k: 'published', type: 'toggle', on: 'Show on website' },
        { k: 'featured', type: 'toggle', on: 'Featured project', default: false },
      ]));

    const save = h('button', { class: 'b b--primary' }, icon('fa-floppy-disk'), isNew ? 'Create project' : 'Save changes');
    save.addEventListener('click', async () => {
      if (!p.title.trim()) return toast('Please add a project title', true);
      if (!p.image) return toast('Please add a cover photo', true);
      save.disabled = true;
      try {
        if (isNew) await api('/projects', { method: 'POST', body: p });
        else await api(`/projects/${existing._id}`, { method: 'PUT', body: p });
        closeDrawer(true);
        toast(isNew ? 'Project created' : 'Project saved');
        if (location.hash !== '#/projects') location.hash = '#/projects';
        else renderProjects();
      } catch (err) {
        toast(err.message, true);
      } finally {
        save.disabled = false;
      }
    });

    const foot = $('#drawerFoot');
    foot.innerHTML = '';
    foot.append(
      isNew ? h('span') : h('a', { class: 'b b--sm', href: '/#projects', target: '_blank' }, icon('fa-arrow-up-right-from-square'), 'View on site'),
      h('div', { style: { display: 'flex', gap: '8px' } }, h('button', { class: 'b', 'data-drawer-close': '' }, 'Cancel'), save));

    $('#drawerTitle').textContent = isNew ? 'New project' : 'Edit project';
    $('#drawer').hidden = false;
    document.body.style.overflow = 'hidden';
    $('#drawer').dataset.start = startJSON;
    $('#drawer')._current = p;
    setTimeout(() => $('#drawerBody input')?.focus(), 50);
  }

  function closeDrawer(force) {
    const d = $('#drawer');
    if (d.hidden) return;
    if (!force && d._current && JSON.stringify(d._current) !== d.dataset.start && !confirm('Discard your changes to this project?')) return;
    d.hidden = true;
    d._current = null;
    document.body.style.overflow = '';
    if (location.hash === '#/projects/new') history.replaceState(null, '', '#/projects');
  }

  /* ================================================================
   * Inquiries
   * ============================================================== */
  let iFilter = 'all';
  const STATUS_LABEL = { new: 'New', contacted: 'Contacted', scheduled: 'Meeting set', archived: 'Archived' };

  async function renderInquiries() {
    const view = $('#view');
    view.innerHTML = '<div class="spinner"></div>';
    try { inquiries = (await api('/inquiries')).data; } catch (err) { view.innerHTML = ''; toast(err.message, true); return; }
    view.innerHTML = '';
    updateBadge(inquiries.filter((x) => x.status === 'new').length);

    const seg = h('div', { class: 'seg' });
    const listEl = h('div');
    const counts = (s) => (s === 'all' ? inquiries.length : inquiries.filter((x) => x.status === s).length);
    ['all', 'new', 'contacted', 'scheduled', 'archived'].forEach((s) => {
      seg.append(h('button', { type: 'button', class: s === iFilter ? 'is-on' : '', onclick: (e) => {
        iFilter = s;
        $$('button', seg).forEach((b) => b.classList.remove('is-on'));
        e.currentTarget.classList.add('is-on');
        draw();
      } }, `${s === 'all' ? 'All' : STATUS_LABEL[s]} (${counts(s)})`));
    });
    view.append(h('div', { class: 'toolbar' }, seg), listEl);

    function draw() {
      listEl.innerHTML = '';
      const shown = iFilter === 'all' ? inquiries : inquiries.filter((x) => x.status === iFilter);
      if (!shown.length) {
        listEl.append(h('div', { class: 'empty' }, icon('fa-inbox'), inquiries.length ? 'Nothing in this folder.' : 'No inquiries yet. Messages from your contact form appear here.'));
        return;
      }
      shown.forEach((q) => {
        const wa = String(q.phone || '').replace(/[^0-9]/g, '');
        const status = h('select', { class: 'status-select', onclick: (e) => e.stopPropagation() },
          Object.entries(STATUS_LABEL).map(([v, l]) => h('option', { value: v, selected: q.status === v }, l)));
        status.addEventListener('change', async () => {
          try {
            Object.assign(q, (await api(`/inquiries/${q._id}`, { method: 'PUT', body: { status: status.value } })).data);
            card.classList.toggle('is-new', q.status === 'new');
            updateBadge(inquiries.filter((x) => x.status === 'new').length);
            toast(`Marked as ${STATUS_LABEL[q.status].toLowerCase()}`);
          } catch (err) { toast(err.message, true); }
        });
        const notes = h('textarea', { class: 'textarea', rows: 2, placeholder: 'Private notes (only you can see these)…' });
        notes.value = q.notes || '';
        notes.addEventListener('change', async () => {
          try { await api(`/inquiries/${q._id}`, { method: 'PUT', body: { notes: notes.value } }); q.notes = notes.value; toast('Note saved'); } catch (err) { toast(err.message, true); }
        });
        const subject = encodeURIComponent(`Re: your ${q.typology || 'project'} inquiry`);
        const card = h('div', { class: `inq ${q.status === 'new' ? 'is-new' : ''}` },
          h('div', { class: 'inq__head', onclick: () => card.classList.toggle('is-open') },
            h('div', { class: 'inq__avatar' }, (q.name || '?').trim().charAt(0).toUpperCase()),
            h('div', { class: 'inq__who' }, h('b', {}, q.name), h('span', {}, [q.typology, q.email].filter(Boolean).join(' · '))),
            h('div', { class: 'inq__side' }, h('span', { class: 'inq__date' }, fmtDate(q.createdAt)), status)),
          h('div', { class: 'inq__body' },
            h('p', { class: 'inq__msg' }, q.message),
            notes,
            h('div', { class: 'inq__actions' },
              h('a', { class: 'b b--sm b--primary', href: `mailto:${q.email}?subject=${subject}` }, icon('fa-reply'), 'Reply by email'),
              wa ? h('a', { class: 'b b--sm', href: `https://wa.me/${wa}`, target: '_blank', rel: 'noopener' }, icon('fa-brands fa-whatsapp'), 'WhatsApp') : null,
              q.phone ? h('a', { class: 'b b--sm', href: `tel:${String(q.phone).replace(/[^+0-9]/g, '')}` }, icon('fa-phone'), q.phone) : null,
              h('span', { style: { flex: 1 } }),
              h('button', { class: 'b b--sm b--danger', onclick: async () => {
                if (!confirm(`Delete the inquiry from ${q.name}?`)) return;
                try {
                  await api(`/inquiries/${q._id}`, { method: 'DELETE' });
                  inquiries = inquiries.filter((x) => x !== q);
                  card.remove();
                  updateBadge(inquiries.filter((x) => x.status === 'new').length);
                  toast('Inquiry deleted');
                } catch (err) { toast(err.message, true); }
              } }, icon('fa-trash-can'), 'Delete'))));
        listEl.append(card);
      });
    }
    draw();
  }

  /* ================================================================
   * Security
   * ============================================================== */
  function renderSecurity() {
    const view = $('#view');
    view.innerHTML = '';
    const note = {
      default: ['alert--warn', 'fa-triangle-exclamation', 'You are still using the default password. Please change it.'],
      env: ['alert--info', 'fa-circle-info', 'Your password currently comes from the ADMIN_PASSWORD setting on your host. Changing it here will override that.'],
      panel: ['alert--ok', 'fa-shield-halved', 'Your password was set from this panel.'],
    }[info.passwordSource] || null;
    if (note) view.append(h('div', { class: `alert ${note[0]}` }, icon(note[1]), h('div', {}, note[2])));

    const cur = h('input', { class: 'input', type: 'password', autocomplete: 'current-password' });
    const nw = h('input', { class: 'input', type: 'password', autocomplete: 'new-password', minlength: 8 });
    const nw2 = h('input', { class: 'input', type: 'password', autocomplete: 'new-password' });
    const btn = h('button', { class: 'b b--primary', type: 'submit' }, icon('fa-key'), 'Change password');
    const form = h('form', { class: 'card' },
      h('div', { class: 'card__head' }, h('div', {}, h('h2', {}, icon('fa-key'), 'Change password'), h('p', {}, 'Other signed-in devices will be signed out.'))),
      h('div', { class: 'card__body' },
        h('div', { class: 'grid' },
          h('div', { class: 'f f--full' }, h('label', { class: 'lbl' }, 'Current password'), cur),
          h('div', { class: 'f' }, h('label', { class: 'lbl' }, 'New password'), nw, h('p', { class: 'hint' }, 'At least 8 characters.')),
          h('div', { class: 'f' }, h('label', { class: 'lbl' }, 'Repeat new password'), nw2)),
        h('div', { style: { marginTop: '20px' } }, btn)));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (nw.value.length < 8) return toast('New password must be at least 8 characters', true);
      if (nw.value !== nw2.value) return toast('The new passwords do not match', true);
      btn.disabled = true;
      try {
        const out = await api('/admin/password', { method: 'POST', body: { currentPassword: cur.value, newPassword: nw.value } });
        token = out.token;
        localStorage.setItem(TOKEN_KEY, token);
        info.passwordSource = 'panel';
        form.reset();
        toast('Password changed');
        renderSecurity();
      } catch (err) {
        toast(err.message, true);
      } finally {
        btn.disabled = false;
      }
    });
    view.append(form);

    view.append(h('div', { class: 'card' },
      h('div', { class: 'card__head' }, h('h2', {}, icon('fa-cloud'), 'Image storage')),
      h('div', { class: 'card__body' },
        info.uploads === 'blob'
          ? h('p', { style: { margin: 0 } }, 'Uploaded images are stored in Vercel Blob storage.')
          : h('p', { style: { margin: 0 } }, 'Uploaded images are stored in your MongoDB database. This works everywhere. For faster image loading you can connect ',
            h('b', {}, 'Vercel Blob'), ' (Vercel → Storage → Create → Blob. New uploads will then go there automatically.'))));
  }

  /* ================================================================
   * Navigation / routing
   * ============================================================== */
  const NAV = [
    { id: 'dashboard', label: 'Dashboard', icon: 'fa-gauge-high' },
    { group: 'Manage' },
    { id: 'inquiries', label: 'Inquiries', icon: 'fa-inbox' },
    { id: 'projects', label: 'Projects', icon: 'fa-layer-group' },
    { group: 'Website sections' },
    { id: 'hero', label: 'Hero banner', icon: 'fa-panorama' },
    { id: 'stats', label: 'Numbers strip', icon: 'fa-chart-simple' },
    { id: 'about', label: 'About / Studio', icon: 'fa-user-tie' },
    { id: 'projectsSection', label: 'Project categories', icon: 'fa-shapes' },
    { id: 'services', label: 'Services', icon: 'fa-briefcase' },
    { id: 'process', label: 'Process', icon: 'fa-route' },
    { id: 'publications', label: 'Publications', icon: 'fa-book' },
    { id: 'testimonials', label: 'Testimonials', icon: 'fa-quote-left' },
    { id: 'contact', label: 'Contact', icon: 'fa-envelope' },
    { group: 'Settings' },
    { id: 'brand', label: 'Brand, colours & SEO', icon: 'fa-palette' },
    { id: 'profile', label: 'Profile & socials', icon: 'fa-id-card' },
    { id: 'footer', label: 'Footer', icon: 'fa-grip-lines' },
    { id: 'security', label: 'Password & storage', icon: 'fa-shield-halved' },
  ];

  function buildNav() {
    const nav = $('#sideNav');
    nav.innerHTML = '';
    NAV.forEach((n) => {
      if (n.group) return nav.append(h('div', { class: 'side__group' }, n.group));
      const showDot = n.id === 'security' && info.passwordSource === 'default';
      nav.append(h('a', { class: 'side__link', href: `#/${n.id}`, 'data-page': n.id }, icon(n.icon), n.label, showDot ? h('span', { class: 'side__dot', title: 'Needs attention' }) : null));
    });
  }

  function route() {
    const [page, sub] = location.hash.replace(/^#\/?/, '').split('/');
    const id = page || 'dashboard';
    const nav = NAV.find((n) => n.id === id) || NAV[0];
    $$('.side__link').forEach((a) => a.classList.toggle('is-active', a.dataset.page === nav.id));
    $('#app').classList.remove('is-menu');

    const cp = CONTENT_PAGES[nav.id];
    $('#pageTitle').textContent = cp ? cp.title : nav.label;
    $('#pageSub').textContent = cp ? cp.sub : {
      dashboard: `Welcome back${content && content.profile && content.profile.name ? `, ${content.profile.name}` : ''}.`,
      projects: 'Add, edit, reorder or hide your projects. Changes go live when you save.',
      inquiries: 'Messages sent from the contact form on your website.',
      security: 'Keep your panel safe.',
    }[nav.id] || '';

    const actions = $('#topActions');
    actions.innerHTML = '';
    const anchor = { hero: '#hero', about: '#about', stats: '', projectsSection: '#projects', services: '#services', process: '#process', publications: '#publications', testimonials: '#testimonials', contact: '#contact' }[nav.id];
    if (cp) actions.append(h('a', { class: 'b', href: `/${anchor || ''}`, target: '_blank' }, icon('fa-arrow-up-right-from-square'), 'View on site'));
    if (nav.id === 'projects') actions.append(h('a', { class: 'b b--primary', href: '#/projects/new' }, icon('fa-plus'), 'New project'));

    window.scrollTo(0, 0);
    if (cp) return renderContentPage(nav.id);
    if (nav.id === 'projects') {
      renderProjects().then(() => {
        if (sub === 'new') openProject(null);
      });
      return;
    }
    if (nav.id === 'inquiries') return renderInquiries();
    if (nav.id === 'security') return renderSecurity();
    return renderDashboard();
  }

  /* ================================================================
   * Auth & start-up
   * ============================================================== */
  function showLogin(msg) {
    $('#app').hidden = true;
    $('#savebar').hidden = true;
    $('#login').hidden = false;
    $('#loginErr').textContent = msg || '';
    setTimeout(() => $('#loginPass').focus(), 30);
  }

  function signOut(msg) {
    token = '';
    localStorage.removeItem(TOKEN_KEY);
    showLogin(msg);
  }

  async function start() {
    try {
      info = await api('/admin/verify');
    } catch (err) {
      return showLogin();
    }
    try {
      const c = await api('/content');
      content = c.data;
      savedJSON = JSON.stringify(content);
    } catch (err) {
      toast(`Could not load content: ${err.message}`, true);
      return;
    }
    if (content.site && /^#[0-9a-f]{3,8}$/i.test(content.site.accent || '')) document.documentElement.style.setProperty('--accent', content.site.accent);
    $('#sideName').textContent = (content.site && content.site.name) || 'Studio';
    $('#login').hidden = true;
    $('#app').hidden = false;
    buildNav();
    route();
    api('/admin/stats').then((s) => updateBadge(s.data.newInquiries)).catch(() => {});
  }

  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('#loginBtn');
    btn.disabled = true;
    $('#loginErr').textContent = '';
    try {
      const out = await api('/admin/login', { method: 'POST', body: { password: $('#loginPass').value } });
      token = out.token;
      localStorage.setItem(TOKEN_KEY, token);
      $('#loginPass').value = '';
      await start();
    } catch (err) {
      $('#loginErr').textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  });

  $$('[data-eye]').forEach((b) => b.addEventListener('click', () => {
    const input = document.getElementById(b.dataset.eye);
    input.type = input.type === 'password' ? 'text' : 'password';
    b.firstChild.className = input.type === 'password' ? 'fa-regular fa-eye' : 'fa-regular fa-eye-slash';
  }));

  $('#logoutBtn').addEventListener('click', () => {
    if (isDirty() && !confirm('You have unsaved changes. Sign out anyway?')) return;
    content = null;
    signOut();
  });
  $('#menuBtn').addEventListener('click', () => $('#app').classList.toggle('is-menu'));
  $('#saveBtn').addEventListener('click', saveContent);
  $('#discardBtn').addEventListener('click', () => {
    if (!confirm('Discard all unsaved changes?')) return;
    content = JSON.parse(savedJSON);
    refreshSavebar();
    route();
  });
  $('#drawer').addEventListener('click', (e) => { if (e.target.closest('[data-drawer-close]')) closeDrawer(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('#drawer').hidden) closeDrawer();
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && isDirty()) { e.preventDefault(); saveContent(); }
  });
  window.addEventListener('hashchange', () => { if (!$('#app').hidden) route(); });
  window.addEventListener('beforeunload', (e) => { if (isDirty()) { e.preventDefault(); e.returnValue = ''; } });
  window.addEventListener('scroll', () => $('.top')?.classList.toggle('is-stuck', window.scrollY > 4), { passive: true });

  start();
})();
