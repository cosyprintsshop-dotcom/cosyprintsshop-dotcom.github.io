# Cosy Prints — cosyprints.com

Hand-written static site. No framework, no build pipeline at runtime, no CDN.
GitHub Pages serves it; Cloudflare proxies it.

## Before this goes live

Everything below is a placeholder or an assumption I could not verify. Search
`PLACEHOLDER` in `data/site.json`.

1. **Prices.** Every `price` in `data/products.json` is invented. They are
   plausible for small French 3D-printed homeware but they are not yours.
2. **Checkout.** Nothing is connected. Product pages fall back to an
   "Order by email" mailto. To turn any product into a real buy button, create a
   Stripe Payment Link and put the URL in that product's `checkoutUrl`. Only
   then put a payment claim back into `trust` in `site.json`.
3. **Mentions légales.** `/legal/` is drafted but needs your legal form, SIREN,
   registered address, VAT status and publication director.
4. **Delivery times.** "3–5 working days" is an assumption.

## Leboncoin and Vinted

Most sales happen on Leboncoin. To send a product page's visitors to a listing,
add either or both to that product in `data/products.json`:

```json
"leboncoinUrl": "https://www.leboncoin.fr/ad/...",
"vintedUrl": "https://www.vinted.fr/items/...",
"price": 42,
"priceConfirmed": true
```

The page then shows plain "Buy on Leboncoin" / "Buy on Vinted" buttons (new tab,
no logos) above "Order by email", which stays as the fallback, plus one line
saying payment and delivery go through that site. The build stops if a link is
not https on the right domain, or if `priceConfirmed` is missing — the price
here has to be the listing's price, not one of the placeholders. When a listing
ends, delete its URL.

## Languages

The site is in French and English. French is the main language and lives at the
root (`/`, `/lamps/`, `/shop/<slug>/`); English is a full copy under `/en/`.
A small switch beside the brand, after a hairline, shows both codes ("FR · EN"):
the current one is marked with a small ember glow, the other is a link to the
same page in that language. On a language change the glow travels from one code
to the other (a cross-document view transition tagged `lang` by `site.js`;
browsers without them, and visitors who ask for reduced motion, just see it in
place).

- `data/site.json`, `data/products.json`: English, plus everything that is not
  words (prices, rooms, photos, status).
- `data/site.fr.json`, `data/products.fr.json`: the French for those, by key
  and by product slug.
- `data/ui.json`: every fixed piece of interface text, in both languages.

Add a product or change a sentence in both places. If a published page is
missing any French, the build stops and lists what is missing. To swap which
language sits at the root, change `DEFAULT_LANG` in `build.py`.

## Editing

```bash
python build.py
```

Reads everything in `data/`, writes `index.html`,
`lamps/`, `decorations/`, `shop/<slug>/`, `legal/`, `sitemap.xml`, `robots.txt`.
Never edit the generated HTML — it gets overwritten.

## Photography

Frames hold a photo when one exists and a labelled "Photo coming soon" box when
it doesn't (`.slot` in `site.css`, `slot()` in `build.py`). The layout is the
same either way.

To add a photo:

1. `pip install pillow` (once), then
   `python tools/photos.py path/to/photo.jpg NAME --ratio 4:5`
   — 4:5 for the hero and a product's first shot, 1:1 for cards. `--focus 0.3`
   moves the crop up, `0.7` down. It writes `assets/img/NAME-<width>.webp/.jpg`
   (metadata stripped) and records NAME in `data/photos.json`.
