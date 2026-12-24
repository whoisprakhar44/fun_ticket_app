const SEVERITY_META = {
    "Low (Mild Eye-Roll)": {
        index: "0",
        hint: "Manageable offense",
        icon: "🍫",
        perk: "1x Sincere Apology + Extra Compliments",
        sla: "SLA: Today"
    },
    "High (Need Apologies)": {
        index: "1",
        hint: "Priority review",
        icon: "☕",
        perk: "1x Sincere Apology + Coffee/Ice Cream",
        sla: "SLA: ASAP"
    },
    "Critical (Send Snacks)": {
        index: "2",
        hint: "Emergency protocol",
        icon: "🍟",
        perk: "Full Grovel + Favorite Snacks + Hug",
        sla: "SLA: NOW"
    }
};

let selectedSeverity = "High (Need Apologies)";
let ticketSummary = "";

const severityGroup = document.getElementById('severity-group');
const severityBtns = document.querySelectorAll('.severity-btn');
const urgencyHint = document.getElementById('urgency-hint');
const perkBanner = document.getElementById('perk-banner');
const perkIcon = document.getElementById('perk-icon');
const perkText = document.getElementById('perk-text');
const queueChip = document.getElementById('queue-chip');
const detailsInput = document.getElementById('details');
const charCount = document.getElementById('char-count');
const moodHint = document.getElementById('mood-hint');
const shareBtn = document.getElementById('share-btn');

// Show native Share button when supported (most mobile browsers)
if (navigator.share) {
    shareBtn.classList.remove('hidden');
} else {
    document.getElementById('action-row').style.gridTemplateColumns = '1fr';
}

function applySeverity(val, animateBanner = true) {
    const meta = SEVERITY_META[val] || SEVERITY_META["High (Need Apologies)"];
    selectedSeverity = val;
    severityGroup.setAttribute('data-index', meta.index);
    severityBtns.forEach(btn => {
        const isActive = btn.getAttribute('data-val') === val;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-checked', String(isActive));
    });
    urgencyHint.textContent = meta.hint;
    perkIcon.textContent = meta.icon;
    perkText.textContent = meta.perk.replace(/^1x\s+/, '');
    queueChip.textContent = meta.sla;

    if (animateBanner) {
        perkBanner.classList.remove('bump');
        void perkBanner.offsetWidth;
        perkBanner.classList.add('bump');
        setTimeout(() => perkBanner.classList.remove('bump'), 220);
    }
}

severityBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        applySeverity(btn.getAttribute('data-val'), true);
    });
});

// Live character counter & playful feedback
detailsInput.addEventListener('input', () => {
    const len = detailsInput.value.length;
    charCount.textContent = String(len);
    if (len === 0) {
        moodHint.textContent = "Honesty is encouraged.";
    } else if (len < 30) {
        moodHint.textContent = "Short and spicy.";
    } else if (len < 100) {
        moodHint.textContent = "Oh, I'm taking notes…";
    } else if (len < 200) {
        moodHint.textContent = "Detailed report. Respect.";
    } else {
        moodHint.textContent = "Okay, bringing extra snacks.";
    }
});

