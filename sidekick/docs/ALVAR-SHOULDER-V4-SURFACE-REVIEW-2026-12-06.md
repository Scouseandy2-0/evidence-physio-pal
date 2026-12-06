# Alvar shoulder V4: fixed-camera surface review

**Isolated owner-review prototype.** Original V1 muscle, V2 bone and V3
lighter-bone assets remain byte-for-byte unchanged. No anatomy was added
to the customer atlas, nothing deployed and no paid tooling was used.
The original source model is [Alvar v17.0.0](https://zenodo.org/records/14901199);
the derivative data retain [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
and all prior upstream notices. Three.js remains separately MIT. No
independent clinical, geometry or reference-note sign-off.

## Surface comparison, without overwriting the original

The optional shape comparison uses four bounded alternating graph filter
pairs (0.48 / −0.50, [Taubin-style](https://doi.org/10.1145/218380.218473)),
with fixed vertices along open or non-manifold edges. The output is
stored as signed 0.001 mm coordinate deltas, not as a replacement mesh.
Each trial must keep face indices and counts, move at most 0.160 mm,
and introduce no zero-area or flipped face in the comparison calculation.
There was no decimation, voxel reclassification, hole fill or component
removal. Face direction checks do not prove absence of self-intersection
or anatomical accuracy. The original Alvar voxel width is ~0.512 mm.

| Layer | Maximum vertex movement | 95th percentile | Surface area change |
| --- | ---: | ---: | ---: |
| Right supraspinatus 121 | 0.160 mm | 0.142 mm | −5.69% |
| Right infraspinatus 56 | 0.160 mm | 0.147 mm | −6.58% |
| Right subscapularis 107 | 0.160 mm | 0.147 mm | −7.16% |
| Right teres minor 123 | 0.160 mm | 0.148 mm | −6.19% |
| Unnamed native bone crop | 0.160 mm | 0.146 mm | −5.78% |

Percent area reduction measures the new surface, not biological tissue
loss. Exactly zero source voxels were changed and zero triangle faces
were removed. The closed-edge teres minor signed-volume diagnostic was
42,548.02 → 42,548.53 mm³ (about +0.0012%); this is not segmented
muscle volume, a precision guarantee or proof that thin regions were
preserved perfectly. Other muscles have non-manifold edges and the
bone crop is open, so no reliable enclosed volume is reported for them.
The raw developer data remain accessible. Digest of the optional V4
surface data: `cdd969f0539503f4e946f0974e6253356c0d6ad386e44fb74d1728aa9cebc877`.
It is ~3.62 MB compressed and only fetched when needed.

Original detail starts with A (raw). Toggling B preserves camera position,
projection, target, scale, active palette and lighting while recomputing
surface normals for the moved positions. The original positions are
restored on return to A. The lighter mode is the separate, previously
measured V3 bone-tessellation trial and is **not** the V4 smoothing
algorithm. Non-coincident tissue surfaces remain described as contexts,
not tendon, labrum or attachment models.

## Clinical scope, extra source labels and scalable workflow

- Retained separately source-linked, pending-review origin, insertion,
  innervation and action notes for the four cuff muscles. Selecting a
  mesh or labelled row updates text but adds no attachment markers.
  The 16 blank review fields remain available; no new clinical source
  assertions or sign-offs are associated with the additional candidates.
- Confirmed the exact right-side source names/IDs in the v17 catalogue:
  deltoid spinal 31, acromial 59, clavicular 88; teres major 118;
  biceps long 57, short 69; triceps long 39, lateral 43, medial 75.
  These are names to review and extract, not evidence of complete masks,
  retained tendons or correct anatomical coverage. The superficial
  backlog is clearly conditional. Currently selectable layers are the
  deep cuff and unnamed native bone. Other candidates and geometry are
  not represented by invisible placeholders or fake switches.
- No individual labels for scapula, humerus, clavicle or ribs in the
  source tissue coding. Prior reproducible native connectivity checks
  returned 11 voxel components / 14 surface groups in this crop, not
  named bone regions. Four bone-containing crop faces also make a
  component-based seed likely to produce partial structures. Treat
  these as tissue context only. A real segmentation exercise needs
  independent multi-plane seed annotation, separation from adjacent
  other bones, cut-plane and thin-edge checks, a named landmark
  criterion per proposed region, reconciliation and retained uncertain
  mask (including adjacent ribs), then reviewer sign-off. Do not infer
  names from component size, screen position or contact.
- **Recommended next regional pipeline:** pin version/axis/spacing,
  rights and exact per-side label IDs; define anatomical ROI and
  intended layers with reviewer; probe boundary mask presence and grow
  ROI when cut; archive raw per-ID masks/surfaces and shared transforms;
  guarantee comparison flags, selective fetch and undo; review notes
  orthogonal to models; publish no mesh until approved and only if
  physical mobile budget is met. Start with the three right deltoid
  parts as a separate superficial review candidate, not all humeral
  arm musculature. Long/short heads crossing ROI boundaries need
  their own larger same-grid proof. This turn creates no new muscle
  meshes and does not process the 398-label catalogue wholesale.

## Reproduce (development only)

Use the earlier independently hashed V3 owner ZIP as input (a development
test artifact, not an anatomical approval). The V4 app renderer consumes
the same three geometry files plus the exact shape-trial output.
The Node comparison checks both raw asset hashes before filtering.
The bounded Python probe reuses the v1 range guard. No authentication
or hosted files are required. Review code is isolated in
[qa/alvar-shoulder-v4](../qa/alvar-shoulder-v4/).
The owner ZIP already contains prebuilt assets; run the loopback
command in START-HERE.txt rather than reprocessing.

```sh
node qa/alvar-shoulder-v4/build_surface_study.mjs "<unpacked V3 folder>" "<empty output folder>"
# Optional bounded probe. Use the pinned v1 Python requirements.
python -B qa/alvar-shoulder-v4/probe_shoulder_candidates.py
```

Use the original attribution and no-distribution-limitation notices
from the kit. Nothing in the experiment changes active preview,
sealed packages, APIs, billing, account records or the QA/deployment
approval boundary.

### Bounded native candidate check

The [plane evidence](../qa/alvar-shoulder-v4/candidate-plane-probe.json)
records six sampled axial indices (2490, 2520, 2570, 2660, 2750, 2800).
It read 3,670,016 bytes through verified bounded ranges, confirmed every
one of the nine right-side candidate IDs has positive voxels in at least
one sampled plane, and did not construct additional meshes. Acromial
and clavicular deltoid tissue extends outside the current lateral/in-depth
window at several planes. At index 2490, below the prior bone crop,
both biceps heads and all three triceps heads show labelled tissue.
This is direct evidence not to render an apparently complete deltoid
or arm muscle by reusing the current cut. Six planes do not prove
full extent or valid attachments. A larger deliberate ROI and scope
review are needed first.

### Appearance and controls

The posterior-view, natural-style-palette full-bone A/B pair was captured
at a fixed camera; the processed surface has less prominent ridging in
the held view while some ridges remain. Reverting to A returned a
pixel-identical Chromium capture in that same scene. Natural-style
colours are illustrative shading only and can be switched back to the
identification palette. Full-screen or in-page expansion, Solid bone,
the reference panel and the prior 2D fallback remain review tools,
not anatomy verification. Escape returns focus after fallback.

### Local rendering, interaction and memory benchmark

One 960 × 780 loopback Chromium software-WebGL run, device scale 1:

| Mode, A unprocessed | Compressed geometry loaded | Load-to-ready | Tracked CPU geometry arrays before B | Drawn triangles |
| --- | ---: | ---: | ---: | ---: |
| Original detail | 14.10 MB | 4.97 s | 56.3 MiB | 1,970,736 |
| Lighter bone, V3 | 8.70 MB | 3.12 s | 34.5 MiB | 1,208,052 |

For B, the optional compressed asset is ~3.62 MB with approximately 5.6
MiB additional decoded deltas retained to switch back/forth. Tracked array
counts are backing bytes of named CPU mesh position/normal/index, raw
coordinate and delta arrays. **Not total browser memory or GPU VRAM**;
transient parsing buffers are excluded.

Both 12-frame medians were about 16.7 ms. One original-mode p95 sampled
interval included a ~2.35-second headless stall; the lighter run did not.
Original was measured after screenshot/expansion/A/B interactions; lighter
was loaded directly. This short, unequal warm-up comparison is evidence
of local load and buffer savings, **not** a sustained rendering
improvement, frame-rate prediction or mobile acceptance. Bench on the
same physical mobile viewport, power state and visible layers before an
atlas decision. The V4 surface trial itself does not reduce triangles.

The packaged browser passed native/fullscreen exit in Chromium or its
available expansion path, a forced unsupported-fullscreen mobile-width
fallback with keyboard Escape and focus return, 390 px at 200% text
without horizontal overflow, pose-preserving palette and A/B changes,
original restore, and the source notes and source plane with WebGL off.
No third-party requests in the test. Real iPhone Safari and Android GPU
behaviour is not verified. Package is 19,968,323 bytes including both
original and optional comparisons; the extra comparison is not loaded
until chosen.
