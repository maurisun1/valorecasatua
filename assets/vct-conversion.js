/*! ValoreCasaTua — nav CTA contestuale, WA prefill, tracking form */
(function () {
  if (window.__vctConversionReady) return;
  window.__vctConversionReady = true;

  var path = (location.pathname || "/").replace(/\/+$/, "") || "/";

  var NAV = {
    "/verifica-casa": { text: "Verifica gratis", href: "#score" },
    "/conviene-ristrutturare": { text: "Scopri se conviene", href: "#calcolatore" },
    "/affitto-breve-vs-transitorio": { text: "Calcola rendimento", href: "#calcolatore" },
    "/checklist-documenti-vendere-casa": { text: "Scarica la checklist", href: "#form" },
    "/classe-energetica-valore-casa": { text: "Calcola il valore", href: "/#form" },
    "/vendere-casa-ricevuta-in-donazione": { text: "Verifica situazione", href: "#form" },
    "/risorse": { text: "Calcola il valore", href: "/#form" },
    "/": { text: "Calcola il valore", href: "#form" }
  };

  var WA_MSG = {
    "/verifica-casa": "Ciao, vorrei il Check-Up Pre Vendita per il mio immobile.",
    "/conviene-ristrutturare": "Ciao, vorrei un orientamento su se conviene ristrutturare prima di vendere.",
    "/affitto-breve-vs-transitorio": "Ciao, vorrei confrontare affitto breve, transitorio e 4+4 per il mio immobile.",
    "/checklist-documenti-vendere-casa": "Ciao, vorrei la checklist documenti per vendere casa.",
    "/classe-energetica-valore-casa": "Ciao, vorrei capire quanto la classe energetica incide sul valore della mia casa.",
    "/vendere-casa-ricevuta-in-donazione": "Ciao, vorrei verificare la vendita di una casa ricevuta in donazione.",
    "/casa-separazione-divorzio-lombardia": "Ciao, vorrei un orientamento su valore e scenari della casa in separazione.",
    "/casa-ereditata-divisione-eredi-lombardia": "Ciao, vorrei un orientamento su casa ereditata e divisione tra eredi.",
    "/vendere-casa-da-soli": "Ciao, vorrei capire se sto vendendo al valore giusto da solo.",
    "/": "Ciao, vorrei il valore indicativo della mia casa."
  };

  function navConfig() {
    if (NAV[path]) return NAV[path];
    if (path.indexOf("/guide/") === 0) return { text: "Calcola il valore", href: "/#form" };
    if (document.querySelector("#form, .vct-lead-section form, form.lead-form")) {
      return { text: "Voglio l'analisi di mercato", href: "#form" };
    }
    return { text: "Calcola il valore", href: "/#form" };
  }

  function waMessage() {
    if (WA_MSG[path]) return WA_MSG[path];
    var h1 = (document.querySelector("h1") || {}).textContent || "";
    h1 = h1.replace(/\s+/g, " ").trim().slice(0, 80);
    if (h1) return "Ciao, scrivo da ValoreCasaTua.it riguardo: " + h1;
    return WA_MSG["/"];
  }

  function enhanceNavCta() {
    var cfg = navConfig();
    document.querySelectorAll("a.nav-cta").forEach(function (a) {
      a.textContent = cfg.text;
      a.setAttribute("href", cfg.href);
      a.setAttribute("data-vct-cta", "nav");
    });
  }

  function enhanceWhatsApp() {
    var msg = encodeURIComponent(waMessage());
    var base = "https://wa.me/393516292353";
    document.querySelectorAll('a[href*="wa.me/393516292353"], a[href*="whatsapp"]').forEach(function (a) {
      var href = a.getAttribute("href") || "";
      if (href.indexOf("text=") !== -1) return;
      if (href === "#" || href.indexOf("javascript:") === 0) return;
      a.setAttribute("href", base + "?text=" + msg);
      a.setAttribute("data-vct-cta", "whatsapp");
    });
  }

  function trackClicks() {
    document.addEventListener("click", function (e) {
      var a = e.target.closest("a, button");
      if (!a || typeof window.vctTrack !== "function") return;
      var href = a.getAttribute("href") || "";
      var text = (a.textContent || "").replace(/\s+/g, " ").trim().slice(0, 80);
      if (a.classList.contains("nav-cta") || a.getAttribute("data-vct-cta") === "nav") {
        window.vctTrack("nav_cta_click", { cta_text: text, destination: href });
      }
      if (/wa\.me|whatsapp/i.test(href) || a.classList.contains("wa-float") || a.classList.contains("wa-btn")) {
        window.vctTrack("whatsapp_click", { location: a.className || "link", cta_text: text });
      }
      if (a.matches(".hero-main-cta, .btn-primary, .vct-bridge-cta, .vct-lead-btn, .cta, .btn-calc, .btn-next")) {
        window.vctTrack("cta_click", {
          cta_id: a.id || "",
          cta_text: text,
          location: (a.className || "").toString().slice(0, 60)
        });
      }
    }, true);
  }

  function trackForms() {
    document.querySelectorAll("form").forEach(function (form) {
      form.addEventListener("submit", function () {
        if (typeof window.vctTrack !== "function") return;
        var name = form.getAttribute("name") || form.id || "lead_form";
        window.vctTrack("lead_submit_attempt", { form_id: name });
      });
      var first = form.querySelector("input:not([type=hidden]), select, textarea");
      if (first) {
        first.addEventListener("focus", function once() {
          if (typeof window.vctTrack === "function") {
            window.vctTrack("lead_form_start", {
              form_id: form.getAttribute("name") || form.id || "lead_form",
              first_field: first.name || first.id || ""
            });
          }
          first.removeEventListener("focus", once);
        });
      }
    });
  }


  // Invio moduli alla "portineria" del sito (/api/lead), che controlla e inoltra al flusso automatico Make
  var VCT_HOOK = "/api/lead";
  var VCT_T0 = Date.now();
  window.VCT_HOOK = VCT_HOOK;

  function val(data, k) { var v = data.get(k); return v == null ? "" : String(v).trim(); }

  function buildPayload(form) {
    var data = new FormData(form);
    var origine = val(data, "origine") || form.getAttribute("name") || document.title.split("|")[0].trim();
    var extra = [];
    ["riepilogo", "locali", "zona"].forEach(function (k) { var v = val(data, k); if (v) extra.push(k + ": " + v); });
    var msg = val(data, "messaggio");
    if (extra.length) msg = (msg ? msg + " · " : "") + extra.join(" · ");
    var out = {
      pagina: origine + " (" + path + ")",
      situazione: val(data, "_subject"),
      nome: val(data, "nome"),
      email: val(data, "email"),
      whatsapp: val(data, "telefono"),
      indirizzo: val(data, "comune") || val(data, "zona"),
      tipo: val(data, "tipo"),
      mq: val(data, "mq"),
      messaggio: msg,
      privacy: data.get("privacy") ? "sì" : "",
      guida_path: path === "/" ? "/guide/" : path + "/"
    };
    var hp = val(data, "hp");
    if (hp) out.hp = hp;
    out._t = String(Date.now() - VCT_T0);
    return out;
  }

  window.vctSendLead = function (payload) {
    return fetch(VCT_HOOK, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
      .then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r; });
  };

  function ajaxForms() {
    document.querySelectorAll('form[action="/api/lead"]').forEach(function (form) {
      form.addEventListener("submit", function (e) {
        if (!window.fetch || !window.FormData) return;
        e.preventDefault();
        var btn = form.querySelector('button[type="submit"], input[type="submit"]');
        var label = btn ? btn.innerHTML : "";
        if (btn) { btn.disabled = true; btn.innerHTML = "Invio in corso…"; }
        var payload = buildPayload(form);
        var origine = payload.pagina;
        var nome = (payload.nome || "").split(" ")[0];
        var next = form.querySelector('input[name="_next"]');
        window.vctSendLead(payload)
          .then(function () {
            if (typeof window.vctTrack === "function") window.vctTrack("lead_submit_success", { form_id: origine });
            if (next && /grazie-checklist/.test(next.value)) { location.href = "/grazie-checklist/"; return; }
            var wa = "https://wa.me/393516292353?text=" + encodeURIComponent("Ciao, sono " + (nome || "") + ". Ho appena inviato una richiesta da ValoreCasaTua.it e vorrei farmi seguire nella vendita.");
            var box = document.createElement("div");
            box.className = "vct-thanks";
            box.setAttribute("role", "status");
            box.innerHTML = '<p style="font-size:12px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#1a7a6f;margin:0 0 8px">Richiesta ricevuta</p>' +
              '<h3 style="margin:0 0 10px;font-size:1.4rem;color:#0c2334">Fatto' + (nome ? " " + nome.replace(/[<>&"]/g, "") : "") + '! Ti abbiamo inviato il riepilogo via email.</h3>' +
              '<p style="margin:0 0 16px;color:#1a2e3b;line-height:1.6">Controlla la tua casella, anche nello spam. Vuoi farti seguire nella vendita? Scrivici su WhatsApp.</p>' +
              '<a href="' + wa + '" target="_blank" rel="noopener" class="vct-lead-btn" style="display:inline-block;background:#25D366;color:#fff">Scrivici su WhatsApp →</a>';
            box.style.cssText = "background:#fff;border:1px solid rgba(26,122,111,.35);border-radius:18px;padding:26px 24px;box-shadow:0 10px 30px rgba(12,35,52,.10)";
            form.parentNode.replaceChild(box, form);
            box.scrollIntoView({ behavior: "smooth", block: "center" });
          })
          .catch(function () {
            if (btn) { btn.disabled = false; btn.innerHTML = label; }
            if (typeof window.vctTrack === "function") window.vctTrack("lead_submit_error", { form_id: origine });
            alert("Invio non riuscito. Riprova oppure scrivici su WhatsApp al 351 629 2353.");
          });
      });
    });
  }


  // Guide: riquadro WhatsApp con logo e payoff + pulsante fisso (dic 2026)
  function guideWhatsApp() {
    var prose = document.querySelector(".guide-prose");
    if (!prose) return;
    var h1 = document.querySelector("h1");
    var titolo = h1 ? h1.textContent.replace(/\s+/g, " ").trim().slice(0, 90) : document.title.split("|")[0].trim();
    var href = "https://wa.me/393516292353?text=" + encodeURIComponent("Ciao Maurizio, ho letto la guida su \u201c" + titolo + "\u201d su ValoreCasaTua e vorrei un consiglio.");
    var icon = '<i class="fa-brands fa-whatsapp" aria-hidden="true"></i>';

    var firstH2 = prose.querySelector("h2");
    if (firstH2 && !document.querySelector(".vct-wa-box")) {
      var box = document.createElement("aside");
      box.className = "vct-wa-box";
      box.setAttribute("aria-label", "Contatto WhatsApp");
      box.style.cssText = "margin:0 0 28px;padding:22px 22px 20px;background:#fff;border:1px solid rgba(26,122,111,.28);border-radius:18px;box-shadow:0 10px 28px rgba(12,35,52,.08)";
      box.innerHTML =
        '<div style="display:flex;align-items:center;gap:12px;margin:0 0 14px">' +
          '<img src="/assets/brand/logo-mark.svg?v=20261216" width="44" height="44" alt="Logo ValoreCasaTua" style="width:44px;height:44px;flex:none;display:block">' +
          '<span style="display:block;line-height:1">' +
            '<span style="display:block;font-family:Georgia,\'Times New Roman\',serif;font-size:20px;font-weight:600;letter-spacing:-.02em;color:#0c2334">Valore<b style="color:#1a7a6f;font-weight:600">Casa</b><i style="color:#2f9488;font-weight:500">Tua</i>.it<sup style="font-size:.5em;color:#7a5c10;font-weight:700">\u2122</sup></span>' +
            '<span style="display:block;margin-top:5px;font-size:10px;letter-spacing:.18em;text-transform:uppercase;font-weight:700;color:#7a5c10">Pi\u00f9 informazioni \u00b7 Pi\u00f9 consapevolezza \u00b7 Pi\u00f9 valore</span>' +
          '</span>' +
        '</div>' +
        '<p style="margin:0 0 14px;font-size:16px;line-height:1.55;color:#1a2e3b">Hai un dubbio sulla tua situazione? Scrivi a Maurizio su WhatsApp: rispondo personalmente.</p>' +
        '<a href="' + href + '" target="_blank" rel="noopener" class="vct-wa-btn" style="display:inline-flex;align-items:center;gap:10px;background:#25D366!important;color:#fff!important;text-decoration:none;font-weight:800;font-size:16px;padding:13px 22px;border-radius:999px;box-shadow:0 8px 20px rgba(37,211,102,.28)">' + icon + ' Scrivi a Maurizio su WhatsApp</a>';
      firstH2.parentNode.insertBefore(box, firstH2);
    }

    if (!document.querySelector(".wa-float, .vct-wa-float")) {
      var f = document.createElement("a");
      f.className = "vct-wa-float";
      f.href = href;
      f.target = "_blank";
      f.rel = "noopener";
      f.setAttribute("aria-label", "Scrivi a Maurizio su WhatsApp");
      f.innerHTML = icon;
      f.style.cssText = "position:fixed!important;bottom:20px;right:20px;z-index:90;width:56px;height:56px;border-radius:50%;background:#25D366!important;color:#fff!important;display:flex;align-items:center;justify-content:center;font-size:28px;text-decoration:none;box-shadow:0 12px 30px rgba(37,211,102,.35);opacity:1!important;pointer-events:auto!important";
      document.body.appendChild(f);
    }
  }

  function ready(fn) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn);
    else fn();
  }

  ready(function () {
    enhanceNavCta();
    guideWhatsApp();
    enhanceWhatsApp();
    trackClicks();
    trackForms();
    ajaxForms();
    if (typeof window.vctTrack === "function") {
      window.vctTrack("page_context", { tool_path: path });
    }
  });
})();