// Magnetic Button Controller (smooth lerp + inner parallax + cursor spotlight)
function setupMagneticButton(btn) {
    const inner = btn.querySelector('.magnetic-btn-inner');
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(pointer: fine)').matches;

    // Touch / press feedback for all devices
    btn.addEventListener('pointerdown', () => {
        btn.style.setProperty('--scale', '0.96');
    });
    const releasePress = () => btn.style.setProperty('--scale', '1');
    btn.addEventListener('pointerup', releasePress);
    btn.addEventListener('pointercancel', releasePress);

    if (prefersReduced || !finePointer) return;

    const zone = btn.closest('[data-magnetic-zone]') || btn.parentElement;
    const maxX = 14;
    const maxY = 10;
    const maxInnerX = 7;
    const maxInnerY = 5;

    let targetX = 0, targetY = 0;
    let currentX = 0, currentY = 0;
    let rafId = null;
    let isHovering = false;

    function animate() {
        const ease = isHovering ? 0.16 : 0.12;
        currentX += (targetX - currentX) * ease;
        currentY += (targetY - currentY) * ease;

        const ratioX = currentX / maxX;
        const ratioY = currentY / maxY;

        btn.style.setProperty('--tx', `${currentX.toFixed(2)}px`);
        btn.style.setProperty('--ty', `${currentY.toFixed(2)}px`);
        if (inner) {
            btn.style.setProperty('--ix', `${(ratioX * maxInnerX).toFixed(2)}px`);
            btn.style.setProperty('--iy', `${(ratioY * maxInnerY).toFixed(2)}px`);
        }

        if (Math.abs(targetX - currentX) > 0.08 || Math.abs(targetY - currentY) > 0.08 || isHovering) {
            rafId = requestAnimationFrame(animate);
        } else {
            currentX = 0;
            currentY = 0;
            btn.style.setProperty('--tx', '0px');
            btn.style.setProperty('--ty', '0px');
            btn.style.setProperty('--ix', '0px');
            btn.style.setProperty('--iy', '0px');
            rafId = null;
        }
    }

    zone.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const rect = btn.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const relX = e.clientX - centerX;
        const relY = e.clientY - centerY;

        // Normalized pull capped inside [-1, 1]
        const normX = Math.max(-1, Math.min(1, relX / (rect.width * 0.6)));
        const normY = Math.max(-1, Math.min(1, relY / (rect.height * 1.4)));

        isHovering = true;
        btn.classList.remove('is-returning');
        btn.classList.add('is-active');

        targetX = normX * maxX;
        targetY = normY * maxY;

        const localX = ((e.clientX - rect.left) / rect.width) * 100;
        const localY = ((e.clientY - rect.top) / rect.height) * 100;
        btn.style.setProperty('--mx', `${Math.max(0, Math.min(100, localX))}%`);
        btn.style.setProperty('--my', `${Math.max(0, Math.min(100, localY))}%`);

        if (!rafId) rafId = requestAnimationFrame(animate);
    });

    zone.addEventListener('pointerleave', () => {
        isHovering = false;
        targetX = 0;
        targetY = 0;
        btn.classList.remove('is-active');
        btn.classList.add('is-returning');
        btn.style.setProperty('--scale', '1');
        if (!rafId) rafId = requestAnimationFrame(animate);
    });
}

document.querySelectorAll('[data-magnetic]').forEach(setupMagneticButton);

