
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const db = require('../config/db');
const { AppError } = require('../utils/http');
const { publicUser } = require('../services/auth.service');

const COOKIE_NAME = 'emisify_token';

const cookieOptions = () => ({
  httpOnly: true,
  secure: env.cookieSecure,
  sameSite: 'lax',
  path: '/',
  maxAge: env.tokenTtlDays * 86400000,
});

const signToken = (user) => {
  if (!user?.id || user.tokenVersion == null) {
    throw new Error('Data user tidak lengkap untuk membuat session token');
  }

  if (!env.authSecret) {
    throw new Error('AUTH_SECRET belum dikonfigurasi');
  }

  return jwt.sign(
    {
      sub: user.id,
      ver: user.tokenVersion,
    },
    env.authSecret,
    {
      expiresIn: `${env.tokenTtlDays}d`,
      algorithm: 'HS256',
    }
  );
};

async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.[COOKIE_NAME];

    if (!token) {
      throw new AppError(
        401,
        'UNAUTHENTICATED',
        'Silakan masuk terlebih dahulu'
      );
    }

    let payload;

    try {
      payload = jwt.verify(token, env.authSecret, {
        algorithms: ['HS256'],
      });
    } catch {
      throw new AppError(
        401,
        'INVALID_SESSION',
        'Sesi tidak valid atau kedaluwarsa'
      );
    }

    if (!payload?.sub || payload.ver == null) {
      throw new AppError(
        401,
        'INVALID_SESSION',
        'Token tidak valid'
      );
    }

    const user = await db.one(
      'SELECT * FROM "User" WHERE id = $1',
      [payload.sub]
    );

    if (!user || String(user.tokenVersion) !== String(payload.ver)) {
      throw new AppError(
        401,
        'INVALID_SESSION',
        'Sesi tidak valid atau sudah berakhir'
      );
    }

    const safe = publicUser(user);
    delete safe.tokenVersion;

    req.user = safe;

    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  requireAuth,
  signToken,
  cookieOptions,
  COOKIE_NAME,
};
