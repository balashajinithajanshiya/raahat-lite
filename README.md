# Raahat-Lite
**Autonomous Cold-Wave Relief Triage & Replanning Dispatcher**  
*WeMakeDevs × AWS Winter Hacks | Team Yin Yang (3TAKNZ)*

> **Safety Note:** Raahat-Lite is a hackathon prototype built to help coordinate local volunteers. It does **not** replace official emergency services (**112** in India). All locations, reports, and sample records in this repository are **fictional**.

## The Problem
During severe winter cold waves, people sleeping outside—especially children and the elderly—need blankets and shelter fast. Volunteer coordinators receive unstructured, messy reports and have no clear way to decide who needs help first or who is going. When an assigned volunteer misses a notification, the request is silently dropped.

## Our Solution
Raahat-Lite answers one question: **"Who needs help first tonight, and who is going?"**
1. A report is submitted as plain text (location, headcount, children/elderly present).
2. The backend scores urgency using transparent rules and generates a clear `reason`.
3. Coordinators view a live priority list ranked by `urgencyScore`.
4. Volunteers accept or decline; unacknowledged requests are automatically reassigned after a timeout.
5. Once help arrives, the request is marked `RESOLVED`.

## Architecture
```mermaid
flowchart LR
    UI["Web UI (frontend/index.html)"] --> API["AWS SAM Local API (localhost:3000)"]
    API --> POST["postReport Lambda"]
    API --> GET["getIncidents Lambda"]
    API --> ACT["accept / decline / resolve Lambdas"]
    API --> REASSIGN["auto-reassign / timeout logic"]
    POST --> DDB[("DynamoDB Local\n(Incidents table)")]
    GET --> DDB
    ACT --> DDB
    REASSIGN --> DDB
```

## How to Run Locally (Docker + AWS SAM CLI)
1. **Start local DynamoDB:**
   ```bash
   docker compose up -d
   ```
2. **Create the `Incidents` table and load fictional sample reports:**
   ```bash
   python seed_db.py
   ```
3. **Build and start the SAM Local API:**
   ```bash
   cd raahat-backend
   sam build
   sam local start-api
   ```
4. **Open the UI:** Open `frontend/index.html` in your browser and connect to `http://127.0.0.1:3000`.

## Team Yin Yang
- **Bala Shajini** – SAM CLI setup, local DynamoDB, integration, demo & submission
- **Charu Latha** – Lambda functions (`post_report`, `get_incidents`, accept/decline/reassign) & scoring rules
- **Vaishnavi** – Frontend UI (report form, priority list, volunteer buttons) & architecture diagram
- **Priyadharshini** – Synthetic test data, testing, README & demo script

## AI Tools Used
- **Gemini** (architecture planning, documentation, boilerplate scaffolding, and debugging assistance)

## What We'd Build Next
- **Amazon Bedrock** for free-text extraction on messy multilingual reports (Tamil/Hindi/English)
- **Duplicate report merging** by landmark and time window
- **Amazon EventBridge Scheduler** in the cloud for self-deleting reassignment timers
