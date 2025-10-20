/* -------------------------
   Utilities & Data
   ------------------------- */
const el = id => document.getElementById(id);
const timeEl = el('time'), dateEl = el('date'), quoteEl = el('quote'), modeEl = el('mode');
const bgCanvas = el('bg'), ctx = bgCanvas.getContext('2d');
let w = bgCanvas.width = innerWidth, h = bgCanvas.height = innerHeight;
addEventListener('resize', () => {
    w = bgCanvas.width = innerWidth;
    h = bgCanvas.height = innerHeight;
    visual.resize();
    if (threeD) threeD.resize();
});

/* Quote pool (default) */
const defaultQuotes = [
    "11:11 — Make a wish, genius at work.",
    "The code breathes — you’re alive.",
    "Small steps compile into big dreams.",
    "Quiet hours build the loudest breakthroughs.",
    "Debug today, design tomorrow.",
    "Creativity is just clever problem solving.",
    "Breathe. Type. Repeat.",
    "Even the moon waits for the sun.",
    "Lines of code — lines of poetry.",
    "When seconds pass, ideas crystallize.",
    "Dawn breaks — code awakens.",
    "Stars align for the late-night coder.",
    "Holograms whisper secrets of time."
];
let quotes = loadQuotes() || [...defaultQuotes];

/* Theme bank (added Hologram) */
const themes = [
    { name: 'Neon Matrix', bg: '#05060a', accent: '#7be1d6', mode: 'matrix' },
    { name: 'Starfield', bg: '#071028', accent: '#ffd166', mode: 'particles' },
    { name: 'Violet Drift', bg: '#0b0820', accent: '#c792ea', mode: 'particles' },
    { name: 'Calm Breeze', bg: '#07121a', accent: '#7ec8ff', mode: 'calm' },
    { name: 'Ocean Glow', bg: '#0a1a1f', accent: '#00bfff', mode: 'particles' },
    { name: 'Hologram 3D', bg: '#000011', accent: '#00ffff', mode: 'hologram' }
];
let curThemeIdx = 0;
let is3DMode = false; // New: 3D toggle
let threeD = null; // Three.js instance

/* LocalStorage helpers */
function saveQuotes(qs) {
    localStorage.setItem('codeClockQuotes', JSON.stringify(qs));
}

function loadQuotes() {
    try {
        const saved = localStorage.getItem('codeClockQuotes');
        return saved ? JSON.parse(saved) : null;
    } catch {
        return null;
    }
}

/* Sound helper */
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playChime() {
    if (!audioCtx || !el('enableSound').checked) return;
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    oscillator.frequency.value = 800;
    oscillator.type = 'sine';
    gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
    oscillator.start(audioCtx.currentTime);
    oscillator.stop(audioCtx.currentTime + 0.5);
}

/* Pick quote */
function pickQuote(now = new Date()) {
    if (quotes.length === 0) return '';
    const hour = now.getHours();
    let filtered = quotes;
    if (hour >= 18 || hour < 6) {
        filtered = quotes.filter(q => q.toLowerCase().includes('night') || q.toLowerCase().includes('dawn') || q.toLowerCase().includes('moon'));
    }
    if (filtered.length === 0) filtered = quotes;
    const last = quoteEl.dataset.last || '';
    let idx = Math.floor(Math.random() * filtered.length);
    if (filtered[idx] === last && filtered.length > 1) idx = (idx + 1) % filtered.length;
    const selected = filtered[idx];
    quoteEl.dataset.last = selected;
    return selected;
}

/* -------------------------
   Clock & minute-change logic
   ------------------------- */
let lastMinute = null;
function updateClock() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    const timeStr = `${hh}:${mm}:${ss}`;
    timeEl.textContent = timeStr;
    dateEl.textContent = now.toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
    // Update 3D text if active
    if (is3DMode && threeD) threeD.updateTime(timeStr);
    // Pulse on minute
    if (lastMinute === null) lastMinute = now.getMinutes();
    if (now.getMinutes() !== lastMinute) {
        lastMinute = now.getMinutes();
        onMinuteChange(now);
    }
}

function onMinuteChange(now) {
    if (Math.random() < 0.3) nextTheme();
    const q = pickQuote(now);
    quoteEl.classList.remove('pulse');
    void quoteEl.offsetWidth;
    quoteEl.textContent = q;
    quoteEl.classList.add('pulse');
    // Burst: 2D or 3D
    if (is3DMode && threeD) {
        threeD.emitBurst();
    } else {
        visual.emitBurst(Math.floor(10 + Math.random() * 20));
    }
    playChime();
}

/* -------------------------
   2D Visual manager (unchanged, but toggled off in 3D)
   ------------------------- */
const visual = (function() {
    let mode = 'matrix';
    let running = true;
    let particles = [];
    const maxParticles = 160;
    const chars = '01一二三四五六七八九十卍あいこんにちはﾎﾟﾝﾌﾟ';
    let columns = [];
    let fontSize = 14;
    let hue = 0;

    function resize() {
        fontSize = Math.max(12, Math.floor(Math.min(w, h) / 60));
        const cols = Math.floor(w / fontSize);
        columns = new Array(cols).fill(0).map(() => Math.floor(Math.random() * h));
    }

    function setMode(m) {
        mode = m;
        modeEl.textContent = m.charAt(0).toUpperCase() + m.slice(1);
        particles = [];
        if (mode === 'matrix') resize();
        else if (['particles', 'calm', 'ocean'].includes(mode)) initParticles(80);
    }

    function initParticles(n) {
        particles = [];
        for (let i = 0; i < n; i++) particles.push(new Particle());
    }

    class Particle {
        constructor() {
            this.reset();
        }
        reset() {
            this.x = Math.random() * w;
            this.y = Math.random() * h;
            this.vx = (Math.random() - 0.5) * 0.8;
            this.vy = (Math.random() - 0.5) * 0.8;
            this.r = 1 + Math.random() * 2.6;
            this.life = 1;
            this.hue = Math.random() * 360;
        }
        update() {
            this.x += this.vx;
            this.y += this.vy;
            this.vx *= 0.998;
            this.vy += 0.0001;
            this.hue += 1;
            if (this.x < 0 || this.x > w) this.vx *= -1;
            if (this.y < 0 || this.y > h) this.vy *= -1;
        }
        draw() {
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
            ctx.fillStyle = `hsla(${this.hue}, 70%, 60%, 0.8)`;
            ctx.fill();
        }
    }

    function emitBurst(n = 15) {
        for (let i = 0; i < n; i++) {
            const p = new Particle();
            p.x = w * 0.5 + (Math.random() - 0.5) * 200;
            p.y = h * 0.45 + (Math.random() - 0.5) * 80;
            p.vx = (Math.random() - 0.5) * 8;
            p.vy = (Math.random() - 0.8) * -5;
            p.r = 1.8 + Math.random() * 4;
            p.hue = 200;
            particles.push(p);
        }
        if (particles.length > maxParticles) particles = particles.slice(-maxParticles);
    }

    function drawMatrix() {
        ctx.fillStyle = 'rgba(2, 8, 6, 0.15)';
        ctx.fillRect(0, 0, w, h);
        ctx.font = `${fontSize}px monospace`;
        hue += 2;
        for (let i = 0; i < columns.length; i++) {
            const x = i * fontSize;
            const y = (columns[i] * fontSize) % (h + fontSize);
            const ch = chars.charAt(Math.floor(Math.random() * chars.length));
            ctx.fillStyle = `hsla(${(hue + i * 10) % 360}, 80%, 70%, 0.95)`;
            ctx.fillText(ch, x, y);
            columns[i]++;
        }
    }

    function drawParticles() {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
        ctx.fillRect(0, 0, w, h);
        const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent') || '#7be1d6';
        ctx.strokeStyle = accent;
        particles.forEach((p, i) => {
            p.update();
            p.draw();
            if (p.life < 0) particles[i] = new Particle();
        });
        for (let i = 0; i < particles.length; i += 2) {
            for (let j = i + 1; j < particles.length; j += 2) {
                const a = particles[i], b = particles[j];
                const dx = a.x - b.x, dy = a.y - b.y;
                const d = Math.sqrt(dx * dx + dy * dy);
                if (d < 120) {
                    ctx.globalAlpha = (1 - d / 120) * 0.6;
                    ctx.beginPath();
                    ctx.moveTo(a.x, a.y);
                    ctx.lineTo(b.x, b.y);
                    ctx.lineWidth = 1;
                    ctx.stroke();
                    ctx.globalAlpha = 1;
                }
            }
        }
        if (particles.length < 100 && Math.random() < 0.02) particles.push(new Particle());
    }

    function frame() {
        if (!running || is3DMode) {
            requestAnimationFrame(frame);
            return;
        }
        if (mode === 'matrix') {
            drawMatrix();
        } else {
            drawParticles();
        }
        requestAnimationFrame(frame);
    }

    return {
        start() { running = true; frame(); },
        stop() { running = false; ctx.clearRect(0, 0, w, h); },
        setMode,
        resize,
        emitBurst,
        initParticles,
        toggle() { running = !running; if (running) this.start(); else this.stop(); }
    };
})();

