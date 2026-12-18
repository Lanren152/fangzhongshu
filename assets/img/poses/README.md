# Pose diagrams

A bundled set of 26 schematic silhouettes ships in `src/js/pose-images.js`
(CC BY-SA 4.0, drawn by Jamal for this project). `POSE_MAP` in `src/js/app.js`
maps every technique to one of them; some are exact matches, others are reused
as approximate references.

A second bundled set of 39 procedurally generated silhouettes ships in
`src/js/pose-images-3d.js` (CC BY-SA 4.0, rendered with Blender 4.5 + MPFB2 on
the MakeHuman base mesh, whose MPFB assets are CC0; generated 2026-12). Their
source SVGs live in `assets/img/pose3d/` and are re-inlined by
`node scripts/build-pose3d.js`. Entries in `POSE_MAP` whose `file` matches a
`pose3d` id resolve to this set; the 26 Jamal silhouettes remain for the keys
that still point at them.

## Local overrides

Put additional or replacement images in `src/js/pose-images.local.js` (gitignored):

```js
window.__POSE_IMAGES_LOCAL__ = {
  "classic": "data:image/webp;base64,...",
  "rider":   "data:image/webp;base64,..."
};
```

Keys must match the `file` values in `POSE_MAP` (e.g. `classic`, `sidekick`,
`rider`, `lotus_blossom`). Locally defined keys override the bundled ones. Then:

```bash
node build.js   # local build picks up pose-images.local.js automatically
```

Never commit `pose-images.local.js`.

## Contributing new diagrams

Contributed diagrams must be your own work or licensed for redistribution
(CC BY-SA 4.0 compatible). SVG, WebP or PNG that match the design tokens in
`src/css/main.css`. Wire them through `POSE_MAP` / `POSE_IMAGES` with a new key
and open an Issue first for a full set, so style can be agreed before anyone
draws dozens of diagrams.
