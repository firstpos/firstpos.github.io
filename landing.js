// FIRST POS landing: the demo register, the closing count, linking a register and the plans.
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

// ---- Demo register -------------------------------------------------------------------------
const productos = [
  { id: "tinto", nombre: "Café tinto", precio: 2500, stock: 24 },
  { id: "pandebono", nombre: "Pan de bono", precio: 3000, stock: 12 },
  { id: "jugo", nombre: "Jugo de mora", precio: 6000, stock: 8 },
  { id: "empanada", nombre: "Empanada", precio: 2800, stock: 5 },
  { id: "agua", nombre: "Agua 600 ml", precio: 2500, stock: 16 },
  { id: "arepa", nombre: "Arepa con queso", precio: 5500, stock: 4 },
];
const BASE_CAJA = 50000;
const carrito = new Map();
let numeroVenta = 0;
let efectivoCobrado = 0;
let medio = "efectivo";
let recibido = 0;
let guiaPaso = 1;

const guias = {
  1: [1, "Toca un producto para agregarlo"],
  2: [2, "Cuando quieras, pulsa «Cobrar»"],
  3: [3, "Elige con cuánto te pagan y confirma"],
  4: ["✓", "Listo. Mira abajo cómo bajó el inventario. ¿Y si apagas el internet?"],
  5: ["✓", "Sin internet y sigues vendiendo. Así de simple."],
};
function guia(paso) {
  if (paso < guiaPaso && paso !== 1) return;
  guiaPaso = paso;
  const [marca, texto] = guias[paso];
  $("demoGuia").innerHTML = "";
  const circulo = document.createElement("span");
  circulo.className = "paso";
  circulo.textContent = marca;
  $("demoGuia").append(circulo, " " + texto);
}

let avisoReloj;
function aviso(texto) {
  const el = $("demoAviso");
  el.textContent = texto;
  el.classList.add("visible");
  clearTimeout(avisoReloj);
  avisoReloj = setTimeout(() => el.classList.remove("visible"), 2600);
}

function pintarProductos() {
  const lista = $("demoProductos");
  lista.innerHTML = "";
  for (const p of productos) {
    const enCarrito = carrito.get(p.id) || 0;
    const libre = p.stock - enCarrito;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "producto";
    b.dataset.id = p.id;
    b.disabled = p.stock === 0;
    const nombre = document.createElement("span");
    nombre.className = "producto-nombre";
    nombre.textContent = p.nombre;
    const precio = document.createElement("span");
    precio.className = "producto-precio";
    precio.textContent = dinero(p.precio);
    const stock = document.createElement("span");
    stock.className = "producto-stock" + (p.stock > 0 && p.stock <= 3 ? " bajo" : "");
    stock.textContent = p.stock === 0 ? "Agotado" : p.stock <= 3 ? `Quedan ${p.stock}` : `${p.stock} und.`;
    b.append(nombre, precio, stock);
    b.setAttribute("aria-label", `Agregar ${p.nombre}, ${dinero(p.precio)}, ${p.stock === 0 ? "agotado" : p.stock + " disponibles"}`);
    b.addEventListener("click", () => agregar(p.id, b));
    if (libre <= 0 && p.stock > 0) b.title = "Ya están todas en la venta";
    lista.append(b);
  }
}

function agregar(id, boton) {
  const p = productos.find((x) => x.id === id);
  const enCarrito = carrito.get(id) || 0;
  // Like the POS: it never sells what is not there.
  if (enCarrito >= p.stock) {
    boton?.classList.remove("latido");
    void boton?.offsetWidth;
    boton?.classList.add("latido");
    aviso(`Solo hay ${p.stock} de ${p.nombre}`);
    return;
  }
  carrito.set(id, enCarrito + 1);
  pintarCarrito();
  guia(2);
}

function cambiarCantidad(id, delta) {
  const nueva = (carrito.get(id) || 0) + delta;
  if (delta > 0) return agregar(id, document.querySelector(`.producto[data-id="${id}"]`));
  if (nueva <= 0) carrito.delete(id);
  else carrito.set(id, nueva);
  pintarCarrito();
}

const total = () => [...carrito].reduce((s, [id, n]) => s + productos.find((p) => p.id === id).precio * n, 0);

function pintarCarrito() {
  const lista = $("demoLineas");
  lista.innerHTML = "";
  if (!carrito.size) {
    const li = document.createElement("li");
    li.className = "vacio";
    li.textContent = "Todavía no hay productos";
    lista.append(li);
  }
  for (const [id, n] of carrito) {
    const p = productos.find((x) => x.id === id);
    const li = document.createElement("li");
    const cantidad = document.createElement("span");
    cantidad.className = "cantidad";
    const menos = document.createElement("button");
    menos.type = "button";
    menos.textContent = "−";
    menos.setAttribute("aria-label", `Quitar un ${p.nombre}`);
    menos.addEventListener("click", () => cambiarCantidad(id, -1));
    const mas = document.createElement("button");
    mas.type = "button";
    mas.textContent = "+";
    mas.setAttribute("aria-label", `Agregar un ${p.nombre}`);
    mas.addEventListener("click", () => cambiarCantidad(id, 1));
    cantidad.append(menos, String(n), mas);
    const nombre = document.createElement("span");
    nombre.textContent = p.nombre;
    const valor = document.createElement("span");
    valor.textContent = dinero(p.precio * n);
    li.append(cantidad, nombre, valor);
    lista.append(li);
  }
  $("demoTotal").textContent = dinero(total());
  $("demoCobrar").disabled = !carrito.size;
}

