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

// Magnetic Liquid-Melt Button Controller (lerp + inner parallax + spotlight + SVG melt distortion)
function setupMagneticButton(btn) {
    const inner = btn.querySelector('.magnetic-btn-inner');
    const isMeltBtn = btn.classList.contains('magnetic-melt');
    const meltDisp = isMeltBtn ? document.getElementById('btn-melt-disp') : null;
    const meltTurb = isMeltBtn ? document.getElementById('btn-melt-turb') : null;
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
    let targetMelt = 0, currentMelt = 0;
    let meltPhase = 0;
    let rafId = null;
    let isHovering = false;

    function animate() {
        const ease = isHovering ? 0.16 : 0.12;
        currentX += (targetX - currentX) * ease;
        currentY += (targetY - currentY) * ease;
        currentMelt += (targetMelt - currentMelt) * (isHovering ? 0.15 : 0.1);
        meltPhase += 0.045;

        const ratioX = currentX / maxX;
        const ratioY = currentY / maxY;

        btn.style.setProperty('--tx', `${currentX.toFixed(2)}px`);
        btn.style.setProperty('--ty', `${currentY.toFixed(2)}px`);
        if (inner) {
            btn.style.setProperty('--ix', `${(ratioX * maxInnerX).toFixed(2)}px`);
            btn.style.setProperty('--iy', `${(ratioY * maxInnerY).toFixed(2)}px`);
        }

        if (meltDisp) {
            meltDisp.setAttribute('scale', currentMelt < 0.05 ? '0' : currentMelt.toFixed(2));
        }
        if (meltTurb && currentMelt > 0.2) {
            const fx = (0.02 + Math.sin(meltPhase) * 0.006).toFixed(4);
            const fy = (0.042 + Math.cos(meltPhase * 0.8) * 0.01).toFixed(4);
            meltTurb.setAttribute('baseFrequency', `${fx} ${fy}`);
        }

        const stillMoving =
            Math.abs(targetX - currentX) > 0.08 ||
            Math.abs(targetY - currentY) > 0.08 ||
            Math.abs(targetMelt - currentMelt) > 0.08 ||
            isHovering;

        if (stillMoving) {
            rafId = requestAnimationFrame(animate);
        } else {
            currentX = 0;
            currentY = 0;
            currentMelt = 0;
            btn.style.setProperty('--tx', '0px');
            btn.style.setProperty('--ty', '0px');
            btn.style.setProperty('--ix', '0px');
            btn.style.setProperty('--iy', '0px');
            if (meltDisp) meltDisp.setAttribute('scale', '0');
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
        const pullMag = Math.min(1, Math.hypot(normX, normY));

        isHovering = true;
        btn.classList.remove('is-returning');
        btn.classList.add('is-active');

        targetX = normX * maxX;
        targetY = normY * maxY;
        targetMelt = 5 + pullMag * 9;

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
        targetMelt = 0;
        btn.classList.remove('is-active');
        btn.classList.add('is-returning');
        btn.style.setProperty('--scale', '1');
        if (!rafId) rafId = requestAnimationFrame(animate);
    });
}

document.querySelectorAll('[data-magnetic]').forEach(setupMagneticButton);

// Gentle organic liquid distortion breathing on backdrop SVG turbulence
function initLiquidFilters() {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const bgTurb = document.getElementById('liquid-bg-turb');
    if (prefersReduced || !finePointer || !bgTurb) return;

    let t = 0;
    let rafId = null;

    function tick() {
        if (!document.hidden) {
            t += 0.008;
            const fx = (0.011 + Math.sin(t) * 0.0028).toFixed(4);
            const fy = (0.018 + Math.cos(t * 0.72) * 0.0038).toFixed(4);
            bgTurb.setAttribute('baseFrequency', `${fx} ${fy}`);
        }
        rafId = requestAnimationFrame(tick);
    }

    rafId = requestAnimationFrame(tick);
    window.addEventListener('beforeunload', () => cancelAnimationFrame(rafId));
}

