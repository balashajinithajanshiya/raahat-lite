# Raahat-Lite ❄️

**An offline-first cold-wave emergency relief coordination platform** built for **Winter Hacks 2026**.  
Raahat-Lite turns unstructured winter distress reports into prioritised, fair, and trackable relief dispatches—combining English/Tamil voice intake, rule-based triage extraction, area severity heatmaps, priority-fair blanket allocation, and atomic DynamoDB volunteer dispatch.

---

## Live Preview vs. Local AWS Stack

* **GitHub Pages Static Preview:** `https://balashajinithajanshiya.github.io/raahat-lite/`  
  Runs in **Sample Data** mode automatically when the local backend is unreachable, allowing instant UI inspection with fictional sample incidents.
* **Full Live Stack (Local AWS SAM + DynamoDB):**  
  Runs all 6 REST endpoints against containerized **DynamoDB Local** and **AWS SAM Local** over a shared Docker network (`raahat-net`) with real atomic conditional writes (`409 Conflict` double-claim protection).

---

## Core Workflow

`Report (Text / Voice)` → `Extract & Verify` → `Prioritise (0–100)` → `Area Heatmap` → `Optimise Stock` → `Atomic Dispatch` → `Deliver & Measure`

---

## Key Features

### 1. Accessible Intake & Smart Extraction
* **Voice-Based Reporting (English + Tamil):** Built-in **🎙️ Speak (EN)** (`en-IN`) and **🎙️ Speak (தமிழ்)** (`ta-IN`) controls powered by the Web Speech API.
* **Rule-Based Emergency Parser with Confidence & Verification:** Extracts emergency type, required supplies (blankets, shelter, warm food, medical check), vulnerability flags, and missing details locally in real time. Displays a **High / Medium / Low** confidence indicator and **`Coordinator verification: Pending`**—never auto-confirming uncertain extractions—with a 1-click **✨ Auto-fill from text** button.
* **Accessibility Toggle (`Aa+ High Contrast`):** Scales typography (`115%`) and boosts contrast for elderly reporters or outdoor night-time visibility.
* **Live Duplicate-Location Warning:** Flags potentially duplicated active locations as coordinators type.

### 2. Triage, Area Heatmap & Resource Optimisation
* **Automated Urgency Scoring (`0–100`):** Classifies incidents into `CRITICAL`, `HIGH`, `MEDIUM`, and `LOW` tiers with a plain-language **`Reason for priority`** on every card.
* **Interactive Area Heatmap:** Groups active incidents by location area into colour-coded tiles (**Red** = Critical `80+`, **Orange** = High/Medium `50–79`, **Green** = Low). Clicking any area tile filters the board to that area.
* **Blanket Stock Optimiser (Fairness Breakdown):** Allocates available blanket stock across active incidents in strict, transparent priority order (**Urgency → Score → Earliest report**), displaying **Allocated**, **Remaining**, **Unmet shortage**, and per-incident allocation reasons.

### 3. Reliable Volunteer Dispatch & Accountability
* **Full 6-Route Lifecycle:** `GET /incidents`, `POST /reports`, `POST /incidents/{reportId}/accept`, `decline`, `reassign`, and `deliver`.
* **Atomic `409 Conflict` Double-Claim Lock + `Test 409` Button:** DynamoDB conditional writes block concurrent volunteer claims; every `ASSIGNED` card includes a **`Test 409`** button to demonstrate the lock live in the UI.
* **60-Second SLA Auto-Reassignment:** Starts a live countdown badge (`SLA 0:59`) on accepted incidents and automatically calls `POST /incidents/{reportId}/reassign` at `0:00` (with duplicate-trigger protection) if not delivered in time.
* **1-Click Volunteer WhatsApp Dispatch:** Opens a pre-filled `wa.me` dispatch message with incident ID, urgency, location, people count, and estimated blankets *(prepares the message for the coordinator; does not track read receipts)*.
* **Delivery Reference ID:** Generates a unique timestamped reference code (e.g., `DLV-R001-4821`) when delivery is logged, shown on the resolved card, in the Activity Log, and in CSV exports *(records system-logged completion)*.
* **Timestamped Activity / Audit Log:** Tracks creations, claims, WhatsApp dispatch preparations, declines, manual/auto reassignments, `409 Conflict` blocks, offline syncs, and recorded deliveries inside each card.

### 4. Offline Resilience, Analytics & Operations
* **Offline-First Report Queue:** Saves failed or offline submissions to `localStorage`, displays an **`Offline queue (N) — Sync now`** bar, and auto-syncs with duplicate protection when connectivity returns.
* **Impact Analytics & System Metrics:** Live tracking of **People assisted (resolved / total)**, **Critical resolved**, **Active volunteers**, **Est. blankets needed** (`~1/person`), **Pre-position estimate** hotspot, **Complete reports %**, **Demand fulfilled %**, **Avg API response (ms)**, and **Offline sync rate**.
* **1-Click Shift Handoff & CSV Export:** Copies a WhatsApp-ready end-of-night summary or downloads **`raahat-lite-incidents.csv`** (including delivery reference IDs).

---

## Architecture & Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | Vanilla HTML, CSS, JavaScript (zero external frameworks), Web Speech API, `localStorage` offline queue |
| **Backend API** | Python 3.13, AWS SAM Local (`--warm-containers LAZY`), `boto3` |
| **Database** | Containerized DynamoDB Local (`amazon/dynamodb-local:latest`) with atomic conditional writes |
| **Networking & Hosting** | Shared Docker network (`raahat-net`), GitHub Pages (`/docs`) static preview fallback |

---

## Running Locally (Full Live Stack)

### Prerequisites
* Docker Desktop
* AWS SAM CLI
* Python 3.13+

### 1. Start DynamoDB Local
```bash
docker compose up -d
