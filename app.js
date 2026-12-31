// ==========================================================
// LÓGICA PRINCIPAL DO APP DE ESTOQUE & TROCAS
// ==========================================================
const KEY_ITENS = "troca_app_itens_v1";
const KEY_CATALOGO = "troca_app_catalogo_v1";
const KEY_ULTIMO_FORN = "troca_app_ultimo_forn_v1";

let itens = [];
let catalogo = [];
let fotoAtualBase64 = "";
let appInitialized = false;

function loadStorage() {
  try { itens = JSON.parse(localStorage.getItem(KEY_ITENS)) || []; } catch { itens = []; }
  try { catalogo = JSON.parse(localStorage.getItem(KEY_CATALOGO)) || []; } catch { catalogo = []; }
}

function saveItens() {
  try {
    localStorage.setItem(KEY_ITENS, JSON.stringify(itens));
  } catch {
    showToast("Limite de armazenamento atingido! Exporte ou apague itens antigos.");
  }
}

function saveCatalogo() {
  localStorage.setItem(KEY_CATALOGO, JSON.stringify(catalogo));
}

function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => t.classList.add("hidden"), 2600);
}

function compressImage(file, maxWidth = 600, quality = 0.7) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function navigateTo(viewName) {
  document.querySelectorAll(".view").forEach((v) => v.classList.add("hidden"));
  const target = document.getElementById(`view-${viewName}`);
  if (target) target.classList.remove("hidden");

  const btnBack = document.getElementById("btn-back-menu");
  const title = document.getElementById("topbar-title");
  const titles = {
    menu: "Estoque & Trocas",
    "nova-troca": "Nova Troca",
    itens: "Itens Registrados",
    catalogo: "Catálogo de Produtos",
    exportar: "Enviar / Exportar"
  };

  title.textContent = titles[viewName] || "Estoque & Trocas";
  btnBack.classList.toggle("hidden", viewName === "menu");

  updateStats();
  updateFornecedorLists();
  if (viewName === "itens") renderItens();
  if (viewName === "catalogo") renderCatalogo();
  if (viewName === "exportar") renderExportPreview();
}

function updateStats() {
  const fornecedores = new Set(itens.map((i) => i.fornecedor.trim().toLowerCase()));
  const fotos = itens.filter((i) => !!i.foto).length;
  document.getElementById("stat-itens").textContent = itens.length;
  document.getElementById("stat-fornecedores").textContent = fornecedores.size;
  document.getElementById("stat-fotos").textContent = fotos;
  document.getElementById("stat-catalogo").textContent = catalogo.length;
}

function updateFornecedorLists() {
  const setForn = new Set([
    ...itens.map((i) => i.fornecedor.trim()),
    ...catalogo.map((c) => (c.fornecedor || "").trim())
  ].filter(Boolean));
  const sorted = Array.from(setForn).sort((a, b) => a.localeCompare(b));

  const dl = document.getElementById("lista-fornecedores");
  dl.innerHTML = sorted.map((f) => `<option value="${escapeHtml(f)}">`).join("");

  ["filtro-fornecedor", "export-fornecedor"].forEach((id) => {
    const sel = document.getElementById(id);
    const prev = sel.value;
    sel.innerHTML = `<option value="">Todos os fornecedores</option>` +
      sorted.map((f) => `<option value="${escapeHtml(f)}">${escapeHtml(f)}</option>`).join("");
    sel.value = prev;
  });
}

function escapeHtml(str = "") {
  return str.replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));
}

function lookupCatalog(codigo) {
  const code = codigo.trim();
  const feedback = document.getElementById("lookup-feedback");
  if (!code) {
    feedback.classList.add("hidden");
    return;
  }
  const found = catalogo.find((p) => p.codigo === code);
  if (found) {
    document.getElementById("troca-produto").value = found.nome;
    if (found.fornecedor) {
      document.getElementById("troca-fornecedor").value = found.fornecedor;
    }
    feedback.textContent = `Encontrado: ${found.nome}`;
    feedback.classList.remove("hidden", "warn");
  } else {
    feedback.textContent = "Código não encontrado no catálogo. Preencha o produto manualmente.";
    feedback.classList.remove("hidden");
    feedback.classList.add("warn");
  }
}

