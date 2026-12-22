// Přehrávač YouTube se načte až po kliknutí. Bez JavaScriptu vedou odkazy přímo na YouTube.
const plakat = document.querySelector(".plakat");
const okno = plakat.querySelector(".okno");
const spustit = plakat.querySelector(".spustit");
const cas = s => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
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

document.querySelectorAll("a[data-start]").forEach(odkaz => odkaz.addEventListener("click", e => {
  if (e.ctrlKey || e.shiftKey || e.altKey || e.metaKey) return;
  e.preventDefault();
  pustit(odkaz.dataset.start);
}));

new IntersectionObserver(([z]) => { videt = z.isIntersecting; mini(); }, {threshold: .15}).observe(plakat);

// Odkaz z jiné stránky (#t=1403) nastaví tlačítko na správné místo. Video se samo nespustí.
function zAdresy() {
  const t = location.hash.match(/^#t=(\d+)$/);
  if (!t || !spustit.isConnected || !plakat.dataset.video) return;
  spustit.dataset.start = t[1];
  spustit.querySelector(".napis").textContent = "Přehrát od " + cas(+t[1]);
  spustit.querySelector("small").hidden = true;
  spustit.href = `https://www.youtube.com/watch?v=${plakat.dataset.video}&t=${t[1]}s`;
  scrollTo(0, 0);
}
zAdresy();
addEventListener("hashchange", zAdresy);

// Přepis: zavření vrátí čtenáře k nadpisu.
document.querySelector(".zavrit")?.addEventListener("click", () => { document.querySelector("#prepis details").open = false; });
if (location.hash.startsWith("#k-") || location.hash === "#prepis") {
  const d = document.querySelector("#prepis details");
  if (d) { d.open = true; document.getElementById(location.hash.slice(1))?.scrollIntoView(); }
}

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
  const hlavni = okno.querySelector("iframe");
  if (e.source === ukazka.ramec.contentWindow ? stav === 0 : hlavni && e.source === hlavni.contentWindow && stav === 1) zavritUkazku();
});

document.querySelectorAll("a[data-ukazka]").forEach(odkaz => odkaz.addEventListener("click", e => {
  if (e.ctrlKey || e.shiftKey || e.altKey || e.metaKey) return;
  e.preventDefault();
  zavritUkazku();
  // Rozhovor se zastaví na místě, kde byl, a malý přehrávač se vrátí nahoru.
  okno.querySelector("iframe")?.contentWindow.postMessage('{"event":"command","func":"pauseVideo","args":[]}', YT);
  if (hraje) { zavreno = true; mini(); }
  const karta = odkaz.closest("li");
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
}));
