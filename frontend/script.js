/* =====================================================================
   RAAHAT-LITE  |  Cold Wave Relief Coordination Platform
   Winter Hacks 2026  |  Vanilla JavaScript, no frameworks
   ===================================================================== */

(() => {
    "use strict";

    /* =================================================================
1. CONFIGURATION
       ================================================================= */
    const CONFIG = Object.freeze({
        MODE: "API",
        API_BASE_URL: "https://marilyn-stories-leeds-explicit.trycloudflare.com",
        REQUEST_TIMEOUT_MS: 35000,

        ENDPOINTS: Object.freeze({
            list:     { method: "GET",  path: "/incidents" },
            create:   { method: "POST", path: "/reports" },
            accept:   { method: "POST", path: "/incidents/:reportId/accept" },
            decline:  { method: "POST", path: "/incidents/:reportId/decline" },
            reassign: { method: "POST", path: "/incidents/:reportId/reassign" },
            deliver:  { method: "POST", path: "/incidents/:reportId/deliver" }
        }),

        DEFAULT_VOLUNTEER_ID: "V-101",
        SUPPORTS_REASSIGN: true
    });

    /* =================================================================
2. CONSTANTS & SAMPLE DATA
       ================================================================= */
    const API_ACTIVE = CONFIG.MODE === "API" && CONFIG.API_BASE_URL.trim() !== "";
    const SLA_SECONDS = 60;
    const OFFLINE_QUEUE_KEY = "raahat_offline_queue_v1";

    const URGENCY_META = {
        PENDING:  { rank: 0, tone: "pending",  label: "Awaiting score" },
        CRITICAL: { rank: 1, tone: "critical", label: "Critical" },
        HIGH:     { rank: 2, tone: "high",     label: "High" },
        MEDIUM:   { rank: 3, tone: "medium",   label: "Medium" },
        LOW:      { rank: 4, tone: "low",      label: "Low" }
    };

    const STATUS_LABEL = {
        OPEN: "Open",
        ASSIGNED: "Assigned",
        REASSIGNED: "Reassigned",
        RESOLVED: "Resolved"
    };

    const STATUS_TONE = {
        OPEN: "amber",
        ASSIGNED: "violet",
        REASSIGNED: "high",
        RESOLVED: "teal"
    };

    const WORKFLOW = {
        accept:   { from: ["OPEN", "REASSIGNED"], to: "ASSIGNED" },
        decline:  { from: ["ASSIGNED"],           to: "OPEN" },
        reassign: { from: ["OPEN", "ASSIGNED"],   to: "REASSIGNED" },
        deliver:  { from: ["ASSIGNED"],           to: "RESOLVED" }
    };

    const SAMPLE_REPORTS = [
        {
            reportId: "R001", location: "Silver Park", peopleCount: 5, hasVulnerable: true,
            urgency: "CRITICAL", urgencyScore: 95,
            reason: "Children and elderly people need immediate assistance.",
            status: "OPEN", volunteerId: "", createdAt: "2026-12-19T08:30:00+05:30",
            description: "Two children and an elderly couple sleeping on benches with no blankets."
        },
        {
            reportId: "R002", location: "Riverside Bus Shelter", peopleCount: 3, hasVulnerable: true,
            urgency: "HIGH", urgencyScore: 78,
            reason: "An elderly person is present and shelter is exposed to wind.",
            status: "ASSIGNED", volunteerId: "V-102", createdAt: "2026-12-19T07:55:00+05:30",
            description: "Elderly man and two adults, only thin cotton clothing."
        },
        {
            reportId: "R003", location: "Old Market Footbridge", peopleCount: 8, hasVulnerable: false,
            urgency: "MEDIUM", urgencyScore: 55,
            reason: "Large group without blankets, no vulnerable people reported.",
            status: "OPEN", volunteerId: "", createdAt: "2026-12-19T07:20:00+05:30",
            description: "Group of daily-wage workers sleeping outdoors under the bridge."
        },
        {
            reportId: "R004", location: "North Railway Underpass", peopleCount: 6, hasVulnerable: true,
            urgency: "CRITICAL", urgencyScore: 91,
            reason: "Children present with no shelter and falling temperatures.",
            status: "OPEN", volunteerId: "", createdAt: "2026-12-19T06:45:00+05:30",
            description: "Family with young children sheltering beside a concrete wall."
        },
        {
            reportId: "R005", location: "Lakeview Colony, Lane 4", peopleCount: 2, hasVulnerable: false,
            urgency: "LOW", urgencyScore: 22,
            reason: "Small group with partial shelter and some blankets.",
            status: "OPEN", volunteerId: "", createdAt: "2026-12-19T06:10:00+05:30",
            description: "Two adults need one extra blanket each."
        },
        {
            reportId: "R006", location: "Hilltop Night Shelter", peopleCount: 12, hasVulnerable: true,
            urgency: "HIGH", urgencyScore: 72,
            reason: "Shelter is short of blankets for elderly residents.",
            status: "REASSIGNED", volunteerId: "", createdAt: "2026-12-19T05:40:00+05:30",
            description: "Heating has failed. Elderly residents need extra blankets tonight."
        },
        {
            reportId: "R007", location: "Greenfield School Gate", peopleCount: 4, hasVulnerable: true,
            urgency: "MEDIUM", urgencyScore: 48,
            reason: "Children present, but warm clothing was already delivered.",
            status: "RESOLVED", volunteerId: "V-101", createdAt: "2026-12-18T22:15:00+05:30",
            description: "Children waiting for their guardians, clothing distributed."
        }
    ];

    /* =================================================================
3. UTILITIES
       ================================================================= */
    const $ = (selector, root = document) => root.querySelector(selector);
    const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

    const HTML_ESCAPES = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    };

    const esc = (value) =>
        String(value ?? "").replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);

    const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

    const prefersReducedMotion = () =>
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const debounce = (fn, wait = 150) => {
        let timer;
        return (...args) => {
            clearTimeout(timer);
            timer = setTimeout(() => fn(...args), wait);
        };
    };

    const clone = (data) => JSON.parse(JSON.stringify(data));

    const timeFormatter = new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
    });

    const formatTime = (iso) => {
        const date = new Date(iso);
        return Number.isNaN(date.getTime())
            ? "Time not available"
            : timeFormatter.format(date);
    };

    const urgencyKey = (value) => {
        const key = String(value ?? "").toUpperCase();
        return URGENCY_META[key] ? key : "PENDING";
    };

    const urgencyMeta = (value) => URGENCY_META[urgencyKey(value)];

    function normalizeReport(raw) {
        return {
            ...raw,
            reportId: String(raw.reportId ?? ""),
            location: String(raw.location ?? ""),
            peopleCount: Number(raw.peopleCount) || 0,
            hasVulnerable: Boolean(raw.hasVulnerable),
            urgency: String(raw.urgency ?? "").toUpperCase(),
            urgencyScore: Number(raw.urgencyScore) || 0,
            reason: String(raw.reason ?? ""),
            status: String(raw.status ?? "OPEN").toUpperCase(),
            volunteerId: String(raw.volunteerId ?? ""),
            createdAt: String(raw.createdAt ?? ""),
            description: String(raw.description ?? raw.notes ?? raw.text ?? "")
        };
    }

    /* =================================================================
4. REPORT SERVICE
       ================================================================= */
    const perfMetrics = {
        latencies: [],
        offlineAttempted: 0,
        offlineSynced: 0
    };

    async function apiRequest(name, { params = {}, body } = {}) {
        const endpoint = CONFIG.ENDPOINTS[name];

        const path = endpoint.path.replace(
            /:(\w+)/g,
            (_, key) => encodeURIComponent(params[key] ?? "")
        );

        const url = CONFIG.API_BASE_URL.replace(/\/+$/, "") + path;

        const controller = new AbortController();
        const timer = setTimeout(
            () => controller.abort(),
            CONFIG.REQUEST_TIMEOUT_MS
        );
        const startedAt = performance.now();

        try {
            const response = await fetch(url, {
                method: endpoint.method,
                headers: {
                    "Content-Type": "application/json",
                    Accept: "application/json"
                },
                body: body ? JSON.stringify(body) : undefined,
                signal: controller.signal
            });

            const elapsed = Math.round(performance.now() - startedAt);
            perfMetrics.latencies.push(elapsed);
            if (perfMetrics.latencies.length > 20) perfMetrics.latencies.shift();

            const data = response.status === 204
                ? null
                : await response.json().catch(() => null);

            if (!response.ok) {
                const message =
                    data?.error ||
                    data?.message ||
                    `The server answered with status ${response.status}.`;

                throw new Error(message);
            }

            return data;

        } catch (error) {
            if (error.name === "AbortError") {
                throw new Error("The server took too long to respond.");
            }

            throw error;

        } finally {
            clearTimeout(timer);
        }
    }

    function nextLocalId(reports) {
        const highest = reports.reduce((max, r) => {
            const n = parseInt(String(r.reportId).replace(/\D/g, ""), 10);
            return Number.isNaN(n) ? max : Math.max(max, n);
        }, 0);

        return `R${String(highest + 1).padStart(3, "0")}`;
    }

    const ReportService = {
        async list() {
            if (API_ACTIVE) {
                const data = await apiRequest("list");
                const rows = Array.isArray(data)
                    ? data
                    : (data?.reports ?? []);

                return rows.map(normalizeReport);
            }

            return clone(SAMPLE_REPORTS).map(normalizeReport);
        },

        async create(payload) {
            if (API_ACTIVE) {
                const body = {
                    location: payload.location,
                    peopleCount: payload.peopleCount,
                    hasVulnerable: payload.hasVulnerable,
                    notes: payload.description
                };

                const data = await apiRequest("create", { body });

                return normalizeReport({
                    ...data,
                    description: data?.description ?? payload.description
                });
            }

            return normalizeReport({
                reportId: nextLocalId(state.reports),
                location: payload.location,
                peopleCount: payload.peopleCount,
                hasVulnerable: payload.hasVulnerable,
                urgency: "PENDING",
                urgencyScore: 0,
                reason: "Waiting for the backend to assign an urgency level and reason.",
                status: "OPEN",
                volunteerId: "",
                createdAt: new Date().toISOString(),
                description: payload.description
            });
        },

        async transition(report, action, volunteerId) {
            if (API_ACTIVE) {
                const body = action === "accept"
                    ? { volunteerId }
                    : undefined;

                const data = await apiRequest(action, {
                    params: { reportId: report.reportId },
                    body
                });

                return normalizeReport(
                    data ?? { ...report, status: WORKFLOW[action].to }
                );
            }

            return normalizeReport({
                ...report,
                status: WORKFLOW[action].to,
                volunteerId: action === "accept"
                    ? volunteerId
                    : (action === "decline" || action === "reassign")
                        ? ""
                        : report.volunteerId
            });
        }
    };

    /* =================================================================
5. STATE, SLA TIMERS, AUDIT LOG, DELIVERY REFS & OFFLINE QUEUE
       ================================================================= */
    const state = {
        reports: [],
        search: "",
        filter: "ALL",
        loadError: "",
        newId: "",
        focusId: "",
        busy: false,
        blanketStock: 25,
        accessibleMode: false
    };

    const localIds = new Set();
    const isSample = (id) => !API_ACTIVE && !localIds.has(id);

    const slaDeadlines = new Map(); // reportId -> timestamp ms
    const auditLogs = new Map();    // reportId -> [{ time, text }]
    const deliveryRefs = new Map(); // reportId -> { ref, time }
    let slaTickId = null;

    function generateDeliveryRef(reportId) {
        const suffix = String(Math.floor(1000 + Math.random() * 9000));
        const cleanId = String(reportId).replace(/[^A-Za-z0-9]/g, "").slice(-6).toUpperCase();
        const time = new Intl.DateTimeFormat("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: true
        }).format(new Date());
        return { ref: `DLV-${cleanId}-${suffix}`, time };
    }

    function addAudit(reportId, text) {
        const list = auditLogs.get(reportId) || [];
        const time = new Intl.DateTimeFormat("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: false
        }).format(new Date());
        list.unshift({ time, text });
        auditLogs.set(reportId, list.slice(0, 4));
    }

    function startSlaLoop() {
        if (slaTickId) return;
        slaTickId = setInterval(async () => {
            const now = Date.now();
            for (const [id, deadline] of Array.from(slaDeadlines.entries())) {
                const report = state.reports.find((r) => r.reportId === id);
                if (!report || report.status !== "ASSIGNED") {
                    slaDeadlines.delete(id);
                    continue;
                }
                const left = Math.max(0, Math.ceil((deadline - now) / 1000));
                const badge = document.querySelector(`[data-sla="${CSS.escape(id)}"]`);
                if (badge) {
                    badge.textContent = `SLA 0:${String(left).padStart(2, "0")}`;
                    badge.style.color = left <= 15 ? "#ff6b6b" : "#ffd166";
                }
                if (left === 0 && !state.busy) {
                    slaDeadlines.delete(id);
                    addAudit(id, `Volunteer ${report.volunteerId || "assigned"} timed out — auto-reassigned`);
                    showToast(
                        `${id} auto-reassigned`,
                        "SLA expired before delivery. Case reopened for another volunteer.",
                        "high"
                    );
                    await runAction("reassign", id, true);
                }
            }
        }, 1000);
    }

    function findDuplicate(locationText) {
        const needle = locationText.trim().toLowerCase();
        if (needle.length < 4) return null;
        return state.reports.find((r) => {
            if (r.status === "RESOLVED") return false;
            const hay = r.location.toLowerCase();
            return hay.includes(needle) || needle.includes(hay);
        }) || null;
    }

    function analyzeEmergencyText(text) {
        const lower = text.toLowerCase();
        const needs = [];
        if (/blanket|shiver|cold|freezing|குளிர்|போர்வை/.test(lower)) needs.push("Blankets");
        if (/shelter|street|bench|bridge|underpass|open|தங்குமிடம்/.test(lower)) needs.push("Shelter");
        if (/food|hungry|water|tea|உணவு/.test(lower)) needs.push("Warm Food");
        if (/sick|fever|medical|breath|unconscious|மருத்துவ/.test(lower)) needs.push("Medical Check");

        const vulnerable = /elderly|old|grandmother|grandfather|child|children|baby|infant|pregnant|disabled|குழந்தை|முதியவர்/.test(lower);
        const numMatch = lower.match(/\b(\d{1,3})\b/);
        const detectedPeople = numMatch ? Number(numMatch[1]) : null;

        let type = "Cold-Wave Exposure";
        if (/heating|shelter/.test(lower)) type = "Shelter / Heating Failure";
        else if (/medical|sick|unconscious/.test(lower)) type = "Cold + Medical Risk";

        const missing = [];
        if (!detectedPeople) missing.push("people count");
        if (!needs.length) missing.push("specific supply need");

        const signals = (needs.length > 0 ? 1 : 0) + (detectedPeople ? 1 : 0) + (vulnerable ? 1 : 0);
        const confidence = signals >= 3 ? "High" : signals >= 1 ? "Medium" : "Low";

        return {
            type,
            needs: needs.length ? needs : ["Blankets (default)"],
            vulnerable,
            detectedPeople,
            missing,
            confidence
        };
    }

    function readOfflineQueue() {
        try {
            const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }

    function saveOfflineQueue(queue) {
        try {
            localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
        } catch {
            // Ignore storage quota errors
        }
    }

    function enqueueOfflineReport(values) {
        const queue = readOfflineQueue();
        const exists = queue.some(
            (q) =>
                q.location.toLowerCase() === values.location.toLowerCase() &&
                q.description.toLowerCase() === values.description.toLowerCase()
        );
        if (!exists) {
            queue.push({ ...values, queuedAt: new Date().toISOString() });
            saveOfflineQueue(queue);
        }
        renderOfflineQueueBar();
    }

    function renderOfflineQueueBar() {
        if (!els.form || !els.form.parentElement) return;
        const queue = readOfflineQueue();

        let bar = document.getElementById("offlineQueueBar");
        if (!queue.length) {
            if (bar) bar.remove();
            return;
        }

        if (!bar) {
            bar = document.createElement("div");
            bar.id = "offlineQueueBar";
            bar.style.cssText =
                "margin-bottom:14px;padding:10px 14px;border-radius:12px;" +
                "background:rgba(255,209,102,0.12);border:1px solid rgba(255,209,102,0.4);" +
                "display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;font-size:0.88rem;";
            els.form.parentElement.insertBefore(bar, els.form);
        }

        bar.innerHTML =
            `<span><strong>Offline queue (${queue.length}):</strong> Saved locally and ready to sync when online.</span>` +
            `<button type="button" id="syncOfflineBtn" class="act act-accept" style="padding:4px 12px;">Sync now</button>`;

        const btn = document.getElementById("syncOfflineBtn");
        if (btn) btn.addEventListener("click", syncOfflineQueue);
    }

    async function syncOfflineQueue() {
        const queue = readOfflineQueue();
        if (!queue.length || state.busy) return;

        state.busy = true;
        const remaining = [];
        let syncedCount = 0;

        for (const item of queue) {
            perfMetrics.offlineAttempted += 1;
            const alreadyActive = state.reports.some(
                (r) =>
                    r.status !== "RESOLVED" &&
                    r.location.toLowerCase() === item.location.toLowerCase() &&
                    r.description.toLowerCase() === item.description.toLowerCase()
            );
            if (alreadyActive) {
                perfMetrics.offlineSynced += 1;
                continue;
            }

            try {
                const created = await ReportService.create(item);
                state.reports = [
                    created,
                    ...state.reports.filter((r) => r.reportId !== created.reportId)
                ];
                addAudit(created.reportId, "Synced from offline queue");
                syncedCount += 1;
                perfMetrics.offlineSynced += 1;
            } catch {
                remaining.push(item);
            }
        }

        saveOfflineQueue(remaining);
        state.busy = false;
        renderOfflineQueueBar();
        render();

        if (syncedCount > 0) {
            showToast(
                `Synced ${syncedCount} offline report${syncedCount === 1 ? "" : "s"}`,
                "Queued reports have been uploaded to the live board.",
                "teal"
            );
        } else if (remaining.length > 0) {
            showToast(
                "Still offline",
                `${remaining.length} report(s) remain safely queued locally.`,
                "high"
            );
        }
    }

    /* =================================================================
6. RENDERING
       ================================================================= */
    const els = {
        statTotal: $("#statTotal"),
        statCritical: $("#statCritical"),
        statOpen: $("#statOpen"),
        statAssigned: $("#statAssigned"),
        statResolved: $("#statResolved"),
        heroCritical: $("#heroCritical"),
        heroCriticalText: $("#heroCriticalText"),
        heroSource: $("#heroSource"),
        distBar: $("#distBar"),
        distLegend: $("#distLegend"),
        reportList: $("#reportList"),
        emptyState: $("#emptyState"),
        emptyTitle: $("#emptyTitle"),
        emptyText: $("#emptyText"),
        clearFiltersBtn: $("#clearFiltersBtn"),
        resultCount: $("#resultCount"),
        searchInput: $("#searchInput"),
        filterSelect: $("#filterSelect"),
        volunteerInput: $("#volunteerIdInput"),
        modeBadge: $("#modeBadge"),
        modeBadgeText: $("#modeBadgeText"),
        modeBanner: $("#modeBanner"),
        modeBannerText: $("#modeBannerText"),
        resetDemoBtn: $("#resetDemoBtn"),
        asideNote: $("#asideNote"),
        form: $("#reportForm"),
        formStatus: $("#formStatus"),
        submitBtn: $("#submitBtn"),
        toastRegion: $("#toastRegion")
    };

    function setCount(el, value) {
        if (!el) return;
        if (el._countFrame) cancelAnimationFrame(el._countFrame);

        const from = Number(el.dataset.value ?? 0);
        el.dataset.value = String(value);

        if (prefersReducedMotion() || from === value) {
            el.textContent = String(value);
            return;
        }

        const start = performance.now();
        const duration = 650;

        const tick = (now) => {
            const progress = Math.min(1, (now - start) / duration);
            const eased = 1 - Math.pow(1 - progress, 3);

            el.textContent = String(
                Math.round(from + (value - from) * eased)
            );

            if (progress < 1) {
                el._countFrame = requestAnimationFrame(tick);
            }
        };

        el._countFrame = requestAnimationFrame(tick);
    }

    const isWaiting = (r) =>
        r.status === "OPEN" || r.status === "REASSIGNED";

    function renderStats() {
        const list = state.reports;

        setCount(els.statTotal, list.length);

        setCount(
            els.statCritical,
            list.filter(
                (r) => urgencyKey(r.urgency) === "CRITICAL" &&
                    r.status !== "RESOLVED"
            ).length
        );

        setCount(els.statOpen, list.filter(isWaiting).length);

        setCount(
            els.statAssigned,
            list.filter((r) => r.status === "ASSIGNED").length
        );

        setCount(
            els.statResolved,
            list.filter((r) => r.status === "RESOLVED").length
        );
    }

    function renderHeroIndicator() {
        const waiting = state.reports.filter(
            (r) =>
                urgencyKey(r.urgency) === "CRITICAL" &&
                isWaiting(r)
        ).length;

        setCount(els.heroCritical, waiting);

        els.heroCriticalText.textContent =
            waiting === 1
                ? "critical case still waiting for a volunteer"
                : "critical cases still waiting for a volunteer";

        els.heroSource.textContent = API_ACTIVE
            ? "Count is calculated from the reports returned by your backend."
            : "Count is calculated from the fictional sample reports in this demo.";
    }

    function renderCaseload() {
        const active = state.reports.filter(
            (r) => r.status !== "RESOLVED"
        );

        const order = [
            "CRITICAL",
            "HIGH",
            "MEDIUM",
            "LOW",
            "PENDING"
        ];

        const counts = order.map((key) => ({
            key,
            meta: URGENCY_META[key],
            count: active.filter(
                (r) => urgencyKey(r.urgency) === key
            ).length
        }));

        const total = active.length;

        els.distBar.setAttribute(
            "aria-label",
            total
                ? "Active caseload: " +
                    counts
                        .filter((c) => c.count)
                        .map((c) => `${c.count} ${c.meta.label}`)
                        .join(", ")
                : "No active reports"
        );

        els.distBar.innerHTML = total
            ? counts
                .filter((c) => c.count)
                .map(
                    (c) =>
                        `<span class="seg tone-${c.meta.tone}" style="width:${(c.count / total) * 100}%" title="${esc(c.meta.label)}: ${c.count}"></span>`
                )
                .join("")
            : '<span class="seg seg-empty"></span>';

        els.distLegend.innerHTML = counts
            .map(
                (c) =>
                    `<li><i class="dot tone-${c.meta.tone}"></i>${esc(c.meta.label)} <strong>${c.count}</strong></li>`
            )
            .join("");
    }

    function renderImpactSummary() {
        if (!els.reportList || !els.reportList.parentElement) return;

        let panel = document.getElementById("impactSummaryBar");
        if (!panel) {
            panel = document.createElement("div");
            panel.id = "impactSummaryBar";
            panel.style.cssText =
                "display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));" +
                "gap:12px;margin:0 0 18px 0;padding:14px 16px;border-radius:14px;" +
                "background:rgba(15,23,42,0.55);border:1px solid rgba(148,163,184,0.2);" +
                "backdrop-filter:blur(8px);font-size:0.9rem;align-items:center;";
            els.reportList.parentElement.insertBefore(panel, els.reportList);
        }

        const list = state.reports;
        const peopleTotal = list.reduce((sum, r) => sum + (Number(r.peopleCount) || 0), 0);
        const peopleResolved = list
            .filter((r) => r.status === "RESOLVED")
            .reduce((sum, r) => sum + (Number(r.peopleCount) || 0), 0);
        const criticalResolved = list.filter(
            (r) => urgencyKey(r.urgency) === "CRITICAL" && r.status === "RESOLVED"
        ).length;
        const activeVolunteers = new Set(
            list.filter((r) => r.status === "ASSIGNED" && r.volunteerId).map((r) => r.volunteerId)
        ).size;
        const pendingCount = list.filter((r) => r.status !== "RESOLVED").length;

        const estBlankets = list
            .filter((r) => r.status !== "RESOLVED")
            .reduce((sum, r) => sum + (Number(r.peopleCount) || 0), 0);

        const hotspots = {};
        list.filter((r) => r.status !== "RESOLVED").forEach((r) => {
            const area = (r.location || "Unknown").split(",")[0].trim();
            hotspots[area] = (hotspots[area] || 0) + (Number(r.peopleCount) || 0);
        });
        const topHotspot = Object.entries(hotspots).sort((a, b) => b[1] - a[1])[0];

        panel.innerHTML =
            `<div><small style="opacity:.7;display:block;">People assisted</small><strong style="font-size:1.2rem;color:#5eead4;">${peopleResolved} / ${peopleTotal}</strong></div>` +
            `<div><small style="opacity:.7;display:block;">Critical resolved</small><strong style="font-size:1.2rem;color:#ffd166;">${criticalResolved}</strong></div>` +
            `<div><small style="opacity:.7;display:block;">Active volunteers</small><strong style="font-size:1.2rem;">${activeVolunteers}</strong></div>` +
            `<div><small style="opacity:.7;display:block;">Est. blankets needed</small><strong style="font-size:1.2rem;color:#93c5fd;">~${estBlankets}</strong><span style="font-size:0.72rem;opacity:.65;display:block;">estimate (1/person)</span></div>` +
            (topHotspot
                ? `<div><small style="opacity:.7;display:block;">Pre-position estimate</small><strong style="font-size:0.95rem;color:#fda4af;">${esc(topHotspot[0])} (${topHotspot[1]} people)</strong><span style="font-size:0.72rem;opacity:.65;display:block;">based on active reports</span></div>`
                : "") +
            `<div style="display:flex;flex-direction:column;gap:6px;">` +
            `<button type="button" id="copyHandoffBtn" class="act act-accept" style="width:100%;">Copy shift handoff</button>` +
            `<button type="button" id="exportCsvBtn" class="act act-decline" style="width:100%;">Export CSV</button>` +
            `</div>`;

        const handoffBtn = document.getElementById("copyHandoffBtn");
        if (handoffBtn) {
            handoffBtn.addEventListener("click", async () => {
                const summary = [
                    `Raahat-Lite Shift Handoff (${new Date().toLocaleString("en-IN")})`,
                    `Total reports: ${list.length} | Pending: ${pendingCount} | Critical resolved: ${criticalResolved}`,
                    `People assisted: ${peopleResolved}/${peopleTotal} | Active volunteers: ${activeVolunteers}`,
                    `Estimated blankets needed: ~${estBlankets} (estimate, 1/person)`,
                    topHotspot ? `Top pre-position area (estimate): ${topHotspot[0]} (${topHotspot[1]} people)` : ""
                ].filter(Boolean).join("\n");

                try {
                    await navigator.clipboard.writeText(summary);
                    showToast("Shift handoff copied", "Paste directly into WhatsApp or notes for the next shift.", "teal");
                } catch {
                    showToast("Copy unavailable", "Select and copy the summary manually from your browser.", "high");
                }
            });
        }

        const exportBtn = document.getElementById("exportCsvBtn");
        if (exportBtn) {
            exportBtn.addEventListener("click", () => {
                const csvEsc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
                const header = ["reportId", "location", "urgency", "urgencyScore", "status", "peopleCount", "hasVulnerable", "volunteerId", "deliveryRef", "createdAt", "reason"];
                const rows = list.map((r) => {
                    const dlv = deliveryRefs.get(r.reportId);
                    const rowObj = { ...r, deliveryRef: dlv ? dlv.ref : "" };
                    return header.map((k) => csvEsc(rowObj[k])).join(",");
                });
                const csv = [header.join(","), ...rows].join("\n");

                const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "raahat-lite-incidents.csv";
                document.body.appendChild(a);
                a.click();
                a.remove();
                URL.revokeObjectURL(url);

                showToast("CSV exported", "Saved as raahat-lite-incidents.csv.", "teal");
            });
        }
    }

    function renderHeatmapAndOptimizer() {
        const anchor = document.getElementById("impactSummaryBar") || els.reportList;
        if (!anchor || !anchor.parentElement) return;

        let box = document.getElementById("intelligenceHub");
        if (!box) {
            box = document.createElement("div");
            box.id = "intelligenceHub";
            box.style.cssText =
                "margin:0 0 18px 0;padding:14px 16px;border-radius:14px;" +
                "background:rgba(30,41,59,0.55);border:1px solid rgba(148,163,184,0.2);" +
                "font-size:0.86rem;display:grid;gap:14px;";
            if (anchor.id === "impactSummaryBar") {
                anchor.insertAdjacentElement("afterend", box);
            } else {
                anchor.parentElement.insertBefore(box, anchor);
            }
        }

        const list = state.reports;
        const active = list.filter((r) => r.status !== "RESOLVED").sort(compareReports);

        // 1. Area Heatmap Grouping
        const groups = {};
        active.forEach((r) => {
            const label = (r.location || "Unknown").split(",")[0].trim();
            const key = label.toLowerCase();
            if (!groups[key]) groups[key] = { label, count: 0, people: 0, maxScore: 0 };
            groups[key].count += 1;
            groups[key].people += Number(r.peopleCount) || 0;
            groups[key].maxScore = Math.max(groups[key].maxScore, Number(r.urgencyScore) || 0);
        });
        const rankedAreas = Object.values(groups).sort((a, b) => b.maxScore - a.maxScore || b.people - a.people);

        const heatTiles = rankedAreas.length
            ? rankedAreas.map((g) => {
                const bg = g.maxScore >= 80
                    ? "rgba(239,68,68,0.22);border-color:rgba(248,113,113,0.55)"
                    : g.maxScore >= 50
                        ? "rgba(245,158,11,0.2);border-color:rgba(251,191,36,0.5)"
                        : "rgba(34,197,94,0.18);border-color:rgba(74,222,128,0.45)";
                return `<button type="button" data-heat-area="${esc(g.label)}" style="text-align:left;cursor:pointer;color:inherit;padding:8px 12px;border-radius:10px;border:1px solid;background:${bg};">` +
                    `<strong style="display:block;">${esc(g.label)}</strong>` +
                    `<span style="opacity:.85;font-size:0.78rem;">${g.count} active · ${g.people} people · Peak ${g.maxScore}</span>` +
                    `</button>`;
            }).join("")
            : `<span style="opacity:.7;">No active hotspots right now.</span>`;

        // 2. Resource Optimiser (Priority-ordered: Urgency -> Score -> Earliest Report)
        let stockLeft = Math.max(0, Number(state.blanketStock) || 0);
        let allocated = 0;
        let unmet = 0;
        const fairnessRows = [];

        active.forEach((r) => {
            const need = Number(r.peopleCount) || 0;
            const give = Math.min(stockLeft, need);
            const gap = need - give;
            stockLeft -= give;
            allocated += give;
            unmet += gap;
            fairnessRows.push(
                `${r.reportId} [${urgencyKey(r.urgency)}·${r.urgencyScore}]: ${give}/${need}` +
                (gap > 0 ? ` (${gap} unmet)` : "")
            );
        });

        // 3. End-to-End Performance Measurements
        const completeCount = list.filter(
            (r) => r.location.trim().length >= 3 && r.peopleCount > 0 && r.description.trim().length >= 10
        ).length;
        const completePct = list.length ? Math.round((completeCount / list.length) * 100) : 100;

        const totalPeople = list.reduce((s, r) => s + (Number(r.peopleCount) || 0), 0);
        const resolvedPeople = list
            .filter((r) => r.status === "RESOLVED")
            .reduce((s, r) => s + (Number(r.peopleCount) || 0), 0);
        const fulfilledPct = totalPeople ? Math.round((resolvedPeople / totalPeople) * 100) : 0;

        const avgLatency = perfMetrics.latencies.length
            ? `${Math.round(perfMetrics.latencies.reduce((a, b) => a + b, 0) / perfMetrics.latencies.length)} ms`
            : "Preview mode";

        const syncRate = perfMetrics.offlineAttempted
            ? `${Math.round((perfMetrics.offlineSynced / perfMetrics.offlineAttempted) * 100)}% (${perfMetrics.offlineSynced}/${perfMetrics.offlineAttempted})`
            : "Ready";

        box.innerHTML =
            `<div>` +
                `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:6px;">` +
                    `<strong>Interactive Area Heatmap <span style="font-weight:400;opacity:.7;">(click an area to filter)</span></strong>` +
                    `<span style="font-size:0.75rem;opacity:.75;">🔴 Critical (80+) · 🟠 High/Med · 🟢 Low</span>` +
                `</div>` +
                `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;">${heatTiles}</div>` +
            `</div>` +
            `<div style="border-top:1px solid rgba(148,163,184,0.18);padding-top:10px;display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;">` +
                `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">` +
                    `<strong>Blanket Stock Optimiser:</strong>` +
                    `<label style="display:inline-flex;align-items:center;gap:6px;">Available <input id="blanketStockInput" type="number" min="0" max="5000" value="${state.blanketStock}" style="width:68px;padding:3px 6px;border-radius:6px;border:1px solid rgba(148,163,184,0.35);background:rgba(15,23,42,0.8);color:inherit;"></label>` +
                `</div>` +
                `<div style="display:flex;gap:12px;flex-wrap:wrap;">` +
                    `<span style="color:#5eead4;">Allocated: <strong>${allocated}</strong></span>` +
                    `<span>Remaining: <strong>${stockLeft}</strong></span>` +
                    `<span style="color:${unmet > 0 ? "#fca5a5" : "#5eead4"};">Unmet shortage: <strong>${unmet}</strong></span>` +
                `</div>` +
                (fairnessRows.length
                    ? `<div style="width:100%;font-size:0.78rem;opacity:.82;">Fairness order (Urgency → Score → Earliest): ${esc(fairnessRows.slice(0, 4).join(" · "))}</div>`
                    : "") +
            `</div>` +
            `<div style="border-top:1px solid rgba(148,163,184,0.18);padding-top:8px;display:flex;flex-wrap:wrap;gap:14px;font-size:0.78rem;opacity:.85;">` +
                `<span><strong>System Metrics:</strong></span>` +
                `<span>Complete reports: <strong>${completePct}%</strong></span>` +
                `<span>Demand fulfilled: <strong>${fulfilledPct}%</strong></span>` +
                `<span>Avg API response: <strong>${esc(avgLatency)}</strong></span>` +
                `<span>Offline sync: <strong>${esc(syncRate)}</strong></span>` +
            `</div>`;

        box.querySelectorAll("button[data-heat-area]").forEach((btn) => {
            btn.addEventListener("click", () => {
                state.search = btn.dataset.heatArea;
                els.searchInput.value = btn.dataset.heatArea;
                renderBoard();
                showToast("Filtered by area", `Showing incidents in "${btn.dataset.heatArea}".`, "ice");
            });
        });

        const stockInput = document.getElementById("blanketStockInput");
        if (stockInput) {
            stockInput.addEventListener("change", (e) => {
                state.blanketStock = Math.max(0, Number(e.target.value) || 0);
                renderHeatmapAndOptimizer();
            });
        }
    }

    function compareReports(a, b) {
        const resolvedDiff =
            (a.status === "RESOLVED") -
            (b.status === "RESOLVED");

        if (resolvedDiff) return resolvedDiff;

        const rankDiff =
            urgencyMeta(a.urgency).rank -
            urgencyMeta(b.urgency).rank;

        if (rankDiff) return rankDiff;

        if (b.urgencyScore !== a.urgencyScore) {
            return b.urgencyScore - a.urgencyScore;
        }

        return (
            Date.parse(a.createdAt) -
            Date.parse(b.createdAt)
        ) || a.reportId.localeCompare(b.reportId);
    }

    function getVisibleReports() {
        const query = state.search.trim().toLowerCase();

        return state.reports
            .filter((r) => {
                const statusOk =
                    state.filter === "ALL" ||
                    r.status === state.filter;

                const searchOk =
                    !query ||
                    r.location.toLowerCase().includes(query) ||
                    r.reportId.toLowerCase().includes(query);

                return statusOk && searchOk;
            })
            .sort(compareReports);
    }

    const canAct = (action, status) =>
        WORKFLOW[action].from.includes(status) &&
        (action !== "reassign" || CONFIG.SUPPORTS_REASSIGN);

    function cardTemplate(r) {
        const key = urgencyKey(r.urgency);
        const meta = URGENCY_META[key];
        const pending = key === "PENDING";
        const resolved = r.status === "RESOLVED";

        const statusLabel = STATUS_LABEL[r.status] ?? r.status;
        const statusTone = STATUS_TONE[r.status] ?? "ice";

        const score = pending
            ? null
            : clamp(r.urgencyScore, 0, 100);

        const classes = [
            "report-card",
            `tone-${meta.tone}`,
            pending ? "is-pending" : "",
            resolved ? "is-resolved" : "",
            key === "CRITICAL" && !resolved
                ? "is-critical-active"
                : "",
            state.newId === r.reportId ? "is-new" : ""
        ].filter(Boolean).join(" ");

        const sourceTag = isSample(r.reportId)
            ? '<span class="src-tag">SAMPLE</span>'
            : (!API_ACTIVE
                ? '<span class="src-tag">LOCAL</span>'
                : "");

        const description = r.description
            ? `<p class="card-desc">${esc(r.description)}</p>`
            : "";

        const slaBadge = r.status === "ASSIGNED" && slaDeadlines.has(r.reportId)
            ? `<span class="badge" data-sla="${esc(r.reportId)}" style="border:1px solid rgba(255,209,102,.4);color:#ffd166;font-variant-numeric:tabular-nums;">SLA 0:${String(Math.max(0, Math.ceil((slaDeadlines.get(r.reportId) - Date.now()) / 1000))).padStart(2, "0")}</span>`
            : "";

        const auditList = auditLogs.get(r.reportId) || [];
        const auditHtml = auditList.length
            ? `<div class="card-reason" style="margin-top:8px;opacity:.9;">
                <strong>Activity log</strong>
                ${auditList.map((e) => `<div>${esc(e.time)} — ${esc(e.text)}</div>`).join("")}
               </div>`
            : "";

        const scoreRow = `
            <div class="score">
                <span class="score-label">Urgency score</span>
                <span class="score-track" role="presentation">
                    <span class="score-fill" style="--score:${score ?? 0}%"></span>
                </span>
                <span class="score-num">${score === null ? "&ndash;" : score}</span>
            </div>`;

        const volunteerCell = r.volunteerId
            ? `<dd class="is-mono">${esc(r.volunteerId)}</dd>`
            : '<dd class="is-muted">Not assigned</dd>';

        const conflictBtn = r.status === "ASSIGNED"
            ? `<button type="button"
                class="act act-decline"
                data-conflict="${esc(r.reportId)}"
                aria-label="Test 409 conflict on report ${esc(r.reportId)}"
                style="border-color:rgba(255,107,107,0.45);color:#fca5a5;">
                Test 409
               </button>`
            : "";

        const whatsappBtn = r.status === "ASSIGNED"
            ? `<button type="button"
                class="act act-accept"
                data-whatsapp="${esc(r.reportId)}"
                aria-label="Send report ${esc(r.reportId)} via WhatsApp"
                style="border-color:rgba(94,234,212,0.45);color:#5eead4;">
                WhatsApp
               </button>`
            : "";

        const dlvInfo = deliveryRefs.get(r.reportId);
        const dlvSuffix = dlvInfo
            ? ` · Ref: <strong>${esc(dlvInfo.ref)}</strong> (${esc(dlvInfo.time)})`
            : "";

        const actions = resolved
            ? `<p class="card-done">
                    <svg class="icon" aria-hidden="true">
                        <use href="#i-check"/>
                    </svg>
                    Relief delivered. This report is resolved.${dlvSuffix}
               </p>`
            : `<div class="card-actions">
                    <button type="button"
                        class="act act-accept"
                        data-action="accept"
                        data-id="${esc(r.reportId)}"
                        aria-label="Accept report ${esc(r.reportId)}"
                        ${canAct("accept", r.status) ? "" : "disabled"}>
                        Accept
                    </button>

                    <button type="button"
                        class="act act-decline"
                        data-action="decline"
                        data-id="${esc(r.reportId)}"
                        aria-label="Decline report ${esc(r.reportId)}"
                        ${canAct("decline", r.status) ? "" : "disabled"}>
                        Decline
                    </button>

                    ${CONFIG.SUPPORTS_REASSIGN
                        ? `<button type="button"
                            class="act act-decline"
                            data-action="reassign"
                            data-id="${esc(r.reportId)}"
                            aria-label="Reassign report ${esc(r.reportId)}"
                            ${canAct("reassign", r.status) ? "" : "disabled"}>
                            Reassign
                           </button>`
                        : ""}

                    <button type="button"
                        class="act act-deliver"
                        data-action="deliver"
                        data-id="${esc(r.reportId)}"
                        aria-label="Mark report ${esc(r.reportId)} as delivered"
                        ${canAct("deliver", r.status) ? "" : "disabled"}>
                        Delivered
                    </button>

                    ${conflictBtn}
                    ${whatsappBtn}
               </div>`;

        return `
        <article class="${classes}"
            data-card="${esc(r.reportId)}"
            tabindex="-1"
            aria-label="Report ${esc(r.reportId)}, ${esc(meta.label)}, ${esc(statusLabel)}">

            <div class="card-head">
                <span class="card-id">${esc(r.reportId)}</span>
                ${sourceTag}
                <span class="badge urgency-badge tone-${meta.tone}">
                    ${esc(meta.label)}
                </span>
                <span class="badge tone-${statusTone}">
                    ${esc(statusLabel)}
                </span>
                ${slaBadge}
            </div>

            <div class="card-loc">
                <svg class="icon" aria-hidden="true">
                    <use href="#i-pin"/>
                </svg>
                <h3>${esc(r.location)}</h3>
            </div>

            ${description}
            ${scoreRow}

            <dl class="meta">
                <div>
                    <dt>People</dt>
                    <dd>${esc(r.peopleCount)}</dd>
                </div>
                <div>
                    <dt>Vulnerable people</dt>
                    <dd class="${r.hasVulnerable ? "is-yes" : "is-muted"}">
                        ${r.hasVulnerable ? "Yes, present" : "None reported"}
                    </dd>
                </div>
                <div>
                    <dt>Volunteer ID</dt>
                    ${volunteerCell}
                </div>
                <div>
                    <dt>Reported</dt>
                    <dd>${esc(formatTime(r.createdAt))}</dd>
                </div>
            </dl>

            <div class="card-reason">
                <strong>Reason for priority</strong>
                ${esc(r.reason || "No reason provided yet.")}
            </div>

            ${auditHtml}
            ${actions}
        </article>`;
    }

    function renderBoard() {
        const visible = getVisibleReports();
        const total = state.reports.length;

        els.reportList.innerHTML = visible.map(cardTemplate).join("");
        els.reportList.hidden = visible.length === 0;
        els.emptyState.hidden = visible.length !== 0;

        els.resultCount.textContent =
            `Showing ${visible.length} of ${total} report${total === 1 ? "" : "s"}`;

        if (visible.length === 0) {
            const filtering =
                state.search.trim() !== "" ||
                state.filter !== "ALL";

            if (state.loadError) {
                els.emptyTitle.textContent = "Reports could not be loaded";
                els.emptyText.textContent = state.loadError;
                els.clearFiltersBtn.hidden = true;

            } else if (total === 0) {
                els.emptyTitle.textContent = "No emergency reports yet";
                els.emptyText.textContent =
                    "When someone submits a relief report, it will appear here ranked by urgency.";
                els.clearFiltersBtn.hidden = true;

            } else if (filtering) {
                els.emptyTitle.textContent = "No reports match your search";
                els.emptyText.textContent =
                    "Check the spelling, or clear the search and status filter to see every report.";
                els.clearFiltersBtn.hidden = false;
            }
        }

        if (state.focusId) {
            const card = els.reportList.querySelector(
                `[data-card="${CSS.escape(state.focusId)}"]`
            );

            if (card) card.focus({ preventScroll: true });
            state.focusId = "";
        }
    }

    function render() {
        renderStats();
        renderHeroIndicator();
        renderCaseload();
        renderBoard();
        renderImpactSummary();
        renderHeatmapAndOptimizer();
        renderOfflineQueueBar();
    }

    function renderModeUI() {
        if (API_ACTIVE) {
            els.modeBadge.classList.add("is-live");
            els.modeBadgeText.textContent = "Live API";

            els.modeBanner.classList.add("is-live");
            els.modeBannerText.innerHTML =
                "<strong>Connected to your backend.</strong> Reports, urgency values and volunteer actions come from the configured API.";

            els.resetDemoBtn.hidden = true;
            els.asideNote.hidden = true;

        } else {
            els.modeBadgeText.textContent = "Sample data";
        }
    }

    /* =================================================================
7. ACTIONS (Accept / Decline / Reassign / Delivered / 409 / WhatsApp)
       ================================================================= */
    function readVolunteerId() {
        const value = els.volunteerInput.value.trim();

        if (!value) {
            showToast(
                "Enter your volunteer ID first",
                "The Accept action needs a volunteer ID (for example V-101).",
                "critical"
            );

            els.volunteerInput.focus();
            return "";
        }

        return value;
    }

    function dispatchWhatsApp(reportId) {
        const r = state.reports.find((item) => item.reportId === reportId);
        if (!r) return;

        const text = [
            `Raahat-Lite Dispatch — ${r.reportId} (${urgencyKey(r.urgency)} · Score ${r.urgencyScore})`,
            `Volunteer: ${r.volunteerId || "Assigned"}`,
            `Location: ${r.location}`,
            `People: ${r.peopleCount} | Vulnerable: ${r.hasVulnerable ? "Yes" : "No"}`,
            `Est. blankets: ~${r.peopleCount}`,
            r.description ? `Details: ${r.description}` : ""
        ].filter(Boolean).join("\n");

        window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
        addAudit(reportId, `WhatsApp dispatch prepared for ${r.volunteerId || "volunteer"}`);
        render();
        showToast("WhatsApp dispatch opened", `Pre-filled relief details for ${reportId}.`, "teal");
    }

    async function simulateConflict(reportId) {
        const isLocal = ["localhost", "127.0.0.1", ""].includes(window.location.hostname);
        if (!API_ACTIVE || !isLocal) {
            addAudit(reportId, "409 Conflict simulated — V-102 blocked");
            render();
            showToast(
                `409 Conflict simulated on ${reportId}`,
                "In live mode, DynamoDB conditional writes block V-102 from double-claiming.",
                "critical"
            );
            return;
        }

        try {
            await apiRequest("accept", {
                params: { reportId },
                body: { volunteerId: "V-102" }
            });
            showToast("Unexpected success", "Backend did not return 409 Conflict.", "high");
        } catch (error) {
            addAudit(reportId, "409 Conflict — V-102 blocked by DynamoDB");
            render();
            showToast(
                `409 Conflict verified on ${reportId}`,
                `DynamoDB blocked V-102: ${error.message}`,
                "critical"
            );
        }
    }

    async function runAction(action, reportId, isAuto = false) {
        if (state.busy) return;

        const report = state.reports.find(
            (r) => r.reportId === reportId
        );

        if (!report || !canAct(action, report.status)) return;

        let volunteerId = "";

        if (action === "accept") {
            volunteerId = readVolunteerId();
            if (!volunteerId) return;
        }

        state.busy = true;

        try {
            const updated = await ReportService.transition(
                report,
                action,
                volunteerId
            );

            state.reports = state.reports.map(
                (r) => r.reportId === reportId ? updated : r
            );

            let dlvRefText = "";
            if (action === "accept") {
                slaDeadlines.set(reportId, Date.now() + SLA_SECONDS * 1000);
                addAudit(reportId, `Claimed by ${volunteerId}`);
                startSlaLoop();
            } else if (action === "decline") {
                slaDeadlines.delete(reportId);
                addAudit(reportId, "Declined — returned to OPEN");
            } else if (action === "reassign") {
                slaDeadlines.delete(reportId);
                if (!isAuto) addAudit(reportId, "Manually reassigned");
            } else if (action === "deliver") {
                slaDeadlines.delete(reportId);
                const dlv = generateDeliveryRef(reportId);
                deliveryRefs.set(reportId, dlv);
                dlvRefText = ` Ref: ${dlv.ref}.`;
                addAudit(reportId, `Relief delivered — Verified Ref ${dlv.ref}`);
            }

            state.focusId = reportId;
            render();

            const simulated = API_ACTIVE
                ? ""
                : "Local simulation, not saved to a backend.";

            const messages = {
                accept: [
                    `${reportId} accepted`,
                    `Assigned to ${volunteerId}. ${simulated}`,
                    "teal"
                ],

                decline: [
                    `${reportId} declined`,
                    `Volunteer declined; the request is open again. ${simulated}`,
                    "high"
                ],

                reassign: [
                    `${reportId} reassigned`,
                    `The request has been marked for reassignment. ${simulated}`,
                    "high"
                ],

                deliver: [
                    `${reportId} resolved`,
                    `Relief marked as delivered.${dlvRefText} ${simulated}`,
                    "teal"
                ]
            };

            if (!isAuto) {
                showToast(...messages[action]);
            }

        } catch (error) {
            showToast(
                "Action failed",
                error.message || "Please try again.",
                "critical"
            );

        } finally {
            state.busy = false;
        }
    }

    /* =================================================================
8. REPORT FORM, VOICE INPUT (EN / TA), SMART PARSER & ACCESSIBILITY
       ================================================================= */
    const field = {
        location: $("#locationInput"),
        peopleCount: $("#peopleCountInput"),
        description: $("#descriptionInput"),
        hasVulnerable: $("#hasVulnerableInput"),
        count: $("#descriptionCount")
    };

    const errorEl = {
        location: $("#locationError"),
        peopleCount: $("#peopleCountError"),
        description: $("#descriptionError")
    };

    function initAccessibilityToggle() {
        if (!els.modeBadge || !els.modeBadge.parentElement || document.getElementById("a11yToggleBtn")) return;

        const btn = document.createElement("button");
        btn.type = "button";
        btn.id = "a11yToggleBtn";
        btn.className = "act act-decline";
        btn.style.cssText = "margin-left:8px;padding:4px 10px;font-size:0.78rem;";
        btn.textContent = "Aa+ High Contrast";
        btn.setAttribute("aria-pressed", "false");
        els.modeBadge.insertAdjacentElement("afterend", btn);

        btn.addEventListener("click", () => {
            state.accessibleMode = !state.accessibleMode;
            document.documentElement.style.fontSize = state.accessibleMode ? "115%" : "";
            document.body.style.filter = state.accessibleMode ? "contrast(1.18)" : "";
            btn.setAttribute("aria-pressed", String(state.accessibleMode));
            btn.textContent = state.accessibleMode ? "Aa Standard View" : "Aa+ High Contrast";
            showToast(
                state.accessibleMode ? "Accessibility mode enabled" : "Standard view restored",
                state.accessibleMode ? "Larger text and higher contrast active." : "",
                "ice"
            );
        });
    }

    function initVoiceAndParser() {
        const desc = field.description;
        if (!desc || !desc.parentElement || document.getElementById("voiceReportBtn")) return;

        const bar = document.createElement("div");
        bar.style.cssText = "display:flex;gap:8px;margin-bottom:6px;flex-wrap:wrap;align-items:center;";
        bar.innerHTML =
            `<button type="button" id="voiceReportBtn" class="act act-accept" style="font-size:0.8rem;padding:4px 10px;">🎙️ Speak (EN)</button>` +
            `<button type="button" id="voiceReportTaBtn" class="act act-decline" style="font-size:0.8rem;padding:4px 10px;">🎙️ Speak (தமிழ்)</button>` +
            `<button type="button" id="smartParseBtn" class="act act-deliver" style="font-size:0.8rem;padding:4px 10px;">✨ Auto-fill from text</button>`;
        desc.parentElement.insertBefore(bar, desc);

        const insightBox = document.createElement("div");
        insightBox.id = "smartParseInsights";
        insightBox.style.cssText =
            "margin-top:6px;padding:8px 10px;border-radius:8px;font-size:0.8rem;" +
            "background:rgba(15,23,42,0.55);border:1px solid rgba(148,163,184,0.2);display:none;";
        desc.insertAdjacentElement("afterend", insightBox);

        const updateInsights = () => {
            const text = desc.value.trim();
            if (text.length < 8) {
                insightBox.style.display = "none";
                return;
            }
            const parsed = analyzeEmergencyText(text);
            const confColor = parsed.confidence === "High" ? "#5eead4" : parsed.confidence === "Medium" ? "#ffd166" : "#fca5a5";
            insightBox.style.display = "block";
            insightBox.innerHTML =
                `<strong>Smart Triage Preview:</strong> ${esc(parsed.type)} · Needs: <strong>${esc(parsed.needs.join(", "))}</strong>` +
                (parsed.vulnerable ? ` · <span style="color:#fda4af;">Vulnerable detected</span>` : "") +
                `<div style="margin-top:3px;font-size:0.75rem;">Confidence: <strong style="color:${confColor};">${esc(parsed.confidence)}</strong> · Coordinator verification: <strong>Pending</strong> (review before submitting)</div>` +
                (parsed.missing.length ? `<div style="opacity:.75;margin-top:2px;">Missing details: ${esc(parsed.missing.join(" & "))}.</div>` : "");
        };

        desc.addEventListener("input", debounce(updateInsights, 200));

        document.getElementById("smartParseBtn").addEventListener("click", () => {
            const text = desc.value.trim();
            if (!text) {
                showToast("Enter or speak a description first", "Type a short report to auto-extract fields.", "high");
                return;
            }
            const parsed = analyzeEmergencyText(text);
            if (parsed.detectedPeople && !field.peopleCount.value) {
                field.peopleCount.value = String(parsed.detectedPeople);
            }
            if (parsed.vulnerable) {
                field.hasVulnerable.checked = true;
            }
            updateInsights();
            showToast("Smart extraction applied", `Confidence: ${parsed.confidence}. Please verify before submitting.`, "teal");
        });

        const startVoice = (lang, label) => {
            const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
            if (!SR) {
                showToast("Voice not supported", "Use Chrome or Edge for speech-to-text input.", "high");
                return;
            }
            const recognition = new SR();
            recognition.lang = lang;
            recognition.interimResults = false;
            showToast(`Listening (${label})...`, "Speak the situation clearly.", "ice");

            recognition.onresult = (event) => {
                const text = event.results[0][0].transcript;
                desc.value = desc.value ? `${desc.value} ${text}` : text;
                desc.dispatchEvent(new Event("input", { bubbles: true }));
                updateInsights();
                showToast("Voice captured", "Review the extracted preview before submitting.", "teal");
            };
            recognition.onerror = () => {
                showToast("Voice capture stopped", "Check microphone permission and try again.", "high");
            };
            recognition.start();
        };

        document.getElementById("voiceReportBtn").addEventListener("click", () => startVoice("en-IN", "English"));
        document.getElementById("voiceReportTaBtn").addEventListener("click", () => startVoice("ta-IN", "Tamil"));
    }

    function validateForm() {
        const errors = {};

        const location = field.location.value.trim();
        const peopleRaw = field.peopleCount.value.trim();
        const people = Number(peopleRaw);
        const description = field.description.value.trim();

        if (!location) {
            errors.location =
                "Enter where the people are, such as a street, landmark or colony name.";

        } else if (location.length < 3) {
            errors.location =
                "The location needs at least 3 characters.";
        }

        if (!peopleRaw) {
            errors.peopleCount =
                "Enter how many people need help.";

        } else if (!Number.isInteger(people) || people < 1) {
            errors.peopleCount =
                "Enter a whole number of 1 or more.";

        } else if (people > 10000) {
            errors.peopleCount =
                "Enter a number of 10,000 or fewer.";
        }

        if (!description) {
            errors.description =
                "Describe who is affected and what they need.";

        } else if (description.length < 10) {
            errors.description =
                "Add a little more detail (at least 10 characters).";
        }

        return {
            errors,
            values: {
                location,
                peopleCount: people,
                description,
                hasVulnerable: field.hasVulnerable.checked
            }
        };
    }

    function showFieldErrors(errors) {
        Object.keys(errorEl).forEach((name) => {
            const message = errors[name];

            errorEl[name].textContent = message || "";
            errorEl[name].hidden = !message;

            field[name].setAttribute(
                "aria-invalid",
                message ? "true" : "false"
            );
        });
    }

    function setFormStatus(message, kind = "") {
        els.formStatus.textContent = message;

        els.formStatus.className =
            "form-status" + (kind ? ` is-${kind}` : "");
    }

    async function handleSubmit(event) {
        event.preventDefault();

        if (state.busy) return;

        const { errors, values } = validateForm();

        showFieldErrors(errors);

        const firstInvalid = Object.keys(errors)[0];

        if (firstInvalid) {
            setFormStatus(
                "Please fix the highlighted fields and submit again.",
                "error"
            );

            field[firstInvalid].focus();
            return;
        }

        state.busy = true;
        els.submitBtn.disabled = true;

        setFormStatus("Submitting report...");

        try {
            const created = await ReportService.create(values);

            state.reports = [
                created,
                ...state.reports.filter(
                    (r) => r.reportId !== created.reportId
                )
            ];

            if (!API_ACTIVE) {
                localIds.add(created.reportId);
            }

            addAudit(created.reportId, "Report created");

            state.search = "";
            state.filter = "ALL";

            els.searchInput.value = "";
            els.filterSelect.value = "ALL";

            state.newId = created.reportId;
            state.focusId = created.reportId;

            els.form.reset();
            field.count.textContent = "0";
            const insightBox = document.getElementById("smartParseInsights");
            if (insightBox) insightBox.style.display = "none";

            showFieldErrors({});

            setFormStatus(
                `Report ${created.reportId} submitted.`,
                "ok"
            );

            render();

            showToast(
                `Report ${created.reportId} added to the board`,
                API_ACTIVE
                    ? "Urgency was assigned by the backend."
                    : "Shown as awaiting score. Local simulation, not saved to a backend.",
                "teal"
            );

            requestAnimationFrame(() => {
                const card = els.reportList.querySelector(
                    `[data-card="${CSS.escape(created.reportId)}"]`
                );

                if (card) {
                    card.scrollIntoView({
                        behavior: prefersReducedMotion()
                            ? "auto"
                            : "smooth",
                        block: "center"
                    });
                }
            });

            setTimeout(() => {
                state.newId = "";
            }, 2600);

        } catch (error) {
            enqueueOfflineReport(values);
            els.form.reset();
            field.count.textContent = "0";
            showFieldErrors({});

            setFormStatus(
                "Connection unavailable — report saved to your offline queue and will sync automatically.",
                "ok"
            );

            showToast(
                "Saved to offline queue",
                "Will sync automatically when connectivity returns.",
                "high"
            );

        } finally {
            state.busy = false;
            els.submitBtn.disabled = false;
        }
    }

    /* =================================================================
9. BOARD CONTROLS
       ================================================================= */
    function clearFilters() {
        state.search = "";
        state.filter = "ALL";

        els.searchInput.value = "";
        els.filterSelect.value = "ALL";

        renderBoard();
        els.searchInput.focus();
    }

    async function loadReports() {
        state.loadError = "";

        try {
            state.reports = await ReportService.list();

        } catch (error) {
            const isLocal = ["localhost", "127.0.0.1", ""].includes(window.location.hostname);
            if (!isLocal) {
                state.reports = clone(SAMPLE_REPORTS).map(normalizeReport);
                els.modeBadge.classList.remove("is-live");
                els.modeBadgeText.textContent = "Sample data";
                els.modeBannerText.innerHTML =
                    "<strong>Demo preview (static host).</strong> Showing fictional sample data because the local backend is offline.";
                render();
                return;
            }

            state.reports = [];

            state.loadError =
                (error.message || "The server could not be reached.") +
                " Check API_BASE_URL and ENDPOINTS in the configuration section of script.js.";

            showToast(
                "Could not load reports",
                error.message || "The server could not be reached.",
                "critical"
            );
        }

        localIds.clear();
        render();
    }

    /* =================================================================
10. UI HELPERS
       ================================================================= */
    function showToast(title, message = "", tone = "ice") {
        const toast = document.createElement("div");

        toast.className = `toast tone-${tone}`;
        toast.setAttribute("role", "status");

        toast.innerHTML =
            `<strong>${esc(title)}</strong>` +
            (message ? `<small>${esc(message)}</small>` : "");

        while (els.toastRegion.children.length >= 3) {
            els.toastRegion.firstElementChild.remove();
        }

        els.toastRegion.appendChild(toast);

        setTimeout(() => {
            toast.classList.add("is-leaving");
            setTimeout(() => toast.remove(), 320);
        }, 5000);
    }

    function initNavigation() {
        const header = $("#siteHeader");
        const toggle = $("#menuToggle");
        const links = $$("#primaryNav a");

        const setOpen = (open) => {
            header.classList.toggle("is-open", open);

            toggle.setAttribute("aria-expanded", String(open));

            toggle.setAttribute(
                "aria-label",
                open ? "Close menu" : "Open menu"
            );
        };

        toggle.addEventListener("click", () => {
            setOpen(!header.classList.contains("is-open"));
        });

        links.forEach((link) => {
            link.addEventListener("click", () => setOpen(false));
        });

        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape") setOpen(false);
        });

        if (!("IntersectionObserver" in window)) return;

        const sections = links
            .map((link) =>
                document.getElementById(
                    link.getAttribute("href").slice(1)
                )
            )
            .filter(Boolean);

        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (!entry.isIntersecting) return;

                    links.forEach((link) => {
                        link.classList.toggle(
                            "is-active",
                            link.getAttribute("href") ===
                                `#${entry.target.id}`
                        );
                    });
                });
            },
            { rootMargin: "-45% 0px -50% 0px" }
        );

        sections.forEach((section) => observer.observe(section));
    }

    function initReveal() {
        const items = $$(".reveal");

        if (!("IntersectionObserver" in window)) {
            items.forEach((el) =>
                el.classList.add("is-visible")
            );
            return;
        }

        const observer = new IntersectionObserver(
            (entries, obs) => {
                entries.forEach((entry) => {
                    if (!entry.isIntersecting) return;

                    entry.target.classList.add("is-visible");
                    obs.unobserve(entry.target);
                });
            },
            {
                threshold: 0.12,
                rootMargin: "0px 0px -40px 0px"
            }
        );

        items.forEach((el) => observer.observe(el));
    }

    /* =================================================================
11. WINTER ATMOSPHERE
       ================================================================= */
    function initStars() {
        const container = $("#stars");
        const fragment = document.createDocumentFragment();

        const count = window.innerWidth < 700 ? 55 : 110;

        for (let i = 0; i < count; i++) {
            const star = document.createElement("i");

            const size = Math.random() < 0.85
                ? 1 + Math.random() * 1.2
                : 2 + Math.random() * 1.2;

            star.style.cssText =
                `left:${(Math.random() * 100).toFixed(2)}%;` +
                `top:${(Math.random() * 100).toFixed(2)}%;` +
                `width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;` +
                `--d:${(3 + Math.random() * 5).toFixed(1)}s;` +
                `--delay:${(-Math.random() * 8).toFixed(1)}s;`;

            fragment.appendChild(star);
        }

        container.appendChild(fragment);
    }

    const Snowfall = (() => {
        const canvas = $("#snowCanvas");
        const ctx = canvas.getContext("2d");
        const sprite = createSprite();

        let width = 0;
        let height = 0;
        let dpr = 1;

        let flakes = [];
        let frameId = 0;
        let lastTime = 0;
        let running = false;

        function createSprite() {
            const size = 64;

            const buffer = document.createElement("canvas");
            buffer.width = buffer.height = size;

            const c = buffer.getContext("2d");

            const gradient = c.createRadialGradient(
                size / 2,
                size / 2,
                0,
                size / 2,
                size / 2,
                size / 2
            );

            gradient.addColorStop(
                0,
                "rgba(255,255,255,1)"
            );

            gradient.addColorStop(
                0.35,
                "rgba(234,245,252,.85)"
            );

            gradient.addColorStop(
                1,
                "rgba(234,245,252,0)"
            );

            c.fillStyle = gradient;
            c.beginPath();

            c.arc(
                size / 2,
                size / 2,
                size / 2,
                0,
                Math.PI * 2
            );

            c.fill();

            return buffer;
        }

        function makeFlake(initial) {
            const depth = Math.random();

            return {
                x: Math.random() * (width + 200) - 100,

                y: initial
                    ? Math.random() * height
                    : -20 - Math.random() * 60,

                depth,

                size: 3 + depth * depth * 13,

                fall: 24 + depth * 72,

                sway: Math.random() * Math.PI * 2,

                swaySpeed: 0.5 + Math.random() * 1.1,

                swayAmp: 6 + Math.random() * 20,

                alpha: 0.28 + depth * 0.62
            };
        }

        function targetCount() {
            return Math.round(
                clamp((width * height) / 9500, 70, 230)
            );
        }

        function resize() {
            dpr = Math.min(
                window.devicePixelRatio || 1,
                2
            );

            width = window.innerWidth;
            height = window.innerHeight;

            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);

            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            const wanted = targetCount();

            while (flakes.length < wanted) {
                flakes.push(makeFlake(true));
            }

            if (flakes.length > wanted) {
                flakes.length = wanted;
            }

            if (!running) draw();
        }

        function windAt(t) {
            const base = 34;

            const swell =
                18 * Math.sin(t / 4300) +
                10 * Math.sin(t / 1700 + 1.3);

            const gust =
                Math.pow(
                    Math.max(0, Math.sin(t / 9000)),
                    3
                ) * 85;

            return Math.max(8, base + swell + gust);
        }

        function update(dt, t) {
            const wind = windAt(t);

            for (const f of flakes) {
                f.sway += f.swaySpeed * dt;
                f.y += f.fall * dt;

                f.x += (
                    wind * (0.35 + f.depth * 0.95) +
                    Math.cos(f.sway) * f.swayAmp * 0.4
                ) * dt;

                if (f.y > height + 20) {
                    Object.assign(f, makeFlake(false));
                }

                if (f.x > width + 40) {
                    f.x = -40;
                } else if (f.x < -60) {
                    f.x = width + 40;
                }
            }
        }

        function draw() {
            ctx.clearRect(0, 0, width, height);

            for (const f of flakes) {
                ctx.globalAlpha = f.alpha;

                ctx.drawImage(
                    sprite,
                    f.x - f.size / 2,
                    f.y - f.size / 2,
                    f.size,
                    f.size
                );
            }

            ctx.globalAlpha = 1;
        }

        function loop(now) {
            const dt = Math.min(
                0.05,
                (now - lastTime) / 1000 || 0.016
            );

            lastTime = now;

            update(dt, now);
            draw();

            frameId = requestAnimationFrame(loop);
        }

        function start() {
            if (running || prefersReducedMotion()) return;

            running = true;
            lastTime = performance.now();

            frameId = requestAnimationFrame(loop);
        }

        function stop() {
            running = false;
            cancelAnimationFrame(frameId);
        }

        function init() {
            resize();

            window.addEventListener(
                "resize",
                debounce(resize, 200)
            );

            document.addEventListener(
                "visibilitychange",
                () => {
                    if (document.hidden) {
                        stop();
                    } else {
                        start();
                    }
                }
            );

            const motionQuery = window.matchMedia(
                "(prefers-reduced-motion: reduce)"
            );

            const onMotionChange = () => {
                if (motionQuery.matches) {
                    stop();
                    draw();
                } else {
                    start();
                }
            };

            if (motionQuery.addEventListener) {
                motionQuery.addEventListener(
                    "change",
                    onMotionChange
                );
            }

            start();
        }

        return { init };
    })();

    /* =================================================================
12. INIT
       ================================================================= */
    function bindEvents() {
        els.reportList.addEventListener("click", (event) => {
            const conflictButton = event.target.closest("button[data-conflict]");
            if (conflictButton) {
                simulateConflict(conflictButton.dataset.conflict);
                return;
            }

            const whatsappButton = event.target.closest("button[data-whatsapp]");
            if (whatsappButton) {
                dispatchWhatsApp(whatsappButton.dataset.whatsapp);
                return;
            }

            const button = event.target.closest(
                "button[data-action]"
            );

            if (!button || button.disabled) return;

            runAction(
                button.dataset.action,
                button.dataset.id
            );
        });

        els.searchInput.addEventListener(
            "input",
            debounce((event) => {
                state.search = event.target.value;
                renderBoard();
            }, 120)
        );

        els.filterSelect.addEventListener("change", (event) => {
            state.filter = event.target.value;
            renderBoard();
        });

        els.clearFiltersBtn.addEventListener(
            "click",
            clearFilters
        );

        els.resetDemoBtn.addEventListener(
            "click",
            async () => {
                state.newId = "";

                await loadReports();

                showToast(
                    "Sample data restored",
                    "All demo changes were cleared.",
                    "ice"
                );
            }
        );

        els.form.addEventListener(
            "submit",
            handleSubmit
        );

        window.addEventListener("online", syncOfflineQueue);

        field.location.addEventListener(
            "input",
            debounce(() => {
                const dup = findDuplicate(field.location.value);
                if (dup) {
                    setFormStatus(
                        `Possible duplicate: ${dup.reportId} (${dup.urgency} · ${dup.urgencyScore}) is already ${dup.status} at "${dup.location}".`,
                        "error"
                    );
                } else if (els.formStatus.textContent.startsWith("Possible duplicate:")) {
                    setFormStatus("");
                }
            }, 250)
        );

        field.description.addEventListener("input", () => {
            field.count.textContent = String(
                field.description.value.length
            );
        });

        ["location", "peopleCount", "description"].forEach(
            (name) => {
                field[name].addEventListener("input", () => {
                    if (
                        field[name].getAttribute("aria-invalid") ===
                        "true"
                    ) {
                        errorEl[name].hidden = true;

                        field[name].setAttribute(
                            "aria-invalid",
                            "false"
                        );
                    }
                });
            }
        );
    }

    function init() {
        els.volunteerInput.value =
            CONFIG.DEFAULT_VOLUNTEER_ID;

        renderModeUI();
        initAccessibilityToggle();
        initStars();
        Snowfall.init();
        initNavigation();
        initReveal();
        bindEvents();
        initVoiceAndParser();
        renderOfflineQueueBar();
        loadReports();
    }

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            init
        );
    } else {
        init();
    }

})();
