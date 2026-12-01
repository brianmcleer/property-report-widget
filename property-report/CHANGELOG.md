# Changelog

Newest first. Every release bumps `manifest.json` and `package.json` together.

## 1.4.0 (2026-12-01)

### Added

- Calculated fields. Under a layer's field list, **Add calculated field** adds a field whose value is a formula over the other fields of the same record, for example `{OCCUPIED} / {TOTAL_HOUSING} * 100` for percent occupied. Field names go in curly braces. Supported: `+ - * / ^`, brackets, and `round`, `abs`, `min`, `max`, `floor`, `ceil`, `sqrt`. A calculated field has an alias, a number format (decimal, percent, currency), an order, and the PDF and hide-when-empty switches like any other field, and shows in tables, lists, cards, the PDF and CSV. The value is empty when a field it uses is missing or not a number, or when it divides by zero. Formulas are parsed, never run as code. Settings flag a formula that cannot be read or that names a field the layer does not have.
- Report on a selection. The Generate Report action has a new switch, **Report on the whole selection**, for the Record selection changes trigger. With it on, selecting features with the Select widget (or on the map) produces one report for all of them: the layer they were selected from lists exactly the selected features, every other layer is searched with their combined shape, and the selection is outlined on the map. Off by default, so existing apps behave as before (a report at the first selected feature).

### Notes

- A selection report has no single address, so the header info, the recent-searches entry and the copy-link button are left out for it, and the title reads "Selection of N features".
- A selection is limited to 2,000 features.

## 1.3.2 (2026-12-01)

### Fixed

- PDF: a layer with several records prints one header row per band of columns with every record listed under it, instead of repeating the field names above each record. The header repeats at the top of a new page. When a layer has more fields than Max Columns, each extra band starts with the first field (usually the ID, such as a PIN) so every row can be matched to its record. A single record prints as before.
- A text value with spaces, such as the parcel number `10026 01001`, was cut to `10026` when the field had a Number format. Values are formatted as numbers only when the whole value is a number; anything else shows as written. Sorting in the list and card views uses the same rule.
- Fields named like a year (`SALE_YEAR`, `YearBuilt`) show `2025` rather than `2,025` under the default number format.

## 1.3.1 (2026-11-25)

### Fixed

- Experience Builder 1.21: coordinate display in WGS84, Web Mercator or a custom WKID, nearby distances that need a projection, the map preview and the Use your location point were left unprojected. Maps SDK 5.x has no `esri/geometry/projection` module, so the load failed silently. The widget now uses `projectOperator` on 5.x and the old module on 4.x (Experience Builder 1.20 and earlier).
- The widget's map graphics layers and the show-all-on-map symbols load with the widget bundle instead of through a separate on-demand chunk, the same pattern that once broke Export PDF on some deployments.

### Changed

- `theme.ts` is again a byte copy of the shared family version (adds the `dangerText` token).
- Settings label "Or use a direct URL" no longer uses dashes; em dashes removed from code comments.
- README: Experience Builder 1.21 requirement, manifest placement note, and the note that the release zip leaves out the Visual Studio shims. tsconfig comment corrected: ts-loader reads the file, so `jsx` must stay `react-jsx`.

## 1.3.0 (2026-11-25)

### Added

- Search by property shape. Each layer has a new **Search By** setting. **Search point** (the default, and what every earlier version did) queries the layer at the address point or the spot clicked on the map. **Property shape** queries it with the property outline returned by the Highlight Layer, so an overlay such as a flood or bushfire zone is reported when it covers any part of the property, not only the searched point.
- With Property shape, Buffer Distance applies to the outline and may be negative. A positive distance also finds features near the property. A small negative distance (for example -1) shrinks the outline, which leaves out features that only touch the boundary, such as a neighbouring zone that shares a lot line.
- If the Highlight Layer is off, or finds no polygon at the searched location, the layer is searched by point as before.
- The setting round-trips through XML import and export as `searchGeometry`.

## 1.2.14 (2026-10-09)

### Fixed

- Security: restored DOMPurify 3.4.16 in the pnpm lockfile, fixing GHSA-6688-9rhm-gjv2 and GHSA-p98j-92pf-mc4p. The npm lockfile was already patched, but the pnpm lockfile had reverted to 3.4.13 after a later dependency refresh.
- Added the pnpm override for older pnpm versions and a .pnpmfile.cjs dependency hook for pnpm 11. The hook enforces the patched DOMPurify range even when Experience Builder installs the widget with --ignore-workspace. A local workspace file isolates widget installs from the client workspace. No widget code changes.

## 1.2.13 (2026-10-06)

- Dependencies: removed `@mantine/charts`, `@mantine/dates`, `@mantine/notifications` and `dayjs`. No source file imports them, so they only added install size and Dependabot update requests. The widget now depends on recharts, @tanstack/react-table, jspdf and html2canvas only. No code changes.

## 1.2.12 (2026-10-06)

- Security: DOMPurify, used internally by jsPDF, updated from 3.4.13 to 3.4.16 in both lockfiles. Fixes two low-severity advisories that affect DOMPurify's IN_PLACE mode. The widget does not call DOMPurify directly. No code changes.

## 1.2.11 (2026-09-28)

- Dependencies: `@tanstack/react-table` is pinned back to 8.21.3. Version 9 removed `useReactTable`, `getCoreRowModel`, `getSortedRowModel`, `getFilteredRowModel` and `getPaginationRowModel` in favour of a feature-registration API. webpack reports the missing exports only as warnings and still compiles, so the build looks clean while every table section throws when a report renders. Nothing else changed; recharts 3.10.1 and the other dependency updates are kept.

## 1.2.10 (2026-09-18)

- Settings: a **Show help guide** option. Turn it off and the question-mark button and the first-run hint both disappear; the guide itself is untouched. Undefined means on, so apps configured before this release keep their help button.

## 1.2.9 (2026-09-18)

- Security: the beacon's session id now falls back to `crypto.getRandomValues` and then to a clock value instead of `Math.random`, which CodeQL flags as insecure randomness (shared beacon 1.1.1). The id only groups one page load's events; it is never a secret or a credential.
- Build: `tsconfig.json` is `jsx: react-jsx` with `jsxImportSource: @emotion/react`, matching the Experience Builder client. ts-loader reads the widget tsconfig, and the previous classic `jsx: react` setting made the settings panel and runtime fail with "Cannot convert undefined or null to object" after a full rebuild. No functional change.

## 1.2.8 (2026-09-18)

- Added: anonymous usage and error telemetry (shared beacon module; off unless the portal publishes an exb-beacon-sink table; telemetry: false in config disables it).

## 1.2.7 (2026-09-17)

- Packaging: the Visual Studio editor shims are no longer in the release zip. `publish.ps1` strips them from a staging copy (`$ReleaseOnlyExclude`) and refuses to zip if any ambient `declare module` of react, jimu or esri survives. The shims stay in the GitHub repo; clone users delete them before building.

## Earlier releases

See the GitHub releases page and the changelog section of the README, if any.
