// ==========================================================
// SCANNER DE CÓDIGO DE BARRAS (html5-qrcode)
// ==========================================================
let html5QrScanner = null;
let scannerCallback = null;
let torchEnabled = false;

function playBeep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 1200;
    gain.gain.value = 0.1;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    setTimeout(() => osc.stop(), 110);
  } catch (_) {}
  if (navigator.vibrate) navigator.vibrate(100);
}

window.openBarcodeScanner = async function (onDetected) {
  scannerCallback = onDetected;
  const modal = document.getElementById("scanner-modal");
  const btnTorch = document.getElementById("btn-toggle-torch");
  modal.classList.remove("hidden");
  btnTorch.classList.add("hidden");
  torchEnabled = false;

  if (typeof Html5Qrcode === "undefined") {
    alert("Biblioteca de scanner não carregou. Verifique sua conexão.");
    window.closeBarcodeScanner();
    return;
  }

  html5QrScanner = new Html5Qrcode("scanner-reader");

  try {
    await html5QrScanner.start(
      { facingMode: "environment" },
      {
        fps: 12,
        qrbox: { width: 260, height: 140 },
        aspectRatio: 1.4
      },
      (decodedText) => {
        playBeep();
        const cb = scannerCallback;
        window.closeBarcodeScanner();
        if (cb) cb(decodedText.trim());
      },
      () => {}
    );

    const track = html5QrScanner.getRunningTrackCapabilities?.();
    if (track && track.torch) {
      btnTorch.classList.remove("hidden");
    }
  } catch (err) {
    alert("Não foi possível acessar a câmera. Verifique as permissões e se o site está em HTTPS.");
    window.closeBarcodeScanner();
  }
};

window.closeBarcodeScanner = async function () {
  const modal = document.getElementById("scanner-modal");
  modal.classList.add("hidden");
  if (html5QrScanner) {
    try {
      await html5QrScanner.stop();
      html5QrScanner.clear();
    } catch (_) {}
    html5QrScanner = null;
  }
};

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("btn-close-scanner").addEventListener("click", window.closeBarcodeScanner);
  document.getElementById("btn-cancel-scanner").addEventListener("click", window.closeBarcodeScanner);

  document.getElementById("btn-toggle-torch").addEventListener("click", async () => {
    if (!html5QrScanner) return;
    torchEnabled = !torchEnabled;
    try {
      await html5QrScanner.applyVideoConstraints({
        advanced: [{ torch: torchEnabled }]
      });
    } catch (_) {}
  });
});
