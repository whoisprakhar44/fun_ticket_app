const crypto = require('crypto');

const COOKIE_NAME = 'vip_session';
const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 30; // 30 days

function getSessionSecret() {
    const secret = process.env.SESSION_SECRET || '';
    if (!secret || secret.length < 16) {
        return null;
    }
    return secret;
}

function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
    if (typeof storedHash !== 'string' || !storedHash.includes(':')) {
        return false;
    }
    const [salt, keyHex] = storedHash.split(':');
    if (!salt || !keyHex) return false;
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    if (keyBuf.length !== derivedBuf.length) return false;
    return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function signSession(user) {
    const secret = getSessionSecret();
    if (!secret) {
        throw new Error('SESSION_SECRET is not configured');
    }
    const payload = {
        userId: user.id,
        username: user.username,
        displayName: user.display_name || user.displayName || user.username,
        role: user.role || 'vip',
        exp: Date.now() + SESSION_MAX_AGE_SEC * 1000
    };
    const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
    return `${encoded}.${sig}`;
}

function parseCookies(cookieHeader) {
    const out = {};
    if (typeof cookieHeader !== 'string' || !cookieHeader) return out;
    cookieHeader.split(';').forEach(part => {
        const idx = part.indexOf('=');
        if (idx === -1) return;
        const k = part.slice(0, idx).trim();
        const v = part.slice(idx + 1).trim();
        if (k) out[k] = decodeURIComponent(v);
    });
    return out;
}

function readSession(req) {
    const secret = getSessionSecret();
    if (!secret) return null;

    const cookies = parseCookies(req && req.headers ? req.headers.cookie : '');
    const token = cookies[COOKIE_NAME];
    if (!token || !token.includes('.')) return null;

    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return null;

    const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
        return null;
    }

    try {
        const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
        if (!payload || !payload.userId || !payload.exp || payload.exp < Date.now()) {
            return null;
        }
        return payload;
    } catch {
        return null;
    }
}

function buildCookieString(value, maxAgeSec) {
    const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
    const parts = [
        `${COOKIE_NAME}=${encodeURIComponent(value)}`,
        'HttpOnly',
        'Path=/',
        'SameSite=Lax',
        `Max-Age=${maxAgeSec}`
    ];
    if (isProd) parts.push('Secure');
    return parts.join('; ');
}

function setSessionCookie(res, user) {
    const token = signSession(user);
    res.setHeader('Set-Cookie', buildCookieString(token, SESSION_MAX_AGE_SEC));
}

function clearSessionCookie(res) {
    res.setHeader('Set-Cookie', buildCookieString('', 0));
}

async function parseBody(req) {
    if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
        return req.body;
    }
    if (typeof req.body === 'string') {
        return req.body.trim() ? JSON.parse(req.body) : {};
    }
    if (Buffer.isBuffer(req.body)) {
        const text = req.body.toString('utf8');
        return text.trim() ? JSON.parse(text) : {};
    }
    if (req && typeof req.on === 'function') {
        const chunks = [];
        for await (const chunk of req) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        }
        const raw = Buffer.concat(chunks).toString('utf8');
        return raw.trim() ? JSON.parse(raw) : {};
    }
    return {};
}

async function supabaseRequest(path, options = {}) {
    const baseUrl = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
    if (!baseUrl || !serviceKey) {
        return { ok: false, status: 500, data: null, errorText: 'Missing Supabase configuration' };
    }

    const headers = {
        'Content-Type': 'application/json',
        'apikey': serviceKey,
        'Authorization': `Bearer ${serviceKey}`,
        ...(options.headers || {})
    };

    try {
        const response = await fetch(`${baseUrl}/rest/v1/${path}`, {
            method: options.method || 'GET',
            headers,
            body: options.body ? JSON.stringify(options.body) : undefined
        });

        const text = await response.text();
        let data = null;
        if (text) {
            try {
                data = JSON.parse(text);
            } catch {
                data = text;
            }
        }
        return { ok: response.ok, status: response.status, data, errorText: response.ok ? '' : text };
    } catch (err) {
        console.error('Supabase request error:', err);
        return { ok: false, status: 502, data: null, errorText: 'Network error' };
    }
}

module.exports = {
    hashPassword,
    verifyPassword,
    signSession,
    readSession,
    setSessionCookie,
    clearSessionCookie,
    parseBody,
    supabaseRequest
};