// Liquid Canvas: drifting molten droplets + interactive cursor/touch ripple trails
function initLiquidCanvas() {
    const canvas = document.getElementById('liquid-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    const pointer = { x: 0.5, y: 0.45, active: false, lastSpawn: 0 };
    const ripples = [];

    const blobs = [
        { x: 0.22, y: 0.25, r: 0.22, vx: 0.00018, vy: 0.00012, color: 'rgba(255, 77, 125, 0.20)' },
        { x: 0.78, y: 0.22, r: 0.19, vx: -0.00015, vy: 0.00016, color: 'rgba(255, 148, 102, 0.20)' },
        { x: 0.68, y: 0.78, r: 0.24, vx: -0.00012, vy: -0.00014, color: 'rgba(255, 117, 151, 0.18)' },
        { x: 0.28, y: 0.74, r: 0.18, vx: 0.00014, vy: -0.00015, color: 'rgba(216, 162, 255, 0.17)' }
    ];

    function resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function spawnRipple(x, y, maxRadius = 110, strength = 1) {
        if (ripples.length > 26) ripples.shift();
        ripples.push({
            x,
            y,
            r: 8,
            maxR: maxRadius,
            alpha: 0.34 * strength,
            hue: Math.random() > 0.4 ? '255, 62, 108' : '255, 140, 90'
        });
    }

    function drawFrame() {
        ctx.clearRect(0, 0, width, height);
        const minSide = Math.min(width, height);

        // Soft molten drifting blobs pulled gently toward cursor/touch
        for (const b of blobs) {
            if (!prefersReduced) {
                b.x += b.vx;
                b.y += b.vy;
                if (b.x < 0.08 || b.x > 0.92) b.vx *= -1;
                if (b.y < 0.08 || b.y > 0.92) b.vy *= -1;

                if (pointer.active) {
                    const dx = pointer.x - b.x;
                    const dy = pointer.y - b.y;
                    b.x += dx * 0.0009;
                    b.y += dy * 0.0009;
                }
            }

            const cx = b.x * width;
            const cy = b.y * height;
            const rad = b.r * minSide * 1.15;
            const grad = ctx.createRadialGradient(cx, cy, rad * 0.08, cx, cy, rad);
            grad.addColorStop(0, b.color);
            grad.addColorStop(0.65, b.color.replace(/[\d.]+\)$/, '0.07)'));
            grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(cx, cy, rad, 0, Math.PI * 2);
            ctx.fill();
        }

        // Expanding glossy liquid ripples from cursor/touch
        for (let i = ripples.length - 1; i >= 0; i--) {
            const rp = ripples[i];
            rp.r += (rp.maxR - rp.r) * 0.055 + 0.6;
            rp.alpha *= 0.955;

            if (rp.alpha < 0.012 || rp.r >= rp.maxR) {
                ripples.splice(i, 1);
                continue;
            }

            const grad = ctx.createRadialGradient(rp.x, rp.y, rp.r * 0.45, rp.x, rp.y, rp.r);
            grad.addColorStop(0, `rgba(${rp.hue}, 0)`);
            grad.addColorStop(0.75, `rgba(${rp.hue}, ${(rp.alpha * 0.55).toFixed(3)})`);
            grad.addColorStop(0.92, `rgba(255, 255, 255, ${(rp.alpha * 0.65).toFixed(3)})`);
            grad.addColorStop(1, `rgba(${rp.hue}, 0)`);

            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    resize();
    window.addEventListener('resize', resize, { passive: true });

    if (prefersReduced) {
        drawFrame();
        return;
    }

    window.addEventListener('pointermove', (e) => {
        pointer.x = e.clientX / width;
        pointer.y = e.clientY / height;
        pointer.active = true;

        const now = performance.now();
        if (now - pointer.lastSpawn > 90) {
            pointer.lastSpawn = now;
            spawnRipple(e.clientX, e.clientY, e.pointerType === 'touch' ? 95 : 120, e.pointerType === 'touch' ? 0.9 : 0.75);
        }
    }, { passive: true });

    window.addEventListener('pointerdown', (e) => {
        pointer.x = e.clientX / width;
        pointer.y = e.clientY / height;
        pointer.active = true;
        spawnRipple(e.clientX, e.clientY, 155, 1.15);
    }, { passive: true });

    document.addEventListener('pointerleave', () => {
        pointer.active = false;
    });

    function loop() {
        if (!document.hidden) drawFrame();
        requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
}

initLiquidFilters();
initLiquidCanvas();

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

let currentUser = null;
let authMode = 'signin';
let historyFilter = 'all';
let cachedTickets = [];

function switchView(showId) {
    ['boot-view', 'auth-view', 'form-view', 'loading-view', 'success-view', 'history-view'].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        if (id === showId) {
            el.classList.remove('hidden', 'view-animate');
            void el.offsetWidth;
            el.classList.add('view-animate');
        } else {
            el.classList.add('hidden');
        }
    });
}

function setActiveNav(tabName) {
    document.querySelectorAll('.nav-tab').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-tab') === tabName);
    });
}

