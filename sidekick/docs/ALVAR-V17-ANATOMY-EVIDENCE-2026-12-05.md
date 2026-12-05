# Alvar v17: measured shoulder pilot, not an atlas release

## Rights and source chain

- [Kangasmaa, Alvar version 17.0.0, Zenodo version DOI](https://zenodo.org/records/14901199).
  The [version README](https://zenodo.org/records/14901199/files/README.md?download=1)
  identifies **the HDF5 model** as © Otto Kangasmaa 2025, CC BY-SA 4.0,
  and **the example MATLAB code** as MIT. The short
  [Aalto portal](https://research.aalto.fi/en/datasets/alvar-anatomical-whole-body-model-with-anisotropic-skeletal-muscl/)
  summary listing MIT is not a grant to treat the data as MIT. README credits
  Alvar v16, Ilkka Laakso and Tuukka Lehtinen, CC BY-SA 4.0; the
  [primary paper, methods §§2.1–2.2](https://acris.aalto.fi/ws/portalfiles/portal/198059338/Alvar_whole-body_mode.pdf#page=4)
  describes derivation from BodyParts3D, originally based on TARO. Preserve
  transitive credits and confirm exact upstream terms before redistribution.
- [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.en)
  allows commercial use. Share adapted assets with the applicable same or
  compatible licence, attribution/link and modification notices; don't apply
  terms or technology that curtail recipients' licence freedoms. Keep models
  and their notices separately downloadable without extra restrictions if
  eventually included in a paid learning app. Different licences can remain
  attached to distinct assets in a collection; do not assume a merged adapted
  mesh can be relicensed without checking the original asset notices and
  [Creative Commons compatibility](https://creativecommons.org/compatible-licenses/).
  The existing skeleton has its own pinned source licence/credits and is not
  replaced. No endorsements, legal guarantees or external commitments.

## What was actually measured

Encoded HDF5 size: **2,213,307,046 bytes**. Only bounded HTTP byte ranges were
read: the HDF5 metadata and a small right-shoulder sample. No archive,
extract or model was committed or uploaded. Full archive MD5 shown on the
version record was not independently recomputed because the full file was
not downloaded.

- On file inspection, **398 indexed muscle entries, 381 distinct label
  strings**. There are 17 duplicate label strings (including several
  intercostal categories, extensor carpi ulnaris and digastric labels).
  ID must be source version + numeric label, not a name string; repeated
  labels need reconciliation, not blind merging. File label count is not
  whole-body teaching coverage. The authors discuss 425 muscles/groups in
  the modelling paper, not the same count as the 398 entries measured here.
- Muscle volume: unsigned 16-bit labels; h5py array shape 3439 × 542 × 1310,
  sampled in on-disk array order (MATLAB order in README is different).
  Spacing 0.51163 mm each axis. Verified right/left labels for the four
  rotator cuff structures and corresponding deltoid part labels in metadata.
  Spot-checked nonzero voxels in the right infraspinatus (56), subscapularis
  (107), supraspinatus (121) and teres minor (123) in the sampled planes.
  Side/name mapping is source metadata, not independent verification.
- The tissue volume has 85 name strings including cortical bone, cancellous
  bone and cartilage. No scapula, humerus, radius or ulna label by name.
  A whole bone tissue mask does not yield individual named skeletal assets
  without more segmentation and review.
- Bounded offline isosurface extraction for right supraspinatus, label 121:
  first-axis slices 2740–2860 inclusive; observed labelled slices 2771–2841
  within that interval. Read 3 MiB in bounded HTTP ranges for the extract.
  A padded binary crop contained 364,425 labelled voxels across 70
  six-connected components; largest contains 364,325. Marching cubes,
  level 0.5 and original spacing, produced **65,008 vertices and 130,336
  triangles**, zero boundary edges and **84 edges incident to more than two
  faces**. This raw surface isn't suitable to ship. Sampling bounds do not
  rule out labels elsewhere, and topology checks establish neither the
  correct attachment surfaces nor teaching accuracy.

## Decision: separate regional pilot, no merged/comprehensive atlas

Promising as research material for a shoulder pilot, not production-ready
geometry. The authors voxelised atlas meshes, adjusted body proportions and
grew parts of muscles to match reference tissue mass for dosimetry; their
computed fibre directions aren't dissected ground truth. Even with shared
BodyParts3D ancestry, that is not co-registration with the existing
delivered skeleton. A look-alike overlay could silently put insertion
points on the wrong structures. There is no demonstrated tendons,
capsule or nerves teaching coverage, complete per-side skeletal
identification, or free no-work path to a full atlas.

Safest next experiment: keep the official skeleton and Alvar separately
labelled. Independently review one shoulder set. Catalogue each of the four
cuff muscles by exact source ID, side, region and version, and compare
boundaries, attachment/transition and adjacent structures against a
reference anatomist's record. Extract reviewer axial/coronal/sagittal
views with units and orientation; record what is absent or simulated.
If a registration is proposed, state its transforms and confidence,
measure residuals at pre-registered scapular and humeral landmarks, preserve
a no-overlay mode, and have independent review reject misalignment before
any user-visible preview. Retain a reproducible unmodified reference,
document any handling of small components, measure surface and boundary
distortion after cleanup/decimation, then test file size, loading, rendering
and accessible text controls on mid-range mobile. Topology tolerance and
accuracy thresholds require a designated anatomy reviewer; no sign-off
occurred. No dataset or new anatomy feature is required to test the
non-anatomy beta.