function renderItens() {
  const busca = document.getElementById("filtro-busca").value.trim().toLowerCase();
  const forn = document.getElementById("filtro-fornecedor").value;
  const listEl = document.getElementById("lista-itens");

  const filtered = itens.filter((i) => {
    const matchForn = !forn || i.fornecedor === forn;
    const matchBusca = !busca ||
      i.produto.toLowerCase().includes(busca) ||
      i.fornecedor.toLowerCase().includes(busca) ||
      (i.codigo || "").toLowerCase().includes(busca);
    return matchForn && matchBusca;
  });

  if (filtered.length === 0) {
    listEl.innerHTML = `<div class="card empty-state">Nenhum item encontrado.</div>`;
    return;
  }

  listEl.innerHTML = filtered.map((i) => `
    <div class="item-card">
      ${i.foto ? `<img src="${i.foto}" class="item-thumb" data-photo="${i.id}" alt="Foto" />` : ""}
      <div class="item-body">
        <div class="item-title">${escapeHtml(i.produto)} (${i.qtd}x)</div>
        <div class="item-meta">
          <strong>Fornecedor:</strong> ${escapeHtml(i.fornecedor)}<br/>
          <strong>Motivo:</strong> ${escapeHtml(i.motivo)}
          ${i.codigo ? `<br/><strong>Código:</strong> ${escapeHtml(i.codigo)}` : ""}
          ${i.obs ? `<br/><strong>Obs:</strong> ${escapeHtml(i.obs)}` : ""}
        </div>
      </div>
      <div class="item-actions">
        <button type="button" class="btn btn-danger-outline" data-del-item="${i.id}">Excluir</button>
      </div>
    </div>
  `).join("");
}

function renderCatalogo() {
  const busca = document.getElementById("cat-busca").value.trim().toLowerCase();
  const listEl = document.getElementById("lista-catalogo");
  const filtered = catalogo.filter((c) =>
    !busca || c.codigo.toLowerCase().includes(busca) || c.nome.toLowerCase().includes(busca)
  );

  if (filtered.length === 0) {
    listEl.innerHTML = `<div class="empty-state">Nenhum produto no catálogo.</div>`;
    return;
  }

  listEl.innerHTML = filtered.map((c) => `
    <div class="item-card">
      <div class="item-body">
        <div class="item-title">${escapeHtml(c.nome)}</div>
        <div class="item-meta">
          <strong>Código:</strong> ${escapeHtml(c.codigo)}
          ${c.fornecedor ? ` • ${escapeHtml(c.fornecedor)}` : ""}
        </div>
      </div>
      <button type="button" class="btn btn-danger-outline" data-del-cat="${c.codigo}">Excluir</button>
    </div>
  `).join("");
}

function getExportItens() {
  const forn = document.getElementById("export-fornecedor").value;
  return forn ? itens.filter((i) => i.fornecedor === forn) : itens;
}

function buildWhatsAppText(list) {
  const forn = document.getElementById("export-fornecedor").value;
  const hoje = new Date().toLocaleDateString("pt-BR");
  let msg = `*RELAÇÃO DE TROCA* - ${hoje}\n`;
  if (forn) msg += `*Fornecedor:* ${forn}\n`;
  msg += `--------------------------\n`;

  if (list.length === 0) return msg + "Nenhum item registrado.";

  list.forEach((i, idx) => {
    msg += `${idx + 1}. *${i.produto}* — Qtd: ${i.qtd}\n`;
    if (i.codigo) msg += `   Cód: ${i.codigo}\n`;
    if (!forn) msg += `   Forn: ${i.fornecedor}\n`;
    msg += `   Motivo: ${i.motivo}\n`;
    if (i.obs) msg += `   Obs: ${i.obs}\n`;
    if (i.foto) msg += `   [Foto no PDF]\n`;
  });
  return msg;
}