function updateOpenBadge(tickets) {
    const badge = document.getElementById('open-count-badge');
    const openCount = (tickets || []).filter(t => t.status !== 'resolved').length;
    if (openCount > 0) {
        badge.textContent = String(openCount);
        badge.classList.remove('hidden');
    } else {
        badge.classList.add('hidden');
    }
}

function applyAuthenticatedState(user) {
    currentUser = user;
    const navTabs = document.getElementById('nav-tabs');
    const accountChip = document.getElementById('account-chip');
    const accountUser = document.getElementById('account-username');
    const nameInput = document.getElementById('name');
    const tabHistoryLabel = document.getElementById('tab-history-label');
    const historyTitle = document.getElementById('history-title');
    const historySubtitle = document.getElementById('history-subtitle');

    if (user) {
        accountChip.classList.remove('hidden');
        accountUser.textContent = user.role === 'admin' ? `@${user.username} • Admin` : `@${user.username}`;
        if (nameInput && !nameInput.value.trim()) {
            nameInput.value = user.displayName || user.username;
        }
        if (user.role === 'admin') {
            navTabs.classList.add('hidden');
            historyTitle.innerHTML = 'All <span class="gradient-text">Tickets</span>';
            historySubtitle.textContent = 'Update ticket status and email updates in real time.';
            switchView('history-view');
            loadHistory(true);
        } else {
            navTabs.classList.remove('hidden');
            tabHistoryLabel.textContent = 'My History';
            historyTitle.innerHTML = 'Ticket <span class="gradient-text">History</span>';
            historySubtitle.textContent = 'Track status updates and apologies in real time.';
            setActiveNav('form');
            switchView('form-view');
            loadHistory(false);
        }
    } else {
        navTabs.classList.add('hidden');
        accountChip.classList.add('hidden');
        document.getElementById('admin-stats').classList.add('hidden');
        cachedTickets = [];
        updateOpenBadge([]);
        switchView('auth-view');
    }
}

function setAuthMode(mode) {
    authMode = mode;
    const isSignup = mode === 'signup';
    document.getElementById('auth-tab-signin').classList.toggle('active', !isSignup);
    document.getElementById('auth-tab-signup').classList.toggle('active', isSignup);
    document.getElementById('auth-tab-signin').setAttribute('aria-selected', String(!isSignup));
    document.getElementById('auth-tab-signup').setAttribute('aria-selected', String(isSignup));
    document.getElementById('auth-email-group').classList.toggle('hidden', !isSignup);
    document.getElementById('auth-email').required = isSignup;
    document.getElementById('auth-display-group').classList.toggle('hidden', !isSignup);
    document.getElementById('auth-password').setAttribute('autocomplete', isSignup ? 'new-password' : 'current-password');
    document.getElementById('auth-submit-text').textContent = isSignup ? 'Create Account' : 'Sign In';
    document.getElementById('auth-error').classList.add('hidden');
}

document.getElementById('auth-tab-signin').addEventListener('click', () => setAuthMode('signin'));
document.getElementById('auth-tab-signup').addEventListener('click', () => setAuthMode('signup'));

document.getElementById('auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorEl = document.getElementById('auth-error');
    const submitBtn = document.getElementById('auth-submit-btn');
    const labelEl = document.getElementById('auth-submit-text');

    errorEl.classList.add('hidden');
    submitBtn.disabled = true;
    const prevLabel = labelEl.textContent;
    labelEl.textContent = authMode === 'signup' ? 'Creating account…' : 'Signing in…';

    try {
        const response = await fetch('/api/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                action: authMode,
                username: document.getElementById('auth-username').value.trim(),
                email: document.getElementById('auth-email').value.trim(),
                displayName: document.getElementById('auth-display-name').value.trim(),
                password: document.getElementById('auth-password').value
            })
        });
        const data = await response.json().catch(() => null);
        if (!response.ok || !data || !data.ok || !data.user) {
            errorEl.textContent = (data && data.error) || 'Could not sign in. Please try again.';
            errorEl.classList.remove('hidden');
            return;
        }
        document.getElementById('auth-form').reset();
        setAuthMode('signin');
        applyAuthenticatedState(data.user);
    } catch {
        errorEl.textContent = 'Network error. Please check your connection.';
        errorEl.classList.remove('hidden');
    } finally {
        submitBtn.disabled = false;
        if (!currentUser) labelEl.textContent = prevLabel;
    }
});