2. Point something at it:
   - hero: `"hero": {"photo": {"name": "NAME", "alt": "..."}}` in `site.json`
   - the homepage's "After dark" section: `"afterDark": {"photo": {...}}` in
     `site.json` (a 4:5 photo; a dark, lit one suits it)
   - a homepage category card: `"photo": {...}` on the category in
     `products.json` (4:5)
   - product: `"photos": [{"name": "NAME", "alt": "..."}, ...]` in
     `products.json` — the first fills the card and first shot (4:5), the
     next ones fill the second and third frames (1:1) if `shots` is 2 or 3.
     With three, the two 1:1 views sit side by side under the lead.
     A frame after the first is only drawn when it has a photo, so a product
     with no photos shows one labelled frame, not a column of empty boxes.
   - a card composed for its square frame: add `"square": "NAME-SQ"` to the
     first photo, naming a 1:1 crop of the same picture. Without it the card
     centre-cuts the 4:5, which trims the top and bottom of a tall product.
3. `python build.py`, commit everything.

A page's first photo is also its `og:image` (the preview a shared link shows),
and a product's photos are listed in its JSON-LD.

On category pages a `featured` product's card is a 4:5 frame (the rest are 1:1),
so a 4:5 first photo suits a featured piece best — it is also the product
page's first shot. Up to four pieces nest beside each featured one; set or
clear `featured` to change the spreads.

The build stops if a photo is missing or has no alt text. Use camera originals:
WhatsApp shrinks photos to ~900px, which looks soft on phones and retina screens.
Note the CSS reset needs `img { height: auto }` — without it the `height`
attribute wins and images stretch vertically.

## Colours

A product can list the colours it comes in:

```json
"colours": [
  {"name": "Sand", "hex": "#C9B79C", "photo": {"name": "ridge-sand", "alt": "..."}},
  {"name": "Ink",  "hex": "#1F1B16", "photo": {"name": "ridge-ink",  "alt": "..."}}
]
```

With one colour, or any colour missing a photo or hex, the page lists the
names as text. With two or more that each have both, it shows swatches —
real radio buttons — and picking one crossfades the first frame to that
colour's photo and names it in the "Order by email" subject. Without JS the
first colour's photo shows and the colours are listed as text. Other colours'
photos only download when chosen.

## Motion

Three tiers, each degrading cleanly to the one below:

- **no JS** — everything visible, all links work.
- **`assets/js/site.js`** — nav states, FAQ accordion, room filters, and
  IntersectionObserver reveals driven by CSS transitions.
- **GSAP 3.15.0 + Lenis 1.3.25** (self-hosted in `assets/vendor/`) — smooth
  scroll, line-masked headings via SplitText, batched grid reveals.

Tier 3 is only fetched when the visitor has *not* asked for reduced motion, so
those users never download the ~55 KB. Nothing is hidden by CSS unless JS has
already confirmed it can un-hide it (`html.js-motion`), and the reveal code
carries two `setTimeout` safety nets — rAF and IntersectionObserver callbacks
both need a rendering opportunity, which a background tab never gets, so without
them a page opened in a background tab could stay blank.

The hero is deliberately **not** animated by GSAP. It is above the fold, so a
timeline created after the libraries arrive would re-hide content that had
already painted. Its stagger is CSS `--rd` delays instead (350/450/700/950 ms).

Page-to-page transitions are the native View Transitions API — pure CSS opt-in,
no JS, no polyfill. Firefox does not support cross-document transitions yet and
simply navigates normally.

**If page transitions stop working**, check Cloudflare for a redirect rule
(www→apex, or `*.github.io`→custom domain) sitting between internal links. A
cross-origin redirect in the navigation path silently disables them.

## Motion tokens

Durations and easings in `assets/css/site.css` are taken from what Muuto, Gubi,
Flos and &Tradition actually ship. The rule is ease-**out** only for anything
the visitor watches arrive; ease-in is for exits. Hover is 150–250 ms, editorial
reveals 1100–1600 ms, nothing in between except structural moves. Product image
hover scale is 1.025 — above about 1.06 it reads as a template.

## Fonts

Archivo and Newsreader, self-hosted in `assets/fonts/` (~145 KB for the latin
subsets). Self-hosted rather than Google's CDN: serving Google Fonts from a
French site has been treated as a GDPR problem, and this way the site sets no
third-party requests at all.
