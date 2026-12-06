# Version 5 source and rights

Source: Otto Kangasmaa © 2025, Alvar anatomical whole-body model with
anisotropic skeletal muscles, v17.0.0, DOI
https://doi.org/10.5281/zenodo.14901199 . The HDF5 data are
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), as stated
in the [version README](https://zenodo.org/records/14901199/files/README.md?download=1).
Only the example code there is MIT.

Previous attribution: Ilkka Laakso and Tuukka Lehtinen, Alvar v16 (2018),
https://version.aalto.fi/gitlab/ilaakso/alvar (CC BY-SA 4.0).
The [Alvar publication](https://acris.aalto.fi/ws/portalfiles/portal/198059338/Alvar_whole-body_mode.pdf)
describes processing from BodyParts3D / Database Center for Life Science
(https://lifesciencedb.jp/bp3d/) and its TARO ancestry. Those provenance
references are not a claim of separate TARO redistribution rights.

V1 changes retained: bounded binary masks, voxel ROI crop, marching-cubes
surfaces, common millimetre frame/centering, source label audit and
illustrative colours. V2: same-grid cortical/cancellous tissue union,
open crop, boundary readout, sampled winding check, exact half-voxel
packing, display-basis reflection for all layers, lighting and normals.
Optional measured vertex-only comparison; no relabelled or rewritten
source voxels. Raw baseline asset preserved, not overwritten by the
comparison. Generated geometry, label inventory and trial deltas under
the applicable CC BY-SA 4.0 terms; no warranty, title or endorsement
claim, and no additional restrictions on the licensed material. No
customer distribution approved.

Three.js r186 remains separate under its MIT notice in
vendor/THREE-LICENSE.txt. This is a loopback-only research kit, not a
product performance, safety, licensing clearance or anatomy sign-off.

V3 adds a separately marked optional tessellation simplification of the
unnamed bone layer. Lock-border, no prune and absolute error mode; vertex
coordinates retained from the V2 grid. Topology and sampled surface offsets
are recorded. V2 raw assets are also included unmodified. Offline tool
[meshoptimizer 1.2.0](https://github.com/zeux/meshoptimizer) (MIT), and
[three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) (MIT)
for independent nearest-triangle spot checks. Neither tool is bundled in
the browser. Draft text cites the sources below each separate note;
no source figures or source paragraphs are included.

V4 adds an optional bounded fixed-topology surface comparison from the
exact v1 mask-derived cuff surfaces and V2 native bone. Four alternating
filter pairs, boundary/non-manifold vertices locked, displacements encoded
separately; measured changes and limitations are in
v4-surfaces-receipt.json. Original data and V3 lighter trial are also
included unchanged. Natural-style colours are illustrative, not specimen
texture, anatomical evidence or any third-party atlas skin. V4 geometry
is subject to the same CC BY-SA 4.0 notices and review-only scope.

V5 changes the isolated viewer, installer and draft study notes only.
Original and optional V4/V3 geometry archives remain byte-exact. New
illustrative selection and hover colours are not named structures,
anatomical staining, model corrections or attachment markers.

V6 derives an optional displacement and visual-normal payload for Alvar v17.0.0
right subscapularis (107). Five bounded paired filtering iterations, fixed
edges and native extents, and alternative render normals are the alterations.
The V6 payload and comparison images of the model are CC BY-SA 4.0 with the
upstream credit above. Original mesh archives remain unchanged; the alternative
is separated for review and is not evidence of clinical accuracy. No extra
restrictions are intended on the CC BY-SA material.
