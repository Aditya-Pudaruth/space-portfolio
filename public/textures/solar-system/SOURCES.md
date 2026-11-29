# Planet texture attribution

Original author: **Solar System Scope / INOVE**.

Source collection: https://www.solarsystemscope.com/textures/

License: **Creative Commons Attribution 4.0 International (CC BY 4.0)**,
https://creativecommons.org/licenses/by/4.0/

The originals may be used, adapted, and redistributed with attribution under that
license. The original authors do not endorse this portfolio. Source maps are
based on NASA imagery and elevation data, with artistic adjustments and some
reconstructed areas, as explained on the collection page.

| Source filename | Original dimensions | Portfolio assets |
| --- | --- | --- |
| 8k_sun.jpg | 4096 × 2048 | 4k_sun.jpg, 2k_sun.jpg |
| 8k_earth_daymap.jpg | 8192 × 4096 | 4k_earth_daymap.jpg, 2k_earth_daymap.jpg, 2k_earth_roughness.jpg |
| 8k_earth_clouds.jpg | 8192 × 4096 | 4k_earth_clouds.jpg, 2k_earth_clouds.jpg |
| 2k_earth_nightmap.jpg | 2048 × 1024 | 2k_earth_nightmap.jpg |
| 8k_mars.jpg | 8192 × 4096 | 4k_mars.jpg, 2k_mars.jpg, 2k_mars_relief.jpg |
| 8k_jupiter.jpg | 4096 × 2048 | 4k_jupiter.jpg, 2k_jupiter.jpg |
| 8k_saturn.jpg | 4096 × 2048 | 4k_saturn.jpg, 2k_saturn.jpg |
| 2k_saturn_ring_alpha.png | 2048 × 125 | 2k_saturn_ring_alpha.png |
| 2k_neptune.jpg | 2048 × 1024 | 2k_neptune.jpg |
| 2k_moon.jpg | 2048 × 1024 | 2k_moon.jpg |

Each original download URL is
`https://www.solarsystemscope.com/textures/download/<source filename>`.
Despite their filenames, the downloaded Sun, Jupiter, and Saturn originals
contain 4096 × 2048 pixels; the portfolio does not upscale them.

Changes: high resolution originals are resized with bicubic filtering and
recompressed as JPEG. The Earth roughness mask is inferred from the day map's
blue ocean colors. The Mars relief mask is a low contrast grayscale adaptation
of its surface colors. These supporting masks are artistic approximations, not
measured elevation data. Night, Neptune, Moon, and ring maps are unmodified.

The Moon map was downloaded on 22 November 2026 from
`https://www.solarsystemscope.com/textures/download/2k_moon.jpg` under the same
CC BY 4.0 license. All other moon surfaces, asteroid shapes, spacecraft, and
particle materials are original procedural interpretations generated in code,
not NASA/USGS texture maps. Scientific references and presentation compromises
are listed in `public/texture-credits.html#orbital-systems` and in
`src/scene/OrbitalMechanics.ts`.

To reproduce the bundled assets on Windows, run from the project directory:

```powershell
pwsh -File ./scripts/prepare-planet-textures.ps1 -Download
```

This downloads originals to the ignored `.asset-cache/solar-system` directory
and prepares the shipped 4K and 2K files. It uses Windows System.Drawing and
adds no application dependencies. All maps are served locally at runtime.
