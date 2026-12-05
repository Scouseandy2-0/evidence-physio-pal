# Local shoulder review only

Do not connect this kit to client-facing PhysioSidekick, GitHub Pages or a
public route. Generated source-derived data stay out of Git; the viewer
does not need network access after staging. This is a review task, not a
course or a clinical tool.

## Reproduce privately

From `sidekick/`, use Python 3.12–3.14 with binary wheels for the pinned
scientific packages, and the repository's current Node/npm setup:

```sh
python3 -m venv /tmp/ps-alvar-review-env
/tmp/ps-alvar-review-env/bin/python -m pip install --only-binary=:all: -r qa/alvar-shoulder/requirements.txt
npm ci --no-audit --no-fund
CUT="$(mktemp -d)/shoulder"
/tmp/ps-alvar-review-env/bin/python qa/alvar-shoulder/extract.py "$CUT"
node qa/alvar-shoulder/stage.mjs "$CUT"
python3 -m http.server 8765 --bind 127.0.0.1 --directory "$CUT"
```

Open http://127.0.0.1:8765/ in your browser. Press **Load the local reviewer
data**. Close the server with Ctrl+C. Don't change the bind address. The
extractor reads only strictly checked ranges and fails rather than
downloading the >2 GB archive or closing an observed truncated muscle
at the window boundary. If an extraction fails, use a new empty cut
folder. Don't rely on an incomplete cut. The generated data are CC BY-SA
4.0; see the notices beside them and the separate vendor notice.

## Reviewer: scope one case at a time

1. Record private reviewer identifier/qualifications, date, conflict
   disclosure, the input DOI/version, receipt hash and derived asset hash.
   Do not paste personal reviewer details into the source repository.
2. Judge each ID separately. Start with axis interpretation and source
   label, then compare expected extent, adjoining muscles and bony
   neighbours against authoritative atlases. Mark missing, spurious or
   ambiguous areas. A successful load, visually smooth surface or matching
   left/right name is not independent proof.
3. Toggle isolation and compare each raw model with the original source
   slices. The supplied single plane is context only; escalate if more
   planes or axial/coronal/sagittal landmarks are needed. Don't make an
   attachment claim based on generic bone labels, colour or proximity.
4. Examine small islands, clipped surfaces, pinches and intersections.
   Compare with the recorded largest-component-only trial with removal
   counts; approve no edit without defensible source evidence. No clinical
   terminology beyond the source name appears in this cut.
5. Use `reviewer-template.csv`: outcome `hold`, `rework`, or
   `acceptable-for-specified-educational-scope` with limitations. Last
   outcome needs private evidence and independent owner/governance
   verification; never conflated with other muscles or a complete atlas.
6. Use keyboard and touch, WebGL off and text enlarged. Record device,
   viewport, successful label reading, visibility/rotation/zoom, and
   distracting performance. Record every failed/unknown outcome as such.

No real sign-off is asserted and no reviewer has been contacted here.
