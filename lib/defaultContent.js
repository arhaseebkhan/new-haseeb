/**
 * Starting content for the site. It is copied into MongoDB the first time
 * the site runs; after that everything is edited from the admin panel.
 * New fields added here later are merged into the stored content
 * automatically, so the panel always shows every field.
 */
module.exports = {
  site: {
    name: 'Ar. Haseeb Ullah',
    tagline: 'Architecture & BIM Practice',
    logoImage: '',
    favicon: '',
    seoTitle: 'Ar. Haseeb Ullah | Architecture, BIM & Visualization',
    seoDescription:
      'Architectural practice of Ar. Haseeb Ullah in Peshawar. Sustainable residences, commercial buildings, interiors, Revit BIM coordination and 3D visualization.',
    ogImage: '',
    accent: '#c9a46a',
    theme: 'dark',
    copyright: '© {year} Ar. Haseeb Ullah. All rights reserved.',
  },

  nav: {
    ctaLabel: 'Start a project',
    ctaLink: '#contact',
  },

  profile: {
    name: 'Ar. Haseeb Ullah',
    role: 'Lead Architect & BIM Specialist',
    photo: '/assets/img/438348077_467159666264180_1363624297685461631_n.jpg',
    email: 'haseebkhankpk1@gmail.com',
    phone: '+92 313 0961515',
    whatsapp: '923130961515',
    location: 'Peshawar, Khyber Pakhtunkhwa, Pakistan',
  },

  socials: [
    { label: 'WhatsApp', icon: 'fa-brands fa-whatsapp', url: 'https://wa.me/923130961515' },
    { label: 'LinkedIn', icon: 'fa-brands fa-linkedin-in', url: 'https://linkedin.com' },
    { label: 'Instagram', icon: 'fa-brands fa-instagram', url: 'https://instagram.com' },
  ],

  hero: {
    enabled: true,
    eyebrow: 'Architecture · BIM · Visualization',
    title: 'Designing contextual,',
    accent: 'high-performance spaces.',
    text:
      'Bridging architectural creativity with rigorous LOD 400 BIM execution: sustainable residences, commercial envelopes and refined interiors from Peshawar to anywhere.',
    primaryLabel: 'View the work',
    primaryLink: '#projects',
    secondaryLabel: 'About the studio',
    secondaryLink: '#about',
    interval: 7,
    slides: [
      {
        image: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=2000&q=85',
        title: 'Biophilic Hillside Villa',
        meta: 'Residential · Under construction',
      },
      {
        image: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=2000&q=85',
        title: 'Apex Horizon Tech Hub',
        meta: 'Commercial tower · Design development',
      },
      {
        image: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=2000&q=85',
        title: 'Minimalist Loft Atelier',
        meta: 'Interior architecture · Completed',
      },
    ],
  },

  stats: {
    enabled: true,
    items: [
      { value: '50+', label: 'Projects delivered' },
      { value: 'LOD 400', label: 'BIM precision' },
      { value: '100%', label: 'Climate-responsive design' },
      { value: '3+', label: 'Published guides' },
    ],
  },

  about: {
    enabled: true,
    navLabel: 'Studio',
    eyebrow: 'Studio ethos',
    heading: 'Form follows context.',
    accent: 'Precision follows code.',
    body:
      'Led by Ar. Haseeb Ullah, the studio works where progressive form-making meets digital construction technology. Good design should never be separated from high-fidelity technical performance.\n\nThrough Building Information Modeling, solar envelope simulation and custom parametric detailing, we remove the guesswork between the studio desk and the construction site.',
    image: 'https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=1400&q=85',
    badgeTitle: 'Full BIM lifecycle',
    badgeText: 'From schematic concept to coordination and handover sets.',
    highlights: [
      { label: 'Core expertise', value: 'Architecture & Revit BIM' },
      { label: 'Based in', value: 'Peshawar, KP · Remote worldwide' },
    ],
  },

  projects: {
    enabled: true,
    navLabel: 'Work',
    eyebrow: 'Selected work',
    heading: 'Projects & typologies',
    text: 'Choose a category to see its projects.',
    allLabel: 'All categories',
    otherLabel: 'Other',
    categories: [],
  },

  services: {
    enabled: true,
    navLabel: 'Services',
    eyebrow: 'What we do',
    heading: 'End-to-end architectural services',
    text: 'One studio from the first sketch to construction-ready, clash-free drawings.',
    items: [
      {
        icon: 'fa-solid fa-compass-drafting',
        title: 'Architectural design & planning',
        text: 'Concept sketches to full construction documentation, municipal approvals and 3D massing.',
      },
      {
        icon: 'fa-solid fa-cube',
        title: 'BIM & computational modeling',
        text: 'Parametric Revit models at LOD 200–400, clash detection, quantities and BIM execution plans.',
      },
      {
        icon: 'fa-solid fa-vr-cardboard',
        title: '3D visualization',
        text: 'Photorealistic exterior and interior renders, 4K walkthroughs and VR client presentations.',
      },
      {
        icon: 'fa-solid fa-couch',
        title: 'Interior architecture',
        text: 'Material palettes, custom joinery, ergonomic layouts and architectural lighting plans.',
      },
      {
        icon: 'fa-solid fa-leaf',
        title: 'Sustainability & climate analysis',
        text: 'Sun-path and wind studies, daylight strategies and envelope energy optimization.',
      },
      {
        icon: 'fa-solid fa-helmet-safety',
        title: 'Site supervision',
        text: 'Quality control on site, contractor coordination and compliance checks through handover.',
      },
    ],
  },

  process: {
    enabled: true,
    navLabel: 'Process',
    eyebrow: 'Methodology',
    heading: 'From first sketch to handover',
    text: 'A clear four-phase workflow, so you always know what comes next.',
    items: [
      { title: 'Discovery & brief', text: 'Site and topographic analysis, sun-path studies, regulations and your aspirations.' },
      { title: 'Concept & schematic design', text: 'Massing options, spatial zoning and first 3D views to set the architectural language.' },
      { title: 'BIM & technical drawings', text: 'Coordinated architectural, structural and MEP sets, clash-free in Autodesk Revit.' },
      { title: 'Construction & delivery', text: 'Site supervision, material inspections and close oversight of execution.' },
    ],
  },

  publications: {
    enabled: true,
    navLabel: 'Publications',
    eyebrow: 'Knowledge base',
    heading: 'E-books & publications',
    text: 'Technical guides, research papers and Revit BIM manuals by Ar. Haseeb Ullah.',
    items: [
      {
        title: 'BIM for Architects: Parametric Precision & Workflows',
        tag: 'E-book',
        year: '2026',
        text: 'A hands-on handbook on parametric Revit modeling, LOD 300/400 standards and BIM automation.',
        cover: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80',
        link: '#contact',
        linkLabel: 'Request a copy',
      },
      {
        title: 'Topographic Integration in Mountainous Architecture',
        tag: 'Research paper',
        year: '2025',
        text: 'Structural stabilization, stone masonry detailing and slope water-runoff strategies.',
        cover: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=800&q=80',
        link: '#contact',
        linkLabel: 'Request a copy',
      },
      {
        title: 'Commercial Facade Engineering & Thermal Dynamics',
        tag: 'Monograph',
        year: '2024',
        text: 'Double-skin curtain walls, acoustic damping and wind-load mechanics explained.',
        cover: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=800&q=80',
        link: '#contact',
        linkLabel: 'Request a copy',
      },
    ],
  },

  testimonials: {
    enabled: true,
    navLabel: 'Clients',
    eyebrow: 'Client words',
    heading: 'What clients say',
    text: '',
    items: [],
  },

  contact: {
    enabled: true,
    navLabel: 'Contact',
    eyebrow: 'Start a collaboration',
    heading: "Let's put your project",
    accent: 'on the boards.',
    text:
      'Full architectural planning for a residence, BIM coordination for a commercial build, or an interior consultation. Tell us about it.',
    formTitle: 'Book an initial consultation',
    buttonLabel: 'Send inquiry',
    successMessage: 'Thank you! Your inquiry has been received. We will get back to you shortly.',
    typologies: [
      'Residential architecture',
      'Commercial building',
      'Interior architecture',
      'BIM modeling & coordination',
      'Heritage conservation',
      'Other',
    ],
  },

  footer: {
    text: 'Committed to architectural excellence, environmental resonance and digital construction technology.',
  },
};
