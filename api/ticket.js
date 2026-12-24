const crypto = require('crypto');

const SEVERITY_COMPENSATION = {
    "Low (Mild Eye-Roll)": "1x Sincere Apology + Extra Compliments",
    "High (Need Apologies)": "1x Sincere Apology + Coffee/Ice Cream",
    "Critical (Send Snacks)": "Full Grovel + Favorite Snacks + Hug"
};

const MAX_NAME_LEN = 80;
const MAX_CATEGORY_LEN = 80;
const MAX_DETAILS_LEN = 400;

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function generateTicketCode() {
    return `VIP-${crypto.randomInt(1000, 10000)}`;
}

function formatTicketTime(date) {
    const timeZone = process.env.TICKET_TIMEZONE || 'Asia/Kolkata';
    try {
        return new Intl.DateTimeFormat('en-IN', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
            timeZone
        }).format(date);
    } catch {
        return date.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true
        });
    }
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

async function saveToSupabase(ticket) {
    const baseUrl = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
    if (!baseUrl || !serviceKey) {
        return { stored: false, rowId: null, ticketCode: ticket.ticket_code, reason: 'missing_config' };
    }

    const headers = {
        'Content-Type': 'application/json',
        'apikey': serviceKey,
        'Authorization': `Bearer ${serviceKey}`,
        'Prefer': 'return=representation'
    };

    let ticketCode = ticket.ticket_code;
    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            const response = await fetch(`${baseUrl}/rest/v1/tickets`, {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    ...ticket,
                    ticket_code: ticketCode,
                    status: 'open',
                    email_sent: false
                })
            });

            if (response.ok) {
                const rows = await response.json();
                const row = Array.isArray(rows) ? rows[0] : rows;
                return {
                    stored: true,
                    rowId: row && row.id ? row.id : null,
                    ticketCode
                };
            }

            const errText = await response.text();
            const isDuplicate = response.status === 409 || errText.includes('23505');
            if (isDuplicate && attempt < 2) {
                ticketCode = generateTicketCode();
                continue;
            }

            console.error('Supabase insert failed:', response.status, errText);
            return { stored: false, rowId: null, ticketCode, reason: 'insert_failed' };
        } catch (err) {
            console.error('Supabase request error:', err);
            return { stored: false, rowId: null, ticketCode, reason: 'network_error' };
        }
    }

    return { stored: false, rowId: null, ticketCode, reason: 'duplicate_retry_exhausted' };
}

async function markEmailSent(rowId) {
    const baseUrl = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
    if (!baseUrl || !serviceKey || !rowId) return;

    try {
        const response = await fetch(`${baseUrl}/rest/v1/tickets?id=eq.${encodeURIComponent(rowId)}`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'apikey': serviceKey,
                'Authorization': `Bearer ${serviceKey}`,
                'Prefer': 'return=minimal'
            },
            body: JSON.stringify({ email_sent: true })
        });
        if (!response.ok) {
            console.error('Supabase email_sent update failed:', response.status, await response.text());
        }
    } catch (err) {
        console.error('Supabase PATCH error:', err);
    }
}

