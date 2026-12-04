# Ar. Haseeb Ullah — Portfolio website

Express + MongoDB site with a full admin panel. Every word, image, colour, section,
project and inquiry is managed from **/admin** — no code changes needed.

## Pages
- `/` — public website (content loaded from the database)
- `/admin` — admin panel (sign in with your password)

## What can be edited in the admin panel
- Hero banner (headline, buttons, background slideshow)
- Numbers strip, About/Studio, Services, Process, Publications, Testimonials, Contact
- Show or hide any section
- Projects: add, edit, reorder, hide, feature, cover photo + gallery
- Inquiries from the contact form: status, private notes, reply by email/WhatsApp
- Brand: name, logo, favicon, dark/light theme, accent colour, SEO title/description, share image
- Profile, phone, WhatsApp, email, location, social links, footer
- Admin password

## Run locally
```bash
npm install
cp .env.example .env   # add your MONGODB_URI, or set USE_DUMMY_DB=true
npm run dev
```
Open http://localhost:3000 and http://localhost:3000/admin

## Deploy on Vercel
`vercel.json` is already set up. In the Vercel project add these environment variables:

| Name | Value |
|---|---|
| `MONGODB_URI` | Added automatically by the MongoDB Atlas integration |
| `ADMIN_PASSWORD` | Your first admin password |
| `ADMIN_SECRET` | Optional — any long random text |

Image uploads are stored in MongoDB by default. To store them in Vercel Blob instead,
create a Blob store under **Storage** and connect it to the project
(`BLOB_READ_WRITE_TOKEN` is then added automatically).

On first start the database is filled with the starter content and projects.
