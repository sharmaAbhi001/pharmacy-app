// Shared behaviour for the sample sites: personal details from the link, booking form, small messages.
// Nothing typed here leaves the page. There is no server behind these samples.
const Kit = (() => {
  const q = new URLSearchParams(location.search);
  const clean = (k, n) => (q.get(k) || "").replace(/[<>]/g, "").trim().slice(0, n);
  const root = document.documentElement;
  const me = {
    name: clean("name", 48) || root.dataset.name || "Aapka Hospital",
    city: clean("city", 32) || "Your City",
    phone: clean("phone", 18).replace(/[^\d+ ]/g, "") || "",
  };
  const shownPhone = me.phone || "98XXX XXXXX";
  const digits = () => { const d = me.phone.replace(/\D/g, ""); return d.length === 10 ? "91" + d : d; };
  const el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; };

  function fill(scope = document) {
    scope.querySelectorAll("[data-fill]").forEach((n) => { n.textContent = n.dataset.fill === "phone" ? shownPhone : me[n.dataset.fill]; });
  }
  let timer;
  function say(text) {
    let t = document.querySelector(".kit-say");
    if (!t) { t = el('<p class="kit-say" role="status"></p>'); document.body.append(t); }
    const host = document.querySelector("dialog[open]") || document.body; host.append(t);
    t.textContent = text; t.classList.add("on"); clearTimeout(timer); timer = setTimeout(() => t.classList.remove("on"), 4200);
  }
  function call() { if (me.phone) location.href = "tel:" + me.phone.replace(/\s/g, ""); else say("On the real site this button calls your number."); }
  function whatsapp(text) {
    if (digits().length >= 11) window.open("https://wa.me/" + digits() + "?text=" + encodeURIComponent(text), "_blank", "noopener");
    else say("On the real site this opens your WhatsApp with the message ready.");
  }
  const days = (n = 6) => Array.from({ length: n }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i + 1); return d; }).filter((d) => d.getDay() !== 0);
  const fmt = (d, o = { weekday: "short", day: "numeric", month: "short" }) => d.toLocaleDateString("en-IN", o);

  let dlg;
  function book(what = "General OPD", kind = "appointment") {
    dlg?.remove();
    const slots = ["10:00 am", "11:30 am", "1:00 pm", "5:00 pm", "6:30 pm"];
    dlg = el(`<dialog class="kit-dialog" aria-labelledby="kit-h"><form method="dialog">
      <div class="kit-top"><h2 id="kit-h"></h2><button type="button" class="kit-x" aria-label="Close">✕</button></div>
      <fieldset><legend>Day</legend><div class="kit-chips">${days(7).map((d, i) => `<label><input type="radio" name="day" value="${fmt(d)}" ${i ? "" : "checked"}><span>${fmt(d)}</span></label>`).join("")}</div></fieldset>
      <fieldset><legend>Time</legend><div class="kit-chips">${slots.map((s, i) => `<label><input type="radio" name="slot" value="${s}" ${i ? "" : "checked"}><span>${s}</span></label>`).join("")}</div></fieldset>
      <label class="kit-f">Patient name<input name="who" required autocomplete="off" maxlength="60"></label>
      <label class="kit-f">Mobile number<input name="mob" required inputmode="numeric" pattern="[0-9 ]{10,12}" title="10 digit mobile number" autocomplete="off"></label>
      <button class="kit-go">Book ${kind}</button></form></dialog>`);
    dlg.querySelector("h2").textContent = what;
    document.body.append(dlg);
    dlg.querySelector(".kit-x").onclick = () => dlg.close();
    dlg.onclick = (e) => { if (e.target === dlg) dlg.close(); };
    dlg.querySelector("form").onsubmit = (e) => {
      e.preventDefault(); const f = new FormData(e.target);
      const done = el(`<div class="kit-done"><h2 tabindex="-1">Booked</h2><dl><dt>For</dt><dd></dd><dt>Patient</dt><dd></dd><dt>When</dt><dd></dd><dt>Token</dt><dd></dd></dl><p>This is a sample. No booking was sent.</p><button class="kit-go" type="button">Close</button></div>`);
      [what, f.get("who"), `${f.get("day")}, ${f.get("slot")}`, String(7 + Math.floor(Math.random() * 20))].forEach((v, i) => { done.querySelectorAll("dd")[i].textContent = v; });
      done.querySelector("button").onclick = () => dlg.close();
      e.target.replaceWith(done); done.querySelector("h2").focus();
    };
    dlg.showModal();
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-book],[data-call],[data-wa]"); if (!b) return;
    if (b.dataset.book !== undefined) book(b.dataset.book || undefined);
    else if (b.dataset.call !== undefined) call();
    else whatsapp(b.dataset.wa || "Hello, I need some help.");
  });
  document.addEventListener("DOMContentLoaded", () => {
    fill(); document.title = me.name + (me.city !== "Your City" ? ", " + me.city : "") + " (sample design)";
    document.body.append(el('<p class="kit-sample">Sample design. Names, prices and timings are examples.</p>'));
  });
  return { me, el, fill, say, book, whatsapp, call, fmt, shownPhone };
})();
