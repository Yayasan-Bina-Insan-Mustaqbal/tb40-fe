# Implementation Plan: Full Feature & Logic Parity (v0.3 Architecture)

Synthesize and integrate all calculation logic, color tiering, narrative summaries, character warnings, dual SVG charts, and recommendations learned from **The Old Excel App**, **The Old Express App**, and **The Restored Lowcoder App** into our **v0.3 Web Application** (`tb40-fe` & `api-tb40-explore`).

---

## 🎯 Proposed Changes

### Backend: `api-tb40-explore`

#### [MODIFY] [calculation_v3.js](file:///home/abuhafi/Project/api-tb40-explore/services/calculation_v3.js)
- **5-Band Color & Tier Mapping**: Verify `getKekuatanAndColor` threshold bands (*Sangat Kuat*, *Kuat*, *Sedang*, *Lemah*, *Sangat Lemah*) applied across `ranked_categories`, `ranked_subgroups_18`, and 40 pillars.
- **Narrative Synthesis & Ego Warning**: Expose `julukan`, `ringkasan_kepribadian`, and `ego_warning` (Extreme Introvert/Extrovert >= 75%) in evaluation payload.
- **Character Warning Maps**: Provide `lalai_warnings` (*Kasal*, *Minder*, *Ahlu Ra'yi*, *Istibdad*, *Taratud*, *Khouf*) and `lebih_warnings` (*Thama'*, *Jahl*, *Hazan*, *Kibr*, *Riya'*, *Dhaf*) with definitions and remedies.
- **Dual Visual SVG Charts**: Generate both `svg_ranked` (*Urutan Rangking*) and `svg_actual` (*Struktur Alami*).
- **Dynamic Career & Major Lists**: Return `recommended_profesi` and `recommended_jurusan` arrays derived from top categories.

---

### Frontend: `tb40-fe`

#### [MODIFY] [result.tsx](file:///home/abuhafi/Project/tb40-fe/src/routes/result.tsx)
- **Hero Persona Header**: Render `julukan` (*'Pekerja Keras yang Tegas'*), `ringkasan_kepribadian`, and `ego_warning` alert card.
- **5 Color Bands Legend**: Display the 5 color indicators (*Sangat Kuat* `rgb(255, 100, 100)`, *Kuat* `rgb(255, 225, 98)`, *Sedang* `rgb(145, 196, 131)`, *Lemah* `rgb(187, 187, 187)`, *Sangat Lemah* `rgb(136, 136, 136)`).
- **Dual SVG View Toggle**: Add tabs to switch between *Urutan Rangking* (`svg_ranked`) and *Struktur Alami* (`svg_actual`).
- **Peringatan Karakter Tercela (Lalai vs Berlebihan)**: Add dedicated warning & solution cards for `lalai_warnings` and `lebih_warnings`.
- **Dynamic Career & Education Guidance**: Bind career and major recommendation lists directly to `reportData.result.recommended_profesi` and `reportData.result.recommended_jurusan`.
- **Top Strengths & Weaknesses**: Render `bakat_kekuatan` (Top 5) and `bakat_kelemahan` (Bottom 5) with color pills.

---

## 🧪 Verification Plan

### Automated Tests
- Run `pnpm typecheck` in `tb40-fe` to verify zero TypeScript errors.
- Run `npx playwright test tests/adaptive.spec.ts --reporter=line` to ensure end-to-end multi-step wizard progression and result page navigation remain 100% operational.

### Manual Verification
- Inspect `/result?id=sub_...` in browser to confirm the rendering of persona summary, dual SVG charts, color band legends, character warning cards, and recommended career/major lists.
