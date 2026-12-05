# Alvar shoulder V3: review workspace and optional lighter bone

This is a loopback-only owner and independent reviewer tool. No changes to
PhysioSidekick's protected app or customer atlas. No claim of independent
anatomy review, clinical decision utility or readiness to scale 398 labels.

## What changed

- Tighter camera fit to all four muscles at their original millimetre scale,
  with Whole crop, named source-axis camera presets, selected framing, and
  an on-screen source-ID label. Bone only / Muscles only buttons,
  per-muscle transparency and isolation allow the same view to be compared
  without moving or concealing geometry by default. Three.js r186 keeps
  orthographic framing, standard lights and normal-based shading. Cuff
  surfaces are raw by default; the V2 precisely measured optional smoothing
  is still available in original bone mode.
- The four selected labels each show separate, source-linked draft notes
  for origin, insertion, innervation and action. Basic details are
  paraphrased from the [Texas Tech anatomy lab table](https://anatomy.ttuhscep.edu/schemes/axilla_ans.html)
  and [OpenStax upper-limb teaching chapter](https://openstax.org/books/anatomy-and-physiology/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs).
  The [Mochizuki primary cadaveric study](https://pubmed.ncbi.nlm.nih.gov/18451386/)
  and [Curtis primary cadaveric study](https://pubmed.ncbi.nlm.nih.gov/16762697/)
  are included where relevant: conventional insertion words are not precise
  individual specimen or tendon footprints. No insertion pins, nerve
  tracking, attachments, indications or recommendations are generated
  from the mesh. All 16 field rows are pending independent verification.
- Native bone remains **unnamed**. The source has cortical/cancellous
  tissue IDs, not bone identities. The V2 voxel investigation found 11
  tissue components; V3 finds 14 connected **surface** groups, a
  different metric, including several small groups and cropped open ends.
  Connectivity, apparent shape and texture do not prove separate scapula,
  humerus and clavicle. Named segmentation remains a separate manual
  same-grid multi-plane task: seed each known bone by landmarks, draw and
  reconcile boundaries with a second qualified reader, track inter-reviewer
  agreement and unclassified volumes, reject/name none where cropped or
  ambiguous. No cross-subject meshes used.

## Separate exact original and measured lighter option

Offline [Meshoptimizer](https://github.com/zeux/meshoptimizer) 1.2.0,
`LockBorder` + `ErrorAbsolute`, error input 0.12 mm, with no prune, remesh
or update of vertex positions. Optional bone tessellation only. Original
V2 artifacts are byte-exact. No raw muscle, scale, placement or names
changed; zero source voxels edited. Original-detail and lighter loaders
fetch only their chosen bone asset on first load; the user can switch
during review while keeping the camera. Opacity varies display, not anatomy.

| Engineering measure | Original | Lighter bone trial |
| --- | ---: | ---: |
| Bone triangles | 1,105,338 | 342,654 |
| Total visible triangles (all four muscles, bone visible) | 1,970,736 | 1,208,052 |
| Initial compressed geometry (muscles + context) | 14.10 MB | 8.70 MB |
| Open crop border edges | 2,574 | Same exact original vertex pairs |
| Connected bone surface groups | 14 | 14 |
| Non-manifold edges in bone | 0 | 0 |

Compact bone uses only original grid vertices; bounding extrema are
identical. Index simplification changes triangles between those vertices
and is **not lossless on the surface**. Independent nearest-triangle
measurement on 3,072 points in each direction (vertices plus triangle
interior points using a BVH): max observed **0.197 mm original→lighter,
0.159 mm lighter→original**. Directional p95 was below 0.002 mm in both.
These are sampled distances, not a global Hausdorff bound, proof of
unchanged contact or a reviewed tolerance. Non-manifold-vertex/bone
identity/self-intersection/clinical claims are not inferred.

Raw muscle SHA-256 `94eec6e982477cac69b68ae659f1a1c73e26bcd25055e4d78370900183cbaa4f`,
raw context SHA-256 `1108a691e4618233efce88049556ca1cf773196e106632f2b7bc9a9aacad1ecf`,
lighter bone geometry SHA-256 `ca7cfbcc4ed9875d2d1b55fb1ce6a1e6efa65b320c5599dc86b2d7eee6c5cde4`.
All retain [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/legalcode.en)
and original attribution. Offline tooling is separate from the app, and
local Three.js includes its MIT notice.

## Scaling and rendering recommendation

Retain Three.js WebGL instead of a paid SDK or a second renderer. Today's
binding constraints are geometry delivery and accuracy, not visual
material options. A reviewed regional cut should progressively load
named assets and source notes; consider [glTF mesh compression](https://github.com/zeux/meshoptimizer/blob/master/gltf/README.md)
and on-demand meshes once per-structure validation exists. Keep a locked
raw archive, report differences for every optional variant, and provide
reversible settings; use separate mobile GPU and accessibility checks
before any app inclusion. Do not begin whole catalogue processing until
independent shoulder review, owner visual acceptance and physical-device
measurements justify it. Geometry, technical usability, educational
notes and licence approvals are separate gates.

Sources, code and blanks are in [the isolated v3 QA directory](../qa/alvar-shoulder-v3/).
No API cap, billing, user record, hosted deployment, or cost changes.

## Reproduce and test privately

With the original V2 review ZIP extracted, provide a new local output
folder containing a copy of that reviewed source kit. In a disposable
Node environment install `meshoptimizer@1.2.0 three@0.186.0
three-mesh-bvh@0.9.10` for the offline checker (not app dependencies).
From this directory's isolated tooling run
`node qa/alvar-shoulder-v3/build_lighter_bone.mjs <unpacked-v2> <output>`.
The exact pinned V2 bone archive is checked before use. The experiment
fails rather than generating a lighter mode if exact border or extent,
component count, non-manifold-edge checks or bounded sampled maximum/
p95 checks fail. Use the V3 static UI files in the output folder, not
the older copies. No need to regenerate or install tooling to view the
prebuilt Owner ZIP.

Chromium software WebGL loopback checks exercised both separate asset
load paths, source-labelled notes, orientation and crop controls,
bone-only/muscles-only/isolation, original detail restoration and the
right-handed shared frame, 390 px at 200% text, and no-WebGL source-plane
fallback. The first local load sample before the final bench UI change
was 3.69 s original and 3.05 s lighter. This is local/emulated evidence,
not a mid-range Android or iPhone speed promise. In the new kit use
Measure 12 frames to compare render intervals on the same device,
viewport, start pose and visible layers. Do not claim native device FPS
or biological accuracy from this tool.

Final 960 × 780 Chromium software-WebGL run (new page per mode, local
files): **4.31 s original / 2.94 s lighter** to ready. Median frame
interval registered 16.7 ms in both modes; p95 was 16.7 / 16.8 ms for
the 12-frame run. This short browser-scheduled trial showed less initial
work and did **not** establish a sustained frame-rate gain or real
mobile performance. Keep the lighter option explicitly experimental.
