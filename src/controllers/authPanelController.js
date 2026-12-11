const CLAVE_PANEL_CONTROL = '26363080';
const NOMBRE_COOKIE_PANEL = 'panel_control_auth';

const desbloquearPanel = (req, res) => {
  const { password } = req.body;

  if (typeof password !== 'string' || password.trim() === '') {
    return res.status(400).json({
      ok: false,
      mensaje: 'Debes ingresar la contraseña del Panel de Control.'
    });
  }

  if (password.trim() !== CLAVE_PANEL_CONTROL) {
    return res.status(401).json({
      ok: false,
      mensaje: 'Contraseña incorrecta para el Panel de Control.'
    });
  }

  res.cookie(NOMBRE_COOKIE_PANEL, 'autorizado_panel_local', {
    httpOnly: true,
    sameSite: 'strict',
    maxAge: 12 * 60 * 60 * 1000
  });

  return res.json({
    ok: true,
    autorizado: true,
    mensaje: 'Panel de Control desbloqueado.'
  });
};

const estadoPanel = (req, res) => {
  const autorizado = req.cookies[NOMBRE_COOKIE_PANEL] === 'autorizado_panel_local';
  return res.json({ ok: true, autorizado });
};

const bloquearPanel = (req, res) => {
  res.clearCookie(NOMBRE_COOKIE_PANEL);
  return res.json({
    ok: true,
    autorizado: false,
    mensaje: 'Panel de Control bloqueado.'
  });
};

module.exports = {
  desbloquearPanel,
  estadoPanel,
  bloquearPanel
};
