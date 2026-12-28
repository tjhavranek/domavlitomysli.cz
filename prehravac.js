// Přehrávač YouTube se načte až po kliknutí. Bez JavaScriptu vedou odkazy přímo na YouTube.
const plakat = document.querySelector(".plakat");
const okno = plakat?.querySelector(".okno");
const spustit = plakat?.querySelector(".spustit");
const prepis = document.querySelector("#prepis details");
const dve = n => String(n).padStart(2, "0");
const cas = s => s >= 3600 ? Math.floor(s / 3600) + ":" + dve(Math.floor(s % 3600 / 60)) + ":" + dve(s % 60) : Math.floor(s / 60) + ":" + dve(s % 60);
let hraje = false, zavreno = false, videt = true;

function mini() {
  const zapnout = hraje && !videt && !zavreno;
  plakat.classList.toggle("mini", zapnout);
  document.documentElement.classList.toggle("mini-otevrene", zapnout);
}

function pustit(start) {
  const video = plakat.dataset.video;
  if (!video) return plakat.scrollIntoView({block: "center"});
  zavritUkazku();
  const ramec = document.createElement("iframe");
  ramec.title = "Přehrávač YouTube – " + document.querySelector("h1").textContent.trim();
  ramec.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
  ramec.allowFullscreen = true;
  ramec.referrerPolicy = "strict-origin-when-cross-origin";
  ramec.src = `https://www.youtube-nocookie.com/embed/${video}?autoplay=1&playsinline=1&enablejsapi=1&start=${start}`;
  poslouchat(ramec);
  const zavrit = document.createElement("button");
  zavrit.className = "zavrit-mini";
  zavrit.type = "button";
  zavrit.ariaLabel = "Vrátit video na své místo";
  zavrit.textContent = "×";
  zavrit.onclick = () => { zavreno = true; mini(); };
  okno.replaceChildren(ramec, zavrit);
  hraje = true;
  zavreno = false;
  mini();
}

// Dokud chybí video, stejný odkaz #t= otevře pasáž ve čtivém přepisu.
// Přednost má začátek kapitoly. Některé odkazy mají vteřinu předstihu.
function cistOd(s) {
  const radky = [...prepis.querySelectorAll(".r a[data-start]")];
  if (!radky.length) return;
  const kapitola = prepis.querySelector("#k-" + s);
  const radek = radky.find(a => +a.dataset.start === s)
    || radky.findLast(a => +a.dataset.start <= s + 1) || radky[0];
  prepis.open = true;
  prepis.querySelector(".vybrano")?.classList.remove("vybrano");
  const odstavec = kapitola?.nextElementSibling || radek.parentElement;
  odstavec.classList.add("vybrano");
  odstavec.querySelector("a")?.focus({preventScroll: true});
  (kapitola || odstavec).scrollIntoView({behavior: "instant"});
}

document.querySelectorAll("a[data-start]").forEach(odkaz => odkaz.addEventListener("click", e => {
  if (e.ctrlKey || e.shiftKey || e.altKey || e.metaKey) return;
  if (!plakat.dataset.video && prepis) {
    if (odkaz.hash && odkaz.hash === location.hash) cistOd(+odkaz.dataset.start);
    return;
  }
  e.preventDefault();
  pustit(odkaz.dataset.start);
}));

if (plakat) new IntersectionObserver(([z]) => { videt = z.isIntersecting; mini(); }, {threshold: .15}).observe(plakat);