function renderExportPreview() {
  const list = getExportItens();
  document.getElementById("export-preview").value = buildWhatsAppText(list);

  const printArea = document.getElementById("print-area");
  const hoje = new Date().toLocaleDateString("pt-BR");
  printArea.innerHTML = `
    <h2>Relação de Troca (${hoje})</h2>
    <table class="print-table">
      <thead>
        <tr>
          <th>Foto</th>
          <th>Código</th>
          <th>Produto</th>
          <th>Qtd</th>
          <th>Fornecedor</th>
          <th>Motivo / Obs</th>
        </tr>
      </thead>
      <tbody>
        ${list.map((i) => `
          <tr>
            <td>${i.foto ? `<img src="${i.foto}" />` : "-"}</td>
            <td>${escapeHtml(i.codigo || "-")}</td>
            <td>${escapeHtml(i.produto)}</td>
            <td>${i.qtd}</td>
            <td>${escapeHtml(i.fornecedor)}</td>
            <td>${escapeHtml(i.motivo)}${i.obs ? `<br/><small>${escapeHtml(i.obs)}</small>` : ""}</td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

function downloadCSV(list) {
  const headers = ["Data", "Código", "Produto", "Quantidade", "Fornecedor", "Motivo", "Observações", "Tem Foto"];
  const rows = list.map((i) => [
    i.data, i.codigo || "", i.produto, i.qtd, i.fornecedor, i.motivo, i.obs || "", i.foto ? "Sim" : "Não"
  ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";"));

  const csv = "\uFEFF" + [headers.join(";"), ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `relacao-de-troca-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

window.initApp = function () {
  loadStorage();
  updateStats();
  updateFornecedorLists();

  const lastForn = localStorage.getItem(KEY_ULTIMO_FORN);
  if (lastForn) document.getElementById("troca-fornecedor").value = lastForn;

  if (appInitialized) {
    navigateTo("menu");
    return;
  }
  appInitialized = true;

  // Navegação
  document.querySelectorAll("[data-go]").forEach((btn) => {
    btn.addEventListener("click", () => navigateTo(btn.dataset.go));
  });
  document.getElementById("btn-back-menu").addEventListener("click", () => navigateTo("menu"));

  // Busca de código na Nova Troca
  const inputCodigo = document.getElementById("troca-codigo");
  inputCodigo.addEventListener("input", () => lookupCatalog(inputCodigo.value));

  document.getElementById("btn-scan-troca").addEventListener("click", () => {
    window.openBarcodeScanner((code) => {
      inputCodigo.value = code;
      lookupCatalog(code);
    });
  });

  document.getElementById("btn-scan-cat").addEventListener("click", () => {
    window.openBarcodeScanner((code) => {
      document.getElementById("cat-codigo").value = code;
    });
  });

  // Fotos com compressão
  const handlePhotoInput = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    fotoAtualBase64 = await compressImage(file);
    document.getElementById("foto-preview-img").src = fotoAtualBase64;
    document.getElementById("foto-preview-wrap").classList.remove("hidden");
    document.getElementById("btn-remover-foto").classList.remove("hidden");
  };

  document.getElementById("troca-foto-camera").addEventListener("change", handlePhotoInput);
  document.getElementById("troca-foto-galeria").addEventListener("change", handlePhotoInput);
  document.getElementById("btn-remover-foto").addEventListener("click", () => {
    fotoAtualBase64 = "";
    document.getElementById("foto-preview-wrap").classList.add("hidden");
    document.getElementById("btn-remover-foto").classList.add("hidden");
  });

  // Salvar Nova Troca
  document.getElementById("form-troca").addEventListener("submit", (e) => {
    e.preventDefault();
    const fornecedor = document.getElementById("troca-fornecedor").value.trim();
    const item = {
      id: Date.now().toString(),
      data: new Date().toLocaleDateString("pt-BR"),
      codigo: inputCodigo.value.trim(),
      produto: document.getElementById("troca-produto").value.trim(),
      fornecedor,
      qtd: Number(document.getElementById("troca-qtd").value) || 1,
      motivo: document.getElementById("troca-motivo").value,
      obs: document.getElementById("troca-obs").value.trim(),
      foto: fotoAtualBase64
    };
    itens.unshift(item);
    saveItens();
    localStorage.setItem(KEY_ULTIMO_FORN, fornecedor);

    e.target.reset();
    document.getElementById("troca-fornecedor").value = fornecedor;
    document.getElementById("troca-qtd").value = 1;
    document.getElementById("lookup-feedback").classList.add("hidden");
    fotoAtualBase64 = "";
    document.getElementById("foto-preview-wrap").classList.add("hidden");
    document.getElementById("btn-remover-foto").classList.add("hidden");

    updateStats();
    updateFornecedorLists();
    showToast("Item registrado com sucesso!");
  });

  // Filtros e exclusão de itens
  document.getElementById("filtro-busca").addEventListener("input", renderItens);
  document.getElementById("filtro-fornecedor").addEventListener("change", renderItens);
  document.getElementById("lista-itens").addEventListener("click", (e) => {
    const delId = e.target.dataset.delItem;
    if (delId) {
      itens = itens.filter((i) => i.id !== delId);
      saveItens();
      renderItens();
      updateStats();
      showToast("Item removido.");
      return;
    }
    const photoId = e.target.dataset.photo;
    if (photoId) {
      const found = itens.find((i) => i.id === photoId);
      if (found && found.foto) {
        document.getElementById("photo-modal-img").src = found.foto;
        document.getElementById("photo-modal").classList.remove("hidden");
      }
    }
  });

  document.getElementById("btn-close-photo").addEventListener("click", () => {
    document.getElementById("photo-modal").classList.add("hidden");
  });

  document.getElementById("btn-limpar-itens").addEventListener("click", () => {
    if (confirm("Deseja apagar todos os itens registrados?")) {
      itens = [];
      saveItens();
      renderItens();
      updateStats();
      showToast("Lista limpa.");
    }
  });

  // Catálogo
  document.getElementById("form-catalogo").addEventListener("submit", (e) => {
    e.preventDefault();
    const codigo = document.getElementById("cat-codigo").value.trim();
    const nome = document.getElementById("cat-nome").value.trim();
    const fornecedor = document.getElementById("cat-fornecedor").value.trim();

    const idx = catalogo.findIndex((c) => c.codigo === codigo);
    if (idx >= 0) catalogo[idx] = { codigo, nome, fornecedor };
    else catalogo.unshift({ codigo, nome, fornecedor });

    saveCatalogo();
    e.target.reset();
    renderCatalogo();
    updateStats();
    updateFornecedorLists();
    showToast("Produto salvo no catálogo!");
  });

  document.getElementById("cat-busca").addEventListener("input", renderCatalogo);
  document.getElementById("lista-catalogo").addEventListener("click", (e) => {
    const code = e.target.dataset.delCat;
    if (code) {
      catalogo = catalogo.filter((c) => c.codigo !== code);
      saveCatalogo();
      renderCatalogo();
      updateStats();
      showToast("Produto removido do catálogo.");
    }
  });

  // Exportar
  document.getElementById("export-fornecedor").addEventListener("change", renderExportPreview);
  document.getElementById("btn-copiar-zap").addEventListener("click", () => {
    navigator.clipboard.writeText(document.getElementById("export-preview").value);
    showToast("Texto copiado!");
  });
  document.getElementById("btn-abrir-zap").addEventListener("click", () => {
    const num = document.getElementById("export-whatsapp-num").value.replace(/\D/g, "");
    const text = encodeURIComponent(document.getElementById("export-preview").value);
    const url = num ? `https://wa.me/${num}?text=${text}` : `https://wa.me/?text=${text}`;
    window.open(url, "_blank");
  });
  document.getElementById("btn-baixar-csv").addEventListener("click", () => downloadCSV(getExportItens()));
  document.getElementById("btn-imprimir-pdf").addEventListener("click", () => window.print());

  navigateTo("menu");
};
