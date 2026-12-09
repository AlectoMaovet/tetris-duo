# Project Instructions

## Versioning

Follow [Semantic Versioning 2.0.0](https://semver.org/) using `MAJOR.MINOR.PATCH`. The first complete, shareable release is `1.0.0`.

For each completed, releasable change:

- **PATCH**: backward-compatible bug fixes and small corrections (`1.0.0` → `1.0.1`).
- **MINOR**: new backward-compatible features and significant improvements (`1.0.0` → `1.1.0`).
- **MAJOR**: breaking or backward-incompatible changes (`1.0.0` → `2.0.0`).

Reset the digits to the right after every increment. Do not bump the version for discussion or process-only documentation changes that are not being released.

Before packaging a release, run the appropriate command from the project root:

```sh
npm version patch --no-git-tag-version
npm version minor --no-git-tag-version
npm version major --no-git-tag-version
```

Run only the command matching the change. This updates `package.json` and `package-lock.json` together. Then run `npm run package`; the extension build reads the version from `package.json` and regenerates the Chrome and Safari manifests and ZIP downloads.
