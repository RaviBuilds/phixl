# Design system

Two themes share one codebase.

## Marketing site (`app/(marketing)`): "archive"

A conservator's studio: warm paper, ink, print-mounted photographs.

| Token | Value | Use |
| --- | --- | --- |
| `paper` | `#f5f0e6` | page background (with a faint SVG grain, `.paper-grain`) |
| `paper-2` / `paper-3` | `#ece5d6` / `#e1d8c5` | bands, emphasised price column |
| `graphite` | `#1d1a15` | text, primary buttons |
| `graphite-soft` / `-faint` | `#5a5348` / `#877e70` | body copy / captions |
| `rule` | `#d6ccb8` | hairlines |
| `oxblood` | `#7b2230` | the only accent: italics, numerals, key CTA, hover |
| `darkroom` | `#17130f` | the Photo Lab band and workspace stage |

Type: **Instrument Serif** for headlines, numerals and prices (`font-display`); **Geist** for body and UI; **Geist Mono** for small labels and captions.

Rules of the system:

- Structure comes from hairline rules and whitespace, not boxes. No cards, glass, glow blobs, gradients or pill badges.
- Photographs sit in a print mount (`.print-frame`) with a numbered caption ("Plate 01").
- Labels ("kickers") are a short rule plus mono caps (`components/marketing/Kicker.tsx`).
- Buttons are square-cornered: solid graphite, hover to oxblood; one oxblood button per view at most.
- Motion: a single entrance rise on the hero; everything else is static. Reduced motion is respected.
- Copy states only what the product does. Prices and limits come from `lib/site.ts`.

## Account pages and dashboard (`app/(app)`)

Same paper theme (`.paper-theme`). Log in, sign up and password pages use `components/auth/AuthShell.tsx` (form left, a mounted print right) and the shared fields in `components/auth/fields.tsx`. The dashboard has a top bar with the credit count and tabs; photographs are always shown on the `darkroom` stage so they read true.

Signature interactions on the homepage:

- **Loupe** (`components/home/Loupe.tsx`): the hero print shows the original; a magnifying lens shows the restored version. It rests on the face when idle, so the result is visible without interaction. A button swaps the whole print for keyboard users.
- **Annotated specimen** (`components/home/Specimen.tsx`): numbered markers on a damaged scan linked to conservator-style notes.
- **Drop anywhere** (`components/home/PageDrop.tsx`): a photo dropped anywhere on the homepage opens in the Photo Lab, without uploading.
- **Price list** (`components/marketing/Tariff.tsx`): typeset with leader dots instead of pricing cards.

The old dark theme tokens were removed; every page uses the paper theme.
