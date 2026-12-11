const express = require('express');
const router = express.Router();
const validarPanel = require('../middlewares/validarPanel');
const {
  desbloquearPanel,
  estadoPanel,
  bloquearPanel
} = require('../controllers/authPanelController');
const {
  listarProductosYResumen,
  registrarVenta,
  registrarCompraMayorista,
  obtenerControlPanel
} = require('../controllers/inventarioController');

router.get('/productos', listarProductosYResumen);
router.post('/ventas', registrarVenta);

router.get('/panel/estado', estadoPanel);
router.post('/panel/login', desbloquearPanel);
router.post('/panel/logout', bloquearPanel);

router.get('/panel/control', validarPanel, obtenerControlPanel);
router.post('/panel/compras-mayorista', validarPanel, registrarCompraMayorista);

module.exports = router;