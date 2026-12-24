const {
    hashPassword,
    verifyPassword,
    readSession,
    setSessionCookie,
    clearSessionCookie,
    parseBody,
    supabaseRequest
} = require('../lib/auth');

const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,24}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizeUser(row) {
    return {
        id: row.id || row.userId,
        username: row.username,
        displayName: row.display_name || row.displayName || row.username,
        role: row.role || 'vip'
    };
}

module.exports = async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');

    if (req.method === 'GET') {
        const session = readSession(req);
        if (!session) {
            return res.status(200).json({ ok: true, authenticated: false, user: null });
        }
        return res.status(200).json({
            ok: true,
            authenticated: true,
            user: sanitizeUser(session)
        });
    }

    if (req.method !== 'POST') {
        res.setHeader('Allow', 'GET, POST');
        return res.status(405).json({ ok: false, error: 'Method not allowed' });
    }

    let body;
    try {
        body = await parseBody(req);
    } catch {
        return res.status(400).json({ ok: false, error: 'Invalid JSON payload' });
    }

    const action = typeof body.action === 'string' ? body.action.trim().toLowerCase() : '';

    if (action === 'signout') {
        clearSessionCookie(res);
        return res.status(200).json({ ok: true });
    }

    const rawUsername = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!USERNAME_RE.test(rawUsername)) {
        return res.status(400).json({
            ok: false,
            error: 'Username must be 3–24 characters (letters, numbers, _ . -)'
        });
    }
    if (password.length < 6 || password.length > 128) {
        return res.status(400).json({
            ok: false,
            error: 'Password must be between 6 and 128 characters'
        });
    }

    const usernameLower = rawUsername.toLowerCase();

    if (action === 'signup') {
        const rawEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
        if (!rawEmail || rawEmail.length > 120 || !EMAIL_RE.test(rawEmail)) {
            return res.status(400).json({
                ok: false,
                error: 'A valid email address is required for status updates'
            });
        }

        const displayName = typeof body.displayName === 'string' && body.displayName.trim()
            ? body.displayName.trim().slice(0, 60)
            : rawUsername;

        const passwordHash = hashPassword(password);
        const result = await supabaseRequest('users', {
            method: 'POST',
            headers: { 'Prefer': 'return=representation' },
            body: {
                username: usernameLower,
                display_name: displayName,
                email: rawEmail,
                password_hash: passwordHash,
                role: 'vip'
            }
        });

        if (!result.ok) {
            const isDuplicate = result.status === 409 || result.errorText.includes('23505');
            if (isDuplicate) {
                return res.status(409).json({ ok: false, error: 'Username is already taken' });
            }
            console.error('Signup failed:', result.status, result.errorText);
            return res.status(502).json({ ok: false, error: 'Could not create account' });
        }

        const user = Array.isArray(result.data) ? result.data[0] : result.data;
        try {
            setSessionCookie(res, user);
        } catch (err) {
            console.error(err);
            return res.status(500).json({ ok: false, error: 'Server session configuration error' });
        }

        return res.status(201).json({
            ok: true,
            user: sanitizeUser(user)
        });
    }

    if (action === 'signin') {
        const lookup = await supabaseRequest(
            `users?username=eq.${encodeURIComponent(usernameLower)}&select=id,username,display_name,password_hash,role&limit=1`
        );

        if (!lookup.ok) {
            console.error('Signin lookup failed:', lookup.status, lookup.errorText);
            return res.status(502).json({ ok: false, error: 'Could not verify credentials' });
        }

        const rows = Array.isArray(lookup.data) ? lookup.data : [];
        const user = rows[0];
        if (!user || !verifyPassword(password, user.password_hash)) {
            return res.status(401).json({ ok: false, error: 'Invalid username or password' });
        }

        try {
            setSessionCookie(res, user);
        } catch (err) {
            console.error(err);
            return res.status(500).json({ ok: false, error: 'Server session configuration error' });
        }

        return res.status(200).json({
            ok: true,
            user: sanitizeUser(user)
        });
    }

    return res.status(400).json({ ok: false, error: 'Invalid auth action' });
};
