# Alvar reviewer pilot and protected learning release handoff

## Commercial distribution: exact boundary

The [Alvar version-17 README](https://zenodo.org/records/14901199/files/README.md?download=1)
licenses the **HDF5 data** under CC BY-SA 4.0, **not** MIT. The MATLAB example
code is MIT. The research source is identified by
[version DOI 10.5281/zenodo.14901199](https://zenodo.org/records/14901199).
The paper acknowledges BodyParts3D/TARO provenance and computational
modification for dosimetry. File rights and traceable attribution are not a
guarantee of legal title, anatomical accuracy, or endorsement. Before
subscriber distribution verify precise upstream licence notices and any
other applicable rights for the exact components; keep this closed pilot
separate while that is open.

[CC BY-SA 4.0 Legal Code](https://creativecommons.org/licenses/by-sa/4.0/legalcode.en)
and [Creative Commons FAQ](https://creativecommons.org/faq/) support the
following product interpretation, subject to actual release terms:

1. **Original model assets:** Commercial copying and distribution are
   permitted (sections 2(a)(1), 3(a)). Retain supplied creator and requested
   attribution parties, copyright and licence notices, disclaimer notice,
   and source URI where reasonably practicable. Provide the licence text
   or link; indicate modifications and retain earlier modification
   notices. Attribution can be delivered reasonably for the medium;
   honour removal of attribution information on request to the extent
   reasonably practicable. No endorsement implied.
2. **Modified geometry:** Pure format/technical changes permitted by
   section 2(a)(4) do not by themselves make an adaptation. Treat voxel
   extraction, mesh repair/decimation, modified labelling and aligned
   composite geometry conservatively as potential adaptations rather
   than assume they are format-only. When sharing an adaptation, license
   the adapted material under CC BY-SA 4.0 (or an applicable same-elements
   or formally compatible licence), preserve notices, document the changes
   and do not obstruct the recipient's licensed reuse (section 3(b)).
   Check the distinct database-rights rule (section 4) for substantial
   extraction/republication of a covered database.
3. **Proprietary subscription application:** A collection of independent
   works doesn't automatically relicense the surrounding viewer code,
   user data, CPD, subscriber features or other separately copyrighted
   works. Charge for the service if desired; do not use app terms, DRM
   or other effective technological measures to prevent recipients
   exercising BY-SA rights in the licensed material they receive
   (section 2(a)(5)). A price or login alone is not the same as imposing
   further reuse restrictions. Conservative distribution: provide a
   standard separately retrievable, unencrypted licence-marked file
   for the exact meshes shared, with source/change ledger, and expressly
   carve them out of any EULA copying/republication restrictions.
   Giving a separate download is a practical choice, not a universal
   source-code, original-file or paywall prohibition in the licence.
4. **No blanket merged licence or launch clearance:** If eventually
   merging geometry rather than displaying separable assets, follow the
   exact upstream terms for both skeleton and muscle assets, including
   applicable earlier ShareAlike versions and permitted upgrade route,
   if any. Decide licence compatibility, not just whether each asset
   appeared to be “open”. Keep existing skeleton separate. Need a
   scope-specific rights check and actual independent anatomy review
   before distributing to customers. Nothing in this pilot opens public
   access or approves marketing.

## Mesh and accuracy decisions

The primary [dosimetry study](https://acris.aalto.fi/ws/portalfiles/portal/198059338/Alvar_whole-body_mode.pdf)
describes deriving the phantom from BodyParts3D surface meshes, rescaling
and computationally enlarging some muscle areas, and validating electrical
simulation, not individual clinical landmark or insertion accuracy. The
label index is not a count of verified distinct muscles. To audit, match
side words, test exact mirrored textual names and keep the numeric label
as key; unmatched pairs or missing keywords are candidates for review, not
proof of missing anatomy. Generic bone coding cannot supply named
scapula/humerus or tendon geometry. Use compatible native grid tissue
solely as spatial context in a labelled plane, not a merged skeleton.
A co-registered same-grid slice is not ground truth for insertions.

Prototype pipeline is reproducible on a local machine: bounded HDF5 reads,
mask extraction with explicit unobserved-zone limits, shared physical voxel
spacing, padded raw surface using
[scikit-image Lewiner marching cubes](https://scikit-image.org/docs/stable/api/skimage.measure.html),
component labelling, topology metrics and a separate largest-component
comparison. Native model has no supplied production surface for these
labels. Keep raw data and review evidence, never silently fill holes,
smooth, snap to bone or discard small islands. Topology can be wrong even
when a mesh is visually convincing and boundary-edge count is zero.

Next tool comparison, if an anatomy reviewer can participate:
[PyMeshLab](https://pymeshlab.readthedocs.io/en/latest/filter_list.html)
non-manifold edge split versus face removal on a **copy**; either can
introduce borders or remove valid structure. Test whether defects shift or
are fixed, record boundary edges, components, degenerate/inverted faces,
surface deviation (including extremes, not just mean) and evidence at
muscle ends. Compare topology-preserving simplification only after agreed
geometry safety checkpoints; its name does not guarantee accurate
anatomy. Use [Blender's inspection tools](https://docs.blender.org/manual/en/3.6/addons/mesh/3d_print_toolbox.html)
for inspection of problem areas, not unattended “make manifold” repair.
Maintain unit/side metadata, exact input and output digests, and reviewer
approval per ID and per processed version. Don't distribute the automatic
comparison output as a repaired teaching asset.

See [isolated reviewer kit](../qa/alvar-shoulder/REVIEW.md) and its blank
reviewer template. Keep any reviewer identity/qualifications and signed
evidence private. Only the isolated QA source belongs in this GitHub
change; zero changes to the live app, build entry points or original atlas.

## Current protected preview and outstanding hosting gate

The existing pinned review package was rebuilt byte-for-byte:
`9f9364ff6e4b1e55e6d225bc0ab4a51eaf7c53b72c6e580700da3c0c12840ad7`.
It is still review-only and uses browser-local goals/bookmarks. No new
anatomy asset or account sync included. Preserve the prior DOI-compatible
rollback and flags-off package and follow the
[exact Mac/iPhone acceptance procedure](LEARNING-CYCLE-ACCEPTANCE-AND-RELEASE-2026-12-05.md).
Do not stage the mixed development build on the main Worker.

Fresh read-only HTTPS checks on the currently protected host: app code,
account learning preference path and workspace all return 401 signed out.
Public manifest and 192/512 icon URLs return 200; manifest standalone mode,
root scope and `/#home` launch route looked correct. This verifies gating
only for anonymous requests and install metadata, not browser install
promotion, physical-device sessions or hosted account-sync behaviour.

New evidence from an isolated **local Workerd** build with disposable fake
accounts and the pilot schema: login in independent simulated sessions,
cross-session goal and bookmark visibility, different-account default,
stale and cross-origin write denial, export of preferences, and sign-out
denying workspace on the logged-out session while the other session
remained usable. Manifest open, app script gated, billing disabled. No
live network access from the fixture. This is **not** hosted verification
or iPhone Safari/PWA acceptance. The existing hosted preview is not this
pilot, and no authorised hosted sync fixture or usable Cloudflare session
was available in this run. Do not infer a hosted pass from an anonymous
401. Real hosting requires the Mac-authorised disposable environment,
with isolated test accounts and no real records; route removal must be
verified after. No additional authentication or deployment was attempted.

No published feature changes, clinical sign-offs, price changes or paid
service. Existing Stripe sandbox evidence stands. Main preview protection,
account data, provider caps, and verified rollback are unchanged. GetFTR
has no matching reply in the scoped check; the standing watch continues.

## Measured catalogue and shoulder asset (this run)

The full **label vocabulary** was enumerated by immutable v17 numeric label,
not inferred from a screenshot. The local kit includes a 398-row CSV with
unique ID, exact string, explicit side, opposite-name candidate IDs,
duplicate count and result. This does **not** audit every label's voxels or
validate every structure's anatomical shape.

- Of 398 labels there are 381 unique exact strings, including 17 strings
  repeated twice. There are 189 explicitly left, 189 explicitly right,
  and 20 without exactly one side word in their string. Across **IDs** (not
  verified bilateral pairs), 362 have one literal mirrored-name match,
  12 have more than one, 4 have none and 20 were not assessed for a
  counterpart. A corpus label/name difference can reflect naming or
  grouping rather than missing voxels or missing anatomy.
- The four mirrored-name gaps are IDs 267 (right inferior pharyngeal
  constrictor), 296 and 297 (both labelled left inferior oblique part
  of longus colli), and 392 (right posterior crico-arytenoid). Don't
  invent counterparts or count these as four confirmed anatomical
  omissions. A comprehensive atlas also needs independent checks of
  unlabelled structures, named contemporary skeletal structures,
  tendon/ligament/capsule/labrum and clinical neighbourhoods; the muscle
  file does not label a separate rotator cuff tendon or glenoid labrum.
- Both sides of all four target cuff muscles have distinct label IDs in
  the catalogue; only the **right** is reconstructed. All four requested
  masks were positive in the observed crop and avoided its two axial
  boundaries. Voxel origin/spacing and indices were kept shared with the
  two source tissue codes in the native plane. Slice 2701's 288 × 235
  crop contains 4,981 bone-tissue pixels (codes 11 and 17 combined), not
  named bones. No assumption that a closest structure is an insertion.
- The script read 7,077,888 bytes of the original 2,213,307,046-byte HDF5
  with verified HTTP ranges; the whole-file upstream MD5 is therefore
  not independently verified. Raw viewer data gzip is 6,177,705 bytes
  (~5.9 MiB), digest
  `94eec6e982477cac69b68ae659f1a1c73e26bcd25055e4d78370900183cbaa4f`.
  This is a reviewer asset, not an acceptable mobile default. Do not
  infer device performance from compressed size or desktop emulation.

| Right muscle, source ID | Raw triangles | Raw non-manifold edges | Largest-component comparison |
| --- | ---: | ---: | --- |
| Supraspinatus 121 | 130,336 | 84 | 100 voxels removed, 0 remaining non-manifold edges |
| Infraspinatus 56 | 332,346 | 6 | 42,341 voxels removed (~4.5%), 0 remaining non-manifold edges |
| Subscapularis 107 | 288,468 | 345 | 12,013 voxels removed (~3.8%), 21 remaining non-manifold edges |
| Teres minor 123 | 114,248 | 0 | 8 voxels removed, no topological benefit measured |

All raw cuts had zero edges incident to only one face. Edge counts are
not a proof of manifold vertices, absence of self-intersections, whole
muscle completeness or landmark fidelity. The measured variant shows
why **automatic island removal isn't adopted**: loss could be meaningful
even if a topology count improves. The repeatable first pass keeps raw
surfaces in the viewer and reserves comparisons for reviewer decisions.

### Viewer interaction verification

On a loopback-only server, Chromium at a 390 × 844 touch-enabled emulated
viewport passed the source picker and announced selection, WebGL isolation,
hide/show, camera rotation and zoom (rendered canvas changed), reset,
native-grid context and visible source names, and the WebGL-disabled fallback.
No horizontal page overflow at 200% root text size and no external requests
during the check. Approximate click-to-controls times in this one local run
were 4.7 s with software WebGL and 1.8 s in labels/slice mode. Not a physical
iPhone or Android result, actual frame-rate measurement, or approval of
the 6.18 MB reviewer model for mobile delivery. Prioritise research into a
reviewed reduction before shipping 865,398 raw triangles to end users.
