/**
 * gas-bridge.js
 * Emulator google.script.run -> fetch() API JSON Google Apps Script
 * Taruh di folder yang sama dengan index.html di GitHub Pages.
 */
(function () {
  // GANTI dengan URL Web App hasil Deploy Google Apps Script (berakhiran /exec)
  const GAS_API_URL = "https://script.google.com/macros/s/AKfycbz-1XpvajEMOsjfHSrsJCmt1nWdj2u2T8QoUdg12UdSzXwJXm9fFAWdG2RjewsIKVii/exec";

  async function callGas(action, args) {
    if (GAS_API_URL.includes("GANTI_DENGAN_DEPLOYMENT_ID")) {
      throw new Error("GAS_API_URL di gas-bridge.js belum diisi URL /exec Web App Google Apps Script.");
    }

    const res = await fetch(GAS_API_URL, {
      method: "POST",
      // Sengaja menggunakan text/plain agar tidak memicu CORS preflight OPTIONS di GAS
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action, args })
    });

    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (_) {
      throw new Error("Respons API bukan JSON valid. Pastikan Web App di-deploy dengan akses 'Anyone'.");
    }
    return data;
  }

  function createRunner(successHandler, failureHandler) {
    const runner = {
      withSuccessHandler(fn) {
        return createRunner(fn, failureHandler);
      },
      withFailureHandler(fn) {
        return createRunner(successHandler, fn);
      }
    };

    return new Proxy(runner, {
      get(target, prop) {
        if (prop in target) return target[prop];
        if (typeof prop !== "string") return undefined;

        return function (...args) {
          callGas(prop, args)
            .then((result) => {
              if (typeof successHandler === "function") successHandler(result);
            })
            .catch((err) => {
              if (typeof failureHandler === "function") {
                failureHandler(err);
              } else {
                console.error(`[GAS API Error: ${prop}]`, err);
              }
            });
        };
      }
    });
  }

  window.google = window.google || {};
  window.google.script = window.google.script || {};
  window.google.script.run = createRunner(null, null);
})();
