/**
 * gas-bridge.js
 * Bridge untuk menghubungkan frontend GitHub Pages ke Google Apps Script Web App (/exec).
 * Kompatibel dengan callGas_(fnName, ...args) di index.html.
 */
window.GAS_API_URL = "https://script.google.com/macros/s/AKfycbz-1XpvajEMOsjfHSrsJCmt1nWdj2u2T8QoUdg12UdSzXwJXm9fFAWdG2RjewsIKVii/exec";

(function () {
  const READ_ACTIONS = new Set([
    "getInitData",
    "getKelasBelumPresensi",
    "cekStatusPresensi",
    "getMuridDanPresensiByKelas",
    "getProfilPelanggaranMurid",
    "getMonitoringIndividu",
    "getDataSubMenuKokulikuler",
    "getRekapHapalanQuran",
    "getRekapBulananKokulikuler",
    "getRekapHarianSemuaKelas",
    "getDashboardBulananSekolah",
    "getRekapNominatifBulanan"
  ]);

  function getEndpoint_() {
    const url = String(window.GAS_API_URL || "").trim();
    if (!url || url.includes("GANTI_WITH_DEPLOYMENT_ID")) {
      return "";
    }
    return url;
  }

  function postJson_(endpoint, fnName, args) {
    return fetch(endpoint, {
      method: "POST",
      mode: "cors",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: fnName, args: args || [] })
    }).then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    });
  }

  function jsonpGet_(endpoint, fnName, args, timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
      const cbName = `__gasCb_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
      const script = document.createElement("script");
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error(`Timeout memanggil ${fnName}`));
      }, timeoutMs);

      function cleanup() {
        clearTimeout(timer);
        try {
          delete window[cbName];
        } catch (_) {
          window[cbName] = undefined;
        }
        if (script.parentNode) script.parentNode.removeChild(script);
      }

      window[cbName] = (payload) => {
        cleanup();
        resolve(payload);
      };

      const params = new URLSearchParams({
        action: fnName,
        args: JSON.stringify(args || []),
        callback: cbName,
        _ts: String(Date.now())
      });

      script.async = true;
      script.src = `${endpoint}?${params.toString()}`;
      script.onerror = () => {
        cleanup();
        reject(new Error(`Gagal memuat JSONP untuk ${fnName}`));
      };

      (document.head || document.documentElement).appendChild(script);
    });
  }

  window.callGas_ = function (fnName, ...args) {
    if (window.google && window.google.script && window.google.script.run) {
      return new Promise((resolve, reject) => {
        window.google.script.run
          .withFailureHandler(reject)
          .withSuccessHandler(resolve)[fnName](...args);
      });
    }

    const endpoint = getEndpoint_();
    if (!endpoint) {
      return Promise.reject(
        new Error("URL Web App (/exec) belum diisi pada window.GAS_API_URL di gas-bridge.js.")
      );
    }

    if (READ_ACTIONS.has(fnName)) {
      return jsonpGet_(endpoint, fnName, args).catch(() => postJson_(endpoint, fnName, args));
    }

    return postJson_(endpoint, fnName, args).then((res) => {
      if (typeof window.bersihkanCacheAplikasi === "function") {
        window.bersihkanCacheAplikasi();
      }
      return res;
    });
  };
})();