document.getElementById('signout-btn').addEventListener('click', async () => {
    try {
        await fetch('/api/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'signout' })
        });
    } catch {
        // Ignore network errors on signout and clear UI state
    }
    document.getElementById('ticket-form').reset();
    applyAuthenticatedState(null);
});

document.getElementById('tab-form').addEventListener('click', () => {
    setActiveNav('form');
    switchView('form-view');
});

document.getElementById('tab-history').addEventListener('click', () => {
    setActiveNav('history');
    switchView('history-view');
    loadHistory(true);
});

document.getElementById('view-history-btn').addEventListener('click', () => {
    setActiveNav('history');
    switchView('history-view');
    loadHistory(true);
});

document.getElementById('refresh-history-btn').addEventListener('click', () => {
    const btn = document.getElementById('refresh-history-btn');
    btn.classList.add('spinning');
    setTimeout(() => btn.classList.remove('spinning'), 400);
    loadHistory(true);
});

document.querySelectorAll('.filter-pill').forEach(pill => {
    pill.addEventListener('click', () => {
        historyFilter = pill.getAttribute('data-status') || 'all';
        document.querySelectorAll('.filter-pill').forEach(p => {
            p.classList.toggle('active', p === pill);
        });
        renderHistoryList();
    });
});

function formatTicketDate(iso) {
    if (!iso) return '';
    try {
        return new Date(iso).toLocaleString([], {
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit'
        });
    } catch {
        return '';
    }
}

function statusLabel(status) {
    if (status === 'in_progress') return 'Reviewing';
    if (status === 'resolved') return 'Resolved';
    return 'Open';
}

function createEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
}

function renderHistoryList() {
    const listEl = document.getElementById('history-list');
    listEl.textContent = '';

    const filtered = historyFilter === 'all'
        ? cachedTickets
        : cachedTickets.filter(t => t.status === historyFilter);

    if (filtered.length === 0) {
        const emptyMsg = historyFilter === 'all'
            ? 'No tickets yet! Raise your first ticket and it will appear here.'
            : `No ${statusLabel(historyFilter).toLowerCase()} tickets right now.`;
        listEl.appendChild(createEl('div', 'history-empty', emptyMsg));
        return;
    }

    filtered.forEach(ticket => {
        const card = createEl('article', 'history-card');

        const top = createEl('div', 'history-card-top');
        const left = createEl('div');
        left.appendChild(createEl('div', 'history-code', ticket.ticket_code));
        left.appendChild(createEl('div', 'history-date', formatTicketDate(ticket.created_at)));
        top.appendChild(left);
        top.appendChild(createEl('span', `status-badge status-${ticket.status}`, statusLabel(ticket.status)));
        card.appendChild(top);

        // 3-step tracker: Logged -> Reviewing -> Resolved
        const stepper = createEl('div', 'progress-stepper');
        const steps = [
            { label: 'Logged', done: true, resolved: ticket.status === 'resolved' },
            { label: 'Reviewing', done: ticket.status === 'in_progress' || ticket.status === 'resolved', resolved: ticket.status === 'resolved' },
            { label: 'Resolved', done: ticket.status === 'resolved', resolved: ticket.status === 'resolved' }
        ];
        steps.forEach(s => {
            const nodeClass = s.resolved ? 'step-node resolved-done' : (s.done ? 'step-node done' : 'step-node');
            const node = createEl('div', nodeClass);
            node.appendChild(createEl('div', 'step-bar'));
            node.appendChild(createEl('span', '', s.label));
            stepper.appendChild(node);
        });
        card.appendChild(stepper);

        const userTag = ticket.owner_username ? ` (@${ticket.owner_username})` : '';
        const metaLine = `${ticket.name}${userTag} • ${ticket.category} • ${ticket.severity}`;
        card.appendChild(createEl('div', 'history-meta', metaLine));
        card.appendChild(createEl('div', 'history-details', ticket.details));
        card.appendChild(createEl('div', 'history-perk', `🎁 ${ticket.compensation}`));

        if (ticket.admin_note) {
            card.appendChild(createEl('div', 'admin-note-box', `💬 Support note: ${ticket.admin_note}`));
        }

        if (currentUser && currentUser.role === 'admin') {
            const controls = createEl('div', 'admin-controls');
            const row = createEl('div', 'admin-controls-row');

            const select = createEl('select', 'admin-select');
            [
                { val: 'open', label: 'Open' },
                { val: 'in_progress', label: 'Reviewing' },
                { val: 'resolved', label: 'Resolved' }
            ].forEach(opt => {
                const option = createEl('option', '', opt.label);
                option.value = opt.val;
                if (ticket.status === opt.val) option.selected = true;
                select.appendChild(option);
            });

            const saveBtn = createEl('button', 'admin-save-btn', 'Save');
            saveBtn.type = 'button';

            const noteInput = createEl('input', 'admin-note-input');
            noteInput.type = 'text';
            noteInput.maxLength = 400;
            noteInput.placeholder = 'Optional reply note (e.g. Bringing iced coffee!)';
            noteInput.value = ticket.admin_note || '';

            saveBtn.addEventListener('click', async () => {
                saveBtn.disabled = true;
                saveBtn.textContent = 'Saving…';
                try {
                    const res = await fetch('/api/tickets', {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            id: ticket.id,
                            status: select.value,
                            adminNote: noteInput.value
                        })
                    });
                    const data = await res.json().catch(() => null);
                    if (res.ok && data && data.ok && data.ticket) {
                        const idx = cachedTickets.findIndex(t => t.id === ticket.id);
                        if (idx !== -1) {
                            cachedTickets[idx] = { ...cachedTickets[idx], ...data.ticket };
                        }
                        updateOpenBadge(cachedTickets);
                        renderHistoryList();
                    } else {
                        saveBtn.textContent = 'Retry';
                        saveBtn.disabled = false;
                    }
                } catch {
                    saveBtn.textContent = 'Retry';
                    saveBtn.disabled = false;
                }
            });

            row.appendChild(select);
            row.appendChild(saveBtn);
            controls.appendChild(row);
            controls.appendChild(noteInput);
            card.appendChild(controls);
        }

        listEl.appendChild(card);
    });
}

