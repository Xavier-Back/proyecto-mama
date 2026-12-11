const fs = require('fs');
const path = require('path');

const MIN_PRODUCTOS = 8;

const rutaProductos = path.join(__dirname, '../../data/productos.json');
const rutaMovimientos = path.join(__dirname, '../../data/movimientos.json');

const leerJSON = (ruta) => JSON.parse(fs.readFileSync(ruta, 'utf-8'));
const guardarJSON = (ruta, datos) => fs.writeFileSync(ruta, JSON.stringify(datos, null, 2), 'utf-8');

const enriquecerProducto = (p) => {
  const inversion = Number(p.inversionInicial || 0);
  const vendido = Number(p.totalVendido || 0);
  const unidadesVendidas = Number(p.unidadesVendidas || 0);
  const stock = Number(p.stock || 0);
  const precioVenta = Number(p.precioVenta || 0);

  return {
    ...p,
    precioVenta,
    inversionInicial: inversion,
    stock,
    unidadesVendidas,
    totalVendido: vendido,
    faltantePorRecuperar: Math.max(0, inversion - vendido),
    excedenteSobreInversion: Math.max(0, vendido - inversion)
  };
};

const calcularTotalesGenerales = (productos) => {
  const lista = productos.map(enriquecerProducto);

  const inversionCerveza = lista
    .filter((p) => p.categoria === 'Cervezas')
    .reduce((acc, p) => acc + p.inversionInicial, 0);

  const inversionNoCerveza = lista
    .filter((p) => p.categoria !== 'Cervezas')
    .reduce((acc, p) => acc + p.inversionInicial, 0);

  const inversionTotal = lista.reduce((acc, p) => acc + p.inversionInicial, 0);
  const totalGeneralVendido = lista.reduce((acc, p) => acc + p.totalVendido, 0);
  const totalGeneralUnidadesVendidas = lista.reduce((acc, p) => acc + p.unidadesVendidas, 0);
  const stockTotalRestante = lista.reduce((acc, p) => acc + p.stock, 0);
  const faltanteTotalPorRecuperar = Math.max(0, inversionTotal - totalGeneralVendido);

  return {
    minimoProductosRequerido: MIN_PRODUCTOS,
    totalProductos: lista.length,
    inversionCerveza,
    inversionNoCerveza,
    inversionTotal,
    totalGeneralVendido,
    totalGeneralUnidadesVendidas,
    stockTotalRestante,
    faltanteTotalPorRecuperar
  };
};

// GET /api/productos
const listarProductosYResumen = (req, res) => {
  try {
    const productos = leerJSON(rutaProductos).map(enriquecerProducto);
    return res.json({
      ok: true,
      productos,
      resumen: calcularTotalesGenerales(productos)
    });
  } catch (error) {
    return res.status(500).json({ ok: false, mensaje: 'Error al leer productos.json.' });
  }
};

// POST /api/ventas
const registrarVenta = (req, res) => {
  const idProducto = Number(req.body.idProducto);
  const cantidad = Number(req.body.cantidad);

  if (!Number.isInteger(idProducto) || idProducto <= 0) {
    return res.status(400).json({ ok: false, mensaje: 'ID de producto inválido.' });
  }
  if (!Number.isInteger(cantidad) || cantidad <= 0) {
    return res.status(400).json({ ok: false, mensaje: 'La cantidad debe ser un número entero mayor a 0.' });
  }

  try {
    const productos = leerJSON(rutaProductos);
    const movimientos = leerJSON(rutaMovimientos);

    const idx = productos.findIndex((p) => p.id === idProducto);
    if (idx === -1) {
      return res.status(404).json({ ok: false, mensaje: 'Producto no encontrado.' });
    }

    const prod = productos[idx];
    if (prod.stock < cantidad) {
      return res.status(400).json({
        ok: false,
        mensaje: `Stock insuficiente de ${prod.nombre}. Quedan ${prod.stock} unidades.`
      });
    }

    const montoVenta = cantidad * Number(prod.precioVenta);

    // 1. Resta del inventario disponible
    prod.stock -= cantidad;
    // 2. Suma a la sumatoria individual del producto
    prod.unidadesVendidas = Number(prod.unidadesVendidas || 0) + cantidad;
    prod.totalVendido = Number(prod.totalVendido || 0) + montoVenta;

    productos[idx] = prod;

    movimientos.push({
      id: Date.now(),
      tipo: 'VENTA',
      producto: prod.nombre,
      cantidad,
      precioUnitario: prod.precioVenta,
      totalDinero: montoVenta,
      acumuladoUnidadesProducto: prod.unidadesVendidas,
      acumuladoVendidoProducto: prod.totalVendido,
      stockRestanteProducto: prod.stock,
      fecha: new Date().toLocaleString('es-CO')
    });

    guardarJSON(rutaProductos, productos);
    guardarJSON(rutaMovimientos, movimientos);

    const prodActualizado = enriquecerProducto(prod);

    return res.json({
      ok: true,
      mensaje: `Venta de ${cantidad} ${prod.nombre} por $${montoVenta.toLocaleString('es-CO')}. Total vendido de ${prod.nombre}: $${prodActualizado.totalVendido.toLocaleString('es-CO')} (${prodActualizado.unidadesVendidas} uds).`,
      producto: prodActualizado,
      resumen: calcularTotalesGenerales(productos)
    });
  } catch (error) {
    return res.status(500).json({ ok: false, mensaje: 'Error al registrar la venta.' });
  }
};

// POST /api/panel/compras-mayorista (Suma stock y actualiza inversión del producto)
const registrarCompraMayorista = (req, res) => {
  const idProducto = Number(req.body.idProducto);
  const cantidad = Number(req.body.cantidad);
  const costoTotalMayorista = Number(req.body.costoTotalMayorista);

  if (!Number.isInteger(idProducto) || idProducto <= 0) {
    return res.status(400).json({ ok: false, mensaje: 'Selecciona un producto válido.' });
  }
  if (!Number.isInteger(cantidad) || cantidad <= 0) {
    return res.status(400).json({ ok: false, mensaje: 'La cantidad comprada debe ser un entero mayor a 0.' });
  }
  if (Number.isNaN(costoTotalMayorista) || costoTotalMayorista <= 0) {
    return res.status(400).json({ ok: false, mensaje: 'El costo total de la compra debe ser mayor a 0.' });
  }

  try {
    const productos = leerJSON(rutaProductos);
    const movimientos = leerJSON(rutaMovimientos);

    const idx = productos.findIndex((p) => p.id === idProducto);
    if (idx === -1) {
      return res.status(404).json({ ok: false, mensaje: 'Producto no encontrado.' });
    }

    const prod = productos[idx];
    prod.stock += cantidad;
    prod.inversionInicial = Number(prod.inversionInicial || 0) + costoTotalMayorista;
    productos[idx] = prod;

    movimientos.push({
      id: Date.now(),
      tipo: 'COMPRA_MAYORISTA',
      producto: prod.nombre,
      cantidad,
      totalDinero: costoTotalMayorista,
      stockRestanteProducto: prod.stock,
      inversionAcumuladaProducto: prod.inversionInicial,
      fecha: new Date().toLocaleString('es-CO')
    });

    guardarJSON(rutaProductos, productos);
    guardarJSON(rutaMovimientos, movimientos);

    return res.json({
      ok: true,
      mensaje: `Surtido registrado: +${cantidad} de ${prod.nombre}. Nueva inversión en ${prod.nombre}: $${prod.inversionInicial.toLocaleString('es-CO')}.`,
      producto: enriquecerProducto(prod),
      resumen: calcularTotalesGenerales(productos)
    });
  } catch (error) {
    return res.status(500).json({ ok: false, mensaje: 'Error al registrar la compra mayorista.' });
  }
};

// GET /api/panel/control
const obtenerControlPanel = (req, res) => {
  try {
    const productos = leerJSON(rutaProductos).map(enriquecerProducto);
    const movimientos = leerJSON(rutaMovimientos);

    return res.json({
      ok: true,
      productos,
      resumen: calcularTotalesGenerales(productos),
      movimientos: [...movimientos].reverse()
    });
  } catch (error) {
    return res.status(500).json({ ok: false, mensaje: 'Error al obtener el reporte de control.' });
  }
};

module.exports = {
  listarProductosYResumen,
  registrarVenta,
  registrarCompraMayorista,
  obtenerControlPanel
  
};
