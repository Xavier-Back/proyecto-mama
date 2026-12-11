const validarPanel = (req, res, next) => {
  const tokenPanel = req.cookies.panel_control_auth;

  if (tokenPanel !== 'autorizado_panel_local') {
    return res.status(401).json({
      ok: false,
      mensaje: 'Acceso al Panel de Control restringido. Ingresa la contraseña para continuar.'
    });
  }

  return next();
};

module.exports = validarPanel;