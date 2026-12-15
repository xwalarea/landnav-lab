# Remove `Hapus` Button from Right Floating Drawing Toolbar

Remove the `Hapus` (trash icon) button from the expanded right-side floating map drawing toolbar across mobile PWA, desktop PWA, and Capacitor Android APK while keeping all object deletion controls inside Waypoint, Route/Track, and Area Bottom Sheets and the `Data` manager 100% intact.

## User Review & Critical Decisions

> [!IMPORTANT]
> All requirements are explicitly specified with strict zero-regression scope: only the `Hapus` trigger inside the expanded right-side floating drawing toolbar is removed. All Bottom Sheet and `Data` manager delete flows, plus every remaining drawing tool (`Geser`, `Ukur`, `+WP`, `Jalur`, `Area`, `×`), remain completely untouched.

- **Confirmed Scope**: Remove only the `Hapus` entry and its toolbar trigger from the right-side expanded drawing menu so `Area` sits directly above the divider and circular `×` close button.
- **Preserved Deletion Flows**: Keep all `Hapus` actions inside Waypoint, Route/Track, and Area Bottom Sheets and the `Data` manager fully functional.
- **Safe Tool State**: Ensure removing the toolbar button prevents users from getting stuck in a map-click erase mode via the right floating toolbar, while preserving existing internal types and non-toolbar features without regressions.

## 1. Overview & Core Concept

- **What It Does**: Streamlines the expanded right-side floating drawing toolbar from 6 buttons to 5 safe navigation/creation tools (`Geser`, `Ukur`, `+WP`, `Jalur`, `Area`), eliminating accidental one-tap map-object deletion from the primary floating toolbar.
- **Target Audience / Persona**: Field navigators, hikers, and GIS surveyors using mobile PWA, desktop web, and Capacitor Android APK who plot waypoints, routes, and areas on touchscreens.
- **Key Value**: Prevents accidental erasure while panning or switching drawing modes on touchscreens, directing destructive object deletion to intentional Bottom Sheet and `Data` manager confirmation controls.

## 2. User Experience & Visual Design

- **Key User Flows**:
  1. User taps the circular `+` button on the right-side floating map control bar.
  2. The toolbar expands to display 5 stacked tools: `Geser`, `Ukur`, `+WP`, `Jalur`, and `Area`, followed cleanly by the existing hairline divider and circular `×` close button.
  3. Tapping any of the 5 tools activates its normal workflow (desktop click-to-plot or mobile crosshair plotting bar).
  4. Deleting any Waypoint, Route/Track, or Area continues to work through its dedicated Bottom Sheet `Hapus` button or the `Data` manager.
- **Visual Identity & Theme**:
  - Preserves the exact existing slim 38×38px rounded button geometry, slate/blue active-state styling, hairline divider above `×`, and zero `backdrop-blur-*` WebView performance posture.
  - Updates the `+` toggle button tooltip copy to reflect the 5 available tools (`Geser, Ukur, +WP, Jalur, Area`).
- **Interactive Feedback & Motion**:
  - Closing the expanded toolbar with `×` or switching tools behaves identically to before; if `activeTool` were ever in `erase_feature` when opening/closing the right toolbar, normal tool selection returns cleanly to non-destructive modes.

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Remove `Hapus` from the right-sidebar tool definition list rather than conditionally hiding it with CSS**
  - *Chosen Approach*: Remove the `erase_feature` (`Hapus`) option from the right-side floating toolbar tool configuration and clean up the dead `Trash2` branch and tooltip text in the right toolbar renderer.
  - *Why*: Keeps the DOM, accessibility tree (`tabIndex`, `aria-label`), keyboard navigation, and mobile/desktop/APK layouts identically clean with zero hidden ghost buttons or spacing gaps.
  - *Alternatives Considered*: Hiding the button with Tailwind `hidden` or device-specific conditionals — rejected because the requirement applies cleanly to both PWA and APK and avoids orphaned DOM elements.
- **Decision 2: Keep internal `erase_feature` type and Bottom Sheet / `Data` manager delete handlers untouched**
  - *Chosen Approach*: Do not remove `erase_feature` from shared map tool union types or alter Bottom Sheet / `Data` manager deletion handlers; only remove the right-toolbar trigger and guard against getting stuck in erase mode from the right toolbar.
  - *Why*: Guarantees strict zero regression across all existing feature deletion workflows and non-toolbar modules.

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

- **Architecture & Component Diagram**:

```text
┌─────────────────────────────────────────────────────────────┐
│             Right Floating Map Control Bar                  │
├──────────────────────────────┬──────────────────────────────┤
│      BEFORE (Expanded)       │       AFTER (Expanded)       │
│  ┌────────┐                  │  ┌────────┐                  │
│  │ Geser  │  (pan)           │  │ Geser  │  (pan)           │
│  ├────────┤                  │  ├────────┤                  │
│  │  Ukur  │  (ruler)         │  │  Ukur  │  (ruler)         │
│  ├────────┤                  │  ├────────┤                  │
│  │  +WP   │  (add_waypoint)  │  │  +WP   │  (add_waypoint)  │
│  ├────────┤                  │  ├────────┤                  │
│  │ Jalur  │  (draw_route)    │  │ Jalur  │  (draw_route)    │
│  ├────────┤                  │  ├────────┤                  │
│  │  Area  │  (draw_area)     │  │  Area  │  (draw_area)     │
│  ├────────┤                  │  └────────┘                  │
│  │ Hapus  │  <-- REMOVED     │     ────   (hairline)        │
│  └────────┘                  │    (  ×  ) (close toggle)    │
│     ────   (hairline)        │                              │
│    (  ×  ) (close toggle)    │                              │
└──────────────────────────────┴──────────────────────────────┘
               │
               ▼ (Preserved Intact)
┌─────────────────────────────────────────────────────────────┐
│  Waypoint / Route / Area Bottom Sheets  &  Data Manager     │
│  • Dedicated "Hapus" buttons & handlers remain 100% intact  │
└─────────────────────────────────────────────────────────────┘
```

- **Data Model & State**:
  - The right-sidebar tool catalog reduces from 6 entries to 5 entries (`pan`, `ruler`, `add_waypoint`, `draw_route`, `draw_area`).
  - Active tool state (`activeTool`) continues to drive desktop click-to-plot, mobile crosshair plotting bar (`+WP`, `Jalur`, `Area`), and ruler measurement without any changes.
- **Interactive Component & State Mapping**:
  - Expanding the right toolbar via `+` renders the 5 tools above the existing separator and `×` close button.
  - Selecting any tool delegates to the existing `handleSelectActiveTool(tool.id)` handler.
  - Tapping `×` collapses the right toolbar back to the standard map controls; if `activeTool === 'erase_feature'`, resetting to `'pan'` ensures the user can never remain stuck in erase mode without a right-toolbar toggle.
  - Verification will run `tsc --noEmit` and `npm run build` with 0 errors.
