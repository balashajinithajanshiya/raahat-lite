# Raahat-Lite
**Autonomous Cold-Wave Relief Triage & Replanning Dispatcher**  
*WeMakeDevs × AWS Winter Hacks | Team Yin Yang (3TAKNZ)*

## The Problem
During severe winter cold waves, people sleeping outside—especially children and the elderly—need blankets and shelter fast. Volunteer coordinators receive unstructured, messy reports and have no clear way to decide who needs help first or who is going. When an assigned volunteer misses a notification, the request is silently dropped.

## Our Solution
Raahat-Lite answers one question: **"Who needs help first tonight, and who is going?"**
1. A report is submitted as plain text (location, headcount, children/elderly present).
2. The backend scores urgency using transparent rules and generates a clear `reason`.
3. Coordinators view a live priority list ranked by `urgencyScore`.
4. Volunteers accept or decline; unacknowledged requests are automatically reassigned after a timeout.
5. Once help arrives, the request is marked `RESOLVED`.

## Team Yin Yang
- **Bala Shajini** – SAM CLI setup, local DynamoDB, integration, demo & submission
- **Charu Latha** – Lambda functions (`post_report`, `get_incidents`, accept/decline/reassign) & scoring rules
- **Vaishnavi** – Frontend UI (report form, priority list, volunteer buttons) & architecture diagram
- **Priyadharshini** – Synthetic test data, testing, README & demo script

## How to Run Locally (AWS SAM CLI + DynamoDB Local)
1. Start local DynamoDB:
   `docker run -d -p 8000:8000 --name dynamodb-local amazon/dynamodb-local`
2. Create the `Incidents` table (partition key: `reportId`, String).
3. Build and run the SAM API:
   `cd raahat-backend && sam build && sam local start-api`
4. Open the frontend page in your browser and connect to `http://127.0.0.1:3000`.
**Safety Note:** Raahat-Lite is a hackathon prototype built to help coordinate local volunteers. It does **not** replace official emergency services (**112** in India). All sample locations, reports, and data in this repository are **fictional**.

## Architecture
```mermaid
flowchart LR
    UI["Web UI (Form & Priority List)"] --> API["SAM Local API (localhost:3000)"]
    API --> POST["postReport Lambda"]
    API --> GET["getIncidents Lambda"]
    POST --> DDB[("DynamoDB Local\n(Incidents table)")]
    GET --> DDB
