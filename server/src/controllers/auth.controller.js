const crypto = require('crypto');
const { ok, AppError } = require('../utils/http');
const { mailConfigured } = require('../services/mail.service');
const authService = require('../services/auth.service');
const v = require('../validators/auth.validator');
const { todayKey, TZ } = require('../utils/time');
const { signToken, cookieOptions, COOKIE_NAME, requireAuth } = require('../middleware/auth');

function startSession(res, user, status = 200) {
  res.cookie(COOKIE_NAME, signToken(user), cookieOptions());
  const { tokenVersion, ...safe } = user;
  return ok(res, { user: safe }, status);
}

exports.register = async (req, res) => startSession(res, await authService.register(v.register.parse(req.body)), 201);
exports.login = async (req, res) => startSession(res, await authService.login(v.login.parse(req.body)));
// Runs the requireAuth middleware as a promise so the controller can decide what to do with its outcome.
const authenticate = (req, res) => new Promise((resolve, reject) => {
  requireAuth(req, res, (err) => (err ? reject(err) : resolve()));
});

// "Who am I?" for the frontend: never 401. No cookie / invalid / expired / revoked session => { user: null }.
// Any other failure (e.g. the database is down) is a real server error and must stay a 500, not look like "logged out".
exports.session = async (req, res) => {
  const clock = { today: todayKey(), timezone: TZ };

  if (!req.cookies?.[COOKIE_NAME]) return ok(res, { user: null, ...clock });

  try {
    await authenticate(req, res);
  } catch (err) {
    if (err instanceof AppError && err.status === 401) return ok(res, { user: null, ...clock });
    throw err;
  }
  return ok(res, { user: req.user, ...clock });
};
exports.me = async (req, res) => ok(res, { user: req.user });
exports.logout = async (req, res) => {
  const { maxAge, ...opts } = cookieOptions();
  res.clearCookie(COOKIE_NAME, opts);
  return ok(res, { loggedOut: true });
};

const STATE_COOKIE = 'emisify_g_state';

exports.providers = async (req, res) => ok(res, { google: authService.googleEnabled(), email: mailConfigured() });

exports.googleUrl = async (req, res) => {
  const { redirectUri } = v.googleUrl.parse(req.body);
  const state = crypto.randomBytes(16).toString('hex');
  const url = authService.googleAuthUrl(redirectUri, state);
  res.cookie(STATE_COOKIE, state, { ...cookieOptions(), maxAge: 10 * 60000 });
  return ok(res, { url });
};

exports.googleCallback = async (req, res) => {
  const { code, state, redirectUri } = v.googleCallback.parse(req.body);
  const expected = req.cookies[STATE_COOKIE];
  const { maxAge, ...opts } = cookieOptions();
  res.clearCookie(STATE_COOKIE, opts);
  if (!expected || expected !== state) throw new AppError(400, 'INVALID_STATE', 'Sesi login Google tidak valid. Ulangi dari halaman masuk.');
  return startSession(res, await authService.googleLogin(code, redirectUri));
};

// Responds immediately and identically for known/unknown emails; token + email work runs in the background.
exports.forgotPassword = async (req, res) => {
  const { email, lang } = v.forgot.parse(req.body);
  setImmediate(() => authService.forgotPassword(email, lang).catch((e) => console.error('[auth] forgot-password failed:', e.message)));
  return ok(res, { sent: true });
};

exports.checkResetToken = async (req, res) => {
  await authService.findValidToken(String(req.query.token || ''));
  return ok(res, { valid: true });
};

exports.resetPassword = async (req, res) => {
  const { token, password } = v.reset.parse(req.body);
  await authService.resetPassword(token, password);
  return ok(res, { reset: true });
};

exports.setTarget = async (req, res) => ok(res, { user: await authService.setTarget(req.user.id, v.target.parse(req.body).monthlyTargetKg) });

exports.updateProfile = async (req, res) => ok(res, { user: await authService.updateProfile(req.user.id, v.profile.parse(req.body)) });

// Other sessions are revoked (tokenVersion bump); this one gets a fresh cookie so the user stays logged in.
exports.changePassword = async (req, res) => startSession(res, await authService.changePassword(req.user.id, v.changePassword.parse(req.body)));

exports.deleteAccount = async (req, res) => {
  await authService.deleteAccount(req.user.id, v.deleteAccount.parse(req.body || {}));
  const { maxAge, ...opts } = cookieOptions();
  res.clearCookie(COOKIE_NAME, opts);
  return ok(res, { deleted: true });
};
