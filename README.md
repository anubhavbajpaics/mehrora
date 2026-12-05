# Mehrora

A full rebuild of [mehrora.com](https://mehrora.com/): a jewellery shop you can **walk through** in 3D, a fast classic shop to browse, real checkout and tracking, and an **admin** where the owner runs everything. It is made for Vercel: hosting on Vercel, the database on Neon Postgres, photos on Vercel Blob.

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · three.js · Neon Postgres · Vercel Blob. No image or model files for the 3D shop: it is built in code.

## What is in it

**For shoppers**
- `/` Home: jet-black hero with an arch that opens onto the shop, shop by gender, category, colour, popular and new pieces, a 20% welcome code for the newsletter.
- `/walk` **Go to shop**: the walk-in 3D shop, built as a small arcade: a vaulted hall with columns, arched doorways, domed rooms and chandeliers. Tap the floor to walk, drag to look around (it never walks by accident), or tap a room name on the bar at the bottom to be walked straight in. Tap a piece to see it up close with finishes, price and stock, add to bag from the shelf, ask Meera the shopkeeper for help. Rooms, shelves, posters and mirrors all come from the admin. The architecture lives in `src/components/walk/arch.ts` (arches, vault, dome geometry) and `world.ts`.
- `/shop`, `/shop/[category]`: browse with filters (room, type, stone, finish, style, occasion, price, who it is for), sort, search.
- `/product/[slug]`: gallery, finishes and stones, size guide, delivery date by pincode, "see it on the shelf".
- Bag drawer, `/cart`, `/checkout` (cash on delivery, or UPI and card by WhatsApp link), order success, `/track` (order number plus phone), `/wishlist`, `/contact`.
- Free shipping and discount progress bars, a welcome code for newsletter members, a gift option with a note.

**For the owner, at `/admin`**
- **Overview**: orders and sales for 30 days, a 14-day chart, best sellers, low stock, a "before you go live" checklist.
- **Pieces**: add, edit, delete, duplicate; finishes, stones, price and MRP, who it is for, photos (upload) and extra gallery photos.
- **Stock**: change counts in one tap; sold-out pieces stay on the shelf but cannot be bought.
- **Rooms and shelves** and **Posters and mirrors**: lay out the 3D shop. Every poster links to a category, a piece or a collection.
- **Orders**: status (new, packed, shipped, delivered, cancelled; cancelling puts the stock back), call and WhatsApp buttons with ready-written messages, print a parcel slip, download as a spreadsheet.
- **Customers**: newsletter sign-ups, copy or download them.
- **Settings**: announcement bar, delivery fee and free-shipping rule, discounts, welcome code, cash-on-delivery limit, return days, contact details, WhatsApp number. These save to the database and apply within a minute. No developer needed.
- **Import and backup**: bring in every piece from mehrora.com (WooCommerce), copy their photos to your own storage, download or restore a backup, remove the sample pieces.

## Run it on your computer

```bash
npm install
npm run dev            # http://localhost:3000
```

With no environment variables it uses a built-in local test database (saved in `.data/`, ignored by git) and the admin password `mehrora`. Open `/admin`.

```bash
npm run typecheck      # types
npm test               # database, ordering, coupon, import and outage tests
npm run build && npm start
```

Needs Node 20.9 or newer.

## Put it on Vercel (about 10 minutes)

1. Push this folder to GitHub, GitLab or Bitbucket.
2. On vercel.com choose **Add New, Project** and import it. Leave the defaults (Next.js is detected).
3. **Database.** In the project open **Storage, Create Database, Neon (Postgres)** and connect it. This adds `DATABASE_URL` for you. Tables are created and filled with the sample shop on first use. Pick the region closest to your shoppers (Singapore for India) and set the project's Function Region to match under Settings, Functions.
4. **Photos.** In **Storage, Create, Blob** make a store and connect it. This adds `BLOB_READ_WRITE_TOKEN`.
5. **Settings, Environment Variables:** add `ADMIN_PASSWORD` (a long one; without it nobody can sign in to `/admin`). Optionally add `NEXT_PUBLIC_SITE_URL` with your final address, and `AUTH_SECRET` (any long random text).
6. **Deploy** (or redeploy after adding the variables). Open `/admin`, sign in, and follow the checklist on the Overview tab.
7. **Bring the real shop over:** Admin, Import and backup, "Import the pieces" (it reads the public product list of mehrora.com), then "Copy photos to my storage". Remove the sample pieces when asked.
8. Add the domain under Settings, Domains.

See `.env.example` for every variable. You can check what is connected at `/api/health`.

### How the data flows

- Pages are pre-rendered and refresh every minute (and straight away when the owner saves in the admin). The database is read through one cached call, so the shop stays fast and cheap.
- The admin writes through authenticated API routes (`/api/admin/*`, HttpOnly signed cookie, same-origin check, sign-in throttle). Pieces, rooms, shelves and posters are changed with small operations that run on the shop and the server with the same code (`src/data/ops.ts`).
- If the database cannot be reached for a moment, visitors keep seeing the last good page and the shop tries again on the next visit. It never swaps in the sample pieces, and checkout waits instead of failing.
- Orders are placed atomically in the database: stock is checked and taken in one step, so two shoppers cannot buy the last piece. Prices, shipping and discounts are worked out on the server, not trusted from the browser.
- Order tracking needs the order number and the phone number, and shows no street address.

## Things to confirm with the client

Everything below is a sensible placeholder or copied from the current site. Change them in **Admin, Settings** (no code), or tell the developer:

- Delivery fee ₹79, free delivery from 2 pieces, 10% off from ₹999, welcome code `WELCOME20` for 20%, cash on delivery up to ₹5,000, 7-day returns, delivery in 4 to 7 days.
- Contact details (email, phone, address, hours) and the WhatsApp number.
- Online payment is a **payment link sent on WhatsApp** (UPI or card). If you want a gateway at checkout (Razorpay, Cashfree), add it in `src/server/store.ts` `placeOrder` and the checkout page.
- The sample catalogue (173 pieces, drawn in code) is only for the demo. Import the real pieces, then remove the samples.
- Star ratings and reviews are hidden until the client turns them on and has real reviews. No reviews are made up.
- Finish names say "plating" and "base metal". Keep wording that matches what the pieces are made of.

## Project map

```
src/app            routes, API routes (src/app/api), global styles (globals.css)
src/components     home, shop, product, cart, checkout, track, layout, walk (3D), admin
src/data           types, taxonomy (meta.ts), sample seed, ops reducer, settings
src/server         database (Neon / local PGlite), orders, auth, WooCommerce import
src/store          client state: catalogue (read only), admin (writes), bag, wishlist
tests              server and import tests (npm test)
```

The design rules are in `DESIGN.md`.