/* -------------------------
   3D Manager (New: Three.js Hologram)
   ------------------------- */
function init3D() {
    // Remove 2D canvas if present
    const oldCanvas = el('bg');
    if (oldCanvas && oldCanvas.parentNode) {
        oldCanvas.parentNode.removeChild(oldCanvas);
    }

    const container = document.body; // Full screen
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000011);

    const camera = new THREE.PerspectiveCamera(75, w / h, 0.1, 1000);
    camera.position.z = 5;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement); // Replace 2D canvas

    // Time group
    const timeGroup = new THREE.Group();
    scene.add(timeGroup);

    // Lights for hologram glow
    const ambientLight = new THREE.AmbientLight(0x404040, 0.4);
    scene.add(ambientLight);
    const pointLight = new THREE.PointLight(0x00ffff, 1, 100);
    pointLight.position.set(0, 0, 5);
    scene.add(pointLight);

    // Positions for digits
    const digitPositions = [-2.2, -1.2, -0.2, 0.8, 1.8, 2.8];

    // Time meshes (HH:MM:SS as separate planes with text texture)
    const timeMeshes = [];
    function createTextTexture(text, color = '#00ffff') {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const cctx = canvas.getContext('2d');
        cctx.fillStyle = 'transparent';
        cctx.fillRect(0, 0, 128, 128);
        cctx.font = 'bold 80px Arial';
        cctx.fillStyle = color;
        cctx.textAlign = 'center';
        cctx.textBaseline = 'middle';
        cctx.fillText(text, 64, 64);
        const texture = new THREE.CanvasTexture(canvas);
        texture.needsUpdate = true;
        return texture;
    }

    function createDigitMesh(digit, xPos) {
        const geometry = new THREE.PlaneGeometry(0.8, 1.2);
        const material = new THREE.MeshBasicMaterial({ 
            map: createTextTexture(digit), 
            transparent: true, 
            opacity: 0.9,
            side: THREE.DoubleSide
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.x = xPos;
        mesh.position.y = 0;
        mesh.position.z = 0;
        timeGroup.add(mesh);
        return mesh;
    }

    // Create colon-like dots using small spheres
    function createColon(xPos) {
        const geometry = new THREE.SphereGeometry(0.05, 8, 8);
        const material = new THREE.MeshBasicMaterial({
            color: 0x00ffff,
            transparent: true,
            opacity: 0.7
        });

        const topDot = new THREE.Mesh(geometry, material);
        topDot.position.set(xPos, 0.15, 0);

        const bottomDot = new THREE.Mesh(geometry, material);
        bottomDot.position.set(xPos, -0.15, 0);

        timeGroup.add(topDot);
        timeGroup.add(bottomDot);

        return { topDot, bottomDot };
    }

    const colons = [
        createColon(-0.7),
        createColon(1.3)
    ];

    // Initial digits (will update)
    for (let i = 0; i < 6; i++) {
        timeMeshes.push(createDigitMesh('0', digitPositions[i]));
    }

    // Particles for burst (3D)
    const particles3D = [];
    const particleGeometry = new THREE.SphereGeometry(0.02, 6, 6);
    function emitBurst3D(n = 20) {
        for (let i = 0; i < n; i++) {
            const material = new THREE.MeshBasicMaterial({ 
                color: new THREE.Color().setHSL(Math.random(), 1, 0.7),
                transparent: true,
                opacity: 0.8
            });
            const particle = new THREE.Mesh(particleGeometry, material);
            particle.position.set(
                (Math.random() - 0.5) * 4,
                (Math.random() - 0.5) * 2,
                (Math.random() - 0.5) * 2
            );
            const velocity = new THREE.Vector3(
                (Math.random() - 0.5) * 0.1,
                Math.random() * 0.05,
                (Math.random() - 0.5) * 0.1
            );
            particle.userData = { velocity, life: 1.0 };
            scene.add(particle);
            particles3D.push(particle);
        }
    }

    // Mouse rotation
    let mouseX = 0, mouseY = 0;
    let targetRotationX = 0, targetRotationY = 0;
    document.addEventListener('mousemove', (e) => {
        mouseX = (e.clientX / w) * 2 - 1;
        mouseY = -(e.clientY / h) * 2 + 1;
        targetRotationY = mouseX * 0.2;
        targetRotationX = mouseY * 0.1;
    });

    let autoSpinY = 0;
    let isAnimating = true;

    function updateTime(timeStr) {
        const digits = timeStr.replace(':', '').replace(':', '').split(''); // 6 digits
        timeMeshes.forEach((mesh, i) => {
            // Update texture
            mesh.material.map = createTextTexture(digits[i]);
            mesh.material.map.needsUpdate = true;
            // Pulse animation
            mesh.scale.set(1, 1, 1);
            setTimeout(() => mesh.scale.set(1.1, 1.1, 1.1), 0);
            setTimeout(() => mesh.scale.set(1, 1, 1), 200);
        });
    }

    function animate() {
        if (!isAnimating) {
            renderer.render(scene, camera);
            return;
        }
        requestAnimationFrame(animate);

        // Rotate group
        autoSpinY += 0.005;
        timeGroup.rotation.y = autoSpinY + THREE.MathUtils.lerp(0, targetRotationY, 0.05);
        timeGroup.rotation.x = THREE.MathUtils.lerp(0, targetRotationX, 0.05);

        // Update particles (reverse loop to avoid splice issues)
        for (let i = particles3D.length - 1; i >= 0; i--) {
            const p = particles3D[i];
            p.position.add(p.userData.velocity);
            p.userData.life -= 0.01;
            p.material.opacity = p.userData.life;
            if (p.userData.life <= 0) {
                scene.remove(p);
                particles3D.splice(i, 1);
            }
        }

        renderer.render(scene, camera);
    }

    function resize() {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
    }

    function toggleAnim() {
        isAnimating = !isAnimating;
        if (isAnimating) animate();
    }

    animate(); // Start loop
    resize();

    return {
        updateTime,
        emitBurst: emitBurst3D,
        resize,
        toggleAnim,
        renderer
    };
}

/* -------------------------
   UX: Buttons & Controls
   ------------------------- */
el('toggleAnim').addEventListener('click', () => {
    if (is3DMode) {
        if (threeD) threeD.toggleAnim();
    } else {
        visual.toggle();
    }
});

el('nextTheme').addEventListener('click', () => nextTheme());
el('toggle3D').addEventListener('click', () => {
    is3DMode = !is3DMode;
    if (is3DMode) {
        document.getElementById('app').classList.add('three-d-mode');
        timeEl.style.display = 'none';
        dateEl.style.display = 'none';
        if (!threeD) threeD = init3D();
        visual.stop(); // Pause 2D
        modeEl.textContent = 'hologram';
    } else {
        document.getElementById('app').classList.remove('three-d-mode');
        timeEl.style.display = '';
        dateEl.style.display = '';
        if (threeD && threeD.renderer && threeD.renderer.domElement && threeD.renderer.domElement.parentNode) {
            threeD.renderer.domElement.parentNode.removeChild(threeD.renderer.domElement);
        }
        document.body.appendChild(bgCanvas); // Restore 2D canvas
        visual.start(); // Resume 2D
        modeEl.textContent = themes[curThemeIdx].mode;
    }
});

el('copyQuote').addEventListener('click', async () => {
    try {
        await navigator.clipboard.writeText(quoteEl.textContent || '');
        alert('Quote copied to clipboard ✅');
    } catch {
        alert('Copy failed — try selecting manually.');
    }
});
el('downloadPNG').addEventListener('click', saveSnapshot); // Note: For 3D, this captures 2D fallback; extend if needed

document.querySelectorAll('[data-preset]').forEach(b => {
    b.addEventListener('click', () => {
        const preset = b.dataset.preset;
        const themeMap = { 
            matrix: 'Neon Matrix', 
            particles: 'Starfield', 
            calm: 'Calm Breeze', 
            ocean: 'Ocean Glow', 
            hologram: 'Hologram 3D' 
        };
        applyThemeByName(themeMap[preset] || 'Neon Matrix');
        if (preset === 'hologram') {
            el('toggle3D').click(); // Auto-toggle 3D
        }
    });
});

/* Quote customization */
el('applyQuotes').addEventListener('click', () => {
    const txt = el('customQuotes').value.trim();
    if (!txt) {
        alert('Add at least one quote (one per line).');
        return;
    }
    quotes = txt.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    saveQuotes(quotes);
    alert('Custom quotes applied & saved ✔️');
    quoteEl.textContent = pickQuote();
});

el('resetQuotes').addEventListener('click', () => {
    quotes = [...defaultQuotes];
    saveQuotes(quotes);
    el('customQuotes').value = '';
    alert('Quotes reset to default.');
    quoteEl.textContent = pickQuote();
});

// Load custom quotes
el('customQuotes').value = quotes.join('\n');

// Sound toggle
el('enableSound').addEventListener('change', () => {
    if (el('enableSound').checked && audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
});

/* Snapshot (2D fallback; for 3D, use renderer.domElement.toDataURL) */
function saveSnapshot() {
    let canvasToCapture = bgCanvas;
    if (is3DMode && threeD && threeD.renderer) {
        canvasToCapture = threeD.renderer.domElement;
    }
    const temp = document.createElement('canvas');
    temp.width = w;
    temp.height = h;
    const tctx = temp.getContext('2d');
    tctx.drawImage(canvasToCapture, 0, 0);
    // Overlay elements
    tctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    tctx.font = 'bold 24px system-ui';
    tctx.fillText(dateEl.textContent, 40, 60);
    if (!is3DMode) {
        tctx.font = 'bold 48px system-ui';
        tctx.fillText(timeEl.textContent, 40, 140);
        let y = 200;
        tctx.font = 'italic 20px system-ui';
        const q = quoteEl.textContent;
        const lines = wrapText(q, 560, tctx);
        lines.forEach(line => {
            tctx.fillText(line, 40, y);
            y += 30;
        });
    } else {
        // For 3D, overlay quote below (adjust y as needed)
        let y = 200;
        tctx.font = 'italic 20px system-ui';
        const q = quoteEl.textContent;
        const lines = wrapText(q, 560, tctx);
        lines.forEach(line => {
            tctx.fillText(line, 40, y);
            y += 30;
        });
    }
    const url = temp.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `code-clock-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.png`;
    a.click();
}

function wrapText(text, maxWidth, context) {
    const words = text.split(' ');
    const lines = [];
    let line = '';
    words.forEach(word => {
        const testLine = line + word + ' ';
        const metrics = context.measureText(testLine);
        if (metrics.width > maxWidth && line !== '') {
            lines.push(line.trim());
            line = word + ' ';
        } else {
            line = testLine;
        }
    });
    lines.push(line.trim());
    return lines;
}

/* -------------------------
   Theme & Mode control
   ------------------------- */
function applyThemeByName(name) {
    const t = themes.find(x => x.name === name);
    if (!t) return;
    curThemeIdx = themes.indexOf(t);
    applyTheme(themes[curThemeIdx]);
}

function applyTheme(t) {
    document.documentElement.style.setProperty('--bg', t.bg);
    document.documentElement.style.setProperty('--accent', t.accent);
    document.body.style.background = t.bg;
    if (!is3DMode) {
        visual.setMode(t.mode);
    }
}

function nextTheme() {
    curThemeIdx = (curThemeIdx + 1) % themes.length;
    applyTheme(themes[curThemeIdx]);
    quoteEl.textContent = pickQuote();
}

/* -------------------------
   Boot & loop
   ------------------------- */
(function init() {
    applyTheme(themes[curThemeIdx]);
    visual.resize();
    visual.start();
    updateClock();
    setInterval(updateClock, 1000);
    quoteEl.textContent = pickQuote();
    window.addEventListener('keydown', (e) => {
        if (e.code === 'Space') {
            if (is3DMode) {
                if (threeD) threeD.toggleAnim();
            } else {
                visual.toggle();
            }
            e.preventDefault();
        }
    });
    visual.initParticles(60);
})();