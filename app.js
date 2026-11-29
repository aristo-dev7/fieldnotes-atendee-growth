(() => {
  "use strict";

  const DATA_URL = "data/attendee_metrics.json";
  const STORAGE_KEY = "fieldnotes.attendee-growth.v1";
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const fmt = new Intl.NumberFormat("en-IN");
  const currency = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  });
  const percent = (value) => `${Number.isFinite(value) ? Math.round(value * 100) : 0}%`;
  const amount = (value) => currency.format(Math.round(value || 0));
  const count = (value) => fmt.format(Math.round(value || 0));
  const escapeHTML = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[character]);
  const defaultTasks = [
    { id: "task-01", title: "Run a 48-hour RSVP completion test on the registration form", owner: "Arjun", due: "2026-12-12", priority: "High", done: false, note: "Funnel repair" },
    { id: "task-02", title: "Create unique referral codes for club and friend cohorts", owner: "Dev", due: "2026-12-16", priority: "High", done: false, note: "Buddy referrals" },
    { id: "task-03", title: "Recruit two student captains at each pilot campus", owner: "Meera", due: "2026-12-19", priority: "Medium", done: false, note: "Campus captains" },
    { id: "task-04", title: "Reconcile event-level check-ins against the attendee roster", owner: "Nisha", due: "2026-12-22", priority: "Medium", done: true, note: "Measurement hygiene" },
  ];
  const bets = [
    {
      rank: 1, title: "Repair the last mile before buying more reach",
      description: "Test a shorter RSVP flow, calendar hold and one-click event-day reminder.",
      visitors: 300, budget: 35000, owner: "Arjun · 2 weeks",
      leading: "Start→registration & registration→check-in",
      gate: "Scale if completion lifts ≥8 pp and show-up lifts ≥5 pp in a holdout.",
      priority: true,
    },
    {
      rank: 2, title: "Bring-a-friend, with a real control group",
      description: "Give registrants one shareable guest pass; compare invited cohorts with non-invited peers.",
      visitors: 400, budget: 80000, owner: "Dev · 3 weeks",
      leading: "Incremental verified guest / inviter",
      gate: "Scale if ≥0.35 incremental guests per inviter; pause if referral fraud exceeds 3%.",
    },
    {
      rank: 3, title: "Campus captains, not campus posters",
      description: "Pay a small cohort of student connectors to host weekly, trackable group sign-ups.",
      visitors: 500, budget: 125000, owner: "Meera · 4 weeks",
      leading: "Qualified registrations / captain",
      gate: "Scale if ≥25 qualified RSVPs per captain in 14 days; retrain below 12.",
    },
    {
      rank: 4, title: "Club cohorts with a reason to come together",
      description: "Give club leads a ready-made group plan, schedule and check-in lane.",
      visitors: 400, budget: 95000, owner: "Meera · 3 weeks",
      leading: "Verified RSVPs per activated club",
      gate: "Scale if ≥40 RSVPs across the first 5 clubs; stop after 2 low-response pilots.",
    },
    {
      rank: 5, title: "Paid/creator: a capped learning budget",
      description: "Retest only high-intent creative; stop broad awareness until the unit cost improves.",
      visitors: 350, budget: 145000, owner: "Nisha · 2 weeks",
      leading: "Verified visitors / paid ₹; not views",
      gate: "Scale only if visitor CAC ≤₹180 after 100 registrations; otherwise stop.",
    },
  ];

  let source;
  let state;
  let toastTimer;
  let pendingTask = null;
  let lastTopic = "";
  let chatTurn = 0;

  function initialState(dataset) {
    return {
      campaigns: dataset.campaigns.map((campaign) => ({ ...campaign })),
      plan: {
        registrationGoal: dataset.targets.registrations,
        visitorGoal: dataset.targets.visitors,
        budgetGoal: dataset.targets.budget,
        showRateGoal: 0.8,
        actualVisitors: dataset.metrics.verifiedVisitors,
      },
      tasks: defaultTasks.map((task) => ({ ...task })),
    };
  }

  function loadState(dataset) {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return initialState(dataset);
      const parsed = JSON.parse(saved);
      if (!Array.isArray(parsed.campaigns) || !parsed.plan || !Array.isArray(parsed.tasks)) {
        throw new Error("Saved growth workspace has an invalid shape.");
      }
      return parsed;
    } catch (error) {
      console.error("Could not load saved growth workspace.", error);
      return initialState(dataset);
    }
  }

  function persist(message = "Changes saved to this browser.") {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      if (message) notify(message);
    } catch (error) {
      console.error("Could not save the growth workspace.", error);
      notify("Save failed. Check this browser’s storage settings.");
    }
  }

  function notify(message) {
    const toast = $("#toast");
    toast.textContent = message;
    toast.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("show"), 2600);
  }

  function derived() {
    const registrations = state.campaigns.reduce((sum, item) => sum + Math.max(0, Number(item.registrations) || 0), 0);
    const spend = state.campaigns.reduce((sum, item) => sum + Math.max(0, Number(item.spend) || 0), 0);
    const visitors = Math.max(0, Number(state.plan.actualVisitors) || 0);
    const sessions = source.metrics.sessions;
    const starts = source.metrics.starts;
    return {
      registrations,
      spend,
      visitors,
      showRate: registrations ? visitors / registrations : 0,
      visitorCost: visitors ? spend / visitors : 0,
      sessionStartRate: sessions ? starts / sessions : 0,
      startRegistrationRate: starts ? registrations / starts : 0,
      campaignBudget: state.campaigns.reduce((sum, item) => sum + Math.max(0, Number(item.budgetGoal) || 0), 0),
      campaignRegistrationGoal: state.campaigns.reduce((sum, item) => sum + Math.max(0, Number(item.registrationGoal) || 0), 0),
    };
  }

  function setPage(name) {
    const titles = {
      overview: ["The growth desk", "CAMPUSFEST / ATTENDEE GROWTH"],
      campaigns: ["Campaign ledger", "MEASURE / DIAGNOSE / REALLOCATE"],
      bets: ["The next-cycle thesis", "PRIORITIZE / TEST / SCALE"],
      tasks: ["Team & next actions", "OWNERSHIP / DEADLINES / FOLLOW-THROUGH"],
      copilot: ["Growth analyst", "ASK THE DATA / ACT WITH EVIDENCE"],
    };
    if (!titles[name]) return;
    $$(".page-section").forEach((section) => section.classList.toggle("active", section.id === `page-${name}`));
    $$(".nav-link").forEach((button) => button.classList.toggle("active", button.dataset.page === name));
    $("#page-title").textContent = titles[name][0];
    $("#page-kicker").textContent = titles[name][1];
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (name === "copilot" && !chatTurn) seedChat();
  }

  function renderSparkline(node, values, stroke) {
    if (!values.length) return;
    const max = Math.max(...values, 1);
    const points = values.map((value, index) => {
      const x = values.length === 1 ? 0 : (index / (values.length - 1)) * 100;
      const y = 13 - (value / max) * 11;
      return `${x},${y}`;
    }).join(" ");
    node.innerHTML = `<svg viewBox="0 0 100 15" preserveAspectRatio="none" aria-hidden="true"><polyline points="${points}" fill="none" stroke="${stroke}" stroke-width="1.8" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }

  function renderTrend() {
    const node = $("#trend-chart");
    const points = source.weekly;
    if (!points.length) {
      node.textContent = "No weekly source records.";
      return;
    }
    const width = 700;
    const height = 136;
    const pad = { top: 10, right: 12, bottom: 20, left: 12 };
    const chartWidth = width - pad.left - pad.right;
    const chartHeight = height - pad.top - pad.bottom;
    const sessionMax = Math.max(...points.map((point) => point.sessions), 1);
    const spendMax = Math.max(...points.map((point) => point.spend), 1);
    const step = chartWidth / points.length;
    const barWidth = Math.max(4, Math.min(20, step * 0.42));
    const svg = [`<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Weekly source sessions, registration starts and spend">`];
    [0, 0.5, 1].forEach((fraction) => {
      const y = pad.top + chartHeight * fraction;
      svg.push(`<line x1="${pad.left}" y1="${y}" x2="${width - pad.right}" y2="${y}" stroke="#edf0e9" stroke-width="1"/>`);
    });
    const spendCoords = [];
    points.forEach((point, index) => {
      const center = pad.left + step * index + step / 2;
      const sessionHeight = (point.sessions / sessionMax) * chartHeight;
      const startHeight = (point.starts / sessionMax) * chartHeight;
      const spendY = pad.top + chartHeight - (point.spend / spendMax) * chartHeight;
      svg.push(`<rect x="${center - barWidth}" y="${pad.top + chartHeight - sessionHeight}" width="${barWidth - 1}" height="${sessionHeight}" rx="2" fill="#8fae8a" opacity=".8"><title>${escapeHTML(point.week)}: ${count(point.sessions)} sessions</title></rect>`);
      svg.push(`<rect x="${center + 1}" y="${pad.top + chartHeight - startHeight}" width="${barWidth - 1}" height="${startHeight}" rx="2" fill="#df927b" opacity=".85"><title>${escapeHTML(point.week)}: ${count(point.starts)} starts</title></rect>`);
      spendCoords.push(`${center},${spendY}`);
      if (index === 0 || index === points.length - 1 || index % Math.ceil(points.length / 5) === 0) {
        const label = point.week.slice(5);
        svg.push(`<text x="${center}" y="${height - 3}" fill="#9aa198" font-size="8" text-anchor="middle" font-family="DM Mono, monospace">${label}</text>`);
      }
    });
    svg.push(`<polyline points="${spendCoords.join(" ")}" fill="none" stroke="#d2ad54" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`);
    svg.push("</svg>");
    node.innerHTML = svg.join("");
  }

  function renderFunnel() {
    const metrics = source.metrics;
    const visitors = derived().visitors;
    const max = Math.max(metrics.impressions, 1);
    const items = [
      ["Impressions", metrics.impressions, null],
      ["Clicks", metrics.clicks, metrics.clicks / metrics.impressions],
      ["Landing sessions", metrics.sessions, metrics.sessions / metrics.clicks],
      ["Registration starts", metrics.starts, metrics.starts / metrics.sessions],
      ["Registrations", derived().registrations, derived().registrations / metrics.starts],
      ["Verified visitors", visitors, derived().showRate],
    ];
    $("#funnel-list").innerHTML = items.map(([label, value, conversion]) => `
      <div class="funnel-row">
        <span>${label}</span>
        <span class="funnel-track"><span style="width:${Math.max(1, (value / max) * 100)}%"></span></span>
        <strong>${count(value)}</strong>
        <span class="funnel-conversion">${conversion === null ? "—" : percent(conversion)}</span>
      </div>`).join("");
    const completion = derived().startRegistrationRate;
    $("#funnel-insight-title").textContent = `Only ${percent(completion)} of starts become registrations.`;
    $("#funnel-insight-copy").textContent = `That is the largest measurable drop (about ${count(Math.max(0, metrics.starts - derived().registrations))} starts). Then ${percent(derived().showRate)} of registrants show up; the planning bar is 80%.`;
  }

  function renderPulse() {
    const ranked = [...state.campaigns].filter((item) => Number(item.attributedVisitors) > 0 && Number(item.spend) >= 0);
    ranked.sort((left, right) => (left.spend / left.attributedVisitors) - (right.spend / right.attributedVisitors));
    $("#campaign-pulse").innerHTML = ranked.slice(0, 4).map((campaign, index) => {
      const cost = Number(campaign.spend) / Number(campaign.attributedVisitors);
      return `<article class="pulse-card">
        <div class="pulse-card-top"><span class="campaign-channel">${escapeHTML(campaign.channel)}</span><span class="pulse-rank">${String(index + 1).padStart(2, "0")}</span></div>
        <h3 title="${escapeHTML(campaign.name)}">${escapeHTML(campaign.name)}</h3>
        <p>${escapeHTML(campaign.owner)} · source attribution</p>
        <div class="pulse-metrics"><strong>${amount(cost)}</strong><span>per attributed visitor</span></div>
        <div class="pulse-cost"><b>${count(campaign.attributedVisitors)}</b> visitors · ${count(campaign.registrations)} registrations</div>
      </article>`;
    }).join("");
  }

  function renderOverview() {
    const stats = derived();
    $("#hero-show-rate").textContent = percent(stats.showRate);
    $("#kpi-visitors").textContent = count(stats.visitors);
    $("#kpi-registrations").textContent = count(stats.registrations);
    $("#kpi-show-rate").textContent = percent(stats.showRate);
    $("#kpi-cost").textContent = amount(stats.visitorCost);
    $("#kpi-visitors-progress").textContent = `${percent(stats.visitors / Math.max(1, state.plan.visitorGoal))} reached`;
    $("#kpi-registration-progress").textContent = `${percent(stats.registrations / Math.max(1, state.plan.registrationGoal))} reached`;
    $("#visitor-progress-bar").style.width = `${Math.min(100, stats.visitors / Math.max(1, state.plan.visitorGoal) * 100)}%`;
    $("#registration-progress-bar").style.width = `${Math.min(100, stats.registrations / Math.max(1, state.plan.registrationGoal) * 100)}%`;
    $("#kpi-show-comparison").textContent = `${Math.round(state.plan.showRateGoal * 100)}% planning bar`;
    $("#kpi-spend-total").textContent = `${amount(stats.spend)} / ${amount(state.plan.budgetGoal)}`;
    $("#session-start-rate").textContent = percent(stats.sessionStartRate);
    renderSparkline($("#show-sparkline"), source.weekly.map((point) => point.starts), "#d69d42");
    renderSparkline($("#spend-sparkline"), source.weekly.map((point) => point.spend), "#7e9cad");
    renderTrend();
    renderFunnel();
    renderPulse();
    renderCampaignSummary();
    renderCampaignTable();
    renderTasks();
    $("#analyst-source-count").textContent = count(
      source.metrics.deduplicatedActivityRows + source.metrics.deduplicatedRegistrationRows + source.metrics.deduplicatedCheckinRows,
    );
    $("#source-visitor-count").textContent = count(source.metrics.verifiedVisitors);
    $("#source-activity-count").textContent = count(source.metrics.deduplicatedActivityRows);
    $("#nav-task-count").textContent = state.tasks.filter((task) => !task.done).length;
  }

  function renderCampaignSummary() {
    const stats = derived();
    const best = [...state.campaigns]
      .filter((campaign) => Number(campaign.attributedVisitors) > 0)
      .sort((a, b) => (Number(a.spend) / Number(a.attributedVisitors)) - (Number(b.spend) / Number(b.attributedVisitors)))[0];
    const cells = [
      ["REGISTRATIONS", `${count(stats.registrations)} / ${count(state.plan.registrationGoal)}`],
      ["EVENT VISITORS", `${count(stats.visitors)} / ${count(state.plan.visitorGoal)}`],
      ["RECORDED SPEND", `${amount(stats.spend)} / ${amount(state.plan.budgetGoal)}`],
      ["LOWEST ATTR. CAC", best ? `${amount(Number(best.spend) / Number(best.attributedVisitors))} · ${best.name}` : "No attributed visitors"],
    ];
    $("#campaign-summary-strip").innerHTML = cells.map(([label, value]) => `<div class="summary-cell"><span>${escapeHTML(label)}</span><strong>${escapeHTML(value)}</strong></div>`).join("");
  }

  function renderCampaignTable() {
    $("#campaign-table-body").innerHTML = state.campaigns.map((campaign, index) => {
      const visitors = Number(campaign.attributedVisitors) || 0;
      const registrations = Number(campaign.registrations) || 0;
      const cost = visitors ? Number(campaign.spend) / visitors : null;
      const showRate = registrations ? visitors / registrations : 0;
      const initials = campaign.name.split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase();
      return `<tr data-campaign-id="${escapeHTML(campaign.id)}">
        <td><div class="campaign-name"><span class="table-campaign-icon">${escapeHTML(initials.slice(0, 2))}</span><span><strong>${escapeHTML(campaign.name)}</strong><small>${escapeHTML(campaign.audience || campaign.channel)}</small></span></div></td>
        <td class="campaign-owner">${escapeHTML(campaign.owner || "Unassigned")}</td>
        <td><input aria-label="${escapeHTML(campaign.name)} actual registrations" type="number" min="0" data-campaign-field="registrations" value="${Math.max(0, registrations)}"> / <input aria-label="${escapeHTML(campaign.name)} registration goal" type="number" min="0" data-campaign-field="registrationGoal" value="${Math.max(0, Number(campaign.registrationGoal) || 0)}"></td>
        <td><input aria-label="${escapeHTML(campaign.name)} attributed visitors" type="number" min="0" data-campaign-field="attributedVisitors" value="${Math.max(0, visitors)}"></td>
        <td><input aria-label="${escapeHTML(campaign.name)} actual spend in INR" type="number" min="0" data-campaign-field="spend" value="${Math.max(0, Number(campaign.spend) || 0)}"> / <input aria-label="${escapeHTML(campaign.name)} budget cap in INR" type="number" min="0" data-campaign-field="budgetGoal" value="${Math.max(0, Number(campaign.budgetGoal) || 0)}"></td>
        <td class="cost-cell">${cost === null ? "—" : amount(cost)}</td>
        <td class="rate-cell">${percent(showRate)}</td>
      </tr>`;
    }).join("");
  }

  function renderBets() {
    $("#bets-list").innerHTML = bets.map((bet) => `
      <article class="bet-card">
        <span class="bet-rank ${bet.priority ? "priority" : ""}">${bet.rank}</span>
        <div><div class="bet-title">${escapeHTML(bet.title)}</div><div class="bet-description">${escapeHTML(bet.description)}</div></div>
        <div class="bet-impact"><span>MODELLED INCREMENTAL VISITORS</span><strong>+${count(bet.visitors)}</strong><small>${amount(bet.budget)} allocated · ${escapeHTML(bet.owner)}</small></div>
        <div class="bet-metrics"><div><span>EARLY SIGNAL</span><strong>${escapeHTML(bet.leading)}</strong></div><div><span>PRIORITY RULE</span><strong>Impact / confidence / effort</strong></div></div>
        <div class="bet-gate"><span>SCALE / STOP GATE</span><strong>${escapeHTML(bet.gate)}</strong></div>
      </article>`).join("");
  }

  function renderTasks() {
    const total = state.tasks.length;
    const completed = state.tasks.filter((task) => task.done).length;
    const open = total - completed;
    const high = state.tasks.filter((task) => !task.done && task.priority === "High").length;
    $("#task-overview").innerHTML = [
      ["OPEN ACTIONS", open],
      ["COMPLETED", completed],
      ["HIGH PRIORITY", high],
    ].map(([label, value]) => `<div class="task-stat"><span>${label}</span><strong>${count(value)}</strong></div>`).join("");
    $("#nav-task-count").textContent = open;
    $("#task-board").innerHTML = state.tasks.length ? state.tasks.map((task) => `
      <article class="task-card ${task.done ? "completed" : ""}">
        <button class="task-check ${task.done ? "done" : ""}" data-task-toggle="${escapeHTML(task.id)}" aria-label="${task.done ? "Reopen" : "Complete"} ${escapeHTML(task.title)}">${task.done ? "✓" : ""}</button>
        <div><div class="task-card-title">${escapeHTML(task.title)}</div><small>${escapeHTML(task.note || "Team action")}</small></div>
        <div class="task-owner">${escapeHTML(task.owner)}<span class="task-meta-label">OWNER</span></div>
        <div class="task-date">${escapeHTML(task.due || "Unscheduled")}<span class="task-meta-label">DUE</span></div>
        <span class="priority-pill ${(task.priority || "Medium").toLowerCase()}">${escapeHTML((task.priority || "Medium").toUpperCase())}</span>
        <button class="delete-task" data-task-delete="${escapeHTML(task.id)}" aria-label="Delete ${escapeHTML(task.title)}">×</button>
      </article>`).join("") : `<article class="surface explainer-card"><h3>No actions yet.</h3><p>Add an owner and date to turn an insight into work.</p></article>`;
  }

  function renderPlanInputs() {
    $$("[data-plan]").forEach((input) => {
      input.value = state.plan[input.dataset.plan] ?? 0;
    });
  }

  function addTask(task) {
    state.tasks.unshift({
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: task.title,
      owner: task.owner || "Growth team",
      due: task.due || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      priority: task.priority || "Medium",
      done: false,
      note: task.note || "Created from the growth analyst",
    });
    persist("Action added to the team board.");
    renderOverview();
    setPage("tasks");
  }

  function showSourceDialog() {
    $("#source-dialog").showModal();
  }

  function addMessage(text, role, evidence = "", actions = []) {
    const node = document.createElement("div");
    node.className = `message ${role}`;
    node.textContent = text;
    if (evidence) {
      const detail = document.createElement("span");
      detail.className = "evidence";
      detail.textContent = `Evidence: ${evidence}`;
      node.append(detail);
    }
    if (actions.length) {
      const row = document.createElement("div");
      row.className = "message-actions";
      actions.forEach((action) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = action.label;
        button.addEventListener("click", action.onClick);
        row.append(button);
      });
      node.append(row);
    }
    $("#chat-messages").append(node);
    $("#chat-messages").scrollTop = $("#chat-messages").scrollHeight;
    chatTurn += 1;
    return node;
  }

  function seedChat() {
    addMessage(
      "I’m looking at the live workspace—not a generic event playbook. Try a question about the funnel, campaigns, budget, or tasks. I’ll separate what the data shows from what we still need to test.",
      "assistant",
      `${count(source.metrics.deduplicatedActivityRows)} activity rows, ${count(source.metrics.deduplicatedRegistrationRows)} registrations and ${count(source.metrics.deduplicatedCheckinRows)} check-in events after ID deduplication.`,
    );
  }

  function campaignMatches(query) {
    const normalized = query.toLowerCase();
    return state.campaigns.filter((campaign) => normalized.includes(campaign.name.toLowerCase()));
  }

  function campaignEvidence(campaign) {
    const visitors = Number(campaign.attributedVisitors) || 0;
    const regs = Number(campaign.registrations) || 0;
    const spend = Number(campaign.spend) || 0;
    return `${count(regs)} registrations; ${count(visitors)} campaign-attributed verified visitors; ${amount(spend)} recorded spend; ${visitors ? `${amount(spend / visitors)} attributed visitor CAC` : "CAC unavailable because there are no attributed visitors"}.`;
  }

  function bestCampaigns() {
    return state.campaigns
      .filter((campaign) => Number(campaign.attributedVisitors) > 0 && Number(campaign.spend) >= 0)
      .map((campaign) => ({ ...campaign, cac: Number(campaign.spend) / Number(campaign.attributedVisitors) }))
      .sort((a, b) => a.cac - b.cac);
  }

  function taskFromQuery(query) {
    const lower = query.toLowerCase();
    const patterns = [
      /(?:create|add|make)\s+(?:a\s+)?(?:follow[- ]?up\s+)?(?:task|action)(?:\s+to|\s+for)?\s+(.+)/i,
      /(?:please\s+)?(?:track|assign)\s+(.+?)\s+as\s+(?:a\s+)?task/i,
    ];
    for (const pattern of patterns) {
      const match = query.match(pattern);
      if (match?.[1]) {
        return match[1].replace(/[.!?]+$/, "").trim();
      }
    }
    if (/\b(create|add|make)\b/.test(lower) && /\b(task|action)\b/.test(lower)) {
      return "Review the campaign data and agree the next growth action";
    }
    return null;
  }

  function parseMoney(text) {
    const match = text.match(/(?:₹|rs\.?\s*)?([\d,]+(?:\.\d+)?)\s*(k|l|lakh)?/i);
    if (!match) return null;
    let value = Number(match[1].replaceAll(",", ""));
    if (/^k$/i.test(match[2] || "")) value *= 1000;
    if (/^(l|lakh)$/i.test(match[2] || "")) value *= 100000;
    return value;
  }

  function answerQuery(rawQuery) {
    const query = rawQuery.trim();
    const lower = query.toLowerCase();
    const stats = derived();
    if (!query) return { text: "Ask a question about this workspace’s campaigns, funnel, spend, targets or tasks." };

    const taskTitle = taskFromQuery(query);
    if (taskTitle) {
      pendingTask = { title: taskTitle.slice(0, 120), owner: "Growth team", priority: "Medium" };
      return {
        text: `I can add “${pendingTask.title}” to the team board. I’ll set it due in 7 days and assign it to the Growth team. Nothing changes until you confirm.`,
        actions: [
          { label: "Confirm & add task", onClick: () => { const task = pendingTask; pendingTask = null; if (task) addTask(task); } },
          { label: "Cancel", onClick: () => { pendingTask = null; addMessage("No task was created.", "assistant"); } },
        ],
      };
    }

    if (pendingTask && /^(yes|confirm|add it|go ahead|do it)[.! ]*$/i.test(query)) {
      const task = pendingTask;
      pendingTask = null;
      addTask(task);
      return { text: "Done. The action is on the board with an owner and due date." };
    }

    if (/\b(what can.t|cannot|can't|missing|unknown|limitations|data not|doesn.t know)\b/.test(lower)) {
      lastTopic = "limitations";
      return {
        text: "This workbook cannot establish whether a campaign caused incremental attendance, who the attendees are demographically, the addressable student market in Bengaluru, ticket/revenue impact, or the real next-event capacity. Reach is not deduplicated. I can compare observed attribution and historical rates, but any forecast is an assumption—not a measured effect.",
        evidence: "The source contains campaign touch, registration and verified check-in records; it has no randomized holdout, demographic table, revenue, or venue-capacity field.",
      };
    }

    if (/\b(create|add|make|task|action|owner|deadline)\b/.test(lower) && /\b(task|action|owner|deadline)\b/.test(lower)) {
      lastTopic = "tasks";
      const open = state.tasks.filter((task) => !task.done);
      return {
        text: `${open.length} open action${open.length === 1 ? "" : "s"} on the board. Ask me to “create a task to …” and I’ll show you a confirmation before saving it.`,
        evidence: `${count(state.tasks.length)} total tasks; ${count(state.tasks.filter((task) => task.done).length)} completed.`,
      };
    }

    if (/\b(why|explain more|tell me more|what about that|and then)\b/.test(lower) && lastTopic === "bottleneck") {
      return {
        text: `The workbook has ${count(source.metrics.starts)} registration starts but ${count(stats.registrations)} registrations, so about ${count(Math.max(0, source.metrics.starts - stats.registrations))} starts did not become a recorded registration. Separately, ${count(stats.registrations - stats.visitors)} registrants did not become a verified event visitor. The source does not identify why people dropped out; the short-form RSVP and reminder tests are hypotheses to test, not proven causes.`,
        evidence: `Start→registration is ${percent(stats.startRegistrationRate)}; registration→verified visitor is ${percent(stats.showRate)}. Event-wide visitors are de-duplicated people.`,
      };
    }

    if (/\b(bottleneck|leak|drop.?off|biggest problem|weakest step)\b/.test(lower)) {
      lastTopic = "bottleneck";
      const lost = Math.max(0, source.metrics.starts - stats.registrations);
      return {
        text: `The largest countable leak is registration start → completed registration: ${count(lost)} starts did not become a registration (${percent(1 - stats.startRegistrationRate)} drop-off). Then ${count(Math.max(0, stats.registrations - stats.visitors))} registrants did not become a verified visitor. I’d first test a shorter RSVP path, then a reminder holdout; the workbook cannot prove either intervention will work.`,
        evidence: `${count(source.metrics.sessions)} sessions → ${count(source.metrics.starts)} starts (${percent(stats.sessionStartRate)}) → ${count(stats.registrations)} registrations (${percent(stats.startRegistrationRate)}) → ${count(stats.visitors)} verified people (${percent(stats.showRate)} show-up).`,
      };
    }

    if (/\b(scenario|what if|increase|add|extra|additional)\b/.test(lower) &&
      (/\b(budget|spend|₹|rs\.?)\b/.test(lower) || /\b(increase|add)\b/.test(lower))) {
      const money = parseMoney(query);
      const named = campaignMatches(query)[0];
      if (money === null) {
        return { text: "I can model a spend scenario if you include an amount (for example, “What if I add ₹20k to Paid Social?”). It will assume the campaign’s observed visitor CAC holds steady; that is not causal evidence." };
      }
      if (!named) {
        return { text: `At the current blended recorded cost of ${amount(stats.visitorCost)} per verified visitor, ${amount(money)} would imply about ${count(money / Math.max(stats.visitorCost, 1))} visitors if unit cost stayed flat. That is a simple sensitivity, not a forecast: the workbook does not establish incremental lift or capacity.` };
      }
      const visitors = Number(named.attributedVisitors) || 0;
      if (!visitors) return { text: `There are no attributed visitors for ${named.name}, so its observed visitor CAC cannot support a spend projection. I would run a small test before allocating more.` };
      const cac = Number(named.spend) / visitors;
      return { text: `If ${named.name} kept its observed ${amount(cac)} per attributed visitor, another ${amount(money)} would imply about ${count(money / Math.max(cac, 1))} visitors. This is a linear scenario only: it assumes no saturation and does not prove incremental lift. Use a holdout before scaling.` , evidence: campaignEvidence(named) };
    }

    const matchedCampaigns = campaignMatches(query);
    if (/\b(cost per registration|registration cac|cost per rsvp|cost per signup)\b/.test(lower)) {
      if (matchedCampaigns.length === 1) {
        const campaign = matchedCampaigns[0];
        const registrations = Number(campaign.registrations) || 0;
        return {
          text: registrations
            ? `${campaign.name} recorded ${amount(Number(campaign.spend) / registrations)} per registration (${amount(campaign.spend)} ÷ ${count(registrations)}). This is an observed attributed cost, not incremental CAC.`
            : `${campaign.name} has no registrations, so cost per registration cannot be calculated.`,
          evidence: campaignEvidence(campaign),
        };
      }
      return {
        text: stats.registrations
          ? `Blended campaign spend per registration is ${amount(stats.spend / stats.registrations)} (${amount(stats.spend)} ÷ ${count(stats.registrations)}). It is historical/attributed cost, not a causal acquisition cost.`
          : "There are no registrations to calculate a cost per registration.",
        evidence: "Totals update from the editable campaign ledger.",
      };
    }

    if (matchedCampaigns.length >= 2 && /\b(compare|versus|vs\.?|which|better|difference)\b/.test(lower)) {
      lastTopic = "campaign-comparison";
      const [left, right] = matchedCampaigns.slice(0, 2);
      const leftCAC = Number(left.attributedVisitors) ? Number(left.spend) / Number(left.attributedVisitors) : Infinity;
      const rightCAC = Number(right.attributedVisitors) ? Number(right.spend) / Number(right.attributedVisitors) : Infinity;
      const moreEfficient = leftCAC <= rightCAC ? left : right;
      return {
        text: `${left.name}: ${campaignEvidence(left)} ${right.name}: ${campaignEvidence(right)} ${Number.isFinite(leftCAC) && Number.isFinite(rightCAC) ? `${moreEfficient.name} has the lower observed attributed CAC. I’d validate the difference with a cohort holdout before reallocating.` : "There is not enough visitor attribution to compare cost efficiency."}`,
        evidence: "Campaign-attributed visitors are not necessarily incremental and may overlap.",
      };
    }

    if (matchedCampaigns.length === 1 && /\b(campaign|performance|spend|registrations|attendees|visitors|cac|compare|how is|tell me)\b/.test(lower)) {
      const campaign = matchedCampaigns[0];
      lastTopic = campaign.name;
      return { text: `${campaign.name} — ${campaign.objective} ${campaignEvidence(campaign)} Its campaign-attributed show-up rate is ${percent(Number(campaign.registrations) ? Number(campaign.attributedVisitors) / Number(campaign.registrations) : 0)}. Treat attribution as directional, not causal.`, evidence: `Owner: ${campaign.owner}; audience: ${campaign.audience}.` };
    }

    if (/\b(which|most|highest|best|top|scale|scaling|performing|efficient|winner)\b/.test(lower) &&
      /\b(campaign|channel|scale|performing|efficient|winner|registrations|attendees|visitors)\b/.test(lower)) {
      lastTopic = "scale";
      const ranked = bestCampaigns();
      if (!ranked.length) return { text: "No campaign currently has attributed verified visitors, so there is no observed visitor CAC to rank. Add a verified check-in count before making a scale decision." };
      if (/\b(most|highest)\b/.test(lower) && /\b(registrations)\b/.test(lower)) {
        const byRegistrations = [...state.campaigns].sort((a, b) => Number(b.registrations) - Number(a.registrations));
        const leader = byRegistrations[0];
        return {
          text: `${leader.name} has the most registrations: ${count(leader.registrations)}. Registration volume is not the same as verified attendance or incremental lift.`,
          evidence: campaignEvidence(leader),
        };
      }
      if (/\b(most|highest)\b/.test(lower) && /\b(attendees|visitors|attendance)\b/.test(lower)) {
        const byVisitors = [...state.campaigns].sort((a, b) => Number(b.attributedVisitors) - Number(a.attributedVisitors));
        const leader = byVisitors[0];
        return {
          text: `${leader.name} has the most campaign-attributed visitors: ${count(leader.attributedVisitors)}. That does not make it the event-wide attendance leader because campaign attributions can overlap.`,
          evidence: campaignEvidence(leader),
        };
      }
      const [best, second] = ranked;
      return {
        text: `${best.name} is the lowest observed attributed visitor CAC at ${amount(best.cac)} (${count(best.attributedVisitors)} attributed visitors). ${second ? `${second.name} is next at ${amount(second.cac)}.` : ""} I’d protect a small scale test for the lowest-cost, high-intent channels—especially College Partnerships and Student Referrals—and hold out a comparable cohort. Don’t automatically shift all budget: the source has no causal lift or saturation data.`,
        evidence: `${best.name}: ${campaignEvidence(best)} ${second ? `${second.name}: ${campaignEvidence(second)}` : ""}`,
      };
    }

    if (/\b(worst|stop|underperform|expensive|cut)\b/.test(lower) && /\b(campaign|channel|spend|performing|stop|cut)\b/.test(lower)) {
      const ranked = bestCampaigns();
      const worst = ranked.at(-1);
      if (!worst) return { text: "There isn’t enough attributed attendance to identify a high-cost campaign." };
      lastTopic = "underperformer";
      return {
        text: `${worst.name} has the highest observed attributed visitor CAC at ${amount(worst.cac)} (${count(worst.attributedVisitors)} visitors from ${amount(worst.spend)} spend). I would cap broad spend and test higher-intent creative before stopping it outright; this historical comparison is not a causal test.`,
        evidence: campaignEvidence(worst),
      };
    }

    if (/\b(budget|left|remaining|cap|how much.*spend)\b/.test(lower)) {
      const remaining = Number(state.plan.budgetGoal) - stats.spend;
      lastTopic = "budget";
      return {
        text: `${amount(stats.spend)} recorded against a ${amount(state.plan.budgetGoal)} event budget leaves ${amount(remaining)} ${remaining < 0 ? "over" : "unspent"}. That is ${percent(stats.spend / Math.max(1, state.plan.budgetGoal))} utilization. The next-cycle stretch model is ₹5.2L, with the final ₹1L gated on performance; that planning model is separate from this historical budget.`,
        evidence: `${state.campaigns.length} campaign records currently in the ledger; actual spend sums the editable campaign values.`,
      };
    }

    if (/\b(registration|registrations|rsvp|registered)\b/.test(lower) && /\b(target|goal|how many|progress|vs|versus|short|gap|left)\b/.test(lower)) {
      const gap = Number(state.plan.registrationGoal) - stats.registrations;
      lastTopic = "registration-goal";
      return { text: `${count(stats.registrations)} registrations against a ${count(state.plan.registrationGoal)} goal (${percent(stats.registrations / Math.max(1, state.plan.registrationGoal))}). The gap is ${count(gap)} ${gap < 0 ? "above goal" : "registrations"}.`, evidence: "Registration actuals are the sum of editable campaign records; the source event goal is 3,200." };
    }

    if (/\b(registration|registrations|rsvp|registered)\b/.test(lower)) {
      lastTopic = "registrations";
      return {
        text: `${count(stats.registrations)} registrations against a ${count(state.plan.registrationGoal)} goal (${percent(stats.registrations / Math.max(1, state.plan.registrationGoal))}).`,
        evidence: "Registration actuals are the sum of unique registration records by campaign; historical source total is 2,840.",
      };
    }

    if (/\b(attendee|attendees|attendance|visitor|visitors|show.?up|show rate|check.?in)\b/.test(lower)) {
      const gap = Number(state.plan.visitorGoal) - stats.visitors;
      lastTopic = "attendance";
      return {
        text: `${count(stats.visitors)} distinct verified external visitors against a ${count(state.plan.visitorGoal)} attendance goal (${percent(stats.visitors / Math.max(1, state.plan.visitorGoal))}). The current show-up rate is ${percent(stats.showRate)} versus the 80% planning benchmark. ${gap > 0 ? `${count(gap)} more visitors would reach the source goal.` : "The source goal has been met."}`,
        evidence: `${count(source.metrics.eligibleVerifiedCheckins)} qualifying check-in records deduplicated to ${count(source.metrics.verifiedVisitors)} event-wide unique people. This count excludes non-external, unverified, denied and out-of-event records.`,
      };
    }

    if (/\b(conversion|funnel|rate|click|session|start)\b/.test(lower)) {
      lastTopic = "funnel";
      return {
        text: `Observed campaign funnel: ${count(source.metrics.clicks)} clicks → ${count(source.metrics.sessions)} landing sessions (${percent(source.metrics.sessions / Math.max(1, source.metrics.clicks))}); ${count(source.metrics.starts)} starts (${percent(stats.sessionStartRate)} of sessions) → ${count(stats.registrations)} registrations (${percent(stats.startRegistrationRate)} of starts) → ${count(stats.visitors)} verified visitors (${percent(stats.showRate)} of registrations). Impressions and reach are not unique people.`,
        evidence: "Sessions/starts use deduplicated daily source rows; registrations use unique registration IDs; visitors use unique external person IDs.",
      };
    }

    if (/\b(summar|how are we|status|performance|doing|overview)\b/.test(lower)) {
      lastTopic = "summary";
      return {
        text: `The event reached ${count(stats.visitors)} verified visitors (${percent(stats.visitors / Math.max(1, state.plan.visitorGoal))} of goal) from ${count(stats.registrations)} registrations (${percent(stats.registrations / Math.max(1, state.plan.registrationGoal))} of goal), on ${amount(stats.spend)} recorded spend. The ${percent(stats.showRate)} show-up rate is below the 80% planning bar. Next: test RSVP completion and attendance nudges, then validate the lower-CAC campus/referral mix with a holdout.`,
        evidence: `${count(source.metrics.starts)} registration starts; ${count(source.metrics.sessions)} landing sessions. Data is synthetic and historical.`,
      };
    }

    if (/\b(city|bengaluru|market size|audience size|demographic|capacity|venue|revenue|ticket sales|causal|incremental|incrementality|roi)\b/.test(lower)) {
      lastTopic = "unsupported";
      return {
        text: "That question is not supported by this workbook. It contains synthetic campaign, registration and check-in records, but no city-level market sizing, demographic fields, venue capacity, revenue, or randomized holdout. I won’t invent a confident answer. Use the README’s clearly labeled planning assumptions, and validate incrementality with a test.",
        evidence: "The dataset field guide defines the available record types; no capacity, revenue, or demographic source field is present.",
      };
    }

    return {
      text: "I can’t answer that confidently from the current workspace. I can analyze event-wide attendance, registration funnel, budget vs. goal, campaign-attributed CAC, campaign comparisons and open tasks. The source cannot establish demographics, market size, capacity, revenue or causal lift.",
      evidence: "I only use the current local snapshot and edits in this browser; no external model or internet data is connected.",
    };
  }

  function askAnalyst(query) {
    if (!chatTurn) seedChat();
    addMessage(query, "user");
    const answer = answerQuery(query);
    addMessage(answer.text, "assistant", answer.evidence || "", answer.actions || []);
  }

  function bindEvents() {
    $$(".nav-link").forEach((button) => button.addEventListener("click", () => setPage(button.dataset.page)));
    $$("[data-go]").forEach((button) => button.addEventListener("click", () => setPage(button.dataset.go)));
    $("#edit-plan").addEventListener("click", () => {
      const panel = $("#edit-plan-panel");
      panel.hidden = !panel.hidden;
      if (!panel.hidden) renderPlanInputs();
    });
    $$("[data-plan]").forEach((input) => {
      input.addEventListener("change", () => {
        state.plan[input.dataset.plan] = Math.max(0, Number(input.value) || 0);
        persist();
        renderOverview();
        renderPlanInputs();
      });
    });
    $("#reset-data").addEventListener("click", () => {
      if (!window.confirm("Reset campaign edits, planning controls and tasks to the original source baseline?")) return;
      localStorage.removeItem(STORAGE_KEY);
      state = initialState(source);
      renderOverview();
      renderPlanInputs();
      $("#edit-plan-panel").hidden = true;
      notify("Workspace reset to the source baseline.");
    });
    $("#campaign-table-body").addEventListener("change", (event) => {
      const input = event.target.closest("[data-campaign-field]");
      if (!input) return;
      const campaignRow = input.closest("[data-campaign-id]");
      const campaign = state.campaigns.find((item) => item.id === campaignRow.dataset.campaignId);
      if (!campaign) return;
      const value = Math.max(0, Number(input.value) || 0);
      input.value = value;
      campaign[input.dataset.campaignField] = value;
      persist();
      renderOverview();
    });
    $("#add-campaign").addEventListener("click", () => $("#campaign-dialog").showModal());
    $("#close-campaign").addEventListener("click", () => $("#campaign-dialog").close());
    $("#cancel-campaign").addEventListener("click", () => $("#campaign-dialog").close());
    $("#campaign-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const name = String(form.get("name") || "").trim();
      if (!name) return;
      state.campaigns.push({
        id: `custom-${Date.now()}`,
        name,
        channel: String(form.get("channel") || "other"),
        audience: String(form.get("audience") || "Planning assumption"),
        objective: "New campaign added in this workspace.",
        owner: String(form.get("owner") || "Unassigned").trim(),
        impressions: 0, clicks: 0, reportedReach: 0, sessions: 0, starts: 0, spend: 0, registrations: 0, attributedVisitors: 0,
        registrationGoal: Math.max(0, Number(form.get("registrationGoal")) || 0),
        budgetGoal: Math.max(0, Number(form.get("budgetGoal")) || 0),
      });
      persist("Campaign added to the ledger.");
      renderOverview();
      event.currentTarget.reset();
      $("#campaign-dialog").close();
    });

    $("#open-task-form").addEventListener("click", () => {
      $("#task-form-wrap").hidden = false;
      $("#task-form [name=title]").focus();
    });
    $("#cancel-task-form").addEventListener("click", () => { $("#task-form-wrap").hidden = true; });
    $("#task-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      state.tasks.unshift({
        id: `task-${Date.now()}`,
        title: String(form.get("title")).trim(),
        owner: String(form.get("owner")).trim(),
        due: String(form.get("due")),
        priority: String(form.get("priority")),
        done: false,
        note: "Added from the team board",
      });
      persist("Action added to the team board.");
      event.currentTarget.reset();
      $("#task-form-wrap").hidden = true;
      renderOverview();
    });
    $("#task-board").addEventListener("click", (event) => {
      const toggle = event.target.closest("[data-task-toggle]");
      const remove = event.target.closest("[data-task-delete]");
      if (toggle) {
        const task = state.tasks.find((item) => item.id === toggle.dataset.taskToggle);
        if (task) task.done = !task.done;
        persist(task?.done ? "Action marked complete." : "Action reopened.");
      } else if (remove) {
        state.tasks = state.tasks.filter((item) => item.id !== remove.dataset.taskDelete);
        persist("Action removed.");
      } else return;
      renderOverview();
    });

    $("#chat-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const input = $("#chat-input");
      const query = input.value.trim();
      if (!query) return;
      input.value = "";
      askAnalyst(query);
    });
    $$(".suggestion-row button").forEach((button) => button.addEventListener("click", () => askAnalyst(button.dataset.prompt)));
    $("#clear-chat").addEventListener("click", () => {
      $("#chat-messages").replaceChildren();
      chatTurn = 0;
      pendingTask = null;
      seedChat();
    });
    $("#start-workflow").addEventListener("click", () => {
      setPage("copilot");
      if (!chatTurn) seedChat();
      askAnalyst("What is the biggest bottleneck right now?");
    });
    $("#open-source-note").addEventListener("click", showSourceDialog);
    $("#source-link").addEventListener("click", (event) => {
      event.preventDefault();
      showSourceDialog();
    });
    $("#close-source").addEventListener("click", () => $("#source-dialog").close());
    $("#close-source-cta").addEventListener("click", () => $("#source-dialog").close());
  }

  async function start() {
    try {
      const response = await fetch(DATA_URL);
      if (!response.ok) throw new Error(`Dataset request failed (${response.status}).`);
      source = await response.json();
      state = loadState(source);
      renderBets();
      renderOverview();
      renderPlanInputs();
      bindEvents();
    } catch (error) {
      console.error("Fieldnotes could not start.", error);
      document.body.innerHTML = `<main style="max-width:640px;margin:12vh auto;padding:24px;font:14px/1.6 sans-serif;color:#24342a"><h1>Couldn’t load the growth workspace.</h1><p>${escapeHTML(error.message)}</p><p>Serve the project directory over HTTP (for example, <code>python3 -m http.server 8000</code>) and open <code>http://localhost:8000</code>. The dashboard reads its local, anonymized dataset from <code>data/attendee_metrics.json</code>.</p></main>`;
    }
  }

  start();
})();
