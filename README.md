# ❄️ Raahat-Lite

### AI-Assisted Cold-Wave Emergency Relief Coordination Platform

<p align="center">
  <strong>Turning distress reports into prioritised, fair and trackable relief operations.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Winter_Hacks-2026-blue?style=for-the-badge" alt="Winter Hacks 2026">
  <img src="https://img.shields.io/badge/Language-English%20%7C%20Tamil-orange?style=for-the-badge" alt="English and Tamil">
  <img src="https://img.shields.io/badge/Architecture-Offline--First-success?style=for-the-badge" alt="Offline First">
  <img src="https://img.shields.io/badge/Backend-AWS%20SAM-orange?style=for-the-badge" alt="AWS SAM">
  <img src="https://img.shields.io/badge/Database-DynamoDB-blue?style=for-the-badge" alt="DynamoDB">
</p>

---

## 🌐 Explore Raahat-Lite

<p align="center">
  🚀 **[OPEN LIVE DEMO](https://balashajinithajanshiya.github.io/raahat-lite/)**
</p>

> **Demo note:** The GitHub Pages version provides a static preview using fictional sample incidents when the local backend is unavailable. The full backend workflow runs locally using AWS SAM Local and DynamoDB Local.

| Environment | What it offers |
|---|---|
| 🌐 GitHub Pages | Instant frontend preview with sample data |
| ⚙️ Local AWS Stack | Live API operations and database-backed dispatch |
| 🐳 Docker | Containerised DynamoDB and shared networking |

## 📌 Table of Contents

- [The Problem](#-the-problem)
- [Our Solution](#-our-solution)
- [How It Works](#-how-it-works)
- [Key Features](#-key-features)
- [System Architecture](#-system-architecture)
- [Technology Stack](#-technology-stack)
- [Run Locally](#-run-locally)
- [Testing and Reliability](#-testing-and-reliability)
- [Limitations and Transparency](#-limitations-and-transparency)
- [Future Improvements](#-future-improvements)

---

## ❄️ The Problem

During severe cold waves, vulnerable people may need immediate access to blankets, warm food, temporary shelter and medical assistance.

However, emergency relief coordination can face several challenges:

- Emergency reports arrive as unstructured messages.
- Important vulnerability information may be missing.
- Coordinators struggle to identify the most urgent areas.
- Limited relief supplies need fair allocation.
- Multiple volunteers may attempt to claim the same incident.
- Internet connectivity may be unreliable.
- Delivery progress and operational performance can be difficult to track.

**The result:** Delays, duplicated responses and inefficient distribution of limited resources.

## 💡 Our Solution

**Raahat-Lite** is an offline-first cold-wave emergency relief coordination platform that transforms unstructured winter distress reports into prioritised and trackable relief operations.

It combines:

- 🎙️ Multilingual English and Tamil reporting.
- 🧠 Local rule-based emergency information extraction.
- 🚨 Explainable urgency scoring.
- 🗺️ Area-level emergency severity heatmaps.
- 🧣 Priority-based blanket stock optimisation.
- 🔐 Atomic volunteer dispatch protection.
- 📡 Offline report queuing.
- 📊 Relief impact and system performance analytics.

Our goal is simple:

**Help coordinators understand emergencies, distribute limited resources fairly and manage volunteer responses more reliably.**

---

## 🔄 How It Works

```mermaid
flowchart TD
    A["🎙️ Emergency Report<br/>Text or Voice"] --> B["🧠 Smart Extraction<br/>English / Tamil"]
    B --> C["✅ Coordinator Verification"]
    C --> D["🚨 Urgency Scoring<br/>0–100"]
    D --> E["🗺️ Area Severity Heatmap"]
    E --> F["🧣 Blanket Stock Optimiser"]
    F --> G["🔐 Atomic Volunteer Dispatch"]
    G --> H["📲 WhatsApp Dispatch Message"]
    H --> I["📦 Delivery Logged"]
    I --> J["📊 Impact Analytics & Audit Log"]
```

### The complete workflow

1. **Report:** A coordinator enters an emergency description using text or voice.
2. **Extract:** The local parser identifies emergency type, supplies, vulnerability indicators and missing information.
3. **Verify:** The coordinator reviews extracted information before submission.
4. **Prioritise:** The urgency engine calculates a score from 0–100.
5. **Visualise:** The area heatmap identifies locations with greater emergency severity.
6. **Optimise:** Available blankets are allocated according to transparent priority rules.
7. **Dispatch:** Volunteers accept incidents through concurrency-protected backend operations.
8. **Deliver:** The system records delivery completion and generates a reference ID.
9. **Measure:** Analytics and activity logs help coordinators understand operational outcomes.

---

## ✨ Key Features

### 1. 🎙️ Accessible Intake & Smart Extraction

<details>
<summary><strong>View intake and accessibility features</strong></summary>

**Multilingual Voice Reporting**

- English voice input using `en-IN`.
- Tamil voice input using `ta-IN`.
- Browser Web Speech API integration.

**Rule-Based Emergency Parser**

Extracts information from English and Tamil descriptions:

- Emergency type.
- Required blankets.
- Shelter requirements.
- Warm food requirements.
- Medical check requirements.
- Vulnerability indicators.
- Missing-detail alerts.

**Confidence & Verification**

- High / Medium / Low confidence indicator.
- `Coordinator verification: Pending` status.
- One-click `✨ Auto-fill from text`.
- Uncertain extractions are not automatically confirmed.

**Accessibility Toggle**

- `Aa+ High Contrast` interface control.
- Typography scaling to 115%.
- Improved visual contrast.

**Live Duplicate-Location Warning**

Checks newly entered locations against active incidents and warns coordinators about potential duplicates.

</details>

### 2. 🚨 Intelligent Triage & Resource Optimisation

<details>
<summary><strong>View triage and optimisation features</strong></summary>

**Automated Urgency Scoring**

Each incident receives an urgency score from 0–100.

| Severity | Score |
|---|---:|
| 🔴 CRITICAL | 80–100 |
| 🟠 HIGH | 50–79 |
| 🟠 MEDIUM | 50–79 |
| 🟢 LOW | Below 50 |

Each incident card displays a plain-language `Reason for priority`.

**Interactive Area Heatmap**

- Groups active incidents by location area.
- Displays active incident count.
- Shows affected people.
- Displays peak urgency score.
- Uses severity-based colour coding.
- Clicking an area filters the incident board.

**Blanket Stock Optimiser**

Allocates limited blanket stock using:

`Urgency → Score → Earliest Report`

Displays:

- Allocated blankets.
- Remaining stock.
- Unmet shortage.
- Per-incident allocation reasons.

This makes the allocation process easier to inspect and explain.

</details>

### 3. 🔐 Volunteer Dispatch & Accountability

<details>
<summary><strong>View backend and dispatch features</strong></summary>

**Six-Route Backend Lifecycle**

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/incidents` | Retrieve incidents |
| POST | `/reports` | Create an emergency report |
| POST | `/incidents/{reportId}/accept` | Accept an incident |
| POST | `/incidents/{reportId}/decline` | Decline an incident |
| POST | `/incidents/{reportId}/reassign` | Reassign an incident |
| POST | `/incidents/{reportId}/deliver` | Record delivery |

**Atomic 409 Conflict Protection**

- DynamoDB conditional writes protect incident claims.
- Prevents two volunteers from successfully claiming the same incident.
- `Test 409` button demonstrates the conflict response.

**60-Second SLA Auto-Reassignment**

- Displays a live SLA countdown.
- Triggers reassignment when the countdown expires.
- Includes duplicate-trigger protection.

**One-Click WhatsApp Dispatch**

Creates a pre-filled `wa.me` message containing:

- Incident ID.
- Urgency.
- Location.
- People count.
- Estimated blankets.

The coordinator can review and send the prepared message. WhatsApp read receipts are not tracked by Raahat-Lite.

**Delivery Reference ID**

Generates a unique timestamped delivery reference, for example:

`DLV-R001-4821`

The reference appears in:

- Resolved incident card.
- Activity Log.
- CSV export.

It records system-logged delivery completion, not independent recipient confirmation.

**Timestamped Activity / Audit Log**

Tracks:

- Incident creation.
- Volunteer claims.
- WhatsApp dispatch preparation.
- Declines.
- Manual and automatic reassignments.
- 409 Conflict blocks.
- Offline synchronisation.
- Recorded deliveries.

</details>

### 4. 📡 Offline Resilience, Analytics & Operations

<details>
<summary><strong>View offline and analytics features</strong></summary>

**Offline-First Report Queue**

- Saves failed or offline submissions in browser `localStorage`.
- Displays `Offline queue (N) — Sync now`.
- Attempts automatic synchronisation when connectivity returns.
- Includes duplicate protection.

**Impact Analytics**

| Metric | Purpose |
|---|---|
| People assisted | Resolved / total people |
| Critical resolved | Critical incidents resolved |
| Active volunteers | Current volunteer activity |
| Estimated blankets needed | Approx. one per person |
| Pre-position estimate | Identifies a potential supply hotspot |

**System Performance Metrics**

- Complete reports percentage.
- Demand fulfilled percentage.
- Average API response time.
- Offline sync rate.

**Shift Handoff**

Copies a WhatsApp-ready end-of-night summary with one click.

**CSV Export**

Downloads:

`raahat-lite-incidents.csv`

Includes incident information and delivery reference IDs for Excel and Google Sheets.

</details>

---

## 🏗️ System Architecture

```mermaid
flowchart TB
    subgraph FRONTEND["Frontend Layer"]
        UI["Vanilla HTML / CSS / JavaScript"]
        VOICE["Web Speech API"]
        QUEUE["localStorage Offline Queue"]
        UI --- VOICE
        UI --- QUEUE
    end

    subgraph BACKEND["Backend Layer"]
        SAM["AWS SAM Local API"]
        PY["Python 3.13 / boto3"]
        SAM --> PY
    end

    subgraph DATABASE["Database Layer"]
        DB["DynamoDB Local"]
    end

    UI -->|"REST API Requests"| SAM
    PY -->|"Database Operations"| DB

    DB -->|"Incident Data"| PY
    PY -->|"API Responses"| UI

    STATIC["GitHub Pages /docs<br/>Sample Data Preview"]
    STATIC -.-> UI
```

### Architecture Highlights

- Frontend built without external JavaScript frameworks.
- Local rule-based extraction without requiring an external AI API.
- Python backend powered by AWS SAM Local.
- DynamoDB Local for persistent backend testing.
- Conditional database writes for atomic claim protection.
- Shared Docker network for local services.
- Static GitHub Pages preview with fictional sample data.

---

## 🧰 Technology Stack

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Voice Input | Browser Web Speech API |
| Local Extraction | Rule-Based JavaScript Parser |
| Backend | Python 3.13, AWS SAM Local |
| AWS SDK | boto3 |
| Database | DynamoDB Local |
| Containers | Docker Desktop |
| Networking | Docker Network (`raahat-net`) |
| Offline Storage | Browser localStorage |
| Static Hosting | GitHub Pages |

---

## 🚀 Run Locally

### Prerequisites

Install the following before starting:

- [Docker Desktop](https://www.docker.com/products/docker-desktop/)
- [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html)
- [Python 3.13+](https://www.python.org/downloads/)
- Git

### Step 1 — Clone the repository

```bash
git clone https://github.com/balashajinithajanshiya47/SellPilot_AI.git
```

**Important:** Replace the repository URL above with the Raahat-Lite repository URL if this project is stored in a separate GitHub repository.

```bash
cd raahat-lite
```

### Step 2 — Start DynamoDB Local

From the directory containing your Docker Compose configuration:

```bash
docker compose up -d
```

### Step 3 — Check Docker containers

```bash
docker ps
```

Verify that DynamoDB Local is running.

### Step 4 — Start the AWS SAM backend

From the backend project directory, use the project's SAM template:

```bash
sam build
sam local start-api --docker-network raahat-net --warm-containers LAZY
```

Ensure that the Docker network and API port match your Docker Compose and SAM configuration.

### Step 5 — Open the frontend

Open the frontend locally using a local web server or your preferred development setup.

Configure the frontend API base URL to point to your local SAM API endpoint.

> **Note:** The commands above assume the project has a standard SAM template and that the `raahat-net` Docker network has already been created. Use your actual project directory structure and configuration.

---

## 🧪 Testing & Reliability

Raahat-Lite includes several mechanisms designed to demonstrate reliable emergency coordination.

| Test | Expected behaviour |
|---|---|
| Submit an emergency report | Report is created |
| Retrieve incidents | Incident list is returned |
| Two volunteers claim one incident | Second claim receives `409 Conflict` |
| Decline an assignment | Incident is updated |
| Reassign an incident | New assignment is recorded |
| Mark an incident delivered | Delivery reference is generated |
| Submit while offline | Report enters offline queue |
| Restore connectivity | Queued reports attempt synchronisation |
| Trigger SLA expiry | Reassignment is attempted |
| Export CSV | Incident records are downloaded |

### 🔐 Reliability Principles

- Atomic conditional writes.
- Duplicate-location warnings.
- Offline queue and synchronisation.
- Timestamped activity logs.
- Duplicate-trigger protection.
- Explicit coordinator verification.

---

## ⚠️ Limitations & Transparency

Raahat-Lite is a prototype designed for emergency relief coordination demonstrations.

- The GitHub Pages preview uses fictional sample data when the local backend is unavailable.
- Browser speech recognition depends on browser support and may require network connectivity.
- Parser confidence is an indication of extraction confidence, not proof of factual correctness.
- Offline reports are stored in browser `localStorage`; sensitive personal information should not be stored there.
- WhatsApp dispatch prepares a message but does not verify that it was read.
- Delivery reference IDs record system-logged completion, not independent recipient confirmation.
- The SLA countdown should not be treated as a guaranteed server-side deadline unless backend enforcement is implemented.

**Human oversight remains essential:** Coordinators must review emergency information and make operational decisions.

---

## 🔮 Future Improvements

- Server-side SLA enforcement.
- Stronger identity and role-based access control.
- Secure offline storage and synchronisation.
- Geolocation-assisted incident verification.
- Recipient-confirmed delivery records.
- Improved fairness analysis for relief allocation.
- Multilingual support beyond English and Tamil.
- Expanded evaluation of parser accuracy and operational performance.

---

## ❤️ Social Impact

Raahat-Lite aims to support more organised cold-wave relief operations by helping coordinators:

- Identify vulnerable communities.
- Understand emergency severity.
- Prioritise limited resources.
- Coordinate volunteers.
- Track recorded relief operations.
- Evaluate response performance.

**Technology should make emergency assistance more accessible, transparent and accountable.**

---

## 👥 Project

**Built for:** Winter Hacks 2026

**Project:** Raahat-Lite

**Category:** Emergency Response | Social Impact | AI-Assisted Coordination

<p align="center">
  <strong>❄️ Raahat-Lite — Every report matters. Every resource counts. Every response matters.</strong>
</p>
