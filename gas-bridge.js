/**
 * gas-bridge.js
 * Bridge GitHub Pages -> Google Apps Script Web App (/exec).
 * Mendukung JSONP untuk aksi baca dan POST untuk aksi tulis/mutasi.
 */
window.GAS_API_URL = "https://script.google.com/macros/s/AKfycbxTy6a5XK93i6jpUBp6JzaSP6r2rGtoRa2yMGnGWiLs-Y2_7qdxw9x4DBEkbg-0Zoby/exec";

(function () {
  const READ_ACTIONS = new Set([
    "getInitData",
    "getMuridDanPresensiByKelas",
    "getRekapMatriksBulanan",
    "getDataGuruWaliMurid",
    "getKitabSuciRiwayat",
    "getKelasBelumPresensi",
    "cekStatusPresensi",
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
    if (!url || url.includes("GANTI_WITH_DEPLOYMENT_ID")) return "";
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
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    });
  }

  function jsonpGet_(endpoint, fnName, args, timeoutMs) {
    const limit = timeoutMs || 15000;
    return new Promise((resolve, reject) => {
      const cbName = "__gasCb_" + Date.now() + "_" + Math.floor(Math.random() * 1e6);
      const script = document.createElement("script");
      let settled = false;

      function cleanup() {
        if (script.parentNode) script.parentNode.removeChild(script);
        try { delete window[cbName]; } catch (_) { window[cbName] = undefined; }
      }

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error("Timeout memanggil " + fnName));
      }, limit);

      window[cbName] = (payload) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cleanup();
        resolve(payload || {});
      };

      const params = new URLSearchParams({
        action: fnName,
        args: JSON.stringify(args || []),
        callback: cbName,
        _ts: String(Date.now())
      });

      script.async = true;
      script.src = endpoint + (endpoint.indexOf("?") >= 0 ? "&" : "?") + params.toString();
      script.onerror = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cleanup();
        reject(new Error("Gagal memuat JSONP untuk " + fnName));
      };

      (document.head || document.documentElement).appendChild(script);
    });
  }

  window.callGas_ = function (fnName) {
    const args = Array.prototype.slice.call(arguments, 1);

    if (
      window.google &&
      window.google.script &&
      window.google.script.run &&
      typeof window.google.script.run[fnName] === "function"
    ) {
      return new Promise((resolve, reject) => {
        window.google.script.run
          .withFailureHandler(reject)
          .withSuccessHandler((res) => resolve(res || {}))[fnName].apply(null, args);
      });
    }

    const endpoint = getEndpoint_();
    if (!endpoint) {
      return Promise.reject(new Error("URL Web App (/exec) belum dikonfigurasi di gas-bridge.js."));
    }

    if (READ_ACTIONS.has(fnName)) {
      return jsonpGet_(endpoint, fnName, args).catch(() => postJson_(endpoint, fnName, args));
    }

    return postJson_(endpoint, fnName, args).then((res) => {
      if (typeof window.bersihkanCacheAplikasi === "function") {
        window.bersihkanCacheAplikasi();
      }
      return res || {};
    });
  };
})();
