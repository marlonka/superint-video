# Third-party notices

Dependency versions below are taken from Cargo.lock/cargo metadata and studio/package-lock.json for this source revision. License expressions are upstream package declarations. This inventory includes development dependencies and platform-specific lockfile entries; it is not a claim that every listed package is linked into every executable.

Superint Video source is licensed under the MIT License (see [LICENSE](LICENSE)).

## Retained license texts

Complete available upstream LICENSE, COPYING, COPYRIGHT and NOTICE files are retained in [docs/THIRD_PARTY_LICENSES.txt](docs/THIRD_PARTY_LICENSES.txt), grouped only when their text is identical. Preserve that file with redistributed application builds. The build script copies it with these notices. The inventory below retains each upstream license expression, including dual-license choices and combined requirements.

Svelte runtime code is embedded in the Studio bundle under its upstream MIT license. Vite, its plugins, TypeScript, Prettier and their tooling dependencies are development dependencies. Rust dependencies include runtime libraries, derive/build tools and target-specific dependencies.

The include_dir crate packages omit their repository-level license file. That MIT license is retained from the exact [upstream source revision recorded in the crates](https://raw.githubusercontent.com/Michael-F-Bryan/include_dir/d742c6fffce99ee89da91b934e7ce6fb2a82680c/LICENSE).

## Bundled preset assets

| Asset | Where | License |
|---|---|---|
| Nunito variable font | `presets/flat-explainer/kit/fonts/Nunito.ttf`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2014 The Nunito Project Authors. Full text in `presets/flat-explainer/kit/fonts/OFL.txt`, which travels with the font into every project. |
| Jost, Courier Prime, JetBrains Mono, Caveat, Fraunces (latin subsets, WOFF2) | `presets/miniature-3d/kit/fonts/` and `presets/faltwerk/kit/fonts/` (JetBrains Mono also in `presets/launch/kit/fonts/`, its licence beside it as `JetBrainsMono-OFL.txt`); embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1. Copyright 2020 The Jost Project Authors, 2015 The Courier Prime Project Authors, 2020 The JetBrains Mono Project Authors, 2014 The Caveat Project Authors, 2020 The Fraunces Project Authors. Full texts in `presets/miniature-3d/kit/fonts/licenses/` |
| Geist variable font (latin, latin-ext subsets, WOFF2) | `presets/blank/kit/fonts/` and `presets/launch/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2024 The Geist Project Authors (https://github.com/vercel/geist-font). Full text in `presets/blank/kit/fonts/OFL.txt`. |
| Geist, Nunito, Jost, Courier Prime, JetBrains Mono, Caveat and Fraunces, the tool's own film fonts (the same files as in the house presets above) | `runtime/fonts/`; embedded in the executable and offered to every film, whatever its style | SIL Open Font License 1.1. Copyright 2024 The Geist Project Authors, 2014 The Nunito Project Authors, 2020 The Jost Project Authors, 2015 The Courier Prime Project Authors, 2020 The JetBrains Mono Project Authors, 2014 The Caveat Project Authors, 2020 The Fraunces Project Authors. Full texts in `runtime/fonts/licenses/` |
| Archivo variable font (latin, latin-ext subsets, WOFF2) | `presets/risograph/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2020 The Archivo Project Authors (https://github.com/Omnibus-Type/Archivo). Full text in `presets/risograph/kit/fonts/OFL.txt`. |
| League Gothic variable font (latin, latin-ext subsets, WOFF2) | `presets/silkscreen-poster/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2020 The League Gothic Project Authors (https://github.com/theleagueof/league-gothic). Full text in `presets/silkscreen-poster/kit/fonts/OFL.txt`. |
| League Spartan variable font (latin, latin-ext subsets, WOFF2) | `presets/silkscreen-poster/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2020 The League Spartan Project Authors (https://github.com/theleagueof/league-spartan). Full text in `presets/silkscreen-poster/kit/fonts/LeagueSpartan-OFL.txt`. |
| Oswald variable font (latin, latin-ext subsets, WOFF2) | `presets/halftone-dossier/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2016 The Oswald Project Authors (https://github.com/googlefonts/OswaldFont). Full text in `presets/halftone-dossier/kit/fonts/OFL.txt`. |
| Courier Prime Regular (latin, latin-ext subsets, WOFF2) | `presets/halftone-dossier/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2015 The Courier Prime Project Authors (https://github.com/quoteunquoteapps/CourierPrime). Full text in `presets/halftone-dossier/kit/fonts/CourierPrime-OFL.txt`. |
| Inter Tight variable font (latin, latin-ext subsets, WOFF2) | `presets/swiss-motion/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2022 The Inter Project Authors (https://github.com/rsms/inter-tight). Full text in `presets/swiss-motion/kit/fonts/OFL.txt`. |
| Outfit variable font (latin, latin-ext subsets, WOFF2) | `presets/bauhaus-shapes/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2021 The Outfit Project Authors (https://github.com/Outfitio/Outfit-Fonts). Full text in `presets/bauhaus-shapes/kit/fonts/OFL.txt`. |
| Big Shoulders variable font (latin, latin-ext subsets, WOFF2) | `presets/spy-titles/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2019 The Big Shoulders Project Authors (https://github.com/xotypeco/big_shoulders). Full text in `presets/spy-titles/kit/fonts/OFL.txt`. |
| Barlow Semi Condensed Medium and SemiBold (latin, latin-ext subsets, WOFF2) | `presets/blueprint/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2017 The Barlow Project Authors (https://github.com/jpt/barlow). Full text in `presets/blueprint/kit/fonts/OFL.txt`. |
| VT323 (latin, latin-ext subsets, WOFF2) | `presets/ascii-crt/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2011 The VT323 Project Authors (https://github.com/phoikoi/VT323). Full text in `presets/ascii-crt/kit/fonts/OFL.txt`. |
| Shantell Sans variable font (latin, latin-ext subsets, WOFF2) | `presets/whiteboard/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2022 The Shantell Sans Project Authors (https://github.com/arrowtype/shantell-sans). Full text in `presets/whiteboard/kit/fonts/OFL.txt`. |
| Mali, weights 500 and 700 (latin, latin-ext subsets, WOFF2) | `presets/tablet-sketch/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2018 The Mali Project Authors (https://github.com/cadsondemak/Mali). Full text in `presets/tablet-sketch/kit/fonts/OFL.txt`. |
| Jersey 10 (latin, latin-ext subsets, WOFF2) | `presets/pixel-rpg/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2023 The Soft Type Project Authors (https://github.com/scfried/soft-type-jersey). Full text in `presets/pixel-rpg/kit/fonts/OFL.txt`. |
| Tilt Neon (latin, latin-ext subsets, WOFF2) | `presets/neon-tubes/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2019 The Tilt Project Authors (https://github.com/googlefonts/Tilt-Fonts). Full text in `presets/neon-tubes/kit/fonts/OFL.txt`. |
| Fraunces (600 and 400 italic; latin, latin-ext subsets, WOFF2) | `presets/watercolor/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2020 The Fraunces Project Authors (https://github.com/undercasetype/Fraunces). Full text in `presets/watercolor/kit/fonts/OFL.txt`. |
| Cinzel variable font (latin, latin-ext subsets, WOFF2) | `presets/stained-glass/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2020 The Cinzel Project Authors (https://github.com/NDISCOVER/Cinzel). Full text in `presets/stained-glass/kit/fonts/OFL.txt`. |
| Grenze Gotisch variable font (latin, latin-ext subsets, WOFF2, unmodified as distributed by Fontsource) and Superint Scriptorium, renamed from Uncial Antiqua (latin, latin-ext subsets, WOFF2; Modified Versions under the OFL: the Fontsource subsets with the reserved name taken out of the font name table and the file names, as the licence asks of a modified font; copyright and licence records kept) | `presets/gilded-illumination/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1. Copyright 2020 The Grenze Gotisch Project Authors (https://github.com/Omnibus-Type/Grenze-Gotisch); Copyright (c) 2011 Brian J. Bonislawsky DBA Astigmatic (AOETI), Reserved Font Name "Uncial Antiqua". Full texts in `presets/gilded-illumination/kit/fonts/OFL-GrenzeGotisch.txt` and `presets/gilded-illumination/kit/fonts/OFL-UncialAntiqua.txt`. |
| Superint Marquee, renamed from Limelight, and Superint Deco Sans, renamed from the Josefin Sans variable font (latin, latin-ext subsets, WOFF2; Modified Versions under the OFL: the Fontsource subsets with the reserved name taken out of the font name table and the file names, as the licence asks of a modified font; copyright and licence records kept) | `presets/art-deco/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1. Copyright (c) 2010 by Sorkin Type Co, Reserved Font Name "Limelight"; Copyright 2010 The Josefin Sans Project Authors (https://github.com/ThomasJockin/JosefinSansFont-master), Reserved Font Name "Josefin Sans". Full texts in `presets/art-deco/kit/fonts/OFL-Limelight.txt` and `presets/art-deco/kit/fonts/OFL-JosefinSans.txt`. |
| Bangers and Comic Neue (Bangers latin, latin-ext; Comic Neue latin, 400 and 700; WOFF2, unmodified as distributed by Fontsource) | `presets/pop-art/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1. Copyright 2010 The Bangers Project Authors (https://github.com/googlefonts/bangers); Copyright 2014 The Comic Neue Project Authors (https://github.com/crozynski/comicneue). Full texts in `presets/pop-art/kit/fonts/OFL-Bangers.txt` and `presets/pop-art/kit/fonts/OFL-ComicNeue.txt`. |
| Superint Fatface, renamed from Abril Fatface (latin, latin-ext; Modified Versions under the OFL: the Fontsource subsets with the reserved name taken out of the font name table and the file names, as the licence asks of a modified font; copyright and licence records kept), Old Standard TT and Courier Prime (Old Standard TT latin, 400 normal and italic; Courier Prime latin, latin-ext, 400; WOFF2, unmodified as distributed by Fontsource) | `presets/vintage-collage/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1. Copyright (c) 2011 TypeTogether (www.type-together.com), Reserved Font Names "Abril" and "Abril Fatface"; Copyright 2011 The Old Standard Project Authors; Copyright 2015 The Courier Prime Project Authors (https://github.com/quoteunquoteapps/CourierPrime). Full texts in `presets/vintage-collage/kit/fonts/OFL-AbrilFatface.txt`, `presets/vintage-collage/kit/fonts/OFL-OldStandardTT.txt` and `presets/vintage-collage/kit/fonts/OFL-CourierPrime.txt`. |
| Bodoni Moda and DM Mono (Bodoni Moda latin, latin-ext, variable weight and optical size, normal and italic; DM Mono latin, latin-ext, 400; WOFF2, unmodified as distributed by Fontsource) | `presets/text-flash-cuts/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1. Copyright 2020 The Bodoni Moda Project Authors (https://github.com/indestructible-type/Bodoni); Copyright 2020 The DM Mono Project Authors (https://www.github.com/googlefonts/dm-mono). Full texts in `presets/text-flash-cuts/kit/fonts/OFL-BodoniModa.txt` and `presets/text-flash-cuts/kit/fonts/OFL-DMMono.txt`. |
| Shippori Mincho B1, weights 600 and 800 (latin, latin-ext subsets, WOFF2) | `presets/ukiyoe/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2021 The Shippori Mincho Project Authors (https://github.com/fontdasu/ShipporiMincho). Full text in `presets/ukiyoe/kit/fonts/OFL.txt`. |
| Yuji Syuku (latin, latin-ext subsets, WOFF2) | `presets/ink-wash/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2021 The Yuji Project Authors (https://github.com/Kinutafontfactory/Yuji). Full text in `presets/ink-wash/kit/fonts/OFL.txt`. |
| Rubik variable font (latin, latin-ext subsets, WOFF2, unmodified as distributed by Fontsource) | `presets/lowpoly-island/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2015 The Rubik Project Authors (https://github.com/googlefonts/rubik). Full text in `presets/lowpoly-island/kit/fonts/OFL.txt`. |
| Manrope variable font (latin, latin-ext subsets, WOFF2, unmodified as distributed by Fontsource) | `presets/glass-product/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2019 The Manrope Project Authors (https://github.com/sharanda/manrope). Full text in `presets/glass-product/kit/fonts/OFL.txt`. |
| Fredoka variable font (latin, latin-ext subsets, WOFF2, unmodified as distributed by Fontsource) | `presets/brick-toy/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2016 The Fredoka Project Authors (https://github.com/hafontia/Fredoka-One). Full text in `presets/brick-toy/kit/fonts/OFL.txt`. |
| Eczar, weights 500 and 800 (latin, latin-ext subsets, WOFF2) | `presets/shadow-puppet/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2014 The Eczar Project Authors (https://github.com/rosettatype/eczar). Full text in `presets/shadow-puppet/kit/fonts/OFL.txt`. |
| Rakkas, weight 400 (latin, latin-ext subsets, WOFF2) | `presets/red-papercut/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2017 The Rakkas Project Authors (https://github.com/zeynepakay/Rakkas). Full text in `presets/red-papercut/kit/fonts/Rakkas-OFL.txt`. |
| Alegreya, weights 500 and 700 (latin, latin-ext subsets, WOFF2) | `presets/red-papercut/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2011 The Alegreya Project Authors (https://github.com/huertatipografica/Alegreya). Full text in `presets/red-papercut/kit/fonts/Alegreya-OFL.txt`. |
| Alegreya variable font (latin, latin-ext subsets, WOFF2, unmodified as distributed by Fontsource) | `presets/pixel-diorama/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2011 The Alegreya Project Authors (https://github.com/huertatipografica/Alegreya). Full text in `presets/pixel-diorama/kit/fonts/OFL.txt`. |
| Bricolage Grotesque variable font (latin, latin-ext subsets, WOFF2, unmodified as distributed by Fontsource) | `presets/memphis-diorama/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2022 The Bricolage Grotesque Project Authors (https://github.com/ateliertriay/bricolage). Full text in `presets/memphis-diorama/kit/fonts/OFL.txt`. |
| Unbounded, weight 800 (latin, latin-ext subsets, WOFF2) | `presets/silhouette-rhythm/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2022 The Unbounded Project Authors (https://github.com/googlefonts/unbounded). Full text in `presets/silhouette-rhythm/kit/fonts/Unbounded-OFL.txt`. |
| Figtree, weights 500 and 700 (latin, latin-ext subsets, WOFF2) | `presets/silhouette-rhythm/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2022 The Figtree Project Authors (https://github.com/erikdkennedy/figtree). Full text in `presets/silhouette-rhythm/kit/fonts/Figtree-OFL.txt`. |
| Bagel Fat One Regular (latin, latin-ext subsets, WOFF2, unmodified as distributed by Fontsource) | `presets/microgame/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2022 The Bagel Fat Project Authors (https://github.com/JAMO-TYPEFACE/BagelFat). Full text in `presets/microgame/kit/fonts/OFL.txt`. |
| Baloo 2 variable font (latin, latin-ext subsets, WOFF2, unmodified as distributed by Fontsource) | `presets/microgame/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2019 The Baloo 2 Project Authors (https://github.com/EkType/Baloo2). Full text in `presets/microgame/kit/fonts/Baloo2-OFL.txt`. |
| Kanit, weight 900 italic (latin, latin-ext subsets, WOFF2) | `presets/cel-anime-80s/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2020 The Kanit Project Authors (https://github.com/cadsondemak/kanit). Full text in `presets/cel-anime-80s/kit/fonts/OFL.txt`. |
| Young Serif Regular (latin, latin-ext subsets, WOFF2; in the latin subset the lining figures are made the default figures) | `presets/impasto/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2023 The Young Serif Project Authors (https://github.com/noirblancrouge/YoungSerif). Full text in `presets/impasto/kit/fonts/OFL.txt`. |
| Dela Gothic One, weight 400 (latin, latin-ext subsets, WOFF2) | `presets/manga-panels/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2020 The Dela Gothic Project Authors (https://github.com/syakuzen/DelaGothic). Full text in `presets/manga-panels/kit/fonts/OFL-DelaGothicOne.txt`. |
| Shantell Sans, weight 700 (latin, latin-ext subsets, WOFF2) | `presets/manga-panels/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2022 The Shantell Sans Project Authors (https://github.com/arrowtype/shantell-sans). Full text in `presets/manga-panels/kit/fonts/OFL-ShantellSans.txt`. |
| Vollkorn Bold and Black (latin, latin-ext subsets, WOFF2; in the latin subsets the lining figures are made the default figures) | `presets/woodcut/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2018 The Vollkorn Project Authors (https://github.com/FAlthausen/Vollkorn-Typeface). Full text in `presets/woodcut/kit/fonts/OFL.txt`. |
| Fraunces, variable weight (latin, latin-ext subsets, WOFF2) | `presets/rubber-hose/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2020 The Fraunces Project Authors (https://github.com/undercasetype/Fraunces). Full text in `presets/rubber-hose/kit/fonts/OFL-Fraunces.txt`. |
| Jost Medium and ExtraBold (latin, latin-ext subsets, WOFF2) | `presets/pointillism/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2020 The Jost Project Authors (https://github.com/indestructible-type/Jost). Full text in `presets/pointillism/kit/fonts/OFL.txt`. |
| Fredoka variable font (latin, latin-ext subsets, WOFF2, unmodified as distributed by Fontsource) | `presets/scifi-toon/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2016 The Fredoka Project Authors (https://github.com/hafontia/Fredoka-One). Full text in `presets/scifi-toon/kit/fonts/OFL-Fredoka.txt`. |
| Damion, weight 400 (latin, latin-ext subsets, WOFF2, unmodified as distributed by Fontsource) | `presets/midcentury-toon/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2014 The Damion Project Authors (https://github.com/googlefonts/damionFont). Full text in `presets/midcentury-toon/kit/fonts/OFL-Damion.txt`. |
| Comic Neue Bold, weight 700 (latin subset, WOFF2, unmodified as distributed by Fontsource) | `presets/comic-history/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2014 The Comic Neue Project Authors (https://github.com/crozynski/comicneue). Full text in `presets/comic-history/kit/fonts/OFL-ComicNeue.txt`. |
| Country outlines from Natural Earth 1:50m admin 0 countries (version 4.1.0) by way of world-atlas 2.0.2 (TopoJSON), simplified and packed | `presets/comic-history/kit/atlas.js`; embedded in the executable and copied into projects created from the preset | Natural Earth: public domain (https://www.naturalearthdata.com). world-atlas: ISC License, Copyright 2013-2019 Michael Bostock (https://github.com/topojson/world-atlas). Full text in the head of `presets/comic-history/kit/atlas.js`. |
| Superint Engraver Bold and Italic, renamed from Playfair Display (latin, latin-ext subsets, WOFF2; Modified Versions under the OFL: the Fontsource subsets with the reserved name taken out of the font name table and the file names, as the licence asks of a modified font; copyright and licence records kept) | `presets/engraving/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1. Copyright 2017 The Playfair Display Project Authors (https://github.com/clauseggers/Playfair-Display), with Reserved Font Name "Playfair Display". Full text in `presets/engraving/kit/fonts/OFL.txt`. |
| Cormorant Garamond variable font (latin, latin-ext subsets, WOFF2; italic latin) and a subset of it with lining figures as default, renamed Cormorant Figures | `presets/double-exposure/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2015 The Cormorant Project Authors (github.com/CatharsisFonts/Cormorant). Full text in `presets/double-exposure/kit/fonts/OFL.txt`. |
| Gloock (latin, latin-ext subsets, WOFF2, unmodified as distributed by Fontsource) | `presets/scratchboard/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1. Copyright 2022 The Gloock Project Authors (https://github.com/duartp/gloock). Full text in `presets/scratchboard/kit/fonts/OFL.txt`. |
| Anton (latin, latin-ext subsets, WOFF2) | `presets/kino-montage/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2020 The Anton Project Authors (https://github.com/googlefonts/AntonFont.git). Full text in `presets/kino-montage/kit/fonts/OFL.txt`. |
| Space Grotesk (latin, latin-ext subsets, variable WOFF2) | `presets/city-symphony/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2020 The Space Grotesk Project Authors (https://github.com/floriankarsten/space-grotesk). Full text in `presets/city-symphony/kit/fonts/OFL.txt`. |
| Amatic SC Bold (latin, latin-ext subsets, WOFF2) | `presets/scratch-film/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2015 The Amatic SC Project Authors (https://github.com/googlefonts/AmaticSC). Full text in `presets/scratch-film/kit/fonts/OFL.txt`. |
| Spectral Regular and Italic (latin, latin-ext subsets, WOFF2, unmodified as distributed by Fontsource) | `presets/flow-field/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1. Copyright 2017 The Spectral Project Authors (https://github.com/productiontype/Spectral). Full text in `presets/flow-field/kit/fonts/OFL.txt`. |
| Plus Jakarta Sans variable font (latin, latin-ext subsets, WOFF2, unmodified as distributed by Fontsource) | `presets/iso-infographic/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2020 The Plus Jakarta Sans Project Authors (https://github.com/tokotype/PlusJakartaSans). Full text in `presets/iso-infographic/kit/fonts/OFL.txt`. |
| Instrument Serif Regular and Italic (latin, latin-ext subsets, WOFF2, unmodified as distributed by Fontsource) | `presets/data-sculpture/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1. Copyright 2022 The Instrument Serif Project Authors (https://github.com/Instrument/instrument-serif). Full text in `presets/data-sculpture/kit/fonts/OFL.txt`. |
| Country outlines from Natural Earth 1:50m admin 0 countries (version 4.1.0) by way of world-atlas 2.0.2 (TopoJSON), simplified and packed (a copy of `presets/comic-history/kit/atlas.js`) | `presets/data-sculpture/kit/atlas.js`; embedded in the executable and copied into projects created from the preset | Natural Earth: public domain (https://www.naturalearthdata.com). world-atlas: ISC License, Copyright 2013-2019 Michael Bostock (https://github.com/topojson/world-atlas). Full text in the head of `presets/data-sculpture/kit/atlas.js`. |
| Bad Script (latin, latin-ext subsets, WOFF2, unmodified as distributed by Fontsource) | `presets/urban-sketch/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2011 The Bad Script Project Authors (https://github.com/alexeiva/badscript). Full text in `presets/urban-sketch/kit/fonts/OFL.txt`. |
| Sofia Sans Condensed variable font (latin, latin-ext subsets, WOFF2, unmodified as distributed by Fontsource, @fontsource-variable/sofia-sans-condensed 5.3.1) | `presets/map-explainer/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1. Copyright 2019 The Sofia Sans Project Authors (https://github.com/lettersoup/Sofia-Sans). Full text in `presets/map-explainer/kit/fonts/OFL.txt`. |
| Country outlines from Natural Earth 1:50m admin 0 countries (version 4.1.0) by way of world-atlas 2.0.2 (TopoJSON), simplified and packed (a copy of `presets/comic-history/kit/atlas.js`) | `presets/map-explainer/kit/atlas.js`; embedded in the executable and copied into projects created from the preset | Natural Earth: public domain (https://www.naturalearthdata.com). world-atlas: ISC License, Copyright 2013-2019 Michael Bostock (https://github.com/topojson/world-atlas). Full text in the head of `presets/map-explainer/kit/atlas.js`. |
| Places, rivers, lakes, mountain ranges and deserts from Natural Earth (1:10m populated places 5.1.2; 1:50m rivers and lake centrelines, lakes and geography regions 5.0.0), simplified and packed | `presets/map-explainer/kit/earth.js`; embedded in the executable and copied into projects created from the preset | Natural Earth: public domain (https://www.naturalearthdata.com); no permission is needed to use it. Sources and simplification in the head of `presets/map-explainer/kit/earth.js`. |
| Kalam (latin, latin-ext subsets, weights 300 and 700, WOFF2, unmodified as distributed by Fontsource) | `presets/colored-pencil/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright (c) 2014 Indian Type Foundry (info@indiantypefoundry.com). Full text in `presets/colored-pencil/kit/fonts/OFL.txt`. |
| Country outlines from Natural Earth 1:50m admin 0 countries (version 4.1.0) by way of world-atlas 2.0.2 (TopoJSON), simplified and packed (a copy of `presets/comic-history/kit/atlas.js`) | `presets/pen-plotter/kit/atlas.js`; embedded in the executable and copied into projects created from the preset | Natural Earth: public domain (https://www.naturalearthdata.com). world-atlas: ISC License, Copyright 2013-2019 Michael Bostock (https://github.com/topojson/world-atlas). Full text in the head of `presets/pen-plotter/kit/atlas.js`. |
| Sorts Mill Goudy, regular and italic (latin, latin-ext subsets, WOFF2, unmodified as distributed by Fontsource) | `presets/silent-film/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright (c) 2010, Barry Schwartz (chemoelectric@chemoelectric.org). Full text in `presets/silent-film/kit/fonts/OFL-SortsMillGoudy.txt`. |
| League Gothic (latin, latin-ext subsets, WOFF2, unmodified as distributed by Fontsource) | `presets/silent-film/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2020 The League Gothic Project Authors (https://github.com/theleagueof/league-gothic). Full text in `presets/silent-film/kit/fonts/OFL-LeagueGothic.txt`. |
| Country outlines from Natural Earth 1:50m admin 0 countries (version 4.1.0) by way of world-atlas 2.0.2 (TopoJSON), simplified and packed (`presets/comic-history/kit/atlas.js`, simplified further) | `presets/silent-film/kit/atlas.js`; embedded in the executable and copied into projects created from the preset | Natural Earth: public domain (https://www.naturalearthdata.com). world-atlas: ISC License, Copyright 2013-2019 Michael Bostock (https://github.com/topojson/world-atlas). Full text in the head of `presets/silent-film/kit/atlas.js`. |
| Red Hat Text and Red Hat Display (latin, latin-ext subsets, variable WOFF2, unmodified as distributed by Fontsource) | `presets/transit-map/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2024 The Red Hat Project Authors (https://github.com/RedHatOfficial/RedHatFont). Full text in `presets/transit-map/kit/fonts/OFL.txt`. |
| Country outlines from Natural Earth 1:50m admin 0 countries (version 4.1.0) by way of world-atlas 2.0.2 (TopoJSON), simplified and packed (a copy of `presets/comic-history/kit/atlas.js`) | `presets/simulation/kit/atlas.js`; embedded in the executable and copied into projects created from the preset | Natural Earth: public domain (https://www.naturalearthdata.com). world-atlas: ISC License, Copyright 2013-2019 Michael Bostock (https://github.com/topojson/world-atlas). Full text in the head of `presets/simulation/kit/atlas.js`. |
| Newsreader (latin, latin-ext subsets, variable WOFF2, unmodified as distributed by Fontsource) | `presets/editorial-data/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2020 The Newsreader Project Authors (http://github.com/productiontype/Newsreader). Full text in `presets/editorial-data/kit/fonts/OFL-Newsreader.txt`. |
| Instrument Sans (latin, latin-ext subsets, variable WOFF2, unmodified as distributed by Fontsource) | `presets/editorial-data/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2022 The Instrument Sans Project Authors (https://github.com/Instrument/instrument-sans). Full text in `presets/editorial-data/kit/fonts/OFL-InstrumentSans.txt`. |
| Country outlines from Natural Earth 1:50m admin 0 countries (version 4.1.0) by way of world-atlas 2.0.2 (TopoJSON), simplified and packed (`presets/comic-history/kit/atlas.js`, simplified further) | `presets/editorial-data/kit/atlas.js`; embedded in the executable and copied into projects created from the preset | Natural Earth: public domain (https://www.naturalearthdata.com). world-atlas: ISC License, Copyright 2013-2019 Michael Bostock (https://github.com/topojson/world-atlas). Full text in the head of `presets/editorial-data/kit/atlas.js`. |
| Country outlines from Natural Earth 1:50m admin 0 countries (version 4.1.0) by way of world-atlas 2.0.2 (TopoJSON), simplified and packed (a copy of `presets/comic-history/kit/atlas.js`) | `presets/white-model/kit/atlas.js`; embedded in the executable and copied into projects created from the preset | Natural Earth: public domain (https://www.naturalearthdata.com). world-atlas: ISC License, Copyright 2013-2019 Michael Bostock (https://github.com/topojson/world-atlas). Full text in the head of `presets/white-model/kit/atlas.js`. |
| Overpass variable font and Overpass Mono SemiBold (latin, latin-ext subsets, WOFF2) | `presets/pictogram/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2021 The Overpass Project Authors (https://github.com/RedHatOfficial/Overpass). Full text in `presets/pictogram/kit/fonts/OFL.txt`. |
| Chivo and Chivo Mono variable fonts (latin, latin-ext subsets, WOFF2) | `presets/visual-investigation/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2019 (Chivo) and 2018 (Chivo Mono) The Chivo Project Authors (https://github.com/Omnibus-Type/Chivo). Full text in `presets/visual-investigation/kit/fonts/OFL.txt`. |
| Bungee (latin, latin-ext subsets, WOFF2) | `presets/game-show/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2023 The Bungee Project Authors (https://github.com/djrrb/Bungee). Full text in `presets/game-show/kit/fonts/OFL.txt`. |
| Lexend variable font (latin, latin-ext subsets, WOFF2) | `presets/game-show/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2019 The Lexend Project Authors (https://github.com/googlefonts/lexend). Full text in `presets/game-show/kit/fonts/OFL.txt`. |
| Saira variable font (latin, latin-ext subsets, WOFF2) | `presets/telestrator/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2020 The Saira Project Authors (https://github.com/Omnibus-Type/Saira). Full text in `presets/telestrator/kit/fonts/OFL.txt`. |
| Archivo variable font (latin, latin-ext subsets, weight and width axes, WOFF2) | `presets/news-package/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2020 The Archivo Project Authors (https://github.com/Omnibus-Type/Archivo). Full text in `presets/news-package/kit/fonts/OFL.txt`. |
| B612 and B612 Mono fonts (latin subset, regular and bold, WOFF2) | `presets/countdown/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2012 The B612 Project Authors (https://github.com/polarsys/b612). Full text in `presets/countdown/kit/fonts/OFL.txt`. |
| Libre Franklin variable font (latin, latin-ext subsets, WOFF2, unmodified as distributed by Fontsource) | `presets/caption-news/kit/fonts/`; embedded in the executable and copied into projects created from the preset | SIL Open Font License 1.1, Copyright 2020 The Libre Franklin Project Authors (https://github.com/googlefonts/Libre-Franklin). Full text in `presets/caption-news/kit/fonts/OFL.txt`. |

## Installer

`Superint-Video-Setup.exe` is built with [Inno Setup](https://jrsoftware.org/isinfo.php) 6.7.3, whose setup and uninstall runtime is part of the installer. Inno Setup is Copyright (C) 1997-2026 Jordan Russell, portions Copyright (C) 2000-2026 Martijn Laan, under the [Inno Setup License](https://jrsoftware.org/files/is/license.txt). Its text is retained in [docs/THIRD_PARTY_LICENSES.txt](docs/THIRD_PARTY_LICENSES.txt), and the installer keeps Inno Setup's copyright notice and web address, as that license asks. The installer script is [packaging/setup.iss](https://github.com/marlonka/superint-video/blob/main/packaging/setup.iss).

## Adapted skill content

`skills/superint-launch/` adapts rules, film shapes, handovers, art directions and the review checklist from [cinetic](https://github.com/Leonxlnx/cinetic) (snapshot `2d63a34f8cba3b197a04c9428b8353625a77b3b2`), rewritten for Superint Video. cinetic is licensed under the MIT License:

```text
MIT License

Copyright (c) 2026 Leonxlnx

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

`skills/superint-launch/references/motion.md` and parts of the launch workflow's rules, review checklist and sound guidance adapt the principles, remix operators, technique families, sound measurements and pre-flight checklist of [motion-library-skill](https://github.com/ronkenx9/motion-library-skill) (snapshot `c743be7439d8ee98e707f5c123ba9b8b29b80435`), rewritten for Superint Video. motion-library-skill is licensed under the MIT License:

```text
MIT License

Copyright (c) 2026 the motion-library-skill contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

The shared room of `mix` (`src/mix.rs`) uses the comb and allpass tunings of Freeverb by Jezar at Dreampoint, which its author released into the public domain.

## Adapted preset code

The presets of the Lemo-Opuscar collection adapt code from [Lemo-Opuscar](https://github.com/lemomo-ai/lemo-opuscar) (snapshot `439b98af08b04400f8fd8a8dd19cd773c0c96532`) in parts, rewritten for Superint Video, under the MIT License that Lemo-Opuscar gives its code. Its copyright is held by SecondFirst Pty Ltd, trading as LemoLab, and for the two styles contributed to it also by their authors (Memphis Diorama: EianLu; Crayon World 3D: 2nd1st). Only code is adapted; none of its Markdown, image prompts, pictures or films is included, and the styles' `STYLE.md` files are written anew. Each of these presets carries the license text below in its `NOTICE.txt`, which is embedded in the executable and copied with the style into projects and style files. The presets: `archive-lighttable`, `art-deco`, `ascii-crt`, `assembly-line`, `bauhaus-shapes`, `blueprint`, `brick-toy`, `briefing-board`, `caption-news`, `cel-anime-80s`, `chalkboard`, `circuit-board`, `city-symphony`, `colored-pencil`, `comic-history`, `countdown`, `crayon`, `cutaway`, `data-sculpture`, `double-exposure`, `editorial-data`, `engraving`, `flow-field`, `found-footage`, `game-show`, `gilded-illumination`, `glass-product`, `halftone-dossier`, `hologram-hud`, `impasto`, `ink-wash`, `instruction-manual`, `iso-infographic`, `kino-montage`, `lidar-survey`, `lowpoly-island`, `manga-panels`, `map-explainer`, `mechanism`, `memphis-diorama`, `microgame`, `microscope`, `midcentury-toon`, `neon-tubes`, `news-package`, `one-bit-dither`, `one-line`, `oscilloscope`, `paper-lightbox`, `pen-plotter`, `pictogram`, `pixel-diorama`, `pixel-rpg`, `pointillism`, `pop-art`, `radar-documentary`, `red-papercut`, `risograph`, `rubber-hose`, `satellite-briefing`, `scifi-toon`, `scratch-film`, `scratchboard`, `screencast`, `security-xray`, `shadow-puppet`, `silent-film`, `silhouette-rhythm`, `silkscreen-poster`, `simulation`, `sketchnote`, `spreadsheet`, `spy-titles`, `stained-glass`, `stick-figure`, `swiss-motion`, `tablet-sketch`, `tabletop-apps`, `teardown`, `telestrator`, `text-flash-cuts`, `thermal-camera`, `transit-map`, `ukiyoe`, `urban-sketch`, `vintage-collage`, `visual-investigation`, `watercolor`, `white-model`, `whiteboard`, `woodcut`.

The files below adapt the largest parts, and each names in its header the Lemo-Opuscar files it adapts:

- `presets/risograph/kit/riso.js` (from `styles/risograph/demo/riso.js` and `styles/risograph/demo/draw.js`)
- `presets/silkscreen-poster/kit/silk.js` (from `styles/silkscreen-poster/demo/engine/silk.js`)
- `presets/ascii-crt/kit/crt.js` (from `styles/ascii-crt/demo/crt.js` and `styles/ascii-crt/demo/term.js`)
- `presets/whiteboard/kit/marker.js` (from `styles/whiteboard/demo/engine/wb.js`)
- `presets/tablet-sketch/kit/brush.js` (from `styles/whiteboard/demo/engine/wb.js`)
- `presets/stained-glass/kit/glass.js` (from `styles/stained-glass/demo/comp.js` and `styles/stained-glass/demo/glass.js`)
- `presets/gilded-illumination/kit/page.js` (from `styles/stained-glass/demo/comp.js` and `styles/stained-glass/demo/glass.js`, by way of `presets/stained-glass/kit/glass.js`)
- `presets/art-deco/kit/deco.js` (from `styles/stained-glass/demo/comp.js` and `styles/stained-glass/demo/glass.js`, by way of `presets/stained-glass/kit/glass.js`)
- `presets/cel-anime-80s/kit/cel.js` (from `styles/cel-anime-80s/demo/cel.js`)
- `presets/impasto/kit/oil.js` (from `styles/impasto/demo/engine/impasto.js`)
- `presets/impasto/kit/study.js` (from `styles/impasto/demo/engine/plate.js`)
- `presets/woodcut/kit/gouge.js` (from `styles/woodcut/demo/engine/knife.js` and `styles/woodcut/demo/engine/hatch.js`)
- `presets/woodcut/kit/press.js` (from `styles/woodcut/demo/engine/print.js`)

```text
MIT License

Copyright (c) 2026 SecondFirst Pty Ltd, trading as LemoLab

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
associated documentation files (the "Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the
following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial
portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT
LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO
EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE
USE OR OTHER DEALINGS IN THE SOFTWARE.
```

## Shader hashes

The GLSL hash functions built on the constants `.1031` and `33.33` (in older form `443.897`) follow "Hash without Sine" by David Hoskins (https://www.shadertoy.com/view/4djSRW), which he gives under the MIT License. Every file that uses them says so in its first lines, and each preset that has them carries the text below in its `NOTICE.txt`; `skills/superint-miniature/example/videos-aus-code/scenes/shaders.js` carries it in its head. The presets: `archive-lighttable`, `art-deco`, `ascii-crt`, `blueprint`, `brick-toy`, `briefing-board`, `caption-news`, `chalkboard`, `circuit-board`, `city-symphony`, `colored-pencil`, `countdown`, `crayon`, `data-sculpture`, `engraving`, `faltwerk`, `flow-field`, `found-footage`, `gilded-illumination`, `halftone-dossier`, `hologram-hud`, `lidar-survey`, `lowpoly-island`, `map-explainer`, `mechanism`, `memphis-diorama`, `microscope`, `miniature-3d`, `neon-tubes`, `news-package`, `one-bit-dither`, `oscilloscope`, `pen-plotter`, `pixel-diorama`, `pointillism`, `radar-documentary`, `risograph`, `satellite-briefing`, `scratchboard`, `security-xray`, `silkscreen-poster`, `simulation`, `tabletop-apps`, `teardown`, `telestrator`, `urban-sketch`, `visual-investigation`, `watercolor`, `white-model`, `woodcut`.

```text
Copyright (c)2014 David Hoskins.

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
associated documentation files (the "Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the
following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial
portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT
LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO
EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE
USE OR OTHER DEALINGS IN THE SOFTWARE.
```

## Tone mapping

The `neutral()` tone curve in the shaders of `brick-toy`, `briefing-board`, `circuit-board`, `data-sculpture`, `lowpoly-island`, `map-explainer`, `mechanism`, `memphis-diorama`, `pen-plotter`, `radar-documentary`, `simulation`, `tabletop-apps`, `teardown`, `white-model` follows the Khronos PBR Neutral tone mapper (https://github.com/KhronosGroup/ToneMapping/tree/main/PBR_Neutral). Its description is Copyright 2024 The Khronos Group Inc., under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/); Khronos gives its sample code under the Apache License 2.0, whose text is in [docs/THIRD_PARTY_LICENSES.txt](docs/THIRD_PARTY_LICENSES.txt). Those presets name it in their `NOTICE.txt`.

## Credits without license terms

Public-domain code and published formulas, named for their authors: the integer hash `lowbias32` by Chris Wellons (https://github.com/skeeto/hash-prospector, public domain; in `archive-lighttable`, `city-symphony`, `double-exposure`, `found-footage`, `kino-montage`, `scratch-film`, `silent-film`), the random generator `mulberry32` by Tommy Ettinger (dedicated to the public domain; in `archive-lighttable`, `briefing-board`, `caption-news`, `cel-anime-80s`, `circuit-board`, `city-symphony`, `comic-history`, `crayon`, `cutaway`, `double-exposure`, `engraving`, `found-footage`, `impasto`, `instruction-manual`, `kino-montage`, `lidar-survey`, `microscope`, `midcentury-toon`, `one-bit-dither`, `pictogram`, `pixel-diorama`, `pointillism`, `risograph`, `rubber-hose`, `scifi-toon`, `scratch-film`, `scratchboard`, `screencast`, `security-xray`, `silent-film`, `simulation`, `spreadsheet`, `tabletop-apps`, `visual-investigation`, `white-model`, `woodcut`), interleaved gradient noise by Jorge Jimenez, the ACES filmic curve fit by Krzysztof Narkowicz, Ken Perlin's quintic fade, and the slope-damped noise sum for eroded terrain that Inigo Quilez describes (in `satellite-briefing`).

## Separately installed runtime tools

| Tool | Distribution in this repository | License information |
|---|---|---|
| Chrome / Chromium / Edge | Not bundled; executable selected by the user or SUPERINT_CHROME | The installed browser and its components retain their own vendor/upstream terms. Chrome version observed during the Windows demo render: 154.0.8037.98. |
| FFmpeg and ffprobe | Not bundled; invoked from PATH or SUPERINT_FFMPEG / SUPERINT_FFPROBE | Observed Windows tools: `9.0.2-full_build-www.gyan.dev`. License depends on the user-installed build and enabled libraries. Inspect that distribution's bundled notices and `ffmpeg -L` / `ffmpeg -buildconf` before redistributing it. |
| System/local fonts | Not bundled | Fonts retain their own licenses. Demo asset generation reads an installed font; it does not copy the font file. |

## Rust dependency inventory

| Package | Locked version | Declared license |
|---|---|---|
| adler2 | 2.0.1 | 0BSD OR MIT OR Apache-2.0 |
| aho-corasick | 1.1.5 | Unlicense OR MIT |
| anstream | 1.0.1 | MIT OR Apache-2.0 |
| anstyle-parse | 1.0.1 | MIT OR Apache-2.0 |
| anstyle-query | 1.1.6 | MIT OR Apache-2.0 |
| anstyle-wincon | 3.0.12 | MIT OR Apache-2.0 |
| anstyle | 1.0.15 | MIT OR Apache-2.0 |
| anyhow | 1.0.105 | MIT OR Apache-2.0 |
| async-tungstenite | 0.32.1 | MIT |
| atomic-waker | 1.1.2 | Apache-2.0 OR MIT |
| autocfg | 1.5.1 | Apache-2.0 OR MIT |
| axum-core | 0.5.6 | MIT |
| axum | 0.8.9 | MIT |
| base64 | 0.22.1 | MIT OR Apache-2.0 |
| base64 | 0.23.1 | MIT OR Apache-2.0 |
| bitflags | 1.3.2 | MIT/Apache-2.0 |
| bitflags | 2.13.2 | MIT OR Apache-2.0 |
| block-buffer | 0.10.4 | MIT OR Apache-2.0 |
| block-buffer | 0.12.1 | MIT OR Apache-2.0 |
| bumpalo | 3.20.4 | MIT OR Apache-2.0 |
| bytemuck | 1.25.2 | Zlib OR Apache-2.0 OR MIT |
| byteorder-lite | 0.1.0 | Unlicense OR MIT |
| bytes | 1.12.2 | MIT |
| cc | 1.12.0 | MIT OR Apache-2.0 |
| cfg_aliases | 0.2.2 | MIT |
| cfg-if | 1.0.5 | MIT OR Apache-2.0 |
| chromiumoxide_cdp | 0.9.1 | MIT OR Apache-2.0 |
| chromiumoxide_pdl | 0.9.1 | MIT OR Apache-2.0 |
| chromiumoxide_types | 0.9.1 | MIT OR Apache-2.0 |
| chromiumoxide | 0.9.1 | MIT OR Apache-2.0 |
| clap_builder | 4.6.10 | MIT OR Apache-2.0 |
| clap_derive | 4.6.9 | MIT OR Apache-2.0 |
| clap_lex | 1.1.2 | MIT OR Apache-2.0 |
| clap | 4.6.10 | MIT OR Apache-2.0 |
| colorchoice | 1.0.6 | MIT OR Apache-2.0 |
| const-oid | 0.10.3 | Apache-2.0 OR MIT |
| constant_time_eq | 0.6.2 | CC0-1.0 OR MIT-0 OR Apache-2.0 |
| core_detect | 1.0.0 | MIT/Apache-2.0 |
| core-foundation-sys | 0.8.7 | MIT OR Apache-2.0 |
| core-foundation | 0.10.1 | MIT OR Apache-2.0 |
| cpufeatures | 0.2.17 | MIT OR Apache-2.0 |
| cpufeatures | 0.3.1 | MIT OR Apache-2.0 |
| crc32fast | 1.5.6 | MIT OR Apache-2.0 |
| crypto-common | 0.1.7 | MIT OR Apache-2.0 |
| crypto-common | 0.2.2 | MIT OR Apache-2.0 |
| dasp_frame | 0.11.0 | MIT OR Apache-2.0 |
| dasp_sample | 0.11.0 | MIT OR Apache-2.0 |
| data-encoding | 2.11.1 | MIT |
| digest | 0.10.7 | MIT OR Apache-2.0 |
| digest | 0.11.3 | MIT OR Apache-2.0 |
| displaydoc | 0.2.7 | MIT OR Apache-2.0 |
| dunce | 1.0.5 | CC0-1.0 OR MIT-0 OR Apache-2.0 |
| dyn-clone | 1.0.20 | MIT OR Apache-2.0 |
| ebur128 | 0.1.11 | MIT |
| either | 1.19.0 | MIT OR Apache-2.0 |
| encoding_rs | 0.8.44 | (Apache-2.0 OR MIT) AND BSD-3-Clause |
| equivalent | 1.0.3 | Apache-2.0 OR MIT |
| errno | 0.3.15 | MIT OR Apache-2.0 |
| fastrand | 2.5.0 | Apache-2.0 OR MIT |
| fdeflate | 0.3.7 | MIT OR Apache-2.0 |
| find-msvc-tools | 0.1.16 | MIT OR Apache-2.0 |
| flate2 | 1.1.11 | MIT OR Apache-2.0 |
| fnv | 1.0.7 | Apache-2.0 / MIT |
| foreign-types-shared | 0.1.1 | MIT/Apache-2.0 |
| foreign-types | 0.3.2 | MIT/Apache-2.0 |
| form_urlencoded | 1.2.3 | MIT OR Apache-2.0 |
| futures-channel | 0.3.34 | MIT OR Apache-2.0 |
| futures-core | 0.3.34 | MIT OR Apache-2.0 |
| futures-executor | 0.3.34 | MIT OR Apache-2.0 |
| futures-io | 0.3.34 | MIT OR Apache-2.0 |
| futures-macro | 0.3.34 | MIT OR Apache-2.0 |
| futures-sink | 0.3.34 | MIT OR Apache-2.0 |
| futures-task | 0.3.34 | MIT OR Apache-2.0 |
| futures-timer | 3.0.4 | MIT/Apache-2.0 |
| futures-util | 0.3.34 | MIT OR Apache-2.0 |
| futures | 0.3.34 | MIT OR Apache-2.0 |
| generic-array | 0.14.7 | MIT |
| getrandom | 0.2.17 | MIT OR Apache-2.0 |
| getrandom | 0.3.4 | MIT OR Apache-2.0 |
| getrandom | 0.4.3 | MIT OR Apache-2.0 |
| h2 | 0.4.21 | MIT |
| hashbrown | 0.17.2 | MIT OR Apache-2.0 |
| heck | 0.5.0 | MIT OR Apache-2.0 |
| hex | 0.4.3 | MIT OR Apache-2.0 |
| hound | 3.5.1 | Apache-2.0 |
| http-body-util | 0.1.5 | MIT |
| http-body | 1.1.0 | MIT |
| http | 1.6.0 | MIT OR Apache-2.0 |
| httparse | 1.10.1 | MIT OR Apache-2.0 |
| httpdate | 1.0.3 | MIT OR Apache-2.0 |
| hybrid-array | 0.4.15 | MIT OR Apache-2.0 |
| hyper-rustls | 0.27.10 | Apache-2.0 OR ISC OR MIT |
| hyper-tls | 0.6.0 | MIT/Apache-2.0 |
| hyper-util | 0.1.21 | MIT |
| hyper | 1.13.0 | MIT |
| icu_collections | 2.4.0 | Unicode-3.0 |
| icu_locale_core | 2.4.0 | Unicode-3.0 |
| icu_normalizer_data | 2.4.0 | Unicode-3.0 |
| icu_normalizer | 2.4.0 | Unicode-3.0 |
| icu_properties_data | 2.4.0 | Unicode-3.0 |
| icu_properties | 2.4.0 | Unicode-3.0 |
| icu_provider | 2.4.0 | Unicode-3.0 |
| idna_adapter | 1.2.2 | Apache-2.0 OR MIT |
| idna | 1.1.0 | MIT OR Apache-2.0 |
| image | 0.25.10 | MIT OR Apache-2.0 |
| include_dir_macros | 0.7.4 | MIT |
| include_dir | 0.7.4 | MIT |
| indexmap | 2.14.2 | Apache-2.0 OR MIT |
| ipnet | 2.12.3 | MIT OR Apache-2.0 |
| is_terminal_polyfill | 1.70.2 | MIT OR Apache-2.0 |
| itoa | 1.0.19 | MIT OR Apache-2.0 |
| js-sys | 0.3.107 | MIT OR Apache-2.0 |
| libc | 0.2.191 | MIT OR Apache-2.0 |
| linux-raw-sys | 0.12.1 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT |
| litemap | 0.8.3 | Unicode-3.0 |
| lock_api | 0.4.14 | MIT OR Apache-2.0 |
| log | 0.4.35 | MIT OR Apache-2.0 |
| matchit | 0.8.4 | MIT AND BSD-3-Clause |
| memchr | 2.8.3 | Unlicense OR MIT |
| mime_guess | 2.0.5 | MIT |
| mime | 0.3.18 | MIT OR Apache-2.0 |
| miniz_oxide | 0.8.9 | MIT OR Zlib OR Apache-2.0 |
| miniz_oxide | 0.9.1 | MIT OR Zlib OR Apache-2.0 |
| mio | 1.2.5 | MIT |
| moxcms | 0.8.1 | BSD-3-Clause OR Apache-2.0 |
| multer | 3.1.0 | MIT |
| multiversion_no_op | 1.0.0 | Apache-2.0 OR MIT |
| native-tls | 0.2.18 | MIT OR Apache-2.0 |
| nix | 0.32.0 | MIT |
| num-traits | 0.2.19 | MIT OR Apache-2.0 |
| once_cell_polyfill | 1.70.2 | MIT OR Apache-2.0 |
| once_cell | 1.21.4 | MIT OR Apache-2.0 |
| openssl-macros | 0.1.1 | MIT/Apache-2.0 |
| openssl-probe | 0.2.2 | MIT OR Apache-2.0 |
| openssl-sys | 0.9.118 | MIT |
| openssl | 0.10.82 | Apache-2.0 |
| parking_lot_core | 0.9.12 | MIT OR Apache-2.0 |
| parking_lot | 0.12.5 | MIT OR Apache-2.0 |
| percent-encoding | 2.3.2 | MIT OR Apache-2.0 |
| pin-project-lite | 0.2.19 | Apache-2.0 OR MIT |
| pkg-config | 0.3.34 | MIT OR Apache-2.0 |
| png | 0.18.1 | MIT OR Apache-2.0 |
| potential_utf | 0.1.6 | Unicode-3.0 |
| ppv-lite86 | 0.2.21 | MIT OR Apache-2.0 |
| proc-macro2 | 1.0.107 | MIT OR Apache-2.0 |
| pxfm | 0.1.30 | BSD-3-Clause OR Apache-2.0 |
| quote | 1.0.47 | MIT OR Apache-2.0 |
| r-efi | 5.3.0 | MIT OR Apache-2.0 OR LGPL-2.1-or-later |
| r-efi | 6.0.0 | MIT OR Apache-2.0 OR LGPL-2.1-or-later |
| rand_chacha | 0.9.0 | MIT OR Apache-2.0 |
| rand_core | 0.9.5 | MIT OR Apache-2.0 |
| rand | 0.9.5 | MIT OR Apache-2.0 |
| redox_syscall | 0.5.18 | MIT |
| ref-cast-impl | 1.0.27 | MIT OR Apache-2.0 |
| ref-cast | 1.0.27 | MIT OR Apache-2.0 |
| regex-automata | 0.4.19 | MIT OR Apache-2.0 |
| regex-syntax | 0.8.12 | MIT OR Apache-2.0 |
| regex | 1.13.2 | MIT OR Apache-2.0 |
| reqwest | 0.13.5 | MIT OR Apache-2.0 |
| ring | 0.17.14 | Apache-2.0 AND ISC |
| rustix | 1.1.6 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT |
| rustls-pki-types | 1.16.0 | MIT OR Apache-2.0 |
| rustls-webpki | 0.103.17 | ISC |
| rustls | 0.23.48 | Apache-2.0 OR ISC OR MIT |
| rustversion | 1.0.23 | MIT OR Apache-2.0 |
| ryu | 1.0.23 | Apache-2.0 OR BSL-1.0 |
| same-file | 1.0.6 | Unlicense/MIT |
| schannel | 0.1.30 | MIT |
| schemars_derive | 1.2.3 | MIT |
| schemars | 1.2.3 | MIT |
| scopeguard | 1.2.0 | MIT OR Apache-2.0 |
| security-framework-sys | 2.17.0 | MIT OR Apache-2.0 |
| security-framework | 3.7.0 | MIT OR Apache-2.0 |
| serde_core | 1.0.229 | MIT OR Apache-2.0 |
| serde_derive_internals | 0.30.0 | MIT OR Apache-2.0 |
| serde_derive | 1.0.229 | MIT OR Apache-2.0 |
| serde_json | 1.0.154 | MIT OR Apache-2.0 |
| serde_path_to_error | 0.1.20 | MIT OR Apache-2.0 |
| serde_spanned | 1.1.3 | MIT OR Apache-2.0 |
| serde_urlencoded | 0.7.1 | MIT/Apache-2.0 |
| serde | 1.0.229 | MIT OR Apache-2.0 |
| sha1 | 0.10.7 | MIT OR Apache-2.0 |
| sha2 | 0.11.3 | MIT OR Apache-2.0 |
| shlex | 2.0.1 | MIT OR Apache-2.0 |
| signal-hook-registry | 1.4.8 | MIT OR Apache-2.0 |
| simd-adler32 | 0.3.10 | MIT |
| simdutf8 | 0.1.5 | MIT OR Apache-2.0 |
| slab | 0.4.12 | MIT |
| smallvec | 1.16.6 | MIT OR Apache-2.0 |
| socket2 | 0.6.5 | MIT OR Apache-2.0 |
| spin | 0.9.9 | MIT |
| stable_deref_trait | 1.2.1 | MIT OR Apache-2.0 |
| strsim | 0.11.1 | MIT |
| subtle | 2.6.1 | BSD-3-Clause |
| syn | 2.0.119 | MIT OR Apache-2.0 |
| syn | 3.0.10 | MIT OR Apache-2.0 |
| sync_wrapper | 1.0.2 | Apache-2.0 |
| synstructure | 0.14.0 | MIT |
| tempfile | 3.27.0 | MIT OR Apache-2.0 |
| thiserror-impl | 2.0.21 | MIT OR Apache-2.0 |
| thiserror | 2.0.21 | MIT OR Apache-2.0 |
| tinystr | 0.8.5 | Unicode-3.0 |
| tokio-macros | 2.7.2 | MIT |
| tokio-native-tls | 0.3.1 | MIT |
| tokio-rustls | 0.26.6 | MIT OR Apache-2.0 |
| tokio-stream | 0.1.19 | MIT |
| tokio-util | 0.7.20 | MIT |
| tokio | 1.54.1 | MIT |
| toml_datetime | 1.1.3+spec-1.1.0 | MIT OR Apache-2.0 |
| toml_parser | 1.1.7+spec-1.1.0 | MIT OR Apache-2.0 |
| toml_writer | 1.2.0+spec-1.1.0 | MIT OR Apache-2.0 |
| toml | 1.2.3+spec-1.1.0 | MIT OR Apache-2.0 |
| tower-http | 0.6.11 | MIT |
| tower-layer | 0.3.3 | MIT |
| tower-service | 0.3.3 | MIT |
| tower | 0.5.3 | MIT |
| tracing-attributes | 0.1.31 | MIT |
| tracing-core | 0.1.36 | MIT |
| tracing | 0.1.44 | MIT |
| try-lock | 0.2.5 | MIT |
| tungstenite | 0.28.0 | MIT OR Apache-2.0 |
| typed-path | 0.13.0 | MIT OR Apache-2.0 |
| typenum | 1.20.1 | MIT OR Apache-2.0 |
| unicase | 2.10.0 | MIT OR Apache-2.0 |
| unicode-ident | 1.0.27 | (MIT OR Apache-2.0) AND Unicode-3.0 |
| untrusted | 0.9.0 | ISC |
| url | 2.5.9 | MIT OR Apache-2.0 |
| utf_types | 1.0.0 | Apache-2.0 OR MIT |
| utf-8 | 0.7.6 | MIT OR Apache-2.0 |
| utf8_iter | 1.1.0 | Apache-2.0 OR MIT |
| utf8parse | 0.2.2 | Apache-2.0 OR MIT |
| uuid | 1.29.3 | Apache-2.0 OR MIT |
| vcpkg | 0.2.15 | MIT/Apache-2.0 |
| version_check | 0.9.5 | MIT/Apache-2.0 |
| walkdir | 2.5.1 | Unlicense/MIT |
| want | 0.3.2 | MIT |
| wasi | 0.11.1+wasi-snapshot-preview1 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT |
| wasip2 | 1.0.4+wasi-0.2.12 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT |
| wasm-bindgen-futures | 0.4.80 | MIT OR Apache-2.0 |
| wasm-bindgen-macro-support | 0.2.130 | MIT OR Apache-2.0 |
| wasm-bindgen-macro | 0.2.130 | MIT OR Apache-2.0 |
| wasm-bindgen-shared | 0.2.130 | MIT OR Apache-2.0 |
| wasm-bindgen | 0.2.130 | MIT OR Apache-2.0 |
| wasm-streams | 0.5.0 | MIT OR Apache-2.0 |
| web-sys | 0.3.107 | MIT OR Apache-2.0 |
| which | 8.0.6 | MIT |
| winapi-util | 0.1.11 | Unlicense OR MIT |
| windows_aarch64_gnullvm | 0.52.6 | MIT OR Apache-2.0 |
| windows_aarch64_msvc | 0.52.6 | MIT OR Apache-2.0 |
| windows_i686_gnu | 0.52.6 | MIT OR Apache-2.0 |
| windows_i686_gnullvm | 0.52.6 | MIT OR Apache-2.0 |
| windows_i686_msvc | 0.52.6 | MIT OR Apache-2.0 |
| windows_x86_64_gnu | 0.52.6 | MIT OR Apache-2.0 |
| windows_x86_64_gnullvm | 0.52.6 | MIT OR Apache-2.0 |
| windows_x86_64_msvc | 0.52.6 | MIT OR Apache-2.0 |
| windows-link | 0.2.1 | MIT OR Apache-2.0 |
| windows-link | 0.101.0 | MIT OR Apache-2.0 |
| windows-registry | 0.6.1 | MIT OR Apache-2.0 |
| windows-result | 0.4.1 | MIT OR Apache-2.0 |
| windows-strings | 0.5.1 | MIT OR Apache-2.0 |
| windows-sys | 0.52.0 | MIT OR Apache-2.0 |
| windows-sys | 0.61.2 | MIT OR Apache-2.0 |
| windows-sys | 0.101.0 | MIT OR Apache-2.0 |
| windows-targets | 0.52.6 | MIT OR Apache-2.0 |
| winnow | 1.0.5 | MIT |
| winresource | 0.1.34 | MIT |
| wit-bindgen | 0.57.1 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT |
| writeable | 0.6.4 | Unicode-3.0 |
| yoke-derive | 0.8.4 | Unicode-3.0 |
| yoke | 0.8.4 | Unicode-3.0 |
| zerocopy-derive | 0.8.66 | BSD-2-Clause OR Apache-2.0 OR MIT |
| zerocopy | 0.8.66 | BSD-2-Clause OR Apache-2.0 OR MIT |
| zerofrom-derive | 0.1.8 | Unicode-3.0 |
| zerofrom | 0.1.8 | Unicode-3.0 |
| zeroize_derive | 1.5.0 | Apache-2.0 OR MIT |
| zeroize | 1.9.2 | Apache-2.0 OR MIT |
| zerotrie | 0.2.5 | Unicode-3.0 |
| zerovec-derive | 0.11.7 | Unicode-3.0 |
| zerovec | 0.11.9 | Unicode-3.0 |
| zip | 9.9.0 | MIT |
| zlib-rs | 0.6.9 | Zlib |
| zmij | 1.0.23 | MIT |
| zune-core | 0.5.4 | MIT OR Apache-2.0 OR Zlib |
| zune-jpeg | 0.5.15 | MIT OR Apache-2.0 OR Zlib |

## Studio build dependency inventory

| Package | Locked version | Declared license |
|---|---|---|
| @jridgewell/gen-mapping | 0.3.13 | MIT |
| @jridgewell/remapping | 2.3.5 | MIT |
| @jridgewell/resolve-uri | 3.1.3 | MIT |
| @jridgewell/sourcemap-codec | 1.6.0 | MIT |
| @jridgewell/trace-mapping | 0.3.31 | MIT |
| @oxc-project/types | 0.160.0 | MIT |
| @rolldown/binding-android-arm-eabi | 1.3.4 | MIT |
| @rolldown/binding-android-arm64 | 1.3.4 | MIT |
| @rolldown/binding-darwin-arm64 | 1.3.4 | MIT |
| @rolldown/binding-darwin-x64 | 1.3.4 | MIT |
| @rolldown/binding-freebsd-x64 | 1.3.4 | MIT |
| @rolldown/binding-linux-arm-gnueabihf | 1.3.4 | MIT |
| @rolldown/binding-linux-arm64-gnu | 1.3.4 | MIT |
| @rolldown/binding-linux-arm64-musl | 1.3.4 | MIT |
| @rolldown/binding-linux-ppc64-gnu | 1.3.4 | MIT |
| @rolldown/binding-linux-s390x-gnu | 1.3.4 | MIT |
| @rolldown/binding-linux-x64-gnu | 1.3.4 | MIT |
| @rolldown/binding-linux-x64-musl | 1.3.4 | MIT |
| @rolldown/binding-openharmony-arm64 | 1.3.4 | MIT |
| @rolldown/binding-wasm32-wasi | 1.3.4 | MIT |
| @rolldown/binding-win32-arm64-msvc | 1.3.4 | MIT |
| @rolldown/binding-win32-x64-msvc | 1.3.4 | MIT |
| @rolldown/pluginutils | 1.1.1 | MIT |
| @sveltejs/acorn-typescript | 1.0.13 | MIT |
| @sveltejs/load-config | 0.2.3 | MIT |
| @sveltejs/vite-plugin-svelte | 7.3.3 | MIT |
| @types/estree | 1.0.11 | MIT |
| @typescript/typescript-aix-ppc64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-darwin-arm64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-darwin-x64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-freebsd-arm64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-freebsd-x64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-linux-arm | 7.0.2 | Apache-2.0 |
| @typescript/typescript-linux-arm64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-linux-loong64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-linux-mips64el | 7.0.2 | Apache-2.0 |
| @typescript/typescript-linux-ppc64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-linux-riscv64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-linux-s390x | 7.0.2 | Apache-2.0 |
| @typescript/typescript-linux-x64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-netbsd-arm64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-netbsd-x64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-openbsd-arm64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-openbsd-x64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-sunos-x64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-win32-arm64 | 7.0.2 | Apache-2.0 |
| @typescript/typescript-win32-x64 | 7.0.2 | Apache-2.0 |
| acorn | 8.19.0 | MIT |
| aria-query | 5.3.1 | Apache-2.0 |
| axobject-query | 4.1.0 | Apache-2.0 |
| chokidar | 4.0.3 | MIT |
| clsx | 2.1.1 | MIT |
| detect-libc | 2.1.2 | Apache-2.0 |
| devalue | 6.0.4 | MIT |
| esm-env | 1.2.2 | MIT |
| esrap | 2.4.2 | MIT |
| fdir | 6.5.0 | MIT |
| fsevents | 2.3.3 | MIT |
| is-reference | 3.0.3 | MIT |
| lightningcss-android-arm64 | 1.33.0 | MPL-2.0 |
| lightningcss-darwin-arm64 | 1.33.0 | MPL-2.0 |
| lightningcss-darwin-x64 | 1.33.0 | MPL-2.0 |
| lightningcss-freebsd-x64 | 1.33.0 | MPL-2.0 |
| lightningcss-linux-arm-gnueabihf | 1.33.0 | MPL-2.0 |
| lightningcss-linux-arm64-gnu | 1.33.0 | MPL-2.0 |
| lightningcss-linux-arm64-musl | 1.33.0 | MPL-2.0 |
| lightningcss-linux-x64-gnu | 1.33.0 | MPL-2.0 |
| lightningcss-linux-x64-musl | 1.33.0 | MPL-2.0 |
| lightningcss-win32-arm64-msvc | 1.33.0 | MPL-2.0 |
| lightningcss-win32-x64-msvc | 1.33.0 | MPL-2.0 |
| lightningcss | 1.33.0 | MPL-2.0 |
| locate-character | 3.0.0 | MIT |
| magic-string | 0.30.21 | MIT |
| mri | 1.2.0 | MIT |
| nanoid | 3.3.20 | MIT |
| napi-windows-process-start-time | 0.1.0 | MIT |
| obug | 3.0.0 | MIT |
| picocolors | 1.1.1 | ISC |
| picomatch | 4.0.7 | MIT |
| postcss | 8.5.34 | MIT |
| prettier-plugin-svelte | 4.2.0 | MIT |
| prettier | 3.10.2 | MIT |
| readdirp | 4.1.2 | MIT |
| rolldown | 1.3.4 | MIT |
| sade | 1.8.1 | MIT |
| source-map-js | 1.3.0 | BSD-3-Clause |
| svelte-check | 4.7.9 | MIT |
| svelte | 5.60.2 | MIT |
| tinyglobby | 0.2.17 | MIT |
| typescript | 6.0.3 | Apache-2.0 |
| typescript | 7.0.2 | Apache-2.0 |
| vite | 8.4.1 | MIT |
| vitefu | 1.1.4 | MIT |
| zimmerframe | 1.1.5 | MIT |

## Lockfile entries without a locally installed license file

The following entries have no matching top-level license file in the local package installation used to assemble the text bundle. Most are optional binaries for platforms other than Windows. Their declared licenses remain listed above; their package distributions must accompany any redistribution that includes them.

- Rust: dasp_frame 0.11.0
- Rust: dasp_sample 0.11.0
- Rust: r-efi 5.3.0
- Rust: r-efi 6.0.0
- npm: @rolldown/binding-android-arm-eabi 1.3.4
- npm: @rolldown/binding-android-arm64 1.3.4
- npm: @rolldown/binding-darwin-arm64 1.3.4
- npm: @rolldown/binding-darwin-x64 1.3.4
- npm: @rolldown/binding-freebsd-x64 1.3.4
- npm: @rolldown/binding-linux-arm-gnueabihf 1.3.4
- npm: @rolldown/binding-linux-arm64-gnu 1.3.4
- npm: @rolldown/binding-linux-arm64-musl 1.3.4
- npm: @rolldown/binding-linux-ppc64-gnu 1.3.4
- npm: @rolldown/binding-linux-s390x-gnu 1.3.4
- npm: @rolldown/binding-linux-x64-gnu 1.3.4
- npm: @rolldown/binding-linux-x64-musl 1.3.4
- npm: @rolldown/binding-openharmony-arm64 1.3.4
- npm: @rolldown/binding-wasm32-wasi 1.3.4
- npm: @rolldown/binding-win32-arm64-msvc 1.3.4
- npm: @rolldown/binding-win32-x64-msvc 1.3.4
- npm: @typescript/typescript-aix-ppc64 7.0.2
- npm: @typescript/typescript-darwin-arm64 7.0.2
- npm: @typescript/typescript-darwin-x64 7.0.2
- npm: @typescript/typescript-freebsd-arm64 7.0.2
- npm: @typescript/typescript-freebsd-x64 7.0.2
- npm: @typescript/typescript-linux-arm 7.0.2
- npm: @typescript/typescript-linux-arm64 7.0.2
- npm: @typescript/typescript-linux-loong64 7.0.2
- npm: @typescript/typescript-linux-mips64el 7.0.2
- npm: @typescript/typescript-linux-ppc64 7.0.2
- npm: @typescript/typescript-linux-riscv64 7.0.2
- npm: @typescript/typescript-linux-s390x 7.0.2
- npm: @typescript/typescript-linux-x64 7.0.2
- npm: @typescript/typescript-netbsd-arm64 7.0.2
- npm: @typescript/typescript-netbsd-x64 7.0.2
- npm: @typescript/typescript-openbsd-arm64 7.0.2
- npm: @typescript/typescript-openbsd-x64 7.0.2
- npm: @typescript/typescript-sunos-x64 7.0.2
- npm: @typescript/typescript-win32-arm64 7.0.2
- npm: fsevents 2.3.3
- npm: is-reference 3.0.3
- npm: lightningcss-android-arm64 1.33.0
- npm: lightningcss-darwin-arm64 1.33.0
- npm: lightningcss-darwin-x64 1.33.0
- npm: lightningcss-freebsd-x64 1.33.0
- npm: lightningcss-linux-arm-gnueabihf 1.33.0
- npm: lightningcss-linux-arm64-gnu 1.33.0
- npm: lightningcss-linux-arm64-musl 1.33.0
- npm: lightningcss-linux-x64-gnu 1.33.0
- npm: lightningcss-linux-x64-musl 1.33.0
- npm: lightningcss-win32-arm64-msvc 1.33.0
- npm: locate-character 3.0.0