// Confetti burst on ticket creation
function launchConfetti() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const layer = document.getElementById('confetti-layer');
    const colors = ['#ff3e6c', '#ff7597', '#ff9a5a', '#ffd166', '#c084fc', '#22c55e'];
    const count = 34;

    for (let i = 0; i < count; i++) {
        const piece = document.createElement('span');
        piece.className = 'confetti-piece';
        const color = colors[i % colors.length];
        piece.style.background = color;
        piece.style.width = `${6 + Math.random() * 6}px`;
        piece.style.height = `${6 + Math.random() * 8}px`;
        piece.style.borderRadius = Math.random() > 0.4 ? '3px' : '50%';
        layer.appendChild(piece);

        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const speed = 110 + Math.random() * 190;
        const dx = Math.cos(angle) * speed;
        const dy = Math.sin(angle) * speed - 90;
        const rot = (Math.random() - 0.5) * 720;
        const duration = 850 + Math.random() * 550;

        piece.animate([
            { transform: 'translate(-50%, -50%) scale(0.5) rotate(0deg)', opacity: 1 },
            { transform: `translate(calc(-50% + ${dx * 0.7}px), calc(-50% + ${dy * 0.65}px)) scale(1) rotate(${rot * 0.6}deg)`, opacity: 1, offset: 0.55 },
            { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 220}px)) scale(0.75) rotate(${rot}deg)`, opacity: 0 }
        ], {
            duration,
            easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
            fill: 'forwards'
        }).onfinish = () => piece.remove();
    }
}

function switchView(showId) {
    ['form-view', 'loading-view', 'success-view'].forEach(id => {
        const el = document.getElementById(id);
        if (id === showId) {
            el.classList.remove('hidden', 'view-animate');
            void el.offsetWidth;
            el.classList.add('view-animate');
        } else {
            el.classList.add('hidden');
        }
    });
}

// Form submission flow
let isSubmitting = false;

function setDeliveryStatus(kind, message) {
    const pill = document.getElementById('delivery-status');
    pill.classList.remove('hidden', 'is-partial', 'is-fallback');
    if (kind === 'partial') pill.classList.add('is-partial');
    if (kind === 'fallback') pill.classList.add('is-fallback');
    pill.textContent = message;
}

async function submitTicketToApi(payload) {
    if (window.location.protocol === 'file:') {
        return { ok: false, reason: 'local_file' };
    }
    try {
        const response = await fetch('/api/ticket', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await response.json().catch(() => null);
        if (!response.ok || !data || !data.ok) {
            return { ok: false, reason: 'server_error' };
        }
        return data;
    } catch {
        return { ok: false, reason: 'network_error' };
    }
}

document.getElementById('ticket-form').addEventListener('submit', async function(e) {
    e.preventDefault();
    if (isSubmitting) return;
    isSubmitting = true;

    const submitBtn = document.getElementById('submit-btn');
    submitBtn.disabled = true;

    const name = document.getElementById('name').value.trim();
    const category = document.getElementById('category').value;
    const details = detailsInput.value.trim();
    const website = document.getElementById('website').value;
    const meta = SEVERITY_META[selectedSeverity] || SEVERITY_META["High (Need Apologies)"];
    const fallbackTicketNum = 'VIP-' + Math.floor(1000 + Math.random() * 9000);
    const fallbackTimeStr = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

    const progressFill = document.getElementById('progress-fill');
    const loadingText = document.getElementById('loading-text');
    progressFill.style.width = '18%';
    loadingText.textContent = "Assigning blame to me immediately…";

    switchView('loading-view');

    const stepTimers = [
        { at: 500, pct: '48%', msg: "Saving your ticket to the tracker…" },
        { at: 1050, pct: '78%', msg: "Sending an email alert straight to me…" },
        { at: 1550, pct: '94%', msg: "Calculating appropriate snack compensation…" }
    ].map(step => setTimeout(() => {
        progressFill.style.width = step.pct;
        loadingText.textContent = step.msg;
    }, step.at));

    const apiPromise = submitTicketToApi({
        name,
        category,
        severity: selectedSeverity,
        details,
        website
    });
    const minDelayPromise = new Promise(resolve => setTimeout(resolve, 2050));

    const [result] = await Promise.all([apiPromise, minDelayPromise]);
    stepTimers.forEach(clearTimeout);
    progressFill.style.width = '100%';

    const ticketNum = result && result.ok && result.id ? result.id : fallbackTicketNum;
    const timeStr = result && result.ok && result.time ? result.time : fallbackTimeStr;
    const perkValue = result && result.ok && result.compensation ? result.compensation : meta.perk;

    document.getElementById('out-id').textContent = ticketNum;
    document.getElementById('out-name').textContent = name;
    document.getElementById('out-time').textContent = timeStr;
    document.getElementById('out-cat').textContent = category;
    document.getElementById('out-sev').textContent = selectedSeverity;
    document.getElementById('out-details').textContent = details;
    document.getElementById('out-perk-icon').textContent = meta.icon;
    document.getElementById('out-perk').textContent = perkValue;

    ticketSummary = `🎫 *NEW TICKET RAISED*\nID: ${ticketNum}\nFrom: ${name}\nTime: ${timeStr}\nCategory: ${category}\nUrgency: ${selectedSeverity}\nIssue: ${details}\nCompensation: ${perkValue}`;

    if (result && result.ok) {
        if (result.stored && result.emailed) {
            setDeliveryStatus('ok', '✓ Saved & emailed straight to me');
        } else if (result.stored) {
            setDeliveryStatus('partial', '✓ Saved to tracker (email delayed — tap Copy too)');
        } else if (result.emailed) {
            setDeliveryStatus('ok', '✓ Emailed straight to me');
        } else {
            setDeliveryStatus('ok', '✓ Ticket logged');
        }
    } else {
        setDeliveryStatus('fallback', "Couldn't auto-send — tap Copy or Share below!");
    }

    isSubmitting = false;
    submitBtn.disabled = false;
    switchView('success-view');
    launchConfetti();
});

function showCopyStatus(message) {
    const label = document.getElementById('copy-btn-text');
    label.textContent = message;
    setTimeout(() => {
        label.textContent = "📋 Copy Ticket to Send Me";
    }, 2500);
}

function fallbackCopy(text) {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    let copied = false;
    try {
        copied = document.execCommand('copy');
    } catch (err) {
        copied = false;
    }
    document.body.removeChild(textarea);
    return copied;
}

document.getElementById('copy-btn').addEventListener('click', () => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(ticketSummary)
            .then(() => showCopyStatus("✅ Copied! Paste it in our chat"))
            .catch(() => {
                showCopyStatus(fallbackCopy(ticketSummary)
                    ? "✅ Copied! Paste it in our chat"
                    : "⚠️ Copy blocked — screenshot this!");
            });
        return;
    }
    showCopyStatus(fallbackCopy(ticketSummary)
        ? "✅ Copied! Paste it in our chat"
        : "⚠️ Copy blocked — screenshot this!");
});

shareBtn.addEventListener('click', () => {
    if (!navigator.share) return;
    navigator.share({
        title: 'Official Issue Ticket',
        text: ticketSummary
    }).catch(() => {});
});

document.getElementById('reset-btn').addEventListener('click', () => {
    document.getElementById('ticket-form').reset();
    isSubmitting = false;
    document.getElementById('submit-btn').disabled = false;
    charCount.textContent = '0';
    moodHint.textContent = "Honesty is encouraged.";
    applySeverity("High (Need Apologies)", false);
    document.getElementById('progress-fill').style.width = '0%';
    document.getElementById('delivery-status').classList.add('hidden');
    switchView('form-view');
});