async function sendResendEmail(ticket, timeStr) {
    const apiKey = process.env.RESEND_API_KEY || '';
    const toEmail = process.env.TICKET_TO_EMAIL || '';
    const fromEmail = process.env.TICKET_FROM_EMAIL || 'onboarding@resend.dev';
    if (!apiKey || !toEmail) {
        return { emailed: false, reason: 'missing_config' };
    }

    const safeCode = escapeHtml(ticket.ticket_code);
    const safeName = escapeHtml(ticket.name);
    const safeCategory = escapeHtml(ticket.category);
    const safeSeverity = escapeHtml(ticket.severity);
    const safeDetails = escapeHtml(ticket.details).replace(/\n/g, '<br>');
    const safeComp = escapeHtml(ticket.compensation);
    const safeTime = escapeHtml(timeStr);

    const textBody = [
        `NEW ISSUE TICKET RAISED (${ticket.ticket_code})`,
        `From: ${ticket.name}`,
        `Time: ${timeStr}`,
        `Category: ${ticket.category}`,
        `Urgency: ${ticket.severity}`,
        `Issue: ${ticket.details}`,
        `Compensation: ${ticket.compensation}`
    ].join('\n');

    const htmlBody = `
        <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;max-width:520px;margin:0 auto;padding:20px;background:#fff6f8;color:#1f1b24;">
            <div style="background:#ffffff;border:1.5px solid #ffd6e2;border-radius:18px;overflow:hidden;">
                <div style="background:#ffe8ee;padding:18px 22px;">
                    <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#6c6473;">Official Grievance &amp; Support Portal</div>
                    <div style="font-family:monospace;font-size:22px;font-weight:700;color:#c9184a;margin-top:4px;">${safeCode}</div>
                </div>
                <div style="padding:20px 22px;font-size:14px;line-height:1.5;">
                    <p style="margin:0 0 8px;"><strong>Filed by:</strong> ${safeName}</p>
                    <p style="margin:0 0 8px;"><strong>Logged at:</strong> ${safeTime}</p>
                    <p style="margin:0 0 8px;"><strong>Category:</strong> ${safeCategory}</p>
                    <p style="margin:0 0 14px;"><strong>Urgency:</strong> ${safeSeverity}</p>
                    <div style="background:#fff0f4;border:1px solid #ffd6e2;border-radius:12px;padding:12px 14px;margin-bottom:14px;">
                        <div style="font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#9a91a2;margin-bottom:4px;">Incident Report</div>
                        <div>${safeDetails}</div>
                    </div>
                    <p style="margin:0;color:#c9184a;font-weight:600;">Est. compensation: ${safeComp}</p>
                </div>
            </div>
        </div>
    `.trim();

    try {
        const response = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                from: fromEmail,
                to: [toEmail],
                subject: `[${ticket.ticket_code}] ${ticket.category} — from ${ticket.name}`,
                text: textBody,
                html: htmlBody
            })
        });

        if (!response.ok) {
            console.error('Resend send failed:', response.status, await response.text());
            return { emailed: false, reason: 'send_failed' };
        }
        return { emailed: true };
    } catch (err) {
        console.error('Resend request error:', err);
        return { emailed: false, reason: 'network_error' };
    }
}

module.exports = async function handler(req, res) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        return res.status(405).json({ ok: false, error: 'Method not allowed' });
    }

    let body;
    try {
        body = await parseBody(req);
    } catch {
        return res.status(400).json({ ok: false, error: 'Invalid JSON payload' });
    }

    if (!body || typeof body !== 'object') {
        return res.status(400).json({ ok: false, error: 'Invalid request body' });
    }

    // Honeypot check: silently acknowledge bot submissions
    if (typeof body.website === 'string' && body.website.trim().length > 0) {
        return res.status(200).json({
            ok: true,
            id: 'VIP-0000',
            time: formatTicketTime(new Date()),
            compensation: SEVERITY_COMPENSATION["High (Need Apologies)"],
            stored: false,
            emailed: false
        });
    }

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const category = typeof body.category === 'string' ? body.category.trim() : '';
    const severity = typeof body.severity === 'string' ? body.severity.trim() : '';
    const details = typeof body.details === 'string' ? body.details.trim() : '';

    if (!name || name.length > MAX_NAME_LEN) {
        return res.status(400).json({ ok: false, error: `Name is required (max ${MAX_NAME_LEN} chars)` });
    }
    if (!category || category.length > MAX_CATEGORY_LEN) {
        return res.status(400).json({ ok: false, error: `Category is required (max ${MAX_CATEGORY_LEN} chars)` });
    }
    if (!Object.prototype.hasOwnProperty.call(SEVERITY_COMPENSATION, severity)) {
        return res.status(400).json({ ok: false, error: 'Invalid urgency level' });
    }
    if (!details || details.length > MAX_DETAILS_LEN) {
        return res.status(400).json({ ok: false, error: `Details are required (max ${MAX_DETAILS_LEN} chars)` });
    }

    const now = new Date();
    const timeStr = formatTicketTime(now);
    const compensation = SEVERITY_COMPENSATION[severity];

    const ticket = {
        ticket_code: generateTicketCode(),
        name,
        category,
        severity,
        details,
        compensation
    };

    const dbResult = await saveToSupabase(ticket);
    ticket.ticket_code = dbResult.ticketCode;

    const emailResult = await sendResendEmail(ticket, timeStr);

    if (dbResult.stored && emailResult.emailed && dbResult.rowId) {
        await markEmailSent(dbResult.rowId);
    }

    if (!dbResult.stored && !emailResult.emailed) {
        return res.status(502).json({
            ok: false,
            error: 'Could not deliver ticket automatically'
        });
    }

    return res.status(200).json({
        ok: true,
        id: ticket.ticket_code,
        time: timeStr,
        compensation,
        stored: dbResult.stored,
        emailed: emailResult.emailed
    });
};
