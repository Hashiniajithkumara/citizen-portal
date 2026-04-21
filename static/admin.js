// Admin login form submission
document.getElementById("login-form").onsubmit = async (e) => {
  e.preventDefault();
  const form = new FormData(e.target);
  const errorDiv = document.getElementById("login-error");

  try {
    const res = await fetch('/admin/login', { method: 'POST', body: form });
    const data = await res.json();

    if (data.status === "ok") {
      window.location.href = "/admin/dashboard"; // go to dashboard
    } else {
      errorDiv.innerText = data.msg || "Login failed";
    }
  } catch (err) {
    console.error(err);
    errorDiv.innerText = "Server error";
  }
};
// Load admin dashboard
async function loadDashboard() {
  const dashEl = document.getElementById("dashboard");
  try {
    const r = await fetch('/api/admin/insights');
    if (r.status === 401) {
      document.getElementById("login-box").style.display = "block";
      dashEl.style.display = "none";
      return;
    }

    const data = await r.json();
    document.getElementById("login-box").style.display = "none";
    dashEl.style.display = "block";

    // Age Chart
    new Chart(document.getElementById("ageChart"), {
      type: 'bar',
      data: { labels: Object.keys(data.age_groups), datasets:[{label:"Users", data:Object.values(data.age_groups)}] }
    });

    // Jobs Pie
    new Chart(document.getElementById("jobChart"), {
      type: 'pie',
      data: { labels: Object.keys(data.jobs), datasets:[{label:"Jobs", data:Object.values(data.jobs)}] }
    });

    // Services Doughnut
    new Chart(document.getElementById("serviceChart"), {
      type: 'doughnut',
      data: { labels: Object.keys(data.services), datasets:[{label:"Services", data:Object.values(data.services)}] }
    });

    // Questions Bar (Top 10)
    new Chart(document.getElementById("questionChart"), {
      type: 'bar',
      data: { labels: Object.keys(data.questions).slice(0,10), datasets:[{label:"Top Questions", data:Object.values(data.questions).slice(0,10)}] }
    });

    // Premium Suggestions
    const pl = document.getElementById("premiumList");
    pl.innerHTML = data.premium_suggestions.length
      ? data.premium_suggestions.map(p => `<div>User: ${p.user} | Question: ${p.question} | Count: ${p.count}</div>`).join("")
      : "<div>No suggestions</div>";

    // Engagements Table
    const resEng = await fetch('/api/admin/engagements');
    const items = await resEng.json();
    const tbody = document.querySelector("#engTable tbody");
    tbody.innerHTML = "";
    items.forEach(it => {
      const row = `<tr>
        <td>${it.age || ""}</td>
        <td>${it.job || ""}</td>
        <td>${(it.desires || []).join(", ")}</td>
        <td>${it.question_clicked || ""}</td>
        <td>${it.service || ""}</td>
        <td>${it.timestamp || ""}</td>
      </tr>`;
      tbody.insertAdjacentHTML('beforeend', row);
    });

  } catch (err) {
    console.error("Error loading dashboard:", err);
  }
}

// Logout
document.getElementById("logoutBtn")?.addEventListener('click', async () => {
  await fetch('/api/admin/logout', { method: 'POST' });
  window.location = "/admin/login";
});

// Export CSV
document.getElementById("exportCsv")?.addEventListener('click', () => {
  window.location = '/api/admin/export_csv';
});

// Load dashboard if already logged in
window.onload = loadDashboard;