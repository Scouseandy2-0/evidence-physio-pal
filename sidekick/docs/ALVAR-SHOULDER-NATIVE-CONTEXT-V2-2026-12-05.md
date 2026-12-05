# Alvar shoulder review v2: native 3D context

**Private, local-only reviewer build.** No change to PhysioSidekick routes,
atlas assets, deployment or release package. No external review or anatomy
approval. The [v1 audit and licence analysis](ALVAR-REVIEW-AND-PRIVATE-SYNC-HANDOFF-2026-12-05.md)
still governs; [new kit source](../qa/alvar-shoulder-v2/) is isolated in QA.

## Native geometry and bone identity

The [Alvar v17 data](https://zenodo.org/records/14901199) and
[primary paper](https://acris.aalto.fi/ws/portalfiles/portal/198059338/Alvar_whole-body_mode.pdf)
describe distinguishable cortical and cancellous tissue, not a published
individual-bone segmentation. The [version README](https://zenodo.org/records/14901199/files/README.md?download=1)
documents anatomical array directions and spacing. V2 reuses the byte-exact
v1 raw muscle artifact (SHA-256
`94eec6e982477cac69b68ae659f1a1c73e26bcd25055e4d78370900183cbaa4f`).
The HDF5 tissue and muscle volumes agree in shape and voxel spacing
(0.5116279 mm). No fitted registration, no geometry from other individuals,
and no synthetic tendon, capsular structure or attachment.

From code 11 (cancellous) and code 17 (cortical), take their union in the
source ROI `[2508:2896, 6:307, 717:1097]` (h5py order Z,Y,X). Use raw
marching cubes at 0.5 with **no artificial boundary cap**. Preserve the
exact shared v1 center `[2701.5,156,906.5]` and common case scale.
Array-to-screen basis is shared by both layers: world +Y superior,
+Z anterior, –X subject-right. This is a coordinate-basis choice for
the camera, not a deformation, inferred registration or source relabelling.
The anatomical preset names follow the documented source orientation;
independent landmark/orientation confirmation remains open.

- Read 6,291,456 bytes of the pinned HDF5 through checked bounded ranges.
  Measured 2,288,633 bone-tissue voxels; mesh **553,945 vertices,
  1,105,338 triangles**, 2,574 boundary edges, no edge shared by more
  than two faces. Four crop planes meet tissue. The open edges are
  expected in this bounded context and the viewer doesn't fill them.
- Original mask has **11 six-connected components**, 10 at least 1,000
  voxels. A diagnostic one-voxel opening removed 3,765 voxels (~0.1645%)
  and left 10 components at least 1,000 voxels. The opened variant is
  **not shown**. Connectivity alone cannot identify the scapula,
  humerus or clavicle; cropping and source tissue continuity can split
  or bridge components, and the file has no ground-truth named bones.
  Keep a single unnamed optional layer. A named-bone investigation
  would require independent same-grid delineations across multiple
  axial, coronal and sagittal planes, uncertain gaps and landmarks
  logged, and agreement review against an authoritative source. Until
  then, no labels or attachment claims inferred from the appearance.
- Corrected global winding of the bone index array after a source-mask
  probe: 1,105,065 decisive sampled triangles point outward and nine
  inward after reversal, others inconclusive or at crop. This flips face
  orientation for lighting, not positions; it is not a clinical
  surface-accuracy claim. For muscles, source bytes remain frozen;
  rendering can reverse dominant winding and computes vertex normals.

## Measured processing, not a cosmetic repair

Raw geometry is always the opening mode. Optional comparison uses a
single small two-pass Laplacian/Taubin-like trial, freezes vertices on
open/non-manifold edges, caps each encoded displacement to at most
0.15 mm, and reverts a whole trial if the face-orientation check fails.
It does not fill holes, remove connected components, decimate or
rewrite voxels. The viewer restores the original Float32 positions on
uncheck. This is an inspectable trial, not approval, and an unchanged
mask does not mean a moved preview surface is anatomically exact.

| Muscle ID | Actual max displacement | Surface area change |
| --- | ---: | ---: |
| 121, supraspinatus | 0.0325 mm | −1.06% |
| 56, infraspinatus | 0.0306 mm | −1.23% |
| 107, subscapularis | 0.0329 mm | −1.34% |
| 123, teres minor | 0.0309 mm | −1.19% |

No face-orientation check triggered a revert. Surface volume is not
reported for meshes with open/non-manifold edges. For the teres minor,
the signed-volume magnitude changed by about 0.00038%, a geometric
diagnostic, not measured tissue volume. The exact original voxel labels
stay unchanged in all views. Topology and small shifts do not validate
terminations, origin/insertion or any teaching statements.

**Optimisation used:** Marching-cubes vertices of this binary
level-0.5 surface lie on an exact half-voxel grid. Losslessly store the
same bone positions as centred signed 16-bit grid values instead of
raw Float32 (3,323,670 fewer bytes in the uncompressed position
array). Decode once using measured spacing. No position quantisation
loss introduced by this encoding. Index count is not reduced. Draw
on interaction, cap pixel ratio, avoid optical transmission and large
additional shader stacks. [Three.js r186](https://threejs.org/docs/)
with separately included MIT notice, simple standard materials,
three directional lights and hemispheric fill, orthographic millimetre
scene, source presets and a scale reference. Transparency is for
inspection, not anatomically reliable contact/occlusion inference.

Add-on digest
`1108a691e4618233efce88049556ca1df773196e106632f2b7bc9a9aacad1ecf`,
7,921,131 compressed bytes plus the original 6,177,705 bytes.
Four raw muscles and context together: **1,970,736 triangles**.
This reviewer fidelity is not a responsible mobile-default payload.

## Scale path

The bounded extraction recipe can be applied region by region only
where IDs, side, coordinate frame, source rights and anatomical
extent are verified. It doesn't scale as a single all-at-once model:
398 source IDs include groups/duplicates, wide differences in
topology and unresolved termini; automated label pairing and
geometry checks do not replace per-region and per-ID review.
Cache the authorised source/archive and immutable regeneration
receipts privately. If a reviewed region earns its place, deliver
individual regional resources on demand. Test topology-aware
decimation only against the retained raw surface, with per-region
limits for residuals, surface deviations, tiny components and
key sites decided with a reviewer. Then test memory, load-to-first-
frame, input responsiveness, accessibility and fallback on physical
phones. Do not infer an acceptable polygon count or release
commitment from the current software renderer results.

See [kit notice](../qa/alvar-shoulder-v2/ASSET-NOTICES.md) and
[independent protocol](../qa/alvar-shoulder-v2/INDEPENDENT-REVIEW.md).
Default prototype remains visually distinctive but unapproved. No paid
library, supplier deal, public access, API cap, billing or real data change.

## Reproduce on a disposable local workspace

With the previous private v1 reviewer ZIP already unpacked, Python and Node
installed, from `sidekick/`:

```sh
python3 -m venv /tmp/physiosidekick-alvar-v2-env
/tmp/physiosidekick-alvar-v2-env/bin/python -m pip install --only-binary=:all: -r qa/alvar-shoulder/requirements.txt
V1="/absolute/path/to/unzipped/PhysioSidekick-Alvar-Shoulder-Review"
CUT="$(mktemp -d)/shoulder-v2"
/tmp/physiosidekick-alvar-v2-env/bin/python -B qa/alvar-shoulder-v2/build_context.py "$V1" "$CUT"
node qa/alvar-shoulder-v2/stage.mjs "$V1" "$CUT"
python3 -m http.server 8765 --bind 127.0.0.1 --directory "$CUT"
```

Check the emitted metrics and both hashes before review. Input checks reject
a different v1 asset or a mismatched native grid; source HDF5 reads are
bounded, and the full upstream file hash is not claimed as checked.
Browser runtime uses only the loopback server and no APIs. Keep generated
files outside the repository and do not deploy. The standalone private ZIP
already contains all required data/viewer files; the reproduction commands
are for development, not a prerequisite to owner viewing.

## Owner interaction verification

On a loopback-only build, Chromium software WebGL rendered the actual
four muscle meshes and native bone mesh. The source orientation buttons,
individual selection, isolated view, selected framing, bone overlay,
opacity, exact-raw restoration, zoom/scale and no horizontal overflow at
390 px with 200% root text size passed. With WebGL disabled the labelled
source plane loaded and 3D controls were disabled. No external traffic
during these tests. Local load-to-ready in one desktop software-WebGL
run was ~5 seconds; this is not physical iPhone GPU performance, a frame
rate guarantee, or clinical validation. The v2 review zip includes both
geometry receipts and the original muscle archive bytes unchanged.
