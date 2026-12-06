# V5 shoulder workstation: isolated owner review

Local-only owner and anatomy-review build. No change to customer-facing
PhysioSidekick, its sealed packages or protected preview. The prior
Alvar reviews and [V4 measurements](ALVAR-SHOULDER-V4-SURFACE-REVIEW-2026-12-06.md)
still apply. No new geometry or anatomical sign-off.

## Desktop and mobile viewer

- Selection turns the active muscle blue in both natural and ID palettes,
  with slight colour muting (not opacity reduction) on other muscles.
  Neutral bone, layer visibility and individual opacity are independent.
  Click empty scene or use Clear selection to restore the palette.
  Fine-pointer desktop hover has a lighter-blue **surface rim**, not an
  outline mesh that moves or offsets the surface. Hit-testing is throttled
  for hover and disabled on touch/drag. Touch and mouse share selection.
- Hide panels for a larger canvas; the Structures and Selected structure
  information panels can collapse independently. The 3D-first layout
  keeps focus, clear selection and Reset All next to the viewer. The
  fullscreen target includes both panels; a mobile-size in-page fallback
  is dismissible with Escape and restores focus. Reduced-motion
  preference disables animated presets. Natural, identification and
  optional dark scene modes make no anatomical claims.
- Source preset axes mapping: Alvar's native data are indexed
  superior/inferior, posterior/anterior, and left/right in the HDF5
  array used here. World +Y is superior, +Z anterior and −X subject
  right, using the same basis change for muscles and bone. Camera
  positions look toward the crop from +Z anterior, −Z posterior,
  −X right lateral, +X medial, +Y superior and −Y inferior. Pole views
  use an explicit nonparallel up vector. The six interactive cube faces
  are screen cues driven by the inverse camera rotation; separate six
  text buttons are keyboard-accessible. The [v17 README](https://zenodo.org/records/14901199/files/README.md?download=1)
  supplies source orientation, not independently verified anatomical
  landmarks.
- Default camera changes through smooth pose interpolation and respects
  reduced-motion preference. Keyboard-accessible focus and mouse
  double-click / touch double-tap frame the picked muscle. Automatic
  framing is opt-in to avoid jumping away from context. Drag rotates,
  right mouse/two fingers pans and scroll/pinch zooms. Reset clears the
  active muscle and restores view, layer visibility, opacity, palette
  and original surfaces within the loaded bone detail mode. It doesn't
  re-download geometry or exit fullscreen.
- The panel separates typical origin, insertion, nerve supply, primary
  action and functional context. Conditional secondary contributions
  for infraspinatus/subscapularis cite
  [Otis et al.](https://pubmed.ncbi.nlm.nih.gov/8175814/). Context sources
  add [elevation](https://pubmed.ncbi.nlm.nih.gov/11415669/),
  [axial rotation](https://pubmed.ncbi.nlm.nih.gov/21064160/) and
  [subregional cadaveric measurements](https://pubmed.ncbi.nlm.nih.gov/37429101/).
  These are educational descriptions, not individual attachment markers,
  exercise advice or treatment claims. All 22 rows in the review
  checklist remain pending independent review.

## Geometry, rendering and scope

Raw positions and surfaces were not regenerated or edited for V5. The
V3 lower-triangle bone is still a visibly designated alternative; V4
smoothing is a distinct optional original-mode comparison at the same
camera, lighting and palette. The measured V4 maximum shift remains
0.160 mm, no reclassified source voxels/faces removed, and a teres
minor volume proxy change of +0.0012%; no enclosed volumes are claimed
for the open or non-manifold layers. V5's new shading controls and rim
do not move any vertices or imply fibres, origins, insertions or tendons.

Kept Three.js r186 MIT (notice in ZIP), perspective-independent
orthographic views and standard soft directional lighting. Rim lighting
doesn't require extra WebGL contexts or a compositing pass; no fake
shadows are placed on a joint or between tissue surfaces. Bone
transparency still uses standard depth sorting, not a trustworthy
contact rendering. Depth, opacities and optional natural palette are
viewing aids. Source and derivative asset
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
terms and all original notices are retained.

The four right cuff muscles remain the **only muscle meshes** loaded.
Their deep cuff layer and unnamed bone are individually viewable as
before. The prior native probes detected named deltoid, teres major,
biceps and triceps candidates but some reach outside the window. The
superficial candidate list is not a working mesh toggle. Next defensible
geometry step is a deltoid-specific widened ROI under the same source
frame, prove end boundaries, then split the constituent parts into
selectable roles after review. Do not compare partial named arm muscles
as if complete. No source masks for individual scapula/humerus/clavicle/
ribs were released. A future same-source manual multi-plane cut needs
independent labels, constituent segmentation evidence and a named
landmark protocol. No further processing of the 398-label corpus.

## Local launch and review boundary

The macOS launch script resolves its own folder and uses Python 3 to
bind port 0 on 127.0.0.1. It opens that exact loopback address in the
default browser on macOS; no guessing ports or moving files. Only the
static viewer's allowlisted files are served, no directory listings,
cross-host access or remote provider requests. Stop the process with
Control+C. The local browser renderer does not authenticate, deploy,
write accounts or contact APIs. Reference links leave the local viewer
only when chosen. Review ZIP has prebuilt files; no Node install needed.
Maintenance build under `qa/alvar-shoulder-v5` combines isolated source
and the hash-preserved V4 geometry files. This is not a commercial
readiness or Sidekick+ inclusion approval.

## Verification and paired local benchmark

A 1050 × 950 software-WebGL Chromium run with the same starting camera,
visible layers and colours loaded the two detail modes on fresh pages:

| Mode | Compressed geometry initially fetched | Ready time | Tracked CPU mesh arrays | Drawn triangles |
| --- | ---: | ---: | ---: | ---: |
| Original | 14.10 MB | 4.48 s | 56.3 MiB | 1,970,736 |
| Lighter bone | 8.70 MB | 2.81 s | 34.5 MiB | 1,208,052 |

Both 12-interval medians were 16.7 ms, p95 16.7/16.8 ms respectively.
This is a short software-browser measurement, not sustained GPU FPS,
real mobile latency or a statistically established frame-rate gain. Counted
CPU position/index/normal and raw arrays are not browser total memory or
GPU VRAM. The optional B asset is fetched only when enabled and is not
counted here. Lighter bone reduces payload and initial tracked memory;
it remains a measured unapproved alternative. Original versus B stays
at an identical recorded camera, projection, light and palette; Reset
All restored A.

Local checks: blue rendered after a layer-list selection and actual
canvas raycast; deselect restored colours without overwriting opacity
or visibility; 8,624 saturated-blue pixels in a sample isolated view;
~28.4 ms from one desktop pointer-up to observed selection text change
(not presentation/input-to-photon). Pointer state triggered desktop rim,
and touchscreen double-tap framed in 844 × 390 landscape emulation.
Selection, isolation, opacity, layer visibility, reset, the six presets,
cube front selection, collapsible panels, native fullscreen and
unsupported-fullscreen Escape/focus return were exercised. Same-launcher
port tests used an arbitrary working directory and loopback bound
addresses. Physical iPhone/Android and independently reviewed anatomy
still outstanding.
