# What belongs to others

The [MIT licence](LICENSE) covers everything that was made for this project: the code, the models, the textures, the sounds, the music and the recordings of the voices. It does not cover what is listed here.

## Map data

The pictures and heights in `public/atlas/` are made from open data by `tools/atlas/`. They keep the licences of their owners, also in the versions changed here. Whoever passes them on has to pass on these notices.

| Data                                                                                                                                                    | Used for                                                                | Licence and notice                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [EOxCloudless 2016](https://cloudless.eox.at)                                                                                                           | satellite pictures of today; the pictures of 1420 are painted over them | EOxCloudless by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016), [Creative Commons Attribution 4.0 International License](https://creativecommons.org/licenses/by/4.0/).                                                                                                                                                |
| [Copernicus DEM GLO-90](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM) | heights of the land                                                     | Produced using Copernicus WorldDEM™-90 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM™-90. |
| [Natural Earth](https://www.naturalearthdata.com)                                                                                                       | borders, rivers, names of towns                                         | Public domain.                                                                                                                                                                                                                                                                                                                                 |

Changes made: the colours of the satellite pictures are adjusted, the heights are raised a little, and in the pictures of 1420 today's towns, canals and reservoirs are painted out. Later years of EOxCloudless have a stricter licence and must not replace the pictures of 2016.

Neither the project nor its author is connected with, or endorsed by, any of these organisations.

## Delivered with the site

| Package                                                                             | Version | Licence                   |
| ----------------------------------------------------------------------------------- | ------- | ------------------------- |
| [three.js](https://threejs.org)                                                     | 0.188.0 | MIT                       |
| [meshoptimizer](https://github.com/zeux/meshoptimizer), the decoder inside three.js | 1.3     | MIT                       |
| [Amiri](https://github.com/aliftype/amiri), through `@fontsource/amiri`             | 5.3.1   | SIL Open Font License 1.1 |

Two steps of the picture follow the published code of others. They are written anew in `src/core/picture/grade.js`:

| Method                                                                                                 | By                                   | Licence |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------ | ------- |
| sharpening, RCAS from [FidelityFX Super Resolution](https://github.com/GPUOpen-Effects/FidelityFX-FSR) | Advanced Micro Devices, Inc.         | MIT     |
| contrast curve, [Minimal AgX](https://iolite-engine.com/blog_posts/minimal_agx_implementation)         | Missing Deadlines (Benjamin Wrensch) | MIT     |

The temporal upscaling in `src/core/picture/upscale.js` follows the TAAUNode of three.js and the idea of FSR 2, without its code. AgX itself is by Troy Sobotka.

The full texts are in [`public/third-party-licences.txt`](public/third-party-licences.txt), which is published together with the site.

## The voices

Nobody was recorded for `public/voices/`. The English lines are spoken by [Kokoro 82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0, hexgrad), the Uzbek ones by the [Uzbek fine-tune](https://huggingface.co/Abduqayum/uzbek-tts-natural-speech-chatterbox) (MIT, Abduqayum) of [Chatterbox](https://github.com/resemble-ai/chatterbox) (MIT, Resemble AI) with voices modelled on the synthetic ones of Kokoro. Chatterbox leaves an inaudible mark in its recordings that tells they were made by a machine. `tools/voices/kokoro` uses [FluidAudio](https://github.com/FluidInference/FluidAudio) (Apache 2.0). The models are not part of this repository.

## Used only to build and test

| Package                                            | Version         | Licence                                                |
| -------------------------------------------------- | --------------- | ------------------------------------------------------ |
| [Vite](https://vite.dev)                           | 8.4.5           | MIT                                                    |
| [sharp](https://sharp.pixelplumbing.com)           | 0.35.6          | Apache-2.0; its libvips binaries are LGPL-3.0-or-later |
| [puppeteer-core](https://pptr.dev)                 | 26.3.0          | Apache-2.0                                             |
| [ESLint](https://eslint.org) and `@eslint/js`      | 10.17.0, 10.0.1 | MIT                                                    |
| [typescript-eslint](https://typescript-eslint.io)  | 8.77.0          | MIT                                                    |
| [TypeScript](https://www.typescriptlang.org)       | 5.9.3           | Apache-2.0                                             |
| [globals](https://github.com/sindresorhus/globals) | 17.15.1         | MIT                                                    |
| [Prettier](https://prettier.io)                    | 3.10.3          | MIT                                                    |

The packages these bring along are listed with their licences in `package-lock.json`.

To make models and textures again, and only for that: [Blender](https://www.blender.org) 5.2 (GPL-2.0-or-later) and the [numpy](https://numpy.org) inside it (BSD-3-Clause). What they make belongs to this project.

## Used for reference only

The Turkestan Album of 1871-72 and photographs on Wikimedia Commons, including those by Arian Zwegers (CC BY 2.0), were looked at while building. None of them is in this repository or in the site.
