const { readSession, parseBody, supabaseRequest } = require('../lib/auth');
const { escapeHtml, sendEmail } = require('../lib/email');

const ALLOWED_STATUSES = new Set(['open', 'in_progress', 'resolved']);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function notifyTicketOwner(ticket) {
    if (!ticket || !ticket.user_id) return false;
    if (ticket.status !== 'in_progress' && ticket.status !== 'resolved') return false;

    const userLookup = await supabaseRequest(
        `users?id=eq.${encodeURIComponent(ticket.user_id)}&select=email,display_name,username&limit=1`
    );
    if (!userLookup.ok) return false;

    const rows = Array.isArray(userLookup.data) ? userLookup.data : [];
    const owner = rows[0];
    if (!owner || !owner.email) return false;

    const isResolved = ticket.status === 'resolved';
    const statusLabel = isResolved ? 'Solved / Resolved ✅' : 'Reviewing 👀';
    const statusColor = isResolved ? '#15803d' : '#b45309';
    const statusBg = isResolved ? '#dcfce7' : '#fef3c7';
    const safeCode = escapeHtml(ticket.ticket_code);
    const safeName = escapeHtml(owner.display_name || ticket.name || owner.username);
    const safeCategory = escapeHtml(ticket.category);
    const safeNote = ticket.admin_note ? escapeHtml(ticket.admin_note).replace(/\n/g, '<br>') : '';

    const textLines = [
        `Hi ${owner.display_name || ticket.name || owner.username},`,
        `Your ticket ${ticket.ticket_code} (${ticket.category}) has been updated to: ${statusLabel}.`
    ];
    if (ticket.admin_note) {
        textLines.push(`Note from support: ${ticket.admin_note}`);
    }
    textLines.push(`Compensation: ${ticket.compensation}`);

    const html = `
        <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;max-width:520px;margin:0 auto;padding:20px;background:#fff6f8;color:#1f1b24;">
            <div style="background:#ffffff;border:1.5px solid #ffd6e2;border-radius:18px;overflow:hidden;">
                <div style="background:#ffe8ee;padding:18px 22px;">
                    <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#6c6473;">Ticket Status Update</div>
                    <div style="font-family:monospace;font-size:22px;font-weight:700;color:#c9184a;margin-top:4px;">${safeCode}</div>
                </div>
                <div style="padding:20px 22px;font-size:14px;line-height:1.55;">
                    <p style="margin:0 0 12px;">Hey ${safeName}, your <strong>${safeCategory}</strong> ticket is now:</p>
                    <div style="display:inline-block;padding:6px 12px;border-radius:999px;font-weight:700;font-size:13px;color:${statusColor};background:${statusBg};margin-bottom:14px;">${statusLabel}</div>
                    ${safeNote ? `<div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:12px 14px;margin-bottom:14px;color:#14532d;"><strong>Note:</strong> ${safeNote}</div>` : ''}
                    <p style="margin:0;color:#c9184a;font-weight:600;">Compensation: ${escapeHtml(ticket.compensation)}</p>
                </div>
            </div>
        </div>
    `.trim();

    const emailRes = await sendEmail({
        to: owner.email,
        subject: `[${ticket.ticket_code}] Update: ${isResolved ? 'Solved!' : 'Reviewing your ticket'}`,
        text: textLines.join('\n'),
        html
    });
    return Boolean(emailRes.emailed);
}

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

        const selectFields = session.role === 'admin'
            ? 'id,ticket_code,user_id,name,category,severity,details,compensation,status,admin_note,email_sent,created_at,resolved_at'
            : 'id,ticket_code,name,category,severity,details,compensation,status,admin_note,email_sent,created_at,resolved_at';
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

        let tickets = Array.isArray(result.data) ? result.data : [];
        let userCount = null;
        if (session.role === 'admin') {
            const usersRes = await supabaseRequest('users?select=id,username,display_name,email&limit=1000');
            if (usersRes.ok && Array.isArray(usersRes.data)) {
                userCount = usersRes.data.length;
                const userMap = new Map(usersRes.data.map(u => [u.id, u]));
                tickets = tickets.map(t => {
                    const owner = t.user_id ? userMap.get(t.user_id) : null;
                    return {
                        ...t,
                        owner_username: owner ? owner.username : null,
                        owner_display_name: owner ? owner.display_name : null,
                        owner_email: owner ? owner.email : null
                    };
                });
            }
        }

        return res.status(200).json({
            ok: true,
            role: session.role || 'vip',
            userCount,
            tickets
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

        const updatedTicket = rows[0];
        const statusEmailed = await notifyTicketOwner(updatedTicket);

        return res.status(200).json({
            ok: true,
            ticket: updatedTicket,
            statusEmailed
        });
    }

    res.setHeader('Allow', 'GET, PATCH');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
};
