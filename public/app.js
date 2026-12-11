const formatoCOP = (valor) => `$${Number(valor || 0).toLocaleString("es-CO")}`;
let panelAutorizado = false;

const mostrarAlerta = (mensaje, esError = false) => {
  const alerta = document.getElementById("alerta");
  alerta.textContent = mensaje;
  alerta.className = `alerta ${esError ? "alerta-error" : "alerta-ok"}`;
  clearTimeout(mostrarAlerta._timer);
  mostrarAlerta._timer = setTimeout(() => alerta.classList.add("oculto"), 4500);
};

function pintarResumenGeneral(r) {
  document.getElementById("gen-vendido").textContent = formatoCOP(
    r.totalGeneralVendido,
  );
  document.getElementById("gen-unidades").textContent =
    r.totalGeneralUnidadesVendidas;
  document.getElementById("gen-stock").textContent = r.stockTotalRestante;
  document.getElementById("gen-inversion").textContent = formatoCOP(
    r.inversionTotal,
  );
  document.getElementById("info-inversion-bloques").textContent =
    `Inversión Cerveza: ${formatoCOP(r.inversionCerveza)} | Otras bebidas: ${formatoCOP(r.inversionNoCerveza)}`;
}

async function cargarVentaLocal() {
  const res = await fetch("/api/productos");
  const data = await res.json();
  if (!data.ok) return;

  pintarResumenGeneral(data.resumen);

  const grid = document.getElementById("grid-productos");
  grid.innerHTML = data.productos
    .map((prod) => {
      const claseStock = prod.stock <= 5 ? "stock stock-bajo" : "stock";
      return `
        <div class="prod-card">
          <h3>${prod.nombre}</h3>
          <div class="precio">${formatoCOP(prod.precioVenta)}</div>
          <div class="${claseStock}">Quedan: ${prod.stock} uds (Inicial: ${prod.presentacionInicial})</div>
          <div class="stock">Vendidas de este: <strong>${prod.unidadesVendidas}</strong> | Total este prod.: <strong>${formatoCOP(prod.totalVendido)}</strong></div>
          <div class="stock">Invertido: ${formatoCOP(prod.inversionInicial)} | Falta: ${formatoCOP(prod.faltantePorRecuperar)}</div>
          <div class="fila-venta">
            <input
              type="number"
              id="cant-venta-${prod.id}"
              min="1"
              max="${Math.max(1, prod.stock)}"
              value="1"
              ${prod.stock === 0 ? "disabled" : ""}
            />
            <button
              class="btn btn-primario"
              onclick="vender(${prod.id})"
              ${prod.stock === 0 ? "disabled" : ""}
            >
              Vender
            </button>
          </div>
        </div>
      `;
    })
    .join("");
}

async function vender(idProducto) {
  const cantidad = Number(
    document.getElementById(`cant-venta-${idProducto}`).value,
  );
  const res = await fetch("/api/ventas", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idProducto, cantidad }),
  });
  const data = await res.json();

  mostrarAlerta(data.mensaje, !data.ok);
  if (data.ok) {
    await cargarVentaLocal();
    if (panelAutorizado) await cargarControlPanel();
  }
}

async function verificarEstadoPanel() {
  const res = await fetch("/api/panel/estado");
  const data = await res.json();
  panelAutorizado = Boolean(data.autorizado);

  document
    .getElementById("vista-panel-control")
    .classList.toggle("oculto", !panelAutorizado);
  document
    .getElementById("btn-bloquear-panel")
    .classList.toggle("oculto", !panelAutorizado);
  document
    .getElementById("btn-abrir-panel")
    .classList.toggle("oculto", panelAutorizado);

  if (panelAutorizado) {
    document.getElementById("bloque-login-panel").classList.add("oculto");
    await cargarControlPanel();
  }
}

document.getElementById("btn-abrir-panel").addEventListener("click", () => {
  document.getElementById("bloque-login-panel").classList.remove("oculto");
  document.getElementById("input-password-panel").focus();
});

document.getElementById("btn-cancelar-login").addEventListener("click", () => {
  document.getElementById("bloque-login-panel").classList.add("oculto");
  document.getElementById("form-login-panel").reset();
});

document
  .getElementById("form-login-panel")
  .addEventListener("submit", async (e) => {
    e.preventDefault();
    const password = document.getElementById("input-password-panel").value;
    const res = await fetch("/api/panel/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const data = await res.json();
    mostrarAlerta(data.mensaje, !data.ok);
    if (data.ok) {
      document.getElementById("form-login-panel").reset();
      await verificarEstadoPanel();
    }
  });

document
  .getElementById("btn-bloquear-panel")
  .addEventListener("click", async () => {
    await fetch("/api/panel/logout", { method: "POST" });
    await verificarEstadoPanel();
  });

async function cargarControlPanel() {
  const res = await fetch("/api/panel/control");
  if (res.status === 401) return verificarEstadoPanel();
  const data = await res.json();
  if (!data.ok) return;

  pintarResumenGeneral(data.resumen);

  document.getElementById("compra-producto").innerHTML = data.productos
    .map(
      (p) => `<option value="${p.id}">${p.nombre} (Stock: ${p.stock})</option>`,
    )
    .join("");

  document.getElementById("tbody-detalle-productos").innerHTML = data.productos
    .map(
      (p) => `
      <tr>
        <td>${p.nombre}</td>
        <td>${formatoCOP(p.precioVenta)}</td>
        <td>${p.stock}</td>
        <td>${p.unidadesVendidas}</td>
        <td class="texto-verde">${formatoCOP(p.totalVendido)}</td>
        <td>${formatoCOP(p.inversionInicial)}</td>
        <td>${formatoCOP(p.faltantePorRecuperar)}</td>
      </tr>
    `,
    )
    .join("");

  document.getElementById("tbody-movimientos").innerHTML = data.movimientos
    .map(
      (m) => `
      <tr>
        <td>${m.fecha}</td>
        <td>${m.tipo}</td>
        <td>${m.producto}</td>
        <td>${m.cantidad}</td>
        <td>${formatoCOP(m.totalDinero)}</td>
        <td>${m.acumuladoVendidoProducto ? `${m.acumuladoUnidadesProducto} uds / ${formatoCOP(m.acumuladoVendidoProducto)}` : "-"}</td>
      </tr>
    `,
    )
    .join("");
}

document
  .getElementById("form-compra-mayorista")
  .addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      idProducto: Number(document.getElementById("compra-producto").value),
      cantidad: Number(document.getElementById("compra-cantidad").value),
      costoTotalMayorista: Number(
        document.getElementById("compra-total").value,
      ),
    };
    const res = await fetch("/api/panel/compras-mayorista", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    mostrarAlerta(data.mensaje, !data.ok);
    if (data.ok) {
      document.getElementById("form-compra-mayorista").reset();
      await cargarVentaLocal();
      await cargarControlPanel();
    }
  });

(async function init() {
  await cargarVentaLocal();
  await verificarEstadoPanel();
})();
