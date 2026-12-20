# ❄️ Raahat-Lite

### Cold-Wave Relief Triage & Volunteer Dispatch Platform

<p align="center">
  <strong>No One Should Face the Cold Alone — turning distress reports into prioritised, fair, and trackable relief operations.</strong>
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
  🚀 <a href="https://balashajinithajanshiya.github.io/raahat-lite/"><strong>Live Static Preview</strong></a>
  &nbsp;&nbsp;|&nbsp;&nbsp;
  🎥 <a href="https://www.youtube.com/watch?v=DFKAEnO_pCY"><strong>Watch Demo Video</strong></a>
</p>

<!-- Upload your hero screenshot to docs/hero-preview.jpg (or update the path below) -->
<p align="center">
  <img src="docs/hero-preview.jpg" alt="Raahat-Lite Hero Dashboard" width="900">
</p>

> **Demo note:** The GitHub Pages link provides an interactive static preview using fictional sample incidents when the local backend is unavailable. The full live backend workflow—including real DynamoDB atomic conditional writes—runs locally using **AWS SAM Local** and **DynamoDB Local**, as shown in the demo video.

| Environment | What it offers |
|---|---|
| 🌐 GitHub Pages | Instant frontend preview with fictional sample data |
| ⚙️ Local AWS Stack | Live 6-route API operations and DynamoDB-backed dispatch |
| 🐳 Docker | Containerised DynamoDB Local and shared networking (`raahat-net`) |

## 📌 Table of Contents

- [The Problem](#-the-problem)
- [Our Solution](#-our-solution)
- [How It Works](#-how-it-works)
- [Key Features](#-key-features)
- [System Architecture](#-system-architecture)
- [Technology Stack](#-technology-stack)
- [Run Locally](#-run-locally)
- [Testing & Reliability](#-testing--reliability)
- [Limitations & Transparency](#-limitations--transparency)
- [Future Improvements](#-future-improvements)
- [Team & Credits](#-team--credits)

---

## ❄️ The Problem

During severe cold waves, vulnerable people—children, elderly individuals, and unhoused residents—need immediate access to blankets, warm food, temporary shelter, and medical assistance.

However, emergency relief coordination faces recurring operational bottlenecks:

- Emergency reports arrive as unstructured calls and messages.
- Critical vulnerability details are often missing or buried.
- Coordinators struggle to identify the most urgent areas quickly.
- Limited relief supplies require transparent, fair allocation.
- Multiple volunteers may accidentally claim the same incident.
- Night-time internet connectivity can be unreliable.
- Delivery progress and operational performance are hard to track across shifts.

**The result:** Delays, duplicated dispatches, and inefficient distribution of limited resources.

## 💡 Our Solution

**Raahat-Lite** is an offline-first cold-wave emergency relief triage and volunteer dispatch platform that turns unstructured winter distress reports into prioritised, fair, and trackable relief operations.

It combines:

- 🎙️ Multilingual **English and Tamil** voice and text reporting.
- 🧠 Local rule-based emergency information extraction with confidence & human verification.
- 🚨 Explainable urgency scoring (`0–100`).
- 🗺️ Interactive area-level severity heatmaps.
- 🧣 Priority-fair blanket stock optimisation.
- 🔐 Atomic volunteer dispatch protection (`409 Conflict` locks).
- 📡 Offline report queuing with duplicate-protected sync.
- 📊 Live impact and system performance analytics.

---

## 🔄 How It Works

```mermaid
flowchart TD
    A["🎙️ Emergency Report<br/>Text or Voice (EN / TA)"] --> B["🧠 Rule-Based Extraction<br/>Type · Supplies · Vulnerability"]
    B --> C["✅ Coordinator Verification"]
    C --> D["🚨 Urgency Scoring<br/>0–100"]
    D --> E["🗺️ Area Severity Heatmap"]
    E --> F["🧣 Blanket Stock Optimiser"]
    F --> G["🔐 Atomic Volunteer Dispatch"]
    G --> H["📲 WhatsApp Dispatch Message"]
    H --> I["📦 Delivery Logged (Ref ID)"]
    I --> J["📊 Impact Analytics & Audit Log"]