async function loadHistory(showLoadingState = true) {
    if (!currentUser || window.location.protocol === 'file:') return;
    const listEl = document.getElementById('history-list');
    if (showLoadingState && cachedTickets.length === 0) {
        listEl.textContent = '';
        listEl.appendChild(createEl('div', 'history-empty', 'Loading your tickets…'));
    }
    try {
        const res = await fetch('/api/tickets');
        if (res.status === 401) {
            applyAuthenticatedState(null);
            return;
        }
        const data = await res.json().catch(() => null);
        if (res.ok && data && data.ok) {
            cachedTickets = data.tickets || [];
            updateOpenBadge(cachedTickets);
            const adminStatsEl = document.getElementById('admin-stats');
            if (currentUser && currentUser.role === 'admin') {
                adminStatsEl.classList.remove('hidden');
                document.getElementById('stat-users').textContent =
                    typeof data.userCount === 'number' ? String(data.userCount) : '—';
                document.getElementById('stat-total').textContent = String(cachedTickets.length);
                document.getElementById('stat-open').textContent = String(
                    cachedTickets.filter(t => t.status !== 'resolved').length
                );
            } else {
                adminStatsEl.classList.add('hidden');
            }
            renderHistoryList();
        }
    } catch {
        if (showLoadingState) {
            listEl.textContent = '';
            listEl.appendChild(createEl('div', 'history-empty', 'Could not load history right now. Tap ↻ to retry.'));
        }
    }
}

async function initAuth() {
    if (window.location.protocol === 'file:') {
        applyAuthenticatedState(null);
        return;
    }
    try {
        const res = await fetch('/api/auth');
        const data = await res.json().catch(() => null);
        if (res.ok && data && data.authenticated && data.user) {
            applyAuthenticatedState(data.user);
            return;
        }
    } catch {
        // Fallback to auth view
    }
    applyAuthenticatedState(null);
}

initAuth();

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
        if (response.status === 401) {
            return { ok: false, reason: 'unauthorized' };
        }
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

    if (result && result.reason === 'unauthorized') {
        isSubmitting = false;
        submitBtn.disabled = false;
        applyAuthenticatedState(null);
        const errorEl = document.getElementById('auth-error');
        errorEl.textContent = 'Your session expired — please sign in again.';
        errorEl.classList.remove('hidden');
        return;
    }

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
    if (result && result.ok && result.stored) {
        loadHistory(false);
    }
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
    if (currentUser) {
        document.getElementById('name').value = currentUser.displayName || currentUser.username;
    }
    isSubmitting = false;
    document.getElementById('submit-btn').disabled = false;
    charCount.textContent = '0';
    moodHint.textContent = "Honesty is encouraged.";
    applySeverity("High (Need Apologies)", false);
    document.getElementById('progress-fill').style.width = '0%';
    document.getElementById('delivery-status').classList.add('hidden');
    setActiveNav('form');
    switchView('form-view');
});
