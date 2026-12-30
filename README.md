# OmniTrace — Evidence Chronology

A portable, offline workbench for organizing supplied records into a chronology, comparing their contents, and exporting an auditable fingerprint. It runs in a modern browser with no backend, account, external data source, or runtime package dependencies.

## Use it

Open `site/index.html` in a modern browser, or use the portable validated artifact built below. Load the inert example, paste a JSON array, or import a local JSON/CSV file. Records stay in the browser session. A rejected file never replaces a previous valid record set. Export the complete set as JSON, including each canonical record's SHA-256 and the dataset SHA-256.

Every record must have exactly these fields:

- `id`: unique nonempty identifier
- `timestamp`: valid UTC ISO 8601 timestamp
- `source`: a supplied label
- `description`: supplied text

The CSV header is `id,timestamp,source,description`. Imports are limited to 512 KiB and 1,000 records; fields are bounded. Canonical chronology is sorted by timestamp then ID. Searches and source filters are local, and export always includes the complete dataset.

Hashes establish reproducible content integrity, not the truth, authorship, or completeness of evidence. This application does not perform external reconnaissance, live lookup, scanning, or provider execution.

## Build and validate

Node 22 is used in hosted CI; no npm install is needed.

```sh
npm run lint
npm test
npm run build
npm run verify
```

The build creates a static `dist/` artifact with a SHA-256 manifest; use an empty output directory for each fresh build. Validation checks active JavaScript syntax and static offline boundaries, record parsing and canonical hashes, malformed inputs, filtering, determinism and tampering. Open the generated `dist/index.html` in a browser supporting Web Crypto, or use an explicitly local loopback static server.

## Migration and scope

The prior multi-service application is preserved in Git history at commit `7e04bb6b9342857d59c5a895e245f4f48c049391`. The active tree intentionally retires its backend, provider integrations, framework dependencies, deployment templates and legacy Python lint target rather than suppressing checks or claiming the previous product green. This is a product change: live external-provider capabilities are no longer part of the application. The license is unchanged.

The new workflow validates and packages a portable artifact; it does not create or claim a public deployment. The earlier Pages configuration failures and dependency advisories belong to the historical application and should not be reported as fixed until this replacement has landed and repository checks independently confirm their disposition.
