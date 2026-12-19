# Raahat-Lite ❄️

**Cold Wave Relief Coordination Platform — Winter Hacks 2026 (AWS × WeMakeDevs)**

Raahat-Lite helps relief coordinators triage messy cold-wave emergency reports, prevent duplicate volunteer dispatches, and ensure no accepted case is silently dropped during severe winter nights.

* **Live Demo Preview (GitHub Pages):** [https://balashajinithajanshiya.github.io/raahat-lite/](https://balashajinithajanshiya.github.io/raahat-lite/) *(automatically falls back to fictional sample data when no local backend is reachable)*
* **Repository:** [https://github.com/balashajinithajanshiya/raahat-lite](https://github.com/balashajinithajanshiya/raahat-lite)
* **Demo Video (< 3 min):** *(Paste YouTube Unlisted link here)*

---

## Why It Won't Drop Cases

1. **Atomic `409 Conflict` Double-Claim Lock:** DynamoDB conditional writes ensure only one volunteer can claim an incident. A built-in **`Test 409`** button on every `ASSIGNED` card lets judges verify the conflict block live in the UI (sending a real `V-102` accept request against the backend).
2. **60-Second Demo SLA Auto-Reassignment:** Every accepted case starts a live countdown badge (`SLA 0:59`). If it isn't marked **Delivered** before `0:00`, the app automatically calls `POST /incidents/{reportId}/reassign` to reopen the case and logs the event.
3. **Live Duplicate-Location Warning & Pre-Positioning Estimates:** Flags potentially duplicated active locations before submission, tracks people assisted, estimates blanket requirements (1 per affected person, labeled as an estimate), and highlights the top active area for pre-positioning.

---

## Key Features Implemented

### Core Triage & Dispatch
* **Transparent Urgency Scoring (`0–100`):** Ranks incidents by severity (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`) using people count, vulnerability presence, shelter/blanket absence, and cold exposure—paired with a plain-language **`Reason for priority`** on every card.
* **Complete Incident Lifecycle:** Submit, accept, decline, reassign, and mark delivered across all 6 backend routes with live status filtering and search.
* **Timestamped Activity / Audit Log:** Records creations, claims, declines, manual/auto reassignments, `409 Conflict` blocks, and deliveries directly inside each incident card.

### Coordinator & Operational Tools
* **Impact Analytics Bar:** Displays live **People assisted (resolved / total)**, **Critical resolved**, **Active volunteers**, **Est. blankets needed**, and the **Pre-position estimate** hotspot right above the board.
* **1-Click Shift Handoff:** Copies a WhatsApp-ready end-of-night summary to the clipboard.
* **Export CSV:** Downloads the current incident list as **`raahat-lite-incidents.csv`** for Excel or Google Sheets.
* **Static-Host Fallback:** Uses `REQUEST_TIMEOUT_MS: 35000` for smooth SAM Local cold starts locally, and automatically loads fictional `SAMPLE_REPORTS` on GitHub Pages.

---

## Architecture

```mermaid
flowchart LR
    A[Vanilla JS Frontend / GitHub Pages] -->|REST / CORS| B[AWS SAM Local API Gateway]
    B --> C[Python 3.12 Lambda]
    C -->|Conditional Writes & Queries| D[(DynamoDB Local)]
    subgraph Docker Network: raahat-net
        C
        D
    end
