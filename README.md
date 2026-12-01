# WattWise — Smart Electricity Bill & Slab Simulator

A frontend-only electricity estimate and energy-awareness dashboard designed for an Indian household use case.

## Features
- Progressive slab-based billing engine (lowest slab upward).
- Editable appliance inventory with real-time daily/monthly kWh estimates.
- Configurable demo tariff data for six states.
- Fixed charges, additional charges and configurable electricity-duty basis.
- Bill breakdown and slab consumption visualization.
- What-if appliance usage simulator, saved scenarios and comparisons.
- Seasonal usage presets with confirmation before replacing current hours.
- Simulated monthly consumption chart, appliance ranking and data-based recommendation.
- Shareable URL state, LocalStorage persistence and light/dark themes.
- Responsive desktop, tablet and mobile layout.

## Run locally
Because the app loads JSON using `fetch()` and uses JavaScript ES modules, run it through a local web server rather than opening `index.html` as a `file://` URL.

### Option 1: VS Code
1. Open the `wattwise` folder in VS Code.
2. Install the **Live Server** extension if needed.
3. Right-click `index.html` → **Open with Live Server**.

### Option 2: Python
From the project folder:
```bash
python -m http.server 5500
```
Open `http://localhost:5500`.

## Deploy to GitHub Pages
1. Create a GitHub repository and upload the contents of this folder.
2. In repository **Settings → Pages**, choose deploy from the `main` branch and `/ (root)`.
3. Save and open the published URL. Keep the folder structure unchanged.

## Tariff data format
Edit `data/tariffs.json`. Each tariff has:
- `fixedCharge`: monthly fixed charge in rupees.
- `duty`: `{ "type": "percent_energy" | "percent_total", "value": number }`.
- `otherCharges`: fixed additional demo charges.
- `slabs`: progressive thresholds. `upto` is the cumulative upper boundary; the last slab uses `null` for unlimited units.

**Important:** All included rates are fictional mock/demo values. They are not official current tariffs and should not be used to predict an actual utility bill.

## Calculation model
- Daily appliance units = `(watts × quantity × hours/day) / 1000`
- Monthly appliance units = `daily units × billing days`
- Energy charges are calculated progressively by slab.
- Total estimate = energy + fixed + configured other charges + duty.

## Notes / limitations
- This is a frontend educational simulator, not a utility billing system.
- It models a simplified tariff structure. Actual Indian electricity bills may include time-of-day rates, subsidies, fuel adjustments, meter rent, minimum billing, taxes, sanctioned-load charges, rounding rules and other DISCOM-specific provisions.
- Monthly chart data is simulated from the current estimate and is labelled as such.
- Appliance cost ranking apportions progressive energy charges using each appliance's estimated units in isolation; it is a comparative estimate, not a utility sub-meter reading.
- Share links encode appliance configuration and tariff selection in the URL hash. They do not include personal information.
- External assets: Google Fonts and Lucide icon CDN. Core app logic is local.

## Suggested demo flow for judges
1. Select a household profile and West Bengal demo tariff.
2. Adjust AC hours and show the live dashboard update.
3. Open **Bill breakdown** and explain progressive slab allocation.
4. Open **What-if simulator**, reduce AC usage, save a scenario and compare.
5. Switch to **Energy-saving tips** and apply a seasonal preset.
6. Toggle dark mode and copy a share link.
