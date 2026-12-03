# Mehrora design system: jet, gold and the arch

Reference for whoever extends the site. Follow it and new pages will match the rest.

## The idea

Jewellery is shown the way it sits in a velvet display: **in an arch niche**, lit from above, on black. The brand line is "Elegance beyond time" and the founder's line is "I feel naked without jewellery". So the site is dark where it wants to feel precious (hero, 3D shop, footer) and ivory where people need to read and choose (shop, product, checkout).

- **One orchestrated moment:** the hero arch opens onto the real 3D shop on load. Everything else is quiet.
- **Gold is the accent and the metal itself.** Gem colours (Scarlet, Veridia green, Azure, Pearl, Clear crystal) appear only inside niches, as the pieces and their light pools.
- **The arch is the shape language.** Product frames, category tiles, the hero, the 404, the mobile "Go to shop" button.

What we avoided: cream paper with terracotta, all-caps tracked labels on everything, identical rounded cards with the same shadow, gradient washes. Buttons and chips are pills; niches are arches; panels are softly rounded; nothing is decorated for its own sake.

## Tokens (`src/app/globals.css`, `@theme inline`)

| Token | Value | Use |
|---|---|---|
| `night` | `#16120f` | jet: dark sections, primary button, text on light |
| `night-2`, `night-3` | `#1f1a16`, `#2c251f` | raised surfaces on dark |
| `pearl` | `#fbfaf7` | page background |
| `veil` | `#f2eee7` | quiet panels, chips |
| `mist` | `#e2dbcf` | borders and dividers on light |
| `moon` | `#d8cfbf` | secondary text on dark, disabled fills |
| `dusk` | `#6b6256` | muted text on light |
| `gold` | `#c9a14a` | the accent: main call to action, active states |
| `gold-deep` | `#86601c` | gold text on light (passes contrast) |
| `gold-hi` | `#efd994` | gold on dark, highlights |
| `ruby` | `#a3152f` | errors, "only 2 left", sale cues |

Inside `.on-dark`, use `text-fg`, `text-muted`, `border-line`, `bg-surface`, `bg-surface-2` so a block works on light and dark.

### Type
- **Display:** Italiana (`font-display`), hairline and high contrast. Use at 24px and up, never for numbers you must read quickly (prices in the admin use Manrope).
- **Text and UI:** Manrope (`font-sans`, variable 200 to 800). Body is 16px, paragraphs up to about 62 characters.
- Classes: `display-xl` (hero), `display-l`, `display-m`, `h3`, `lead`, `small`, `micro`, `tnum` (tabular figures for prices), `prose-m`.
- Sentence case everywhere. Fonts are self-hosted in `public/fonts`.

### Shape
- Niche (arch): `niche`, `niche-lg`, with `velvet` for the dark pad and `arch-ring` for the gold outline. Product frame: `<div className="niche relative aspect-[4/5]">…</div>`.
- Buttons and chips are pills: `btn` plus `btn-gold` (main), default solid (night), `btn-light`, `btn-tonal`, `btn-tonal-dark`, sizes `btn-sm`, `btn-lg`, `btn-block`. `chip` for filters, `badge` and `hang` (hang-tag) for labels.
- Inputs use `field`, `field-label`, `field-error`. Panels: rounded 16px with a `mist` border.
- `cut` and `cut-2` (chamfered corners) remain for a few small details in the walk-in HUD.

### Layout
- `container-x` for width, `section-y` for vertical rhythm. Text is left-aligned; centre only for deliberate moments.
- Dark first block on a page: give the section `under-header on-dark bg-night` and add `<HeaderTone tone="dark" />` so the header turns light.
- Phones: a bottom tab bar (Home, Shop, a raised gold arch **Go to shop**, Saved, Bag). On product pages the bar becomes a sticky "Add to bag" bar once the main button scrolls away (`buyBar` in the UI store).

## Building blocks (use, do not fork)

| Import | What |
|---|---|
| `@/components/ui/Button` | `<Button variant="solid\|gold\|light\|tonal\|tonal-dark" size="sm\|md\|lg" block href?>` |
| `@/components/ui/Icon` | the icon set (`IconArch` is the brand mark) |
| `@/components/ui/Field` | `TextField, TextArea, SelectField, CheckField, ChoiceGroup` with labels, hints and errors |
| `@/components/ui/Accordion`, `Drawer` | Radix based, focus-trapped |
| `@/components/product/ProductCard`, `ProductRail` | product tile and horizontal rail |
| `@/lib/format` | `formatPrice`, dates |
| `@/lib/order` | `priceCart`, `deliveryWindow`, WhatsApp links. The server uses the same pricing code, so the total never differs |

## Rules

1. **Policies and prices live in the database** (Admin, Settings), read with `useSettings()` on the client and `readSettings()` on the server. Do not hard-code a delivery fee or a discount in a component.
2. **The catalogue is read with `useCatalog()`** (read only). Writes go through `src/store/admin.ts`, which sends operations to `/api/admin/ops`. Never import `data/ops.ts` into a shopper page: it pulls in the seed data.
3. **No made-up proof.** No invented reviews, "sold in the last hour" counters or fake scarcity. Stock numbers are real.
4. Motion answers a tap or opens something; it is never decoration. `prefers-reduced-motion` is respected.
5. Touch targets are at least 44px. Every control has a visible keyboard focus.
6. The 3D shop (`src/components/walk`) reads the same catalogue and layout as the 2D shop: change data in the admin, not in the scene code. Colours of the lobby and hall are in `world.ts` and `textures.ts`; the room themes (gem colours) are in `src/data/meta.ts`.
