// FIRST POS landing: the leaning dashboard picture, the closing count, linking a register and the plans.
// Everything here is fictional and stays in this page: nothing is sent or stored.
"use strict";

// What the owner still has to decide. With no portal yet, the purchase window says so instead of
// sending anyone to pay (D18: the landing only opens a link; it never handles money or data).
const CONFIG = {
  portal: "", // e.g. "https://cuenta.<dominio>" once the portal of D18 exists
  contacto: "", // an e-mail address while there is no portal
  precios: { basic: null, standard: null, pro: null }, // { mensual, anual } in COP, set by the owner
  pruebaDias: 14,
};

const $ = (id) => document.getElementById(id);
const pesos = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
const dinero = (n) => pesos.format(n);

// ---- The dashboard picture leans toward the mouse ---------------------------------------
// Only with a mouse and without reduced motion; on touch screens it keeps its resting angle.
const marco = document.querySelector(".vista-marco");
const conRaton = matchMedia("(hover: hover) and (pointer: fine)").matches;
const sinMovimiento = matchMedia("(prefers-reduced-motion: reduce)").matches;
if (marco && conRaton && !sinMovimiento) {
  const zona = document.querySelector(".inicio");
  let cuadro = 0;
  zona.addEventListener("pointermove", (ev) => {
    cancelAnimationFrame(cuadro);
    cuadro = requestAnimationFrame(() => {
      const r = marco.getBoundingClientRect();
      const x = Math.max(-1, Math.min(1, (ev.clientX - (r.left + r.width / 2)) / (r.width / 2)));
      const y = Math.max(-1, Math.min(1, (ev.clientY - (r.top + r.height / 2)) / (r.height / 2)));
      marco.classList.add("activo");
      marco.style.setProperty("--giro-y", (x * 12).toFixed(2) + "deg");
      marco.style.setProperty("--giro-x", (-y * 9).toFixed(2) + "deg");
      marco.style.setProperty("--brillo-x", ((x + 1) * 50).toFixed(1) + "%");
      marco.style.setProperty("--brillo-y", ((y + 1) * 50).toFixed(1) + "%");
    });
  });
  zona.addEventListener("pointerleave", () => {
    cancelAnimationFrame(cuadro);
    marco.classList.remove("activo");
    for (const p of ["--giro-y", "--giro-x", "--brillo-x", "--brillo-y"]) marco.style.removeProperty(p);
  });
}

// ---- Internet switch ------------------------------------------------------------------------
function ponerInternet(con) {
  $("panelInternetTexto").textContent = con
    ? "Con internet: apágalo y mira"
    : "Sin internet: FIRST sigue vendiendo, descontando inventario y cuadrando la caja";
}

// ---- Closing count ----------------------------------------------------------------------------
// A fictional day: the opening float plus the cash taken.
const BASE_CAJA = 50000;
const EFECTIVO_DIA = 236500;
function revisarCorte() {
  const campo = $("corteContado");
  const resultado = $("corteResultado");
  const digitos = campo.value.replace(/\D/g, "");
  resultado.className = "corte-resultado";
  if (!digitos) {
    resultado.textContent = "Base de $ 50.000 más $ 236.500 cobrados en efectivo. Escribe lo que contaste.";
    return;
  }
  const contado = Number(digitos);
  const diferencia = contado - (BASE_CAJA + EFECTIVO_DIA);
  if (diferencia === 0) {
    resultado.textContent = "Cuadra exacto ✓";
    resultado.classList.add("cuadra");
  } else {
    resultado.textContent = `${diferencia > 0 ? "Sobran" : "Faltan"} ${dinero(Math.abs(diferencia))}: queda anotado en el corte.`;
    resultado.classList.add("diferencia");
  }
}
function formatearCampo() {
  const campo = $("corteContado");
  const digitos = campo.value.replace(/\D/g, "").slice(0, 9);
  campo.value = digitos ? Number(digitos).toLocaleString("es-CO") : "";
  revisarCorte();
}

// ---- Linking a second register ----------------------------------------------------------
let uniendo = false;
function unirCaja() {
  const unir = $("unir");
  if (unir.classList.contains("unida")) {
    unir.classList.remove("unida");
    $("unirEscrito").textContent = "____-____";
    $("unirTexto").textContent = "";
    $("unirBoton").textContent = "Unir la segunda caja";
    return;
  }
  if (uniendo) return;
  uniendo = true;
  const codigo = $("unirCodigo").textContent;
  const rapido = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let i = 0;
  const escribir = () => {
    i += 1;
    $("unirEscrito").textContent = codigo.slice(0, i) + "____-____".slice(i);
    if (i < codigo.length) return setTimeout(escribir, rapido ? 0 : 90);
    unir.classList.add("unida");
    $("unirTexto").textContent = "Unida. Las dos cajas venden del mismo inventario.";
    $("unirBoton").textContent = "Verlo otra vez";
    uniendo = false;
  };
  escribir();
}

// ---- Plans ------------------------------------------------------------------------------------
const planes = [
  {
    id: "basic", nombre: "Basic", cajas: 1, para: "Un negocio con una caja que quiere orden desde el primer día.",
    incluye: ["1 caja · 3 usuarios", "Vender, cobrar, devoluciones e historial", "Inventario, clientes y corte de caja", "Respaldos y auditoría"],
  },
  {
    id: "standard", nombre: "Standard", cajas: 3, para: "Negocios con fila, proveedores o más de una caja.",
    incluye: ["Hasta 3 cajas · 10 usuarios", "Todo lo de Basic", "Ventas en espera y pago combinado", "Compras, proveedores y lotes por vencer", "Reportes en Excel o PDF"],
  },
  {
    id: "pro", nombre: "Pro", cajas: 10, para: "Cocinas, panaderías y negocios que producen lo que venden.",
    incluye: ["Hasta 10 cajas · usuarios sin límite", "Todo lo de Standard", "Producción, ingredientes y porcionador", "Contabilidad y reporte para el contador"],
  },
];
let periodo = "mensual";
const sugerido = (cajas) => planes.find((p) => p.cajas >= cajas).id;

