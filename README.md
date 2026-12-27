# 3D Eco-Cruiser & Toyota 5A-FE Fuzzy Logic Simulator

An interactive web application recreating the **Toyota 5A-FE LPI-LPG 27-Rule Mamdani Fuzzy Logic Fuel Economy Simulator** paired with the **3D Eco-Cruiser Kuala Lumpur / Peninsula Malaysia** open-world driving game.

## Features

### 1. 3D Eco-Cruiser Game
- Open-world 3D driving environment built with **Three.js** featuring Kuala Lumpur Twin Towers skyline, Genting foothills, coastal road, AI traffic, traffic signals, and 6 **PETRONAS** fuel stations.
- Full driving controls: 5-speed + Reverse gearbox (`R 1 2 3 4 5` / `E` / `Q`), throttle/brake (`W` / `S` or arrow keys), steering (`A` / `D`), handbrake (`SPACE`), horn (`H`), headlights (`L`), refuel (`F`), camera modes (`V` — Chase / Hood / Top), and live **DFCO** (Deceleration Fuel Cut-Off).
- Corolla 1.5 / 5A-FE analog + digital instrument cluster (tachometer, speedometer, fuel gauge, trip & odometer).
- Peninsula GPS map modal (`M`), Jobs system with Mesra Pts & wallet rewards, Leaderboard & Driver Profile saved to `localStorage`, Dusk & Monsoon weather effects, Fast Travel, and configurable tank capacity.

### 2. Toyota 5A-FE LPI-LPG Fuzzy Simulator (5 Tabs)
- **Workbench**: Interactive 3D cutaway Inline-4 engine (firing order `1-3-4-2`) with Full / X-ray / Exploded / In-car modes, component highlights, camera presets, slow-mo, 3D callout labels, animated LPG fuel tank with drain multiplier (`1×–50×`), live metric cards, and inference inspector (`Live Curves`, `Firing Rules`, `Surface` heatmap).
- **Project Workflow**: 3 expandable accordions covering Logic Design (with Setiyo & Munahar 2017 citation), live Logic App with 7 presets, A/B comparison & CSV export, 4-step live inference walkthrough, and Pitch Video script.
- **Market Potential & Strategy**: Opportunity cards, 3 Malaysia automotive personas, interactive Revenue Model calculator (`Engine Simulation` vs `Engine Simulation + 3D Driving`), SWOT analysis, and roadmap.
- **Membership & Surface**: 6 high-DPI interactive Canvas 2D charts (draggable `μ_RPM`, `μ_TPS`, `μ_Speed`, `μ_Fuel`, 2D Control Surface Heatmap, and RPM Sensitivity Curve).
- **27-Rule Matrix & Trace**: Clickable 3×3 FAM matrices (`Slow` / `Medium` / `Fast` slices) that cycle rule outputs (`VL` / `LW` / `MD` / `HI` / `VH`) and instantly update the simulation, plus the full 27 IF–THEN rule table with firing-only filter and `Reset Rules`.

## Fuzzy Inference Parameters

Based on Setiyo & Munahar (2017), *Fig. 4* (`doi:10.14203/j.mev.2017.v8.50-59`):

- **Engine Speed (0–7,000 rpm)**: Low `[-100, 0, 1200, 1400]`, Medium `[1200, 1500, 3000, 3200]`, High `[2800, 3400, 7000, 7200]`
- **Throttle Angle (0–100%)**: Small `[-5, 0, 20, 25]`, Medium `[18, 25, 50, 55]`, High `[50, 60, 100, 105]`
- **Vehicle Speed (0–120 mph)**: Slow `[-5, 0, 0, 25]`, Medium `[18, 30, 70, 83]`, Fast `[80, 90, 120, 125]`
- **Output Economy Triangles (km/L)**: VL `[3.7, 6.5, 9.3]`, LW `[7.0, 10.0, 13.0]`, MD `[10.5, 13.5, 16.5]`, HI `[14.5, 17.5, 20.5]`, VH `[18.7, 21.5, 24.3]`
- **Defuzzification**: Mamdani MIN implication, MAX aggregation over 141 samples (`4–24 km/L`), centroid + continuous adjustment clamped to `4.5–23.5 km/L`.

## Running Locally

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```