// Payment
function billetesPara(monto) {
  const valores = [2000, 5000, 10000, 20000, 50000, 100000].filter((v) => v > monto);
  return [monto, ...valores.slice(0, 3)];
}
function pintarBilletes() {
  const caja = $("demoBilletes");
  caja.innerHTML = "";
  for (const v of billetesPara(total())) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "billete";
    b.textContent = v === total() ? "Exacto" : dinero(v);
    b.setAttribute("aria-pressed", String(v === recibido));
    b.addEventListener("click", () => { recibido = v; pintarBilletes(); });
    caja.append(b);
  }
  const cambio = recibido - total();
  $("demoCambio").textContent = cambio > 0 ? `Cambio: ${dinero(cambio)}` : "Sin cambio";
}
function elegirMedio(nuevo) {
  medio = nuevo;
  document.querySelectorAll("[data-medio]").forEach((b) => {
    const activo = b.dataset.medio === nuevo;
    b.classList.toggle("activa", activo);
    b.setAttribute("aria-pressed", String(activo));
  });
  $("demoEfectivo").hidden = nuevo !== "efectivo";
}
function abrirCobro() {
  if (!carrito.size) return;
  recibido = total();
  $("demoCobroTotal").textContent = dinero(total());
  elegirMedio("efectivo");
  pintarBilletes();
  $("demoCobro").hidden = false;
  $("demoConfirmar").focus();
  guia(3);
}
function cerrarCobro() {
  $("demoCobro").hidden = true;
  $("demoCobrar").focus();
}
function confirmarVenta() {
  numeroVenta += 1;
  const folio = "#" + String(numeroVenta).padStart(4, "0");
  const lineas = [];
  // One unit: the sale, the money and the stock change together (like Kardex.registrar in the POS).
  for (const [id, n] of carrito) {
    const p = productos.find((x) => x.id === id);
    p.stock -= n;
    lineas.push({ p, n });
  }
  if (medio === "efectivo") efectivoCobrado += total();
  const vendido = total();
  carrito.clear();
  $("demoCobro").hidden = true;
  pintarProductos();
  pintarCarrito();
  pintarKardex(folio, lineas);
  actualizarCorte();
  const internet = $("demoInternet").checked;
  aviso(`Venta ${folio} guardada · ${dinero(vendido)}${internet ? "" : " · sin internet"}`);
  const agotandose = lineas.find(({ p }) => p.stock > 0 && p.stock <= 3);
  if (agotandose) setTimeout(() => aviso(`Se está acabando: quedan ${agotandose.p.stock} de ${agotandose.p.nombre}`), 2800);
  guia(internet ? 4 : 5);
  $("demoCobrar").focus();
}

function pintarKardex(folio, lineas) {
  const lista = $("demoKardex");
  lista.querySelector(".vacio")?.remove();
  for (const { p, n } of lineas.reverse()) {
    const li = document.createElement("li");
    li.className = "nuevo";
    const menos = document.createElement("span");
    menos.className = "menos";
    menos.textContent = `−${n}`;
    li.append(`Venta ${folio} · ${p.nombre} `, menos, ` · quedan ${p.stock}`);
    lista.prepend(li);
  }
  while (lista.children.length > 4) lista.lastElementChild.remove();
}

// ---- Internet switches: the demo and the panel move together ------------------------------
function ponerInternet(con) {
  $("demoInternet").checked = con;
  $("panelInternet").checked = con;
  $("demoInternetTexto").textContent = con ? "Con internet" : "Sin internet";
  $("panelInternetTexto").textContent = con
    ? "Con internet: apágalo y vuelve a vender arriba"
    : "Sin internet: la caja de arriba sigue vendiendo";
  document.querySelector(".demo").classList.toggle("sin-internet", !con);
  if (!con) {
    aviso("Sin internet. FIRST sigue vendiendo.");
    if (guiaPaso >= 4) guia(5);
  }
}

// ---- Closing count ----------------------------------------------------------------------------
function actualizarCorte() {
  $("corteEsperado").textContent = dinero(BASE_CAJA + efectivoCobrado);
  revisarCorte();
}
function revisarCorte() {
  const campo = $("corteContado");
  const resultado = $("corteResultado");
  const digitos = campo.value.replace(/\D/g, "");
  resultado.className = "corte-resultado";
  if (!digitos) {
    resultado.textContent = efectivoCobrado
      ? "Cuenta el efectivo y escríbelo: FIRST te dice si cuadra."
      : "Base de $ 50.000 más el efectivo que cobres en la caja de arriba.";
    return;
  }
  const contado = Number(digitos);
  const diferencia = contado - (BASE_CAJA + efectivoCobrado);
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
pintarProductos();
pintarCarrito();
pintarPlanes();
$("demoCobrar").addEventListener("click", abrirCobro);
$("demoCancelar").addEventListener("click", cerrarCobro);
$("demoConfirmar").addEventListener("click", confirmarVenta);
$("demoCobro").addEventListener("keydown", (ev) => { if (ev.key === "Escape") cerrarCobro(); });
document.querySelectorAll("[data-medio]").forEach((b) => b.addEventListener("click", () => elegirMedio(b.dataset.medio)));
$("demoInternet").addEventListener("change", (ev) => ponerInternet(ev.target.checked));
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
