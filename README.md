# Property Report Widget for ArcGIS Experience Builder

A comprehensive property lookup and reporting widget for ArcGIS Experience Builder. Search for a property by address, parcel number, or map click, then view information from multiple data sources in a unified, configurable report and export it to an accessible, branded PDF.

[![License: Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)

- **Author:** Brian McLeer, GIS Administrator/Developer, City of Grand Junction, CO
- **Built for:** ArcGIS Experience Builder Developer Edition 1.22 (Maps SDK 5.2, React 19). Earlier builds ran on 1.19 to 1.21.
- **Discussion, feedback, and original post:** [Property Report Widget on Esri Community](https://community.esri.com/t5/experience-builder-custom-widgets/property-report-widget/bc-p/1705989)

> The widget folder itself lives in [`property-report/`](property-report). This repo wraps it with project files (license, this readme) so it works for both downloading a release and cloning.

<!-- Tip: add a screenshot or GIF of the widget here to give people a quick visual. -->

## Getting the widget

There are two ways to get it. Both end with you placing a `property-report` folder into your Experience Builder install.

### Option 1: Download a release (recommended)

1. Go to the [Releases](https://github.com/brianmcleer/property-report-widget/releases) page.
2. Under the latest release, download the `property-report.zip` asset.
3. Extract it. You will get a `property-report` folder.

### Option 2: Clone or download the repo

```bash
git clone https://github.com/brianmcleer/property-report-widget.git
```

Or use the green **Code** button above and choose **Download ZIP**. The `property-report` folder is inside.

### The release zip and the editor shims

The zip is the widget only. The Visual Studio type shims in the repo (`property-report/src/exb-editor-shims.d.ts`, `property-report/src/vendor-shims.d.ts`) are left out on purpose: their ambient `declare module` blocks are not file-scoped and would rewrite the react, jimu and esri types for every other widget in your `your-extensions` folder.

If you clone the repository instead of using the zip, delete `property-report/src/exb-editor-shims.d.ts` and the other shim files listed above before building; nothing else depends on them.

## Installation

1. Copy the `property-report` folder into your Experience Builder install:

   ```
   <ArcGISExperienceBuilder>/client/your-extensions/widgets/property-report
   ```

   `manifest.json` must sit directly inside `widgets/property-report`, not a second level deep (`widgets/property-report/property-report`). A nested copy is the usual cause of the `property-report is duplicated` error.

2. From the Experience Builder **client** directory, run the standard install:

   ```bash
   pnpm ci      # Experience Builder 1.21 and later
   npm ci       # Experience Builder 1.20 and earlier
   ```

   Because the widget includes a `package.json` and lockfiles and lives in `your-extensions`, Experience Builder installs its dependencies automatically. You do not need to install recharts, jsPDF, or any other package by hand. Keep `package-lock.json`, `pnpm-lock.yaml` and `.pnpmfile.cjs` in the widget folder.

3. Start (or restart) the client and refresh the Builder window. The widget appears under **Insert Widget > Custom**.

> If you add the widget to an Experience Builder that is already running, re-run the client install and restart the dev server so the new dependencies are picked up.

## Requirements

- ArcGIS Experience Builder Developer Edition 1.22 (Maps SDK 5.2). Earlier releases of this widget ran on 1.19 to 1.21.
- Earlier editions (1.18 and below) run React 18 and are not supported by this build.

Dependencies (installed automatically, pinned in `property-report/package-lock.json` and `property-report/pnpm-lock.yaml`): recharts, @tanstack/react-table, html2canvas, jspdf.

## Features

- Multi-source search (geocoder, feature layer, and URL parameter) with type-ahead suggestions and map-click selection.
- Recent searches and shareable report links that reopen a saved report from a URL.
- Configurable report sections with sortable/filterable tables and charts (bar, column, pie, donut, line, area).
- Progressive rendering so sections stream into view as each query finishes.
- Side-by-side property comparison, a plain-language report summary, and per-section alert banners.
- Related-table queries and nearby-feature (proximity) analysis.
- Per-section CSV export that respects configured field aliases and order.
- Report calculations across layers (a total, or the change between two years), shown in a Summary box, the PDF and CSV.
- Your own link buttons beside the address, and optional Clear, Export PDF, section and layer title bars.
- Highlighting of results on the connected map with configurable symbols.
- Branded, WCAG 2.1 AA accessible PDF export with header, footer, table of contents, and disclaimer.
- Full configuration through the widget Settings panel, with individual on/off switches for comparison, report links, CSV export, recent searches, the Clear button and PDF export, plus XML import/export of all settings.

See [`property-report/README.md`](property-report/README.md) for the full feature and configuration reference.

## Feedback and issues

Please report bugs and enhancement requests either on the [Esri Community blog post](https://community.esri.com/t5/experience-builder-custom-widgets/property-report-widget/bc-p/1705989) or in this repo's [Issues](https://github.com/brianmcleer/property-report-widget/issues) tab.

<!-- exb-i18n:languages -->
## Languages

The widget follows the Experience Builder app language: the ArcGIS profile language, the browser, `?locale=xx` in the URL, or the Language Switcher widget. Interface text lives in `src/runtime/translations/default.ts` (and `src/setting/translations/default.ts` for the settings panel), with language files for all 39 Experience Builder locales made by [exb-i18n-kit](https://github.com/brianmcleer/exb-i18n-kit).

- Esri's own Experience Builder translations are used first, so shared words match the out-of-the-box widgets.
- Other strings come from the kit's shared translation memory. Machine translations are marked for review.
- Anything not translated yet shows in English.
- Coverage per language: `property-report/i18n/STATUS.md`.
- To fix a translation for every widget that uses it, open a pull request on `memory/<locale>.json` in exb-i18n-kit.

## License

Licensed under the [Apache License 2.0](LICENSE). Copyright City of Grand Junction, CO.

## Credits

Created by Brian McLeer, City of Grand Junction, CO. Design influenced by PortlandMaps.com. Thanks to the Esri Experience Builder community for feedback and testing.
