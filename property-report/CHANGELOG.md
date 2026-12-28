# Changelog

Newest first. Every release bumps `manifest.json` and `package.json` together.

## 1.6.1 (2026-12-28)

- Accessibility (WCAG 2.4.4): the fallback link text is now "Open link" (it was "Click here for more info"), and the link text placeholder in the settings is "Open link" (it was "Click here"). English only for now. The other languages still hold the old wording for `clickHereForMoreInfo` and `clickHere` until the next exb-i18n-kit run. Links with their own link text in the settings do not change.

## 1.6.0 (2026-12-23)

- New (off by default): AI Chat actions. Turn on **AI Chat actions** in the settings and the AI Chat (beta) of Experience Builder 1.22 can use this widget: "run a property report for 250 N 5th St" searches the widget and gives the chat a short summary of the report, and "what does the report say about flood zones" reads the report already on screen. The report also shows in the widget as usual.
- What is sent: a short summary only. Up to 20 sections, 8 layers in each, 3 records for each layer, 12 fields for each record and 120 characters for each value, plus the header values. Shapes are never sent. The summary goes to the AI service your organization uses for AI Chat, so leave the setting off for apps whose reports hold data that should not go there.
- Needs AI Chat turned on for the app, an organization with AI features enabled and signed-in users with AI privileges. Esri documents AI Chat for ArcGIS Online; whether it runs against ArcGIS Enterprise was not confirmed.
- `manifest.json` now declares `aiActions`. With the setting off the widget offers no actions, registers nothing and behaves exactly as before.
- Not in this release: showing a report card inside the chat, and asking the person to pick between several matching addresses.
- Help guide: one line under the tips, shown only when the setting is on.
- Tests: the widget has its first test suite, 7 tests for the summary, its size limits, the off-by-default setting, the wiring and the help line. Run from the widget folder with `node --test "tests/*.test.cjs"`.
- Apps already built are unchanged until the setting is turned on.
- Translations: the new text is English until the next `exb-i18n sync`.
- Seen in a running app (EB 1.22, Chrome) with the actions called directly: Run a property report on an address returned a 7 section summary with no shapes, and Read the property report returned the same report. Not tried with AI Chat itself, which Developer Edition 1.22 on ArcGIS Enterprise does not offer as a widget.

## 1.5.1 (2026-12-17)

### Fixed

- Report on the whole selection, with one feature selected: the title read "Selected feature" and the header info was left out. One selected feature is one property, so the title is now its address when the selected record has one (`Match_addr`, `address`, `Address`, `StAddr`, `ShortLabel` or `PlaceName`), the header info shows, and the **Header Title Geocoder URL** under Header Info fills the title with the address as it does for any other search. A selection of several features is unchanged.

## 1.5.0 (2026-12-10)

### Added

- Report calculations. Under Report Options, **Add calculation** adds a figure worked out across layers, such as a total, or the change between two years: `{sum:Parcel Digest 2026.TOTAL_VALUE} - {sum:Parcel Digest 2022.TOTAL_VALUE}`. Each name in curly braces is a function (`sum`, `avg`, `min`, `max`, `count`, `first`), a colon, the layer title, a dot and the field name or alias; `{count:Layer title}` counts the records. The same arithmetic and functions as calculated fields apply, and nothing is run as code. The figures show in a Summary box above the sections (filling in as the sections load), in the PDF, and as a CSV download, so the visitor no longer has to export each layer and do the sums in a spreadsheet. An Insert row in settings builds the names from the configured layers and fields, and settings flag a function, layer or field that does not exist. They work for a single property and for a report on a selection.
- Header buttons. Under Report Options, **Add header button** puts your own link button beside the address: a label, an icon, and a link that can take values from the report in curly braces (`{address}`, a header info field, or a field of any layer). Values are encoded, only web, `mailto:` and `tel:` links are allowed, and a button is left out when its value is empty.
- **Clear button** and **PDF export** switches under Report Options hide those two buttons, for a copy of the widget that only shows information. Both are on by default.
- **Hide section header** (per section) and **Hide layer header** (per layer) leave out that title bar to save space. The content then always shows. The PDF keeps its titles.

### Changed

- The help guide leaves out Export PDF and the clear button when they are switched off, and explains the Summary box and custom buttons when they are set up.
- Jest tests cover report calculations and header button links (40 tests).

## 1.4.1 (2026-12-04)

Esri check for Experience Builder 1.22 (Maps SDK `@arcgis/core` 5.2.0), WIDGETHANDOFF Section 22.

### Fixed

- Buffers no longer use the deprecated `geometryEngine`. They use `bufferOperator` and `geodesicBufferOperator`, and the selection report merges shapes with `unionOperator`. On Web Mercator and geographic maps the buffer is now geodesic, so a 100 ft buffer covers 100 ft on the ground (the old planar buffer covered about 78 ft at Grand Junction's latitude).
- Nearby features: the search circle is drawn by the service in the configured unit (it added metres to map coordinates, which searched 3.28 times too small on a feet-based map and was wrong in degrees), and distances are measured on the ground from longitude and latitude (they were about 28% long on Web Mercator maps and read feet as metres on state plane maps).
- Type-ahead search treats `%` and `_` in the typed text literally and refuses field names that are not plain names. The where clause keeps the layer's own filter when there is one.
- Related tables joined by key: a key with an apostrophe (O'BRIEN) no longer breaks the query, and numbers stay numbers.
- A newer search cancels the queries of the older one, and the older one can no longer overwrite the newer results when it finishes last. Suggestion lookups replaced by a newer keystroke are cancelled too, and everything is cancelled when the widget closes. A cancelled request is not reported as a failed layer.
- Geocoder requests go through `esri/request`, so a secured locator gets the signed-in user's token (in the form body, not the address), and the suggest location carries the map's coordinate system.
- Projection uses the Maps SDK 5.2 names (`projectExecute`, `projectLoad`), with the 5.1 names as the fallback.
- Charts and map moves stop animating when the visitor's system asks for reduced motion.
- Record counts ("3 records"), the PDF's more-records, related, nearby and error lines, and the Searching status come from the translations instead of English text with an added "s".

### Added

- Map layer filters. When a layer in the map has a filter (a definition expression, such as "active parcels only"), the report's queries on that layer keep it, so the report matches what the map shows. On by default; turn off with **Apply map layer filters** in Performance Settings to report on every feature in the service.
- PDF **Layout Style** now works. Table (the default, as before), Two-Column (one row per field, label then value) or Auto (Two-Column when the fields would not fit in one band of the table). It applies to a layer with one record; several records always use the table. The old Cards choice prints as Two-Column.
- The help guide explains reports on a selection when the Generate Report action is set up for one.
- Jest tests for the query helpers, calculated fields, the help guide and source rules (no esri imports in settings, every translation key exists, versions agree). Run from `client`: `npx.cmd jest --config "your-extensions/widgets/property-report/jest.config.js"`. They stay out of the release zip.

### Changed

- Settings read service fields with `esri/request`, so a secured layer typed in by URL loads its fields with the signed-in user's token instead of failing with 401 or 403.
- The widget follows the app theme: its colors come from the theme's tokens, so dark and custom themes apply to the report, not only the panel background.
- PDF metadata: the language defaults to the app language, the author to the organization name in the PDF header, and the creator to "Property Report" in the app language. Values typed in settings still win. The Table of Contents, map, chart and table text defaults follow the app language too.
- Settings messages that were English only (field fetch errors, settings file errors, Loading...) come from the translations.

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
