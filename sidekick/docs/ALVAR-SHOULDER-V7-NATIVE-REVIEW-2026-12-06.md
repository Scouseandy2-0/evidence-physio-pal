# V7 native shoulder source audit

**Decision: do not use Alvar as the primary premium rotator-cuff atlas.** Keep it as an explicitly unreviewed reference for native tissue and use the viewer independently of the dataset. No Alvar mesh, outside candidate, new download code or new route enters the customer-facing atlas. £0 additional spend.

## Where the gaps come from

Re-read 620 consecutive axial planes (indices 2410–3029), including 50 beyond each end of the original slab, using the full in-plane dimensions. No cuff label was found in either additional guard, none touched a crop face, and none had a fully empty interior axial plane. An independent reread of the 3D neighbourhood exactly matched all four sets of coordinates from the full in-plane sweep. Re-extraction reproduced every position float and triangle index in the existing original asset for all four. This strongly rules out these gaps being due to local cropping, missing slices, exporter transforms or decimation. It does not prove that the rest of the 2.2 GB file outside the audited slab lacks stray labels or that the underlying anatomy was segmented correctly.

In the linked axial/sagittal/coronal browser, landmarks jump to native component centres or documented examples below. Grid steps are 0.511628 mm with no display smoothing of voxels. Exact source coordinates and both label values print beneath the views.

| Example | What the original contains inside the gap |
| --- | --- |
| 12.28 mm superior–inferior run between label 107 at [2681,94,802] and [2706,94,802] | 24 cortical-bone-labelled voxels and no named muscle. |
| 18.42 mm superior–inferior run to the third region | 36 voxels: 19 cortical bone, 2 artery, 15 generic muscle in the tissue array; 8 right serratus anterior and 7 external intercostal in the named-muscle array. |
| 5.63 mm anterior–posterior run at axial index 2628 | All 11 intervening voxels labelled right serratus anterior. |
| 7.16 mm right–left run at axial index 2627 | 13 right serratus anterior voxels and 1 external intercostal voxel. |