function precioDe(plan) {
  const precio = CONFIG.precios[plan.id]?.[periodo];
  return typeof precio === "number" ? precio : null;
}

function pintarPlanes() {
  const cajas = Number($("cuantasCajas").value);
  $("cuantasTexto").textContent = cajas === 1 ? "1 caja" : `${cajas} cajas`;
  const elegido = sugerido(cajas);
  const lista = $("planesLista");
  lista.innerHTML = "";
  for (const plan of planes) {
    const tarjeta = document.createElement("article");
    tarjeta.className = "plan" + (plan.id === elegido ? " sugerido" : "") + (plan.cajas < cajas ? " no-alcanza" : "");
    if (plan.id === elegido) {
      const sello = document.createElement("span");
      sello.className = "plan-sello";
      sello.textContent = "El indicado para ti";
      tarjeta.append(sello);
    }
    const h = document.createElement("h3");
    h.textContent = plan.nombre;
    const para = document.createElement("p");
    para.className = "plan-para";
    para.textContent = plan.para;
    const precio = document.createElement("p");
    const valor = precioDe(plan);
    if (valor === null) {
      precio.className = "plan-precio pendiente";
      precio.textContent = "Precio muy pronto";
    } else {
      precio.className = "plan-precio";
      precio.append(dinero(valor));
      const sufijo = document.createElement("small");
      sufijo.textContent = periodo === "mensual" ? " / mes" : " / año";
      precio.append(sufijo);
    }
    const ul = document.createElement("ul");
    for (const texto of plan.incluye) {
      const li = document.createElement("li");
      li.textContent = texto;
      ul.append(li);
    }
    const motivo = document.createElement("p");
    motivo.className = "plan-motivo";
    motivo.textContent = plan.cajas < cajas ? `Llega hasta ${plan.cajas === 1 ? "1 caja" : plan.cajas + " cajas"}` : "";
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "boton " + (plan.id === elegido ? "boton-primario" : "boton-secundario");
    boton.textContent = `Elegir ${plan.nombre}`;
    boton.addEventListener("click", () => abrirCompra(plan, cajas));
    tarjeta.append(h, para, precio, ul, motivo, boton);
    lista.append(tarjeta);
  }
  $("planesNota").textContent = `Todos los planes incluyen ${CONFIG.pruebaDias} días gratis para probar, actualizaciones y tus datos siempre a salvo.`;
}

function abrirCompra(plan, cajas) {
  $("compraPlan").textContent = plan.nombre;
  const resumen = $("compraResumen");
  resumen.innerHTML = "";
  const valor = precioDe(plan);
  const filas = [
    ["Cajas", plan.cajas === 1 ? "1 caja" : `hasta ${plan.cajas} cajas`],
    ["Pago", periodo === "mensual" ? "mensual" : "anual"],
    ["Precio", valor === null ? "muy pronto" : dinero(valor) + (periodo === "mensual" ? " al mes" : " al año")],
  ];
  if (plan.cajas < cajas) filas.push(["Ojo", `elegiste ${cajas} cajas y este plan llega hasta ${plan.cajas}`]);
  for (const [k, v] of filas) {
    const li = document.createElement("li");
    const s = document.createElement("strong");
    s.textContent = k + ": ";
    li.append(s, v);
    resumen.append(li);
  }
  const seguir = $("compraSeguir");
  if (CONFIG.portal) {
    // D18: the portal reads plan and price from the service, never from this link.
    seguir.href = `${CONFIG.portal}/comprar?plan=${plan.id}&periodo=${periodo}`;
    seguir.textContent = "Continuar al pago";
    seguir.removeAttribute("aria-disabled");
    $("compraNota").textContent = "Pagas en línea y recibes tu código de activación en tu correo. Lo escribes en FIRST y listo.";
  } else if (CONFIG.contacto) {
    seguir.href = `mailto:${CONFIG.contacto}?subject=${encodeURIComponent("Quiero el plan " + plan.nombre + " de FIRST POS")}`;
    seguir.textContent = "Escribirnos";
    seguir.removeAttribute("aria-disabled");
    $("compraNota").textContent = "La compra en línea abre muy pronto. Escríbenos y te ayudamos a empezar.";
  } else {
    seguir.removeAttribute("href");
    seguir.textContent = "Muy pronto";
    seguir.setAttribute("aria-disabled", "true");
    $("compraNota").textContent = "La compra en línea abre muy pronto.";
  }
  $("compra").showModal();
}

// ---- Wiring -----------------------------------------------------------------------------------
pintarPlanes();
$("pieAnio").textContent = String(new Date().getFullYear());
$("panelInternet").addEventListener("change", (ev) => ponerInternet(ev.target.checked));
$("corteContado").addEventListener("input", formatearCampo);
$("unirBoton").addEventListener("click", unirCaja);
$("cuantasCajas").addEventListener("input", pintarPlanes);
document.querySelectorAll("[data-periodo]").forEach((b) => b.addEventListener("click", () => {
  periodo = b.dataset.periodo;
  document.querySelectorAll("[data-periodo]").forEach((x) => {
    x.classList.toggle("activa", x === b);
    x.setAttribute("aria-pressed", String(x === b));
  });
  pintarPlanes();
}));
$("compraSeguir").addEventListener("click", (ev) => {
  if (ev.currentTarget.getAttribute("aria-disabled") === "true") ev.preventDefault();
});
