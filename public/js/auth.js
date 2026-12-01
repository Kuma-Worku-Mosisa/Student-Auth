const STUDENT_ID_RE = /^[A-Za-z]{2,8}\d{3,6}\/\d{2}$/;

const rules = {
  fullName: (v) =>
    v.trim().length >= 3 || "Enter your full name (at least 3 characters).",
  studentId: (v) =>
    STUDENT_ID_RE.test(v.trim()) ||
    "Enter a valid Student ID, like UGPR0912/15.",
  password: (v) => v.length >= 8 || "Use at least 8 characters.",
  confirm: (v) =>
    v === document.getElementById("password").value ||
    "Passwords do not match.",
};

function setState(id, result) {
  const input = document.getElementById(id);
  const group = input.closest(".input-group");
  const msg = document.getElementById(id + "Msg");
  const ok = result === true;
  group.classList.toggle("is-good", ok);
  group.classList.toggle("is-bad", !ok);
  input.setAttribute("aria-invalid", String(!ok));
  msg.textContent = ok ? "" : result;
  return ok;
}

function showAlert(type, text) {
  const box = document.getElementById("formAlert");
  box.className = "alert alert-" + type + " alert-x";
  box.style.display = "block";
  box.textContent = text;
}

function setLoading(btn, loading, label) {
  btn.disabled = loading;
  btn.innerHTML = loading
    ? '<span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>Please wait…'
    : label;
}

// Replace the form with the success panel
function showSuccess() {
  document.getElementById("formArea").classList.add("d-none");
  const panel = document.getElementById("successPanel");
  panel.classList.remove("d-none");
  panel.querySelector("a").focus();
}

async function post(url, data) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const body = await res.json().catch(() => ({}));
  return { ok: res.ok, body };
}

// Show / hide password
document.querySelectorAll(".toggle-pass").forEach((btn) =>
  btn.addEventListener("click", () => {
    const input = document.getElementById(btn.dataset.target);
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    btn.innerHTML = show
      ? '<i class="bi bi-eye-slash"></i>'
      : '<i class="bi bi-eye"></i>';
    btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
  }),
);

// Live validation on blur
Object.keys(rules).forEach((id) => {
  const el = document.getElementById(id);
  if (el) el.addEventListener("blur", () => setState(id, rules[id](el.value)));
});

// Password strength meter
const pw = document.getElementById("password");
const meter = document.getElementById("meterBar");
if (pw && meter)
  pw.addEventListener("input", () => {
    const v = pw.value;
    let score = 0;
    if (v.length >= 8) score++;
    if (/[A-Z]/.test(v) && /[a-z]/.test(v)) score++;
    if (/\d/.test(v)) score++;
    if (/[^A-Za-z0-9]/.test(v)) score++;
    const colors = ["#c0392b", "#e29a2d", "#c9b21c", "#1f8a5b"];
    const labels = ["Weak", "Fair", "Good", "Strong"];
    meter.style.width = (v ? score * 25 : 0) + "%";
    meter.style.background = colors[Math.max(score - 1, 0)];
    document.getElementById("meterLabel").textContent = v
      ? "Strength: " + labels[Math.max(score - 1, 0)]
      : "";
  });

// ---------- Register ----------
const regForm = document.getElementById("registerForm");
if (regForm)
  regForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fullName = document.getElementById("fullName").value;
    const studentId = document
      .getElementById("studentId")
      .value.trim()
      .toUpperCase();
    const password = pw.value;
    const gender = (regForm.querySelector("input[name=gender]:checked") || {})
      .value;

    const checks = ["fullName", "studentId", "password", "confirm"].map((id) =>
      setState(id, rules[id](document.getElementById(id).value)),
    );
    const genderOk = !!gender;
    document.getElementById("genderMsg").textContent = genderOk
      ? ""
      : "Select your gender.";
    if (checks.includes(false) || !genderOk)
      return showAlert("danger", "Please fix the highlighted fields.");

    const btn = document.getElementById("submitBtn");
    setLoading(btn, true);
    const { ok, body } = await post("/api/register", {
      fullName,
      gender,
      studentId,
      password,
    });
    if (ok) {
      showSuccess();
    } else {
      setLoading(btn, false, "Create account");
      showAlert("danger", body.message || "Registration failed.");
      if (body.errors)
        Object.entries(body.errors).forEach(
          ([k, m]) => document.getElementById(k + "Msg") && setState(k, m),
        );
    }
  });

// ---------- Login ----------
const loginForm = document.getElementById("loginForm");
if (loginForm)
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const studentId = document
      .getElementById("studentId")
      .value.trim()
      .toUpperCase();
    const password = pw.value;
    const ok1 = setState("studentId", rules.studentId(studentId));
    const ok2 = setState("password", password ? true : "Enter your password.");
    if (!ok1 || !ok2) return;

    const btn = document.getElementById("submitBtn");
    setLoading(btn, true);
    const { ok, body } = await post("/api/login", { studentId, password });
    if (ok) {
      sessionStorage.setItem(
        "student",
        JSON.stringify({ fullName: body.fullName, studentId: body.studentId }),
      );
      location.href = "dashboard.html";
    } else {
      setLoading(btn, false, "Sign in");
      showAlert("danger", body.message || "Sign in failed.");
    }
  });

// ---------- Forgot password ----------
const forgotForm = document.getElementById("forgotForm");
if (forgotForm)
  forgotForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const ids = ["studentId", "password", "confirm"];
    const checks = ids.map((id) =>
      setState(id, rules[id](document.getElementById(id).value)),
    );
    if (checks.includes(false))
      return showAlert("danger", "Please fix the highlighted fields.");

    const btn = document.getElementById("submitBtn");
    setLoading(btn, true);
    const { ok, body } = await post("/api/forgot-password", {
      studentId: document
        .getElementById("studentId")
        .value.trim()
        .toUpperCase(),
      password: pw.value,
    });
    if (ok) {
      showSuccess();
    } else {
      setLoading(btn, false, "Reset password");
      showAlert("danger", body.message || "Could not reset the password.");
    }
  });
