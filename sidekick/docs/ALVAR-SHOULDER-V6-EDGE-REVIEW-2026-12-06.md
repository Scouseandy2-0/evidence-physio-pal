# Alvar shoulder V6 · subscapularis edge review

Private local shoulder prototype only. V5 remains available; the default in V6 is the original viewer and geometry. No preview, customer atlas, anatomical sign-off, account data, supplier or billing changes. £0 additional spent.

## Diagnosis

The author's [Alvar v17.0.0 dataset](https://zenodo.org/records/14901199) was designed for computational dosimetry. Right subscapularis is source label 107, not a new segmentation. Reread 6.25 MiB of the pinned HDF5 with bounded range requests, scanning the full two in-plane axes of the original axial slab. This is a bounded audit, not a full-file digest or proof that no label exists outside the slab.

- The native label has **317,129 voxels at 0.511628 mm** spacing, split into **677 six-neighbour components**. The largest holds 305,116 voxels. Other components include 5,078 and 1,900 voxels. This is direct evidence of source-labelled fragmentation, not proof each component is anatomically real.
- Observed axial bounds were 2562–2807, with **102/172 empty planes** to the two extraction limits. This rules out clipping of the observed muscle at the retained axial faces; the two in-plane axes were not cropped. The separate context bone crop is still intentionally open and not labelled.
- The input was an exact binary label, not an image-intensity threshold. Midpoint is an *isosurface convention* applied afterward. Re-extraction using [scikit-image marching cubes](https://scikit-image.org/docs/stable/api/skimage.measure.html#skimage.measure.marching_cubes) at 0.50 reproduced 288,468 triangles, zero one-face edges and 345 edges shared by more than two faces. Altering the isovalue removed those edge flags but changed tessellation and potentially connectivity; this supports an additional meshing contribution at the midpoint, not repair of the source label.
- No decimation was applied to the muscle; the lighter-bone option cannot explain its edge shape. Normals and light can amplify fine stair-steps, but shading alone cannot create or close the gaps in the tested silhouette. In matched anterior renders, fine ridges and small outline steps soften modestly while the larger breaks remain visible. Pixel appearance is not independent anatomical validation.

## Trials and acceptance

| Trial | Observed result | Decision |
| --- | --- | --- |
| Original midpoint | 288,468 triangles, 345 >2-face edges, zero open edges | Keep as default/reference. |
| Isovalue 0.42 / 0.58 | 280,232 / 280,548 triangles; zero counted open or >2-face edges in both; outer coordinate extrema shift about 0.041 mm per axis face | Different topology/tessellation, not proof of a globally manifold surface or an anatomical improvement. Do not ship as replacement. The bounding-box change is not a maximum surface displacement. |
| Coarse remesh (grid step 2) | 68,190 triangles; 22 open edges and 114 >2-face edges; low axial extent retreat about 1.28 mm | Reject. Thin detail can disappear. |
| Drop every single-voxel six-neighbour component | 417 voxels (0.1315%, ~55.8 mm³ source occupancy) removed; low axial and lateral grid bounds move by about 0.51 mm; edge count >2 faces goes to 141 | Diagnostic only. Diagonal adjacency, thin anatomy and inherited segmentation artefacts cannot be separated by size alone. |
| Keep only the largest six-neighbour component | 12,013 voxels (3.79%, ~1,609 mm³ source occupancy) removed; ~26.60 mm loss of the low axial extent; 21 >2-face edges remain | Reject. High risk of discarding significant labelled tissue. |
| Constrained position trial | Five pairs of weighted normal-direction steps; 1,650 pins at exceptional edges, a one-ring buffer, and coordinate extrema. Encoded max **0.1196 mm**, p95 **0.1023 mm**, median **0.0371 mm**; area **25,847.37 → 24,228.29 mm² (–6.26%)** | Optional A/B only. Surface area changed, not a measurement of tissue loss. No face, component or labelled voxel removal. Indexed topology unchanged; no newly degenerate or reversed faces detected. |
| Normals-only trial | Same position and index data; angle-weighted normals with a small crease-aware blend | Optional A/B. No geometry, volume or topology change. |
| Combined | Uses the bounded positions with alternate normals; same global lighting, camera and material as A | Optional review. Fine shading improves, structural gaps do not. |

All preserved masks keep the measured source occupancy of **42,471.60 mm³**. No dependable **mesh-enclosed volume delta** for the midpoint-based position trial: existing non-manifold edges invalidate a straightforward closed-volume claim. Bounds on vertex displacement also bound displacement between corresponding barycentric face points; they do not rule out self-intersections or certify anatomy. A future fragment proposal should overlay the original label in at least two source planes, investigate 6/18/26-neighbour adjacency and neighbouring labels, quantify bounding landmarks and loss, and require independent review before approving any deletion or fill. No automated removal rule passed here.

## Viewer and verification

Start the local V6 command from the extracted folder (the command locates its own folder and chooses a free loopback port), load original detail, click **Inspect subscapularis**, then pick **Compare geometry + shading**. Geometry-only and shading-only modes isolate the two changes. Both panes share scene, orthographic camera, scale, bone state, light, selection and opacity; each pane has a separate scissor rectangle and matching raycast coordinates. Split mode disables the unrelated V4 all-surface switch and the single-view frame benchmark. **Refined preview (one pane)** is useful on a narrow screen without changing the original option. Reset All returns to the V5-style view.

Repro: `qa/alvar-shoulder-v6/audit_source.py <output.json>` uses the previous bounded reader, h5py 3.16.0 and scikit-image 0.26.0. `build-edge-study.py <extracted V5 folder> <output directory>` uses NumPy 2.3.5 and SciPy 1.17.0; validates the original asset hash and emits the trial asset and quantitative receipt. Source and trial receipts are in the same GitHub directory. Original and older experimental assets are unchanged in the delivered zip. Preserve notices and CC BY-SA 4.0 for both derivative geometry and its attribution. No physical Mac/Safari/mobile verification or independent anatomical review here. Do not use for patient care or as a verified teaching atlas.
