const { readSession, parseBody, supabaseRequest } = require('../lib/auth');

const ALLOWED_STATUSES = new Set(['open', 'in_progress', 'resolved']);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

module.exports = async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');

    const session = readSession(req);
    if (!session) {
        return res.status(401).json({ ok: false, error: 'Please sign in first' });
    }

    if (req.method === 'GET') {
        const url = new URL(req.url || '/api/tickets', 'http://localhost');
        const statusFilter = (url.searchParams.get('status') || '').trim();

        const filters = [];
        if (session.role !== 'admin') {
            filters.push(`user_id=eq.${encodeURIComponent(session.userId)}`);
        }
        if (statusFilter && ALLOWED_STATUSES.has(statusFilter)) {
            filters.push(`status=eq.${encodeURIComponent(statusFilter)}`);
        }

        const selectFields = 'id,ticket_code,name,category,severity,details,compensation,status,admin_note,email_sent,created_at,resolved_at';
        const query = [
            ...filters,
            `select=${selectFields}`,
            'order=created_at.desc',
            'limit=100'
        ].join('&');

        const result = await supabaseRequest(`tickets?${query}`);
        if (!result.ok) {
            console.error('Fetch tickets failed:', result.status, result.errorText);
            return res.status(502).json({ ok: false, error: 'Could not load ticket history' });
        }

        return res.status(200).json({
            ok: true,
            role: session.role || 'vip',
            tickets: Array.isArray(result.data) ? result.data : []
        });
    }

    if (req.method === 'PATCH') {
        if (session.role !== 'admin') {
            return res.status(403).json({ ok: false, error: 'Only admin can update ticket status' });
        }

        let body;
        try {
            body = await parseBody(req);
        } catch {
            return res.status(400).json({ ok: false, error: 'Invalid JSON payload' });
        }

        const id = typeof body.id === 'string' ? body.id.trim() : '';
        const status = typeof body.status === 'string' ? body.status.trim() : '';
        const adminNote = typeof body.adminNote === 'string' ? body.adminNote.trim().slice(0, 400) : null;

        if (!UUID_RE.test(id)) {
            return res.status(400).json({ ok: false, error: 'Valid ticket id is required' });
        }
        if (!ALLOWED_STATUSES.has(status)) {
            return res.status(400).json({ ok: false, error: 'Invalid ticket status' });
        }

        const updatePayload = {
            status,
            resolved_at: status === 'resolved' ? new Date().toISOString() : null
        };
        if (adminNote !== null) {
            updatePayload.admin_note = adminNote || null;
        }

        const result = await supabaseRequest(`tickets?id=eq.${encodeURIComponent(id)}`, {
            method: 'PATCH',
            headers: { 'Prefer': 'return=representation' },
            body: updatePayload
        });

        if (!result.ok) {
            console.error('Update ticket failed:', result.status, result.errorText);
            return res.status(502).json({ ok: false, error: 'Could not update ticket' });
        }

        const rows = Array.isArray(result.data) ? result.data : [];
        if (rows.length === 0) {
            return res.status(404).json({ ok: false, error: 'Ticket not found' });
        }

        return res.status(200).json({ ok: true, ticket: rows[0] });
    }

    res.setHeader('Allow', 'GET, PATCH');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
};
