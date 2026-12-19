# Raahat-Lite
**Cold-Wave Relief Triage & Volunteer Dispatcher**  
*WeMakeDevs × AWS Winter Hacks | Team Yin Yang (3TAKNZ)*

> **Safety Note:** Raahat-Lite is a hackathon prototype built to help coordinate local volunteers. It does **not** replace official emergency services (**112** in India). All locations, reports, and sample records in this repository are **fictional**.

## The Problem
During severe winter cold waves, people sleeping outside—especially children and the elderly—need blankets and shelter fast. Volunteer coordinators receive unstructured, messy reports and have no clear way to decide who needs help first or who is going. When an assigned volunteer misses a notification, the request is silently dropped.

## Our Solution
Raahat-Lite answers one question: **"Who needs help first tonight, and who is going?"**
1. A report is submitted with location, people count, vulnerability flag, and notes.
2. The backend scores urgency using transparent rules and generates a clear `reason`.
3. Coordinators view a live priority list ranked by `urgencyScore`.
4. Volunteers can accept, decline, or resolve requests in the interface *(simulated in the frontend for now)*; unacknowledged requests are flagged after a short demo countdown.
## Scoring Rules
Each report receives an `urgencyScore` from `0` to `100` (with a human-readable `reason` explaining the ranking):
- **Base score:** `20` + up to `25` based on `peopleCount` (`6` points per person, capped at `25`)
- **Vulnerable person present** (child, elderly, or ill): `+35`
- **No blankets / zero blankets:** `+20`
- **Severe cold exposure** (wet, shivering, freezing): `+10`
- **Urgency tiers:** `80–100` = `CRITICAL` · `55–79` = `HIGH` · `35–54` = `MEDIUM` · `<35` = `LOW`

## Architecture
```mermaid
flowchart LR
    UI["Web UI<br/>(frontend/index.html)"] --> API["AWS SAM Local API<br/>(127.0.0.1:3000)"]
    API --> POST["postReport Lambda"]
    API --> GET["getIncidents Lambda"]
    POST --> DDB[("DynamoDB Local<br/>(Incidents table)")]
    GET --> DDB
```

*(Accept, decline, resolve, and server-side auto-reassign endpoints are planned next; the current frontend simulates the 45-second volunteer response countdown locally.)*

## Prerequisites
- **Docker Desktop** (running)
- **Python 3.12** (with `pip install boto3` for `seed_db.py`)
- **Git**
- **AWS SAM CLI**

## How to Run Locally
1. **Install Python dependency (for seeding):**
   ```bash
   pip install boto3
   ```
2. **Start local DynamoDB:**
   ```bash
   docker compose up -d
   ```
3. **Create the `Incidents` table and load fictional sample reports:**
   ```bash
   python seed_db.py
   ```
4. **Build and start the SAM Local API:**
   ```bash
   cd raahat-backend
   sam build
   sam local start-api
   ```
   > **Docker networking note:** Lambda functions running inside SAM's Docker container reach the local DynamoDB instance on your laptop at **`http://host.docker.internal:8000`** (not `localhost:8000`).
5. **Open the UI:** Open `frontend/index.html` in your browser. It connects to `http://127.0.0.1:3000` when the SAM API is running (green badge: `Connected to local API`). If the API is unreachable, it shows an amber `Demo data` badge and lets you test the interface with fictional sample reports.

## Known Limitations
- Runs **locally** (Docker + SAM Local + DynamoDB Local) rather than on a live deployed AWS endpoint.
- All locations, reports, and sample records are **fictional**.
- The volunteer response countdown (`0:45`) is a **short demo value** simulated in the frontend.

## Team Yin Yang
- **Bala Shajini** – Repo & SAM CLI setup, Docker Compose, DynamoDB Local seed script, integration, frontend/modules scaffolding, demo & submission
- **Charu Latha** – Backend Lambda functions & scoring rules
- **Vaishnavi** – Frontend UI & architecture diagram
- **Priyadharshini** – Synthetic test data, README & demo script

## AI Tools Used
- **Gemini** (architecture planning, documentation, boilerplate scaffolding, frontend/module drafting, and debugging assistance)
- **Claude** (planning, review checklists, and README/demo feedback)

## What We'd Build Next
- **Backend accept, decline, resolve, and auto-reassign Lambdas** wired to DynamoDB conditional writes
- **Amazon EventBridge Scheduler** in the cloud for self-deleting reassignment timers
- **Amazon Bedrock** for free-text extraction on messy multilingual reports (Tamil/Hindi/English)
- **Duplicate report merging** by landmark and time window

## Repository
`https://github.com/balashajinithajanshiya/raahat-lite`
