/* =====================================
   script.js
   ===================================== */

// ---- Configuration ----
const API_URL = "https://api.linkup.so/v1/search";

const DEFAULT_CATEGORY =
  "https://www.bestbuy.com/site/electronics/computers-pcs/abcat0500000.c?id=abcat0500000";

// ---- DOM references ----
const form = document.getElementById("qform");
const submitBtn = document.getElementById("submitBtn");
const resetBtn = document.getElementById("resetBtn");
const statusEl = document.getElementById("status");
const out = document.getElementById("out");
const answerEl = document.getElementById("answer");
const rawEl = document.getElementById("raw");

// ---- Helpers ----
function buildQuery({
  upgrading,
  platformPref,
  workloads,
  budget,
  categoryUrl,
}) {
  return `<guidance>
- Use only bestbuy.com content. Start from: ${categoryUrl}
- Prefer product detail pages (not category listings).
- Assume US region and current availability; ONLY in-stock items.
- Balance performance per dollar for the stated workloads.
- If Mac chosen, consider current MacBook/Air/Pro lines; if Windows, consider major OEMs (Dell/Lenovo/ASUS/MSI/HP/Microsoft).
- If workloads imply gaming/ML/3D, include discrete GPU options; if battery/portability matter, prefer thin-and-light.
- Return ONE top pick and up to TWO strong alternates. Keep it concise.
- For each: include name, brief why, typical price, and the exact Best Buy URL.
</guidance>

Customer answers:
- Upgrading from: ${upgrading || "(not specified)"}
- Platform preference: ${platformPref}
- Workloads: ${workloads || "(not specified)"}
- Budget: ${budget || "(not specified)"}

Task:
Recommend the best computer for this customer from Best Buy only. Provide a short rationale tailored to their answers.`.trim();
}

// Linkup things
async function callLinkup({ apiKey, query, depth, categoryUrl }) {
  const payload = {
    q: query,
    depth: depth || "deep",
    outputType: "sourcedAnswer",
    includeDomains: ["bestbuy.com", categoryUrl],
  };

  const resp = await fetch(API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`HTTP ${resp.status}: ${text}`);
  }
  return resp.json();
}

// typing effect
async function typewriter(el, text, speed = 16) {
  el.textContent = ""; // reset
  el.classList.add("typewriter-caret");

  for (let i = 0; i < text.length; i++) {
    el.textContent += text[i];

    const delay = text[i] === "\n" ? speed * 1.6 : speed;

    await new Promise((r) => setTimeout(r, delay));
  }

  el.classList.remove("typewriter-caret");
}

function setFormDisabled(disabled) {
  for (const el of form.elements) el.disabled = disabled;
  submitBtn.disabled = disabled;
}

// ---- Event listeners ----
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  out.hidden = true;

  // Collect values
  const apiKey = document.getElementById("apiKey").value.trim();
  const upgrading = document.getElementById("upgrading").value.trim();
  const platformPref = new FormData(form).get("pref") || "Open to both";
  const workloads = document.getElementById("workloads").value.trim();
  const budget = document.getElementById("budget").value.trim();
  const depth = document.getElementById("depth").value;
  const categoryUrl = (
    document.getElementById("category").value || DEFAULT_CATEGORY
  ).trim();

  if (!apiKey) {
    alert("Please paste your Linkup API key.");
    return;
  }

  const query = buildQuery({
    upgrading,
    platformPref,
    workloads,
    budget,
    categoryUrl,
  });

  statusEl.innerHTML = `<span class="sp" aria-hidden="true"></span> Querying…`;
  setFormDisabled(true);

  try {
    const data = await callLinkup({ apiKey, query, depth, categoryUrl });
    const answerText =
      data?.answer ?? 'No answer found. (Tip: keep outputType="sourcedAnswer")';

    // animate typing
    out.hidden = false;
    rawEl.textContent = JSON.stringify(data, null, 2);
    await typewriter(answerEl, answerText, 15);

    statusEl.textContent = "Done";

    answerEl.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (err) {
    out.hidden = false;
    answerEl.textContent = `Error: ${err.message}`;
    rawEl.textContent = "";
    statusEl.innerHTML = '<span class="err">Failed</span>';
  } finally {
    setFormDisabled(false);
  }
});

resetBtn.addEventListener("click", () => {
  form.reset();
  document.getElementById("pref-both").checked = true;
  out.hidden = true;
  statusEl.textContent = "Idle";
});
