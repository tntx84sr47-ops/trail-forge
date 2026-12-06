# W-B3 Godot exports + FPS table (WORLD, 2026-12-06)

Godot 4.5.1 stable official, with export templates 4.5.1 (only the Windows x86_64, Linux x86_64 and iOS templates were installed). Presets: `godot/export_presets.cfg`. `data/*.json` and `data/*.bin` are plain files, so the presets list them in `include_filter`.

## Builds (made in the WORLD cloud session, Linux x86_64)
| target | command | result |
|---|---|---|
| Windows x86_64 | `godot --headless --path godot --export-release "Windows Desktop" export/windows/TrailFrontier.exe` | **OK**: one 100.7 MB `.exe` with the pck embedded; the world data is inside (checked by searching the binary). Not run here: no Windows and no Wine in this session |
| Linux x86_64 | `… --export-release "Linux" export/linux/TrailFrontier.x86_64` | **OK**: 74.1 MB; runs, loads the world, screenshot and bench below |
| iOS | `… --export-release "iOS" export/ios/TrailFrontier.ipa` (preset: export project only) | **BLOCKED here**: Godot 4.5.1 on Linux refuses the preset with an empty "configuration errors" message, even with an Apple Team ID placeholder. Building and signing an iOS app needs macOS + Xcode + the owner's Apple Team ID anyway. The preset is committed: on a Mac, put the Team ID in the iOS preset and export |

The binaries are not committed (100 MB). Rebuild them with the commands above. A GitHub Actions export job could produce them per release; it downloads about 1.4 GB of templates per run.

## FPS table
FPS is measured in real time (`--bench=15`: frames 31+, wall clock per frame), with the hero at spawn on world v1 seed 42: 1 467 trees, 229 rocks, 14 buildings, 1.28 M terrain triangles at full detail.

| device | renderer | resolution | terrain LOD | FPS mean | 1 % low |
|---|---|---|---|---|---|
| this cloud VM (4 vCPU, no GPU) | Mesa llvmpipe (software GL, CPU) | 1920×1080 | off | 1.3 | 1.1 |
| this cloud VM | llvmpipe | 1920×1080 | **on** | **2.0** | 1.8 |
| this cloud VM | llvmpipe | 1280×720 | off | 1.9 | 1.7 |
| this cloud VM | llvmpipe | 1280×720 | **on** | **3.3** | 2.7 |
| this cloud VM, headless (no rendering) | none | — | on | 145 | 144 |
| Windows PC (owner) | GPU, gl_compatibility | 1920×1080 | on | *needs the device* | |
| iPhone 17 Pro Max / iPad | Metal via gl_compatibility | native | on | *needs a Mac build* | |

How to read it:
- Simulation, physics and scripts are cheap: 145 FPS headless.
- On the software renderer all the time goes into geometry and shadows. Terrain LOD (every 1st / 5th / 25th sample at 0–160 / 160–450 / 450+ m, `visibility_range`) gives +55–75 %.
- A real GPU will be far faster. These rows only show the relative gain; they are not device numbers.

**Correction:** W-B1 reported "7.5 FPS mean". That was wrong: the bench summed Godot's process delta, which Godot clamps to 8 physics steps (0.133 s) on slow frames. The bench now uses wall-clock time.
