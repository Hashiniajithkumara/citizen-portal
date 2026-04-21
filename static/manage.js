const serviceIdEl = document.getElementById("serviceId");
const serviceNameEnEl = document.getElementById("serviceNameEn");
const serviceNameSiEl = document.getElementById("serviceNameSi");
const serviceNameTaEl = document.getElementById("serviceNameTa");
const serviceSubEl = document.getElementById("serviceSubservices");
const saveBtn = document.getElementById("saveService");
const tbody = document.querySelector("#servicesTable tbody");

let services = [];
let editId = null;

// Load all services from API
async function loadServices() {
  try {
    const res = await fetch("/api/admin/services");
    services = await res.json();
    renderTable();
  } catch(err) {
    console.error(err);
  }
}

// Render services table
function renderTable() {
  tbody.innerHTML = "";
  services.forEach(s => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${s.id}</td>
      <td>${s.name.en || ""}</td>
      <td>${s.name.si || ""}</td>
      <td>${s.name.ta || ""}</td>
      <td>${JSON.stringify(s.subservices || [])}</td>
      <td>
        <button class="btn btn-edit" onclick="editService('${s.id}')">Edit</button>
        <button class="btn btn-delete" onclick="deleteService('${s.id}')">Delete</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

// Save / update service
saveBtn.onclick = async () => {
  const payload = {
    id: editId || serviceIdEl.value || undefined,
    name: { en: serviceNameEnEl.value, si: serviceNameSiEl.value, ta: serviceNameTaEl.value },
    subservices: serviceSubEl.value ? JSON.parse(serviceSubEl.value) : []
  };

  try {
    await fetch("/api/admin/services", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    resetForm();
    loadServices();
  } catch(err) {
    console.error(err);
  }
};

// Edit service
function editService(id) {
  const s = services.find(x => x.id === id);
  if (!s) return;
  editId = s.id;
  serviceIdEl.value = s.id;
  serviceNameEnEl.value = s.name.en || "";
  serviceNameSiEl.value = s.name.si || "";
  serviceNameTaEl.value = s.name.ta || "";
  serviceSubEl.value = JSON.stringify(s.subservices || [], null, 2);
  document.getElementById("formTitle").innerText = "Edit Service";
}

// Delete service
async function deleteService(id) {
  if (!confirm("Are you sure you want to delete this service?")) return;
  try {
    await fetch(`/api/admin/services/${id}`, { method: "DELETE" });
    loadServices();
  } catch(err) { console.error(err); }
}

// Reset form
function resetForm() {
  editId = null;
  serviceIdEl.value = "";
  serviceNameEnEl.value = "";
  serviceNameSiEl.value = "";
  serviceNameTaEl.value = "";
  serviceSubEl.value = "";
  document.getElementById("formTitle").innerText = "Add New Service";
}

// Initialize
loadServices();