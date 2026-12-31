// ==========================================================
// CONFIGURAÇÃO DO SUPABASE
// Cole abaixo a Project URL e a anon/public key do seu projeto
// (Painel do Supabase > Project Settings > API)
// ==========================================================
const SUPABASE_URL = "https://nynonzqrpttfgrqjnppg.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_LpxiT8sB5b9QE6XR1TmFrg_VyiTTeW0";

let supabaseClient = null;

function isSupabaseConfigured() {
  return (
    SUPABASE_URL.startsWith("https://") &&
    !SUPABASE_URL.includes("COLE_SUA_") &&
    !SUPABASE_ANON_KEY.includes("COLE_SUA_")
  );
}

function showLoginError(msg) {
  const errEl = document.getElementById("login-error");
  errEl.textContent = msg;
  errEl.classList.remove("hidden");
}

function hideLoginError() {
  document.getElementById("login-error").classList.add("hidden");
}

function enterApp() {
  document.getElementById("screen-login").classList.add("hidden");
  document.getElementById("app-shell").classList.remove("hidden");
  if (typeof window.initApp === "function") {
    window.initApp();
  }
}

function leaveApp() {
  document.getElementById("app-shell").classList.add("hidden");
  document.getElementById("screen-login").classList.remove("hidden");
}

async function initAuth() {
  const form = document.getElementById("form-login");
  const btnToggle = document.getElementById("btn-toggle-pass");
  const passInput = document.getElementById("login-password");
  const btnLogout = document.getElementById("btn-logout");

  btnToggle.addEventListener("click", () => {
    const isPass = passInput.type === "password";
    passInput.type = isPass ? "text" : "password";
    btnToggle.textContent = isPass ? "🙈" : "👁️";
  });

  if (!isSupabaseConfigured()) {
    showLoginError(
      "Configure SUPABASE_URL e SUPABASE_ANON_KEY no arquivo auth.js para ativar o login."
    );
  } else {
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    const { data } = await supabaseClient.auth.getSession();
    if (data && data.session) {
      enterApp();
    }
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideLoginError();

    if (!supabaseClient) {
      showLoginError("Supabase não configurado ainda. Edite o arquivo auth.js.");
      return;
    }

    const email = document.getElementById("login-email").value.trim();
    const password = passInput.value;
    const btnLogin = document.getElementById("btn-login");

    btnLogin.disabled = true;
    btnLogin.textContent = "Verificando...";

    const { error } = await supabaseClient.auth.signInWithPassword({ email, password });

    btnLogin.disabled = false;
    btnLogin.textContent = "Entrar";

    if (error) {
      showLoginError("E-mail ou senha inválidos (ou usuário bloqueado).");
      return;
    }

    enterApp();
  });

  btnLogout.addEventListener("click", async () => {
    if (supabaseClient) {
      await supabaseClient.auth.signOut();
    }
    passInput.value = "";
    leaveApp();
  });
}

document.addEventListener("DOMContentLoaded", initAuth);
