# Fonts

All fonts are WOFF2, because every page preloads them.

- `InstrumentSerif-*.woff2`: the complete fonts, compressed only.
- `Inter-latin.woff2`: Inter 4 (variable, `opsz` and `wght`), cut down to
  Latin, Latin Extended-A and the punctuation and symbols the site uses.
  Any other character falls back to the system font.

To add characters, download Inter from https://github.com/rsms/inter and run
this with `fonttools` and `brotli` installed (Python):

```sh
pyftsubset Inter-VariableFont_opsz-wght.ttf --flavor=woff2 \
  --layout-features+=tnum --output-file=Inter-latin.woff2 \
  --unicodes='U+0020-007E,U+00A0-017F,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2190-2193,U+2212,U+2260,U+2264-2265,U+25BE,U+2713,U+FFFD'
```