These are sampled straight-line intervals on native axes, not minimum gaps between entire regions. The named-muscle halo measured 30,713 face-neighbour voxels labelled right serratus anterior, 24,764 with no named muscle, 3,650 right infraspinatus, and 3,262 external intercostal. This establishes other labels where some apparent missing tissue appears; it does not tell us why the source overlaps or divides structures that way. Reassigning those labels or bridging them would assert anatomy unsupported by the source. The [Alvar methods paper](https://acris.aalto.fi/ws/portalfiles/portal/198059338/Alvar_whole-body_mode.pdf) describes voxelising BodyParts3D and computationally altering the model for dosimetry, not validating clinical teaching landmarks.

## Four-muscle baseline

| Muscle | Native occupancy | Components at 6 / 18 / 26 connectivity | Outside largest at 6 / 26 | Midpoint mesh edges with >2 incident faces |
| --- | ---: | --- | --- | ---: |
| Supraspinatus 121 | 48.81 cm³ | 70 / 7 / 5 | 100 / 65 voxels (0.027% / 0.018%) | 84 |
| Infraspinatus 56 | 126.28 cm³ | 133 / 47 / 40 | 42,341 / 42,340 (4.49% / 4.49%) | 6 |
| Subscapularis 107 | 42.47 cm³ | 677 / 80 / 39 | 12,013 / 10,928 (3.79% / 3.45%) | 345 |
| Teres minor 123 | 42.57 cm³ | 9 / 3 / 3 | 8 / 2 (0.003% / 0.001%) | 0 |

Connectivity counts change when edge/corner touching is accepted; clinically material disconnected occupancy in infraspinatus and subscapularis remains even at 26. Infraspinatus has a second face-connected region of 39,687 voxels; subscapularis has secondary regions of 5,078 and 1,900. No component was labelled noise or removed. Source occupancies are not clinical organ volumes.

## Mesh experiment: identity vs signed field

All meshes are generated with marching cubes, comparing a binary midpoint against a zero-level signed Euclidean distance field (SDF) at native resolution and trilinearly interpolated half-spacing. The latter keeps **every original sample sign** and introduces no new source labels; that does not guarantee mesh connectivity between samples. No blur, dilation, manually fitted bridge, decimation or component deletion was applied. The alternative meshes are not part of the viewer.

| Label 107 method | Triangles | Mesh vertex-connected regions | Nonmanifold edges | Surface area |
| --- | ---: | ---: | ---: | ---: |
| Binary midpoint | 288,468 | 128 | 345 | 25,847 mm² |
| Native-grid SDF | 282,006 | 145 | 345 | 25,372 mm² |
| Half-spacing SDF | 558,382 | 677 | 24 | 24,550 mm² |

All recorded zero one-face edges; this does not mean enclosed valid volume. Native-grid SDF sampled surface-distance p95 was effectively 0 in each direction, with sampled maxima 0.274/0.114 mm. Half-spacing SDF p95 was 0.084/0.062 mm, with sampled maxima 0.274/0.178 mm (original→trial / trial→original). These are nearest-triangle distances from 2,048 area-weighted deterministic samples per direction, not global bounds or anatomical measurements. The signed-field alternatives change connectivity without reconnecting the source gaps and the half-spacing run nearly doubles triangles. No reliable mesh-volume change can be inferred for these three nonmanifold meshes. All original label voxels and the 42.47 cm³ occupancy were retained.

The original viewer and V6 alternate normals stay available. V7 adds optional low-glare neutral/diffuse lighting to both panes. An independent angle-weighted cuff normals switch applies only in the original view; it holds vertex/index arrays fixed and keeps legacy normals when the estimates differ by 60° or more. The separate V6 comparisons are unaffected. Neither shading control changes labels or covers gaps.

## Alternative dataset gate

1. **Best immediate candidate: named BodyParts3D 4.3 assets**, held separate from Alvar. Checked four cuff OBJ files and named scapula/humerus from [the published 4.3 mirror](https://zenodo.org/records/22727173), repo pin `fd527e6f4daf732fd814314d9257df5877b844bc`. FJ1504 is right subscapularis (BP20479; mapped FMA13414 in filename, parent-like FMA13413 in manifest). Its 2,092 faces remained one connected region after *exact coincident vertex indexing* for analysis, with no one-face or >2-face edges. But Euler characteristic −56 and duplicated seam vertices in the raw file make “clean, complete anatomy” an unsupported claim. Infraspinatus and teres minor are also single connected by that diagnostic; supraspinatus has three regions. Two named right humerus files differ; choose the correctly documented version before review. No registration to Alvar, modified source or redistribution here. These can compare surface continuity; they share ancestry with Alvar and are not independent ground truth.
2. **File-specific licensing:** [the official NBDC archive notice](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html) lists CC BY 4.0 for that archive; the [specific 4.3 mirror](https://zenodo.org/records/22727173) states [CC BY-SA 2.1 Japan](https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en) for its meshes and MIT only for code. The latter permits commercial use with attribution/ShareAlike and no extra downstream restrictions; retain that stricter notice for these mirror files unless their exact-upstream relicensing is verified. No legal clearance inferred for mixing sources or distributing a proprietary package.
3. **Z-Anatomy** [licence](https://github.com/Z-Anatomy/Models-of-human-anatomy/blob/master/License.txt) is a BodyParts3D-derived atlas under CC BY-SA 4.0 with source-specific exceptions to audit; exact cuff structure quality was not verified from a pinned exported mesh in this pass. Not independent, not shipped.
4. **Independent verification route:** [MuscleMap's source label catalogue](https://musclemap.github.io/MuscleMap/muscle-anatomy/) includes subscapularis and its [project](https://github.com/MuscleMap/MuscleMap) provides automated research segmentation. Code licensing does not establish the commercial rights or clinical reliability of specific weights, scans or predictions. [TotalSegmentator's shoulder subtask](https://github.com/kosmv/TotalSegmentator) has a separate licensing gate; its [open base MRI dataset](https://zenodo.org/records/22688334) expressly excludes the other subtasks. Neither is an approved release source here. Look for an explicitly licensed, sufficiently broad shoulder scan plus a human-reviewed segmentation or validated atlas for independent anatomy comparison.

**Next gate before committing to a production atlas:** screen the untouched named 4.3 cuff and its *own* bones in an isolated viewer. Have an independent anatomist compare continuity, boundaries and attachments against an independently sourced shoulder, including the suspicious holes and file variants. Decide on release only with exact-file terms and accepted geometry. Do not process the full 398 labels, build artificial fibres, or ship a repaired Alvar shoulder.

## Reproduction and scope

`qa/alvar-shoulder-v7/` contains the bounded replay, width-capped native gap witness scan, geometry/statistics audit, candidate OBJ audit, viewer and packaging scripts, and machine-readable receipts. The release kit carries losslessly packed integer label pairs in the bounded native crop, derives display component categories separately, and SHA-verifies the payload. Those Alvar-derived data remain CC BY-SA 4.0 with their existing attribution. No full source volume or alternative mesh is embedded. The original and V6 archives are byte-preserved. Reviewed only as a technical prototype, never as anatomical sign-off or clinical advice.