// Odkaz z jiné stránky (?t=1403 nebo #t=1403) nastaví tlačítko na správné místo. Video se samo nespustí.
function zAdresy() {
  const t = location.hash
    ? location.hash.match(/^#t=(\d+)$/)
    : new URLSearchParams(location.search).get("t")?.match(/^(\d+)$/);
  if (!t || !spustit?.isConnected) return;
  if (!plakat.dataset.video) {
    if (prepis) cistOd(+t[1]);
    return;
  }
  spustit.dataset.start = t[1];
  spustit.querySelector(".napis").textContent = "Přehrát od " + cas(+t[1]);
  spustit.querySelector("small").hidden = true;
  spustit.href = `https://www.youtube.com/watch?v=${plakat.dataset.video}&t=${t[1]}s`;
  scrollTo(0, 0);
}
zAdresy();
addEventListener("hashchange", zAdresy);

// Odkaz v obsahu otevře přepis stejně jako přímá adresa. Zavření vrátí čtenáře k nadpisu.
if (prepis) {
  document.querySelector('.obsah a[href="#prepis"]')?.addEventListener("click", e => {
    if (!e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey) prepis.open = true;
  });
  prepis.querySelector(".zavrit")?.addEventListener("click", () => { prepis.open = false; });
  if (location.hash.startsWith("#k-") || location.hash.startsWith("#p-") || location.hash === "#prepis") {
    prepis.open = true;
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }
}

// Bez JavaScriptu zůstává odkaz na velkou fotografii.
document.querySelectorAll("a.zvetsit").forEach(a => a.addEventListener("click", e => {
  if (e.ctrlKey || e.shiftKey || e.altKey || e.metaKey || !window.HTMLDialogElement) return;
  e.preventDefault();
  const foto = new Image(), dialog = document.createElement("dialog"), zavrit = document.createElement("button");
  foto.src = a.href;
  foto.alt = a.querySelector("img").alt;
  dialog.className = "fotografie";
  dialog.ariaLabel = foto.alt;
  zavrit.textContent = "Zavřít fotografii";
  dialog.append(foto, zavrit);
  document.body.append(dialog);
  dialog.addEventListener("close", () => dialog.remove());
  dialog.addEventListener("click", () => dialog.close());
  dialog.showModal();
}));

// Krátké ukázky: svislé video se pustí přímo v kartě, zase až po kliknutí. Hraje vždy jen jedno video.
const YT = "https://www.youtube-nocookie.com";
let ukazka = null;

function zavritUkazku() {
  if (!ukazka) return;
  ukazka.okno.replaceChildren(ukazka.odkaz);
  ukazka = null;
}

// Přehrávač YouTube pak hlásí svůj stav (je k tomu potřeba enablejsapi=1 v jeho adrese).
function poslouchat(ramec) {
  ramec.addEventListener("load", () => ramec.contentWindow.postMessage('{"event":"listening","id":1,"channel":"widget"}', YT));
}

addEventListener("message", e => {
  if (!ukazka || e.origin !== YT) return;
  let stav;
  try { stav = JSON.parse(e.data).info.playerState; } catch { return; }
  const hlavni = okno?.querySelector("iframe");
  if (e.source === ukazka.ramec.contentWindow ? stav === 0 : hlavni && e.source === hlavni.contentWindow && stav === 1) zavritUkazku();
});

// Jeden časovač i na stránce otevřené přes půlnoc. Po návratu ze spánku čas znovu ověříme.
let budik;
function vydatUkazky() {
  clearTimeout(budik);
  let pristi = Infinity;
  for (const kryt of document.querySelectorAll("[data-vydani]")) {
    const {vydani, id, url, delka, popis} = kryt.dataset;
    const cas = Date.parse(vydani);
    if (!Number.isFinite(cas)) continue;
    if (cas > Date.now()) {
      pristi = Math.min(pristi, cas);
      continue;
    }
    const a = document.createElement("a");
    a.className = kryt.className;
    a.dataset.ukazka = id;
    a.href = url;
    a.setAttribute("aria-label", popis);
    kryt.closest(".klip")?.querySelector(".termin")?.remove();
    const znak = document.createElement("span");
    znak.className = "ukazka-znak";
    znak.textContent = delka;
    znak.classList.add("s-prehranim");
    a.append(kryt.querySelector("picture"), znak);
    kryt.replaceWith(a);
  }
  if (Number.isFinite(pristi)) budik = setTimeout(vydatUkazky, Math.min(2147483647, pristi - Date.now()));
}
vydatUkazky();
addEventListener("pageshow", vydatUkazky);
document.addEventListener("visibilitychange", vydatUkazky);

document.addEventListener("click", e => {
  const odkaz = e.target.closest("a[data-ukazka]");
  if (!odkaz) return;
  if (e.ctrlKey || e.shiftKey || e.altKey || e.metaKey) return;
  e.preventDefault();
  zavritUkazku();
  // Rozhovor se zastaví na místě, kde byl, a malý přehrávač se vrátí nahoru.
  okno?.querySelector("iframe")?.contentWindow.postMessage('{"event":"command","func":"pauseVideo","args":[]}', YT);
  if (hraje) { zavreno = true; mini(); }
  const karta = odkaz.closest(".ukazka, .klip");
  const ramec = document.createElement("iframe");
  ramec.title = "Přehrávač YouTube – ukázka: " + karta.querySelector("h3").textContent.trim();
  ramec.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
  ramec.allowFullscreen = true;
  ramec.referrerPolicy = "strict-origin-when-cross-origin";
  ramec.src = `${YT}/embed/${odkaz.dataset.ukazka}?autoplay=1&playsinline=1&rel=0&enablejsapi=1`;
  poslouchat(ramec);
  ukazka = {okno: odkaz.parentElement, odkaz, ramec};
  ukazka.okno.replaceChildren(ramec);
  ramec.focus();
  // Adresa teď vede přímo k téhle ukázce, takže ji návštěvník pošle dál obyčejným Sdílet.
  history.replaceState(null, "", "#" + karta.id);
});

// Posun výběru na úvodu zůstává dostupný i bez tažení prstem.
const rada = document.querySelector("#rada-ukazek");
if (rada) {
  const sipky = document.querySelector(".sipky-ukazek");
  const [predchozi, dalsi] = sipky.querySelectorAll("button");
  const karty = [...rada.children];
  const maximum = () => rada.scrollWidth - rada.clientWidth;
  const poloha = karta => Math.min(karta.offsetLeft - karty[0].offsetLeft, maximum());

  // Při skoku na kotvu někdy prohlížeč nechá na kraji jen kus náhledu.
  // Svislé posunutí, historii a fokus dál obstará běžný odkaz.
  function srovnatUkazku() {
    const cil = rada.querySelector(".ukazka:target");
    if (cil && maximum() > 1) rada.scrollTo({left: poloha(cil), behavior: "instant"});
  }
  addEventListener("pageshow", srovnatUkazku);
  addEventListener("hashchange", srovnatUkazku);
  document.querySelectorAll(".k-ukazkam").forEach(a => a.addEventListener("click", e => {
    if (location.hash === a.hash && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) requestAnimationFrame(srovnatUkazku);
  }));

  function stavSipek() {
    sipky.hidden = maximum() <= 1;
    predchozi.setAttribute("aria-disabled", rada.scrollLeft <= 1);
    dalsi.setAttribute("aria-disabled", rada.scrollLeft >= maximum() - 1);
  }

  for (const tlacitko of [predchozi, dalsi]) {
    tlacitko.addEventListener("click", () => {
      if (tlacitko.getAttribute("aria-disabled") === "true") return;
      const mista = karty.map(poloha);
      const cil = tlacitko === dalsi
        ? mista.find(misto => misto > rada.scrollLeft + 1)
        : mista.findLast(misto => misto < rada.scrollLeft - 1);
      if (cil !== undefined) {
        const omezitPohyb = matchMedia("(prefers-reduced-motion: reduce)").matches;
        rada.scrollTo({left: cil, behavior: omezitPohyb ? "instant" : "smooth"});
      }
    });
  }
  rada.addEventListener("scroll", stavSipek, {passive: true});
  new ResizeObserver(stavSipek).observe(rada);
  stavSipek();
}
