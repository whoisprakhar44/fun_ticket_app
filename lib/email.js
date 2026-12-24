function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

async function sendEmail({ to, subject, text, html }) {
    const apiKey = process.env.RESEND_API_KEY || '';
    const fromEmail = process.env.TICKET_FROM_EMAIL || 'onboarding@resend.dev';
    if (!apiKey || !to) {
        return { emailed: false, reason: 'missing_config' };
    }

    try {
        const response = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                from: fromEmail,
                to: [to],
                subject,
                text,
                html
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

module.exports = {
    escapeHtml,
    sendEmail
};
