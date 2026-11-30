# themis · brand

The themis symbol is a theta, Θ, the first letter of ΘΕΜΙΣ. Its bar stands for the token cap, and the lower half holds what fits under it: a rule file kept under the limit.

## Files

| Folder | What it holds |
|---|---|
| `logo/themis-symbol.svg` | Master symbol, one ink (`currentColor`). Use it from 32 px up. |
| `logo/themis-symbol-small.svg` | Small cut with no gap between the content and the ring. Use it below 32 px, and for favicons and avatars. |
| `logo/themis-symbol-{color,on-dark,black,white}.svg` | Colour versions of the symbol. |
| `logo/themis-horizontal*.svg` | Symbol followed by the name. This is the default lockup. |
| `logo/themis-stacked*.svg` | Symbol above the name, for square spaces. |
| `logo/themis-wordmark.svg` | The name on its own, as outlines (`currentColor`). |
| `logo/png/` | Transparent PNGs: symbol at 64 to 1024 px, horizontal lockup at 800 and 1600 px. |
| `web/` | Favicons (`.svg`, `.ico`, 32 px PNG), app icons, `og-image.png`, `site.webmanifest`, and `head-snippet.html` with the tags to paste. |
| `social/` | `github-social-preview.png` (1280×640, under 1 MB) and `github-avatar.png` (500×500). |
| `tokens.json` | Colours, fonts and rules in machine-readable form. |
| `brand-book.html` | The full brand book. It opens in any browser. |

## Colours

| Name | HEX | RGB | Use |
|---|---|---|---|
| Teal | `#127C6E` | 18 124 110 | The symbol on light grounds, brand surfaces |
| Deep teal | `#0F6B5F` | 15 107 95 | Small text and lines on paper |
| Light teal | `#4FB3A3` | 79 179 163 | The symbol on dark grounds |
| Ink | `#16181C` | 22 24 28 | The name, text, dark grounds |
| Paper | `#F2F1EC` | 242 241 236 | Light grounds, the symbol on teal |

Contrast ratios:

| Pairing | Ratio |
|---|---|
| Ink on paper | 15.7:1 |
| Deep teal on paper | 5.7:1 |
| Teal on white | 5.1:1 |
| Teal on paper, both ways | 4.49:1. For the symbol and large text only; small text on paper uses deep teal. |
| Light teal on ink | 7.0:1 |
| Teal on ink | 3.5:1. Don't use it; use light teal instead. |

## Type

- **Name and headings:** Space Grotesk 700, lowercase, tracking −0.04 em.
- **Text:** Inter.
- **Code:** JetBrains Mono.

All three are free under the SIL Open Font License. In the logo files the name is already converted to outlines, so no font needs to be installed.

## Rules

- **Clear space:** the unit `u` is the thickness of the ring, 25/256 of the symbol's height. Keep 2u clear around every lockup. The gap between the symbol and the name is also 2u.
- **Minimum size:** use the master symbol from 32 px. Below that, use `themis-symbol-small.svg`.
- **Which version on which ground:** teal on light grounds, light teal on dark grounds, paper on a teal tile.
- **Don't:** stretch or rotate the symbol, set the name in another font, put teal on ink, or remove the gap under the bar in the master.

Before using the identity in public, run a trademark search.

Identity made with [kothar](https://github.com/illien-dev/kothar).
