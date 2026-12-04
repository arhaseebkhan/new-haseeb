const Project = require('../models/Project');
const { getContent } = require('./content');

const starterProjects = [
  {
    title: 'The Stone Cantilever Residence',
    category: 'Residential',
    client: 'Private Estate',
    location: 'Northern Mountain Terraces',
    year: '2025',
    status: 'Under construction',
    featured: true,
    desc: 'A multi-level hillside home designed for a near-zero carbon footprint, with cascading terrace gardens and passive solar heating.',
    image: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1600&q=85',
    gallery: [
      'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=85',
    ],
    order: 1,
  },
  {
    title: 'Vanguard Corporate Tower',
    category: 'Commercial',
    client: 'Apex Development',
    location: 'Central Business District',
    year: '2024',
    status: 'BIM LOD 400',
    featured: true,
    desc: '14-floor high-performance office building with parametric louver shading, green sky courts and full MEP coordination.',
    image: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1600&q=85',
    gallery: ['https://images.unsplash.com/photo-1554469384-e58fac16e23a?auto=format&fit=crop&w=1600&q=85'],
    order: 2,
  },
  {
    title: 'Serenade Penthouse Interior',
    category: 'Interior',
    client: 'Private Client',
    location: 'Riverside Marina',
    year: '2024',
    status: 'Completed',
    desc: 'A luxury interior pairing travertine finishes, recessed linear lighting and handcrafted fluted woodwork.',
    image: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1600&q=85',
    order: 3,
  },
  {
    title: 'Colonial Arcade Heritage Revival',
    category: 'Heritage',
    client: 'Urban Conservation Trust',
    location: 'Historic Walled Quarter',
    year: '2023',
    status: 'Completed',
    desc: 'Adaptive reuse of 19th-century masonry arches, discreetly inserting HVAC and steel structural ties.',
    image: 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1600&q=85',
    order: 4,
  },
  {
    title: 'Courtyard Villa',
    category: 'Residential',
    client: 'Private Residence',
    location: 'Orchard Enclave',
    year: '2023',
    status: 'Completed',
    desc: 'Traditional wind-catchers and a central courtyard fountain, reinterpreted with a clean modernist language.',
    image: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1600&q=85',
    order: 5,
  },
  {
    title: 'Aura Creative Studios',
    category: 'Commercial',
    client: 'Aura Media',
    location: 'Design District',
    year: '2022',
    status: 'Completed',
    desc: 'Warehouse conversion with raw concrete floors, exposed steel bow trusses and acoustic glass meeting pods.',
    image: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1600&q=85',
    order: 6,
  },
];

let seeded = false;

/** Runs once per server instance: creates starter content if the database is empty. */
async function ensureSeed() {
  if (seeded) return;
  seeded = true;
  try {
    await getContent();
    if ((await Project.estimatedDocumentCount()) === 0) {
      await Project.insertMany(starterProjects);
      console.log('[Seed] Added starter projects');
    }
  } catch (err) {
    seeded = false;
    console.error('[Seed] Failed:', err.message);
  }
}

module.exports = { ensureSeed };
