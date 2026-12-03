document.addEventListener('DOMContentLoaded', () => {
    const powerButtons = document.querySelectorAll('.power-button');
    const powerLed = document.getElementById('powerLed');
    const monitor = document.querySelector('.monitor');
    const unitate = document.querySelector('.unitate');
    const bootText = document.getElementById('bootText');
    const bootLog = document.getElementById('bootLog');
    const bootTitle = document.getElementById('bootTitle');
    const shutdownText = document.getElementById('shutdownText');
    const shutdownTitle = document.getElementById('shutdownTitle');
    const downloadCvBtn = document.getElementById('downloadCvBtn');
    const desktop = document.getElementById('desktop');
    const osTaskbar = document.getElementById('osTaskbar');
    const taskbarWindows = document.getElementById('taskbarWindows');
    const osClock = document.getElementById('osClock');
    const standbyScreen = document.getElementById('standbyScreen');
    const standbyBootBtn = document.getElementById('standbyBootBtn');
    const crtWakeBeam = document.getElementById('crtWakeBeam');
    const fullscreenBtn = document.getElementById('fullscreenBtn');
    const crtBtn = document.getElementById('crtBtn');
    const crtScanlines = document.getElementById('crtScanlines');
    const langBtn = document.getElementById('langBtn');
    const volumeBtn = document.getElementById('volumeBtn');
    const volumeSlider = document.getElementById('volumeSlider');

    const fanSound = document.getElementById('fanSound');
    const clickSound = document.getElementById('clickSound');

    const projectsGrid = document.getElementById('projectsGrid');
    const projectFilters = document.getElementById('projectFilters');

    const photoGrid = document.getElementById('photoGrid');
    const galleryBreadcrumb = document.getElementById('galleryBreadcrumb');
    const galleryBackBtn = document.getElementById('galleryBackBtn');
    const lightbox = document.getElementById('lightbox');
    const lightboxImage = document.getElementById('lightboxImage');
    const lightboxCaption = document.getElementById('lightboxCaption');
    const lightboxCounter = document.getElementById('lightboxCounter');
    const closeLightboxBtn = document.querySelector('#lightbox .close-btn');
    const prevPhotoBtn = document.querySelector('.prev-btn');
    const nextPhotoBtn = document.querySelector('.next-btn');

    const contactForm = document.getElementById('contactForm');
    const copyEmailBtn = document.getElementById('copyEmailBtn');
    const confirmationMessage = document.getElementById('confirmationMessage');
    const confirmOpenMail = document.getElementById('confirmOpenMail');
    const closeConfirmationBtn = document.getElementById('confirmOkBtn');

    const fastBoot = window.__CEZAR_OS_FASTBOOT === true || new URLSearchParams(window.location.search).get('fastboot') === '1';
    const WAKE_MS = fastBoot ? 0 : 360;
    const BOOT_MS = fastBoot ? 40 : 1550;
    const SHUTDOWN_MS = fastBoot ? 40 : 1100;
    const AUDIO_FADE_MS = fastBoot ? 40 : 1800;

    let currentLang = 'en';
    let globalVolume = 0.2;
    let isPowerOn = false;
    let isTransitioning = false;
    let fadeInterval = null;
    let topZ = 510;
    let powerTimers = [];

    let currentCategory = 'all';
    let currentFolderId = null;
    let currentPhotoList = [];
    let currentPhotoIndex = 0;
    const minimizedWindows = new Set();

    function t() {
        return window.PORTFOLIO_I18N[currentLang] || window.PORTFOLIO_I18N.en;
    }

    // Audio helpers
    if (fanSound) fanSound.volume = globalVolume;
    if (clickSound) clickSound.volume = globalVolume;

    function safePlay(audio) {
        if (!audio || typeof audio.play !== 'function') return;
        try {
            const p = audio.play();
            if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch {
            // ignore autoplay blocks
        }
    }

    function playClickSound() {
        if (!clickSound) return;
        try {
            const clone = clickSound.cloneNode();
            clone.volume = globalVolume;
            safePlay(clone);
        } catch {
            // ignore
        }
    }

    function fadeInSound(audio, duration) {
        if (!audio) return;
        if (fadeInterval) clearInterval(fadeInterval);
        audio.volume = 0;
        safePlay(audio);
        const steps = Math.max(1, Math.floor(duration / 50));
        const inc = globalVolume / steps;
        let vol = 0;
        fadeInterval = setInterval(() => {
            vol += inc;
            audio.volume = Math.min(globalVolume, vol);
            if (audio.volume >= globalVolume) {
                clearInterval(fadeInterval);
                fadeInterval = null;
            }
        }, 50);
    }

    function fadeOutSound(audio, duration) {
        if (!audio) return;
        if (fadeInterval) clearInterval(fadeInterval);
        const startVol = audio.volume;
        const steps = Math.max(1, Math.floor(duration / 50));
        const dec = startVol / steps;
        let vol = startVol;
        fadeInterval = setInterval(() => {
            vol -= dec;
            audio.volume = Math.max(0, vol);
            if (audio.volume <= 0) {
                clearInterval(fadeInterval);
                fadeInterval = null;
                audio.pause();
                audio.currentTime = 0;
            }
        }, 50);
    }

    // Clock
    function updateClock() {
        if (!osClock) return;
        const now = new Date();
        const hh = String(now.getHours()).padStart(2, '0');
        const mm = String(now.getMinutes()).padStart(2, '0');
        osClock.textContent = `${hh}:${mm}`;
    }
    updateClock();
    setInterval(updateClock, 15000);

    // Window Management
    const WIN_PAD = 8;
    const TASKBAR_H = 38;
    const WIN_MIN_W = 340;
    const WIN_MIN_H = 260;

    function isCompactViewport() {
        return window.innerWidth <= 820 || window.innerHeight <= 580;
    }

    function getAllWindows() {
        return Array.from(document.querySelectorAll('.form-window'));
    }

    function isWindowVisible(win) {
        return win.style.display !== 'none' && win.style.display !== '' && !minimizedWindows.has(win.id);
    }

    function getOpenWindows() {
        return getAllWindows().filter(isWindowVisible);
    }

    function getTaskbarWindows() {
        return getAllWindows().filter(w => isWindowVisible(w) || minimizedWindows.has(w.id));
    }

    function getWindowSizeBounds() {
        const pw = desktop ? desktop.clientWidth : 0;
        const ph = desktop ? desktop.clientHeight : 0;
        const maxW = Math.max(240, pw - WIN_PAD * 2);
        const maxH = Math.max(200, ph - TASKBAR_H - WIN_PAD * 2);
        return {
            pw,
            ph,
            maxW,
            maxH,
            minW: Math.min(WIN_MIN_W, maxW),
            minH: Math.min(WIN_MIN_H, maxH)
        };
    }

    function resetWindowGeometry(win) {
        if (!win) return;
        win.style.width = '';
        win.style.height = '';
        win.style.left = '';
        win.style.top = '';
    }

    function clampWindowPosition(win) {
        if (!win || !desktop || !isWindowVisible(win)) return;

        if (isCompactViewport()) {
            resetWindowGeometry(win);
            return;
        }

        if (!win.style.left && !win.style.top && !win.style.width && !win.style.height) return;

        const { pw, ph, minW, maxW, minH, maxH } = getWindowSizeBounds();
        if (pw <= 0 || ph <= 0) return;

        if (win.style.width) {
            const parsedW = parseFloat(win.style.width);
            if (!Number.isNaN(parsedW)) {
                win.style.width = `${Math.round(Math.max(minW, Math.min(maxW, parsedW)))}px`;
            }
        }
        if (win.style.height) {
            const parsedH = parseFloat(win.style.height);
            if (!Number.isNaN(parsedH)) {
                win.style.height = `${Math.round(Math.max(minH, Math.min(maxH, parsedH)))}px`;
            }
        }

        const winW = win.offsetWidth;
        const winH = win.offsetHeight;
        if (winW <= 0 || winH <= 0) return;

        const desktopRect = desktop.getBoundingClientRect();
        const winRect = win.getBoundingClientRect();

        let cx = parseFloat(win.style.left);
        if (Number.isNaN(cx)) cx = winRect.left - desktopRect.left + winW / 2;
        let cy = parseFloat(win.style.top);
        if (Number.isNaN(cy)) cy = winRect.top - desktopRect.top + winH / 2;

        const minCx = winW + WIN_PAD * 2 <= pw ? winW / 2 + WIN_PAD : pw / 2;
        const maxCx = winW + WIN_PAD * 2 <= pw ? pw - winW / 2 - WIN_PAD : pw / 2;
        const minCy = winH / 2 + WIN_PAD;
        const maxCy = Math.max(minCy, ph - TASKBAR_H - WIN_PAD - winH / 2);

        const clampedCx = Math.max(minCx, Math.min(maxCx, cx));
        const clampedCy = Math.max(minCy, Math.min(maxCy, cy));

        win.style.left = `${Math.round(clampedCx)}px`;
        win.style.top = `${Math.round(clampedCy)}px`;
    }

    function clampAllOpenWindows() {
        getOpenWindows().forEach(clampWindowPosition);
    }

    function refreshTaskbar() {
        if (!taskbarWindows) return;
        taskbarWindows.innerHTML = '';
        const taskbarWins = getTaskbarWindows();
        const visibleWins = getOpenWindows();
        const highestZ = visibleWins.reduce((mx, w) => Math.max(mx, Number(w.style.zIndex || 500)), 0);
        const dict = t();

        taskbarWins.forEach(win => {
            const titleKey = win.id;
            const winTitle = (dict.windows && dict.windows[titleKey]) || win.id;
            const closePrefix = dict.closeWindowLabel || 'Close';
            const minLabel = dict.minimizeWindowLabel || 'Minimize';
            const restoreLabel = dict.restoreWindowLabel || 'Restore';

            const isMinimized = minimizedWindows.has(win.id);
            const isActive = !isMinimized && Number(win.style.zIndex || 500) === highestZ;

            const item = document.createElement('div');
            item.className = 'taskbar-win-item';
            if (isActive) item.classList.add('active');
            else if (isMinimized) item.classList.add('minimized');

            const focusBtn = document.createElement('button');
            focusBtn.type = 'button';
            focusBtn.className = 'taskbar-win-btn';
            focusBtn.textContent = winTitle;
            focusBtn.setAttribute('aria-pressed', String(isActive));
            focusBtn.title = isMinimized ? `${restoreLabel} ${winTitle}` : (isActive ? `${minLabel} ${winTitle}` : winTitle);
            focusBtn.addEventListener('click', () => {
                playClickSound();
                toggleTaskbarWindow(win);
            });
            focusBtn.addEventListener('auxclick', (ev) => {
                if (ev.button === 1) {
                    ev.preventDefault();
                    playClickSound();
                    closeWindowEl(win);
                }
            });

            const closeTabBtn = document.createElement('button');
            closeTabBtn.type = 'button';
            closeTabBtn.className = 'taskbar-win-close';
            closeTabBtn.setAttribute('aria-label', `${closePrefix} ${winTitle}`);
            closeTabBtn.title = closePrefix;
            closeTabBtn.textContent = '×';
            closeTabBtn.addEventListener('click', (ev) => {
                ev.stopPropagation();
                playClickSound();
                closeWindowEl(win);
            });

            item.appendChild(focusBtn);
            item.appendChild(closeTabBtn);
            taskbarWindows.appendChild(item);
        });
    }

    function bringToFront(win) {
        topZ += 1;
        win.style.zIndex = String(topZ);
        clampWindowPosition(win);
        refreshTaskbar();
    }

    function minimizeWindowEl(win) {
        if (!win) return;
        minimizedWindows.add(win.id);
        win.style.display = 'none';
        refreshTaskbar();
    }

    function restoreWindowEl(win) {
        if (!win) return;
        minimizedWindows.delete(win.id);
        win.style.display = 'flex';
        bringToFront(win);
        requestAnimationFrame(() => clampWindowPosition(win));
    }

    function toggleTaskbarWindow(win) {
        if (!win) return;
        if (minimizedWindows.has(win.id)) {
            restoreWindowEl(win);
            return;
        }
        const visibleWins = getOpenWindows();
        const highestZ = visibleWins.reduce((mx, w) => Math.max(mx, Number(w.style.zIndex || 500)), 0);
        if (Number(win.style.zIndex || 500) === highestZ) {
            minimizeWindowEl(win);
        } else {
            bringToFront(win);
        }
    }

    function openWindowById(winId) {
        const win = document.getElementById(winId);
        if (!win) return;
        minimizedWindows.delete(winId);
        win.style.display = 'flex';
        bringToFront(win);
        requestAnimationFrame(() => clampWindowPosition(win));
        if (winId === 'photosWindow') {
            renderGallery();
        }
        if (winId === 'terminalWindow') {
            const termInput = document.getElementById('terminalInput');
            if (termInput) setTimeout(() => termInput.focus(), 50);
        }
    }

    function resizeWindow(winId, width, height) {
        const win = document.getElementById(winId);
        if (!win || !desktop || isCompactViewport()) return;
        if (typeof width === 'number' && !Number.isNaN(width)) {
            win.style.width = `${Math.round(width)}px`;
        }
        if (typeof height === 'number' && !Number.isNaN(height)) {
            win.style.height = `${Math.round(height)}px`;
        }
        clampWindowPosition(win);
    }

    function closeWindowEl(win) {
        if (!win) return;
        minimizedWindows.delete(win.id);
        win.style.display = 'none';
        resetWindowGeometry(win);
        if (win.id === 'photosWindow') closeLightbox();
        refreshTaskbar();
    }

    function closeAllWindows() {
        minimizedWindows.clear();
        getAllWindows().forEach(w => {
            w.style.display = 'none';
            resetWindowGeometry(w);
        });
        closeLightbox();
        refreshTaskbar();
    }

    // Draggable & 8-Direction Resizable Windows
    function setupWindowDragging() {
        const RESIZE_DIRS = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];

        getAllWindows().forEach(win => {
            win.addEventListener('mousedown', () => bringToFront(win));
            const header = win.querySelector('.form-header');

            let mode = null; // 'drag' | 'resize'
            let resizeDir = '';
            let startX = 0;
            let startY = 0;
            let origLeft = 0;
            let origTop = 0;
            let boxStart = null;

            const stopInteraction = () => {
                if (!mode) return;
                mode = null;
                resizeDir = '';
                boxStart = null;
                document.body.classList.remove('is-window-interacting');
            };

            if (header) {
                header.addEventListener('mousedown', (ev) => {
                    if (ev.target.closest('.close-btn, .minimize-btn')) return;
                    if (!desktop || isCompactViewport()) return;
                    mode = 'drag';
                    document.body.classList.add('is-window-interacting');
                    bringToFront(win);
                    const rect = win.getBoundingClientRect();
                    const parentRect = desktop.getBoundingClientRect();
                    origLeft = rect.left - parentRect.left + rect.width / 2;
                    origTop = rect.top - parentRect.top + rect.height / 2;
                    startX = ev.clientX;
                    startY = ev.clientY;
                    ev.preventDefault();
                });

                header.addEventListener('dblclick', (ev) => {
                    if (ev.target.closest('.close-btn, .minimize-btn')) return;
                    if (isCompactViewport()) return;
                    playClickSound();
                    resetWindowGeometry(win);
                    clampWindowPosition(win);
                });
            }

            RESIZE_DIRS.forEach(dir => {
                const handle = document.createElement('div');
                handle.className = 'win-resize-handle';
                handle.dataset.resize = dir;
                handle.setAttribute('aria-hidden', 'true');
                handle.addEventListener('mousedown', (ev) => {
                    if (!desktop || isCompactViewport()) return;
                    ev.stopPropagation();
                    ev.preventDefault();
                    mode = 'resize';
                    resizeDir = dir;
                    document.body.classList.add('is-window-interacting');
                    bringToFront(win);
                    const rect = win.getBoundingClientRect();
                    const parentRect = desktop.getBoundingClientRect();
                    const { pw, ph, minW, minH } = getWindowSizeBounds();
                    const left = rect.left - parentRect.left;
                    const top = rect.top - parentRect.top;
                    boxStart = {
                        left,
                        top,
                        right: left + rect.width,
                        bottom: top + rect.height,
                        boundLeft: WIN_PAD,
                        boundTop: WIN_PAD,
                        boundRight: pw - WIN_PAD,
                        boundBottom: ph - TASKBAR_H - WIN_PAD,
                        minW,
                        minH
                    };
                    startX = ev.clientX;
                    startY = ev.clientY;
                });
                win.appendChild(handle);
            });

            window.addEventListener('mousemove', (ev) => {
                if (!mode || !desktop) return;
                const dx = ev.clientX - startX;
                const dy = ev.clientY - startY;

                if (mode === 'drag') {
                    win.style.left = `${origLeft + dx}px`;
                    win.style.top = `${origTop + dy}px`;
                    clampWindowPosition(win);
                    return;
                }

                if (mode === 'resize' && boxStart) {
                    let { left, top, right, bottom } = boxStart;
                    const { boundLeft, boundTop, boundRight, boundBottom, minW, minH } = boxStart;

                    if (resizeDir.includes('e')) {
                        right = Math.max(left + minW, Math.min(boundRight, boxStart.right + dx));
                    }
                    if (resizeDir.includes('w')) {
                        left = Math.min(right - minW, Math.max(boundLeft, boxStart.left + dx));
                    }
                    if (resizeDir.includes('s')) {
                        bottom = Math.max(top + minH, Math.min(boundBottom, boxStart.bottom + dy));
                    }
                    if (resizeDir.includes('n')) {
                        top = Math.min(bottom - minH, Math.max(boundTop, boxStart.top + dy));
                    }

                    const newW = Math.round(right - left);
                    const newH = Math.round(bottom - top);
                    win.style.width = `${newW}px`;
                    win.style.height = `${newH}px`;
                    win.style.left = `${Math.round(left + newW / 2)}px`;
                    win.style.top = `${Math.round(top + newH / 2)}px`;
                }
            });

            window.addEventListener('mouseup', stopInteraction);
            window.addEventListener('blur', stopInteraction);
        });

        window.addEventListener('resize', clampAllOpenWindows);
        if (desktop && typeof ResizeObserver === 'function') {
            const ro = new ResizeObserver(clampAllOpenWindows);
            ro.observe(desktop);
        }
    }

    // Power Button Logic
    function clearPowerTimers() {
        powerTimers.forEach(id => clearTimeout(id));
        powerTimers = [];
    }

    function renderBootLines() {
        if (!bootLog || !bootTitle) return;
        bootTitle.textContent = t().bootTitle;
        bootLog.innerHTML = t().bootLines
            .map((line, i) => `<div${fastBoot ? '' : ` style="animation-delay:${i * 140}ms"`}>&gt; ${line}</div>`)
            .join('');
    }

    function handlePowerButtonClick() {
        if (isTransitioning) return;
        isTransitioning = true;
        clearPowerTimers();
        playClickSound();
        isPowerOn = !isPowerOn;

        powerButtons.forEach(btn => {
            btn.disabled = true;
            btn.classList.toggle('pressed', isPowerOn);
            btn.setAttribute('aria-pressed', String(isPowerOn));
        });
        if (powerLed) powerLed.classList.toggle('active', isPowerOn);
        if (monitor) monitor.classList.toggle('on', isPowerOn);

        const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const wakeDelay = (fastBoot || reduceMotion) ? 0 : WAKE_MS;

        if (isPowerOn) {
            if (shutdownText) shutdownText.style.display = 'none';
            if (desktop) desktop.classList.remove('shown');
            if (osTaskbar) osTaskbar.classList.remove('shown');

            if (fanSound && fanSound.paused) {
                fadeInSound(fanSound, AUDIO_FADE_MS);
            }

            if (wakeDelay > 0) {
                if (standbyScreen) standbyScreen.classList.add('is-powering-on');
                if (crtWakeBeam) {
                    crtWakeBeam.classList.remove('active');
                    void crtWakeBeam.offsetWidth;
                    crtWakeBeam.classList.add('active');
                }
            } else if (standbyScreen) {
                standbyScreen.classList.add('is-hidden');
            }

            const startBootPhase = () => {
                if (!isPowerOn) return;
                if (standbyScreen) {
                    standbyScreen.classList.remove('is-powering-on');
                    standbyScreen.classList.add('is-hidden');
                }
                renderBootLines();
                if (bootText) {
                    bootText.classList.toggle('is-entering', wakeDelay > 0);
                    bootText.style.display = 'block';
                }
                if (bootTitle) bootTitle.classList.add('glitch');

                powerTimers.push(setTimeout(() => {
                    if (bootText) {
                        bootText.style.display = 'none';
                        bootText.classList.remove('is-entering');
                    }
                    if (crtWakeBeam) crtWakeBeam.classList.remove('active');
                    if (bootTitle) bootTitle.classList.remove('glitch');
                    if (desktop) desktop.classList.add('shown');
                    if (osTaskbar) osTaskbar.classList.add('shown');
                    clampAllOpenWindows();
                    powerButtons.forEach(btn => { btn.disabled = false; });
                    isTransitioning = false;
                }, BOOT_MS));
            };

            if (wakeDelay > 0) {
                powerTimers.push(setTimeout(startBootPhase, wakeDelay));
            } else {
                startBootPhase();
            }
        } else {
            if (crtWakeBeam) crtWakeBeam.classList.remove('active');
            if (standbyScreen) {
                standbyScreen.classList.remove('is-powering-on');
                standbyScreen.classList.add('is-hidden');
            }
            if (bootText) {
                bootText.style.display = 'none';
                bootText.classList.remove('is-entering');
            }
            if (bootTitle) bootTitle.classList.remove('glitch');
            if (desktop) desktop.classList.remove('shown');
            if (osTaskbar) osTaskbar.classList.remove('shown');
            closeAllWindows();
            if (confirmationMessage) confirmationMessage.style.display = 'none';

            if (shutdownText) {
                if (shutdownTitle) {
                    shutdownTitle.textContent = t().shutdownTitle;
                    shutdownTitle.classList.add('glitch');
                }
                shutdownText.style.display = 'block';
            }

            if (monitor && monitor.classList.contains('fullscreen')) {
                monitor.classList.remove('fullscreen');
                if (unitate) unitate.classList.remove('hidden');
                if (fullscreenBtn) fullscreenBtn.textContent = '⛶';
            }

            if (fanSound && !fanSound.paused) {
                fadeOutSound(fanSound, AUDIO_FADE_MS);
            }

            powerTimers.push(setTimeout(() => {
                if (shutdownTitle) {
                    shutdownTitle.classList.remove('glitch');
                }
                if (shutdownText) {
                    shutdownText.style.display = 'none';
                }
                if (!isPowerOn && standbyScreen) {
                    standbyScreen.classList.remove('is-powering-on', 'is-hidden');
                }
                powerButtons.forEach(btn => { btn.disabled = false; });
                isTransitioning = false;
            }, SHUTDOWN_MS));
        }
    }

    powerButtons.forEach(btn => btn.addEventListener('click', handlePowerButtonClick));
    if (standbyBootBtn) {
        standbyBootBtn.addEventListener('click', () => {
            if (!isPowerOn) handlePowerButtonClick();
        });
    }
    if (standbyScreen) {
        standbyScreen.addEventListener('click', (ev) => {
            if (isPowerOn || ev.target.closest('a, button')) return;
            handlePowerButtonClick();
        });
    }

    // Fullscreen
    if (fullscreenBtn && monitor) {
        fullscreenBtn.addEventListener('click', () => {
            playClickSound();
            const isFs = monitor.classList.toggle('fullscreen');
            if (unitate) unitate.classList.toggle('hidden', isFs);
            fullscreenBtn.textContent = isFs ? '🗗' : '⛶';
            fullscreenBtn.setAttribute('aria-label', isFs ? 'Exit Fullscreen' : 'Enter Fullscreen');
        });
    }

    // CRT Scanlines toggle
    if (crtBtn && crtScanlines) {
        crtBtn.addEventListener('click', () => {
            playClickSound();
            const off = crtScanlines.classList.toggle('off');
            crtBtn.classList.toggle('active', !off);
            crtBtn.setAttribute('aria-pressed', String(!off));
        });
    }

    // Volume
    if (volumeBtn && fanSound) {
        const toggleMute = () => {
            playClickSound();
            volumeBtn.classList.toggle('sound-mute');
            fanSound.muted = !fanSound.muted;
            volumeBtn.setAttribute('aria-pressed', String(fanSound.muted));
        };
        volumeBtn.addEventListener('click', toggleMute);
    }

    if (volumeSlider && fanSound && clickSound) {
        volumeSlider.addEventListener('input', () => {
            globalVolume = parseFloat(volumeSlider.value);
            fanSound.volume = globalVolume;
            clickSound.volume = globalVolume;
            if (fanSound.muted) {
                fanSound.muted = false;
                if (volumeBtn) {
                    volumeBtn.classList.remove('sound-mute');
                    volumeBtn.setAttribute('aria-pressed', 'false');
                }
            }
        });
    }

    // Desktop Icons & HUD launchers via semantic data-window / data-open-window
    document.querySelectorAll('.icon[data-window]').forEach(icon => {
        const winId = icon.dataset.window;
        icon.addEventListener('click', () => {
            playClickSound();
            openWindowById(winId);
        });
    });

    document.querySelectorAll('[data-open-window]').forEach(btn => {
        btn.addEventListener('click', () => {
            playClickSound();
            openWindowById(btn.dataset.openWindow);
        });
    });

    document.querySelectorAll('.icon-link').forEach(link => {
        link.addEventListener('click', playClickSound);
    });

    // Window Close & Minimize buttons
    document.querySelectorAll('.form-window > .form-header .close-btn').forEach(btn => {
        btn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            playClickSound();
            closeWindowEl(btn.closest('.form-window'));
        });
    });

    document.querySelectorAll('.form-window > .form-header .minimize-btn').forEach(btn => {
        btn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            playClickSound();
            minimizeWindowEl(btn.closest('.form-window'));
        });
    });

    // Projects rendering & filters
    function renderProjectFilters() {
        if (!projectFilters) return;
        const labels = t().filters;
        const allItems = window.PORTFOLIO_PROJECTS || [];
        projectFilters.innerHTML = '';
        Object.keys(labels).forEach(cat => {
            const count = cat === 'all'
                ? allItems.length
                : allItems.filter(p => p.category === cat).length;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'filter-pill' + (currentCategory === cat ? ' active' : '');
            btn.dataset.category = cat;
            btn.setAttribute('aria-pressed', String(currentCategory === cat));
            btn.textContent = `${labels[cat]} (${count})`;
            btn.addEventListener('click', () => {
                playClickSound();
                currentCategory = cat;
                renderProjectFilters();
                renderProjects();
            });
            projectFilters.appendChild(btn);
        });
    }

    function renderProjects() {
        if (!projectsGrid) return;
        const dict = t();
        const items = (window.PORTFOLIO_PROJECTS || []).filter(p => currentCategory === 'all' || p.category === currentCategory);
        projectsGrid.innerHTML = '';

        items.forEach(proj => {
            const card = document.createElement('article');
            card.className = 'project-card';

            const badgeText = proj.published ? dict.statusLive : dict.statusUpcoming;
            const badgeClass = proj.published ? 'project-badge is-live' : 'project-badge is-upcoming';
            const desc = currentLang === 'ro' ? proj.descRo : proj.descEn;
            const repoLabel = proj.published ? dict.viewCode : dict.viewProfile;

            let linksHtml = `<a class="project-link" href="${proj.repoUrl}" target="_blank" rel="noopener noreferrer">${repoLabel} ↗</a>`;
            if (proj.demoUrl) {
                linksHtml += `<a class="project-link is-demo" href="${proj.demoUrl}" target="_blank" rel="noopener noreferrer">${dict.liveDemo} ↗</a>`;
            }

            card.innerHTML = `
                <div class="project-card-head">
                    <h2>${proj.title}</h2>
                    <span class="${badgeClass}">${badgeText}</span>
                </div>
                <p class="project-desc">${desc}</p>
                <div class="project-tags">${proj.tags.map(tag => `<span class="project-tag">${tag}</span>`).join('')}</div>
                <div class="project-links">${linksHtml}</div>
            `;
            projectsGrid.appendChild(card);
        });
    }

    // Folder Gallery & Lightbox
    function renderGallery() {
        if (!photoGrid) return;
        const dict = t();
        const folders = window.PORTFOLIO_GALLERY || [];
        photoGrid.innerHTML = '';

        if (!currentFolderId) {
            if (galleryBreadcrumb) galleryBreadcrumb.textContent = `/${dict.galleryRoot}`;
            if (galleryBackBtn) galleryBackBtn.style.display = 'none';

            folders.forEach(folder => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'folder-card';
                const fname = currentLang === 'ro' ? folder.nameRo : folder.nameEn;
                btn.innerHTML = `
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6z"/></svg>
                    <span class="folder-name">${fname}</span>
                    <span class="folder-count">${folder.photos.length} ${dict.folderPhotosLabel}</span>
                `;
                btn.addEventListener('click', () => {
                    playClickSound();
                    openFolder(folder.id);
                });
                photoGrid.appendChild(btn);
            });
            return;
        }

        const folder = folders.find(f => f.id === currentFolderId) || folders[0];
        if (!folder) return;
        currentPhotoList = folder.photos;
        const fname = currentLang === 'ro' ? folder.nameRo : folder.nameEn;
        if (galleryBreadcrumb) galleryBreadcrumb.textContent = `/${dict.galleryRoot}/${fname}`;
        if (galleryBackBtn) {
            galleryBackBtn.style.display = 'inline-block';
            galleryBackBtn.textContent = dict.backBtn;
        }

        folder.photos.forEach((photo, idx) => {
            const title = currentLang === 'ro' ? photo.titleRo : photo.titleEn;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'photo-icon';
            btn.innerHTML = `
                <img src="${photo.src}" alt="${title}" loading="lazy">
                <span class="photo-title">${title}</span>
            `;
            btn.addEventListener('click', () => {
                playClickSound();
                openLightbox(idx);
            });
            photoGrid.appendChild(btn);
        });
    }

    function openFolder(folderId) {
        currentFolderId = folderId;
        renderGallery();
    }

    if (galleryBackBtn) {
        galleryBackBtn.addEventListener('click', () => {
            playClickSound();
            currentFolderId = null;
            renderGallery();
        });
    }

    function updateLightboxView() {
        if (!currentPhotoList.length || !lightboxImage) return;
        const item = currentPhotoList[currentPhotoIndex];
        const title = currentLang === 'ro' ? item.titleRo : item.titleEn;
        lightboxImage.src = item.src;
        lightboxImage.alt = title;
        if (lightboxCaption) lightboxCaption.textContent = title;
        if (lightboxCounter) lightboxCounter.textContent = `${currentPhotoIndex + 1} / ${currentPhotoList.length}`;
    }

    function openLightbox(index) {
        if (!lightbox || !currentPhotoList.length) return;
        currentPhotoIndex = Math.max(0, Math.min(currentPhotoList.length - 1, index));
        updateLightboxView();
        lightbox.style.display = 'flex';
    }

    function closeLightbox() {
        if (!lightbox) return;
        lightbox.style.display = 'none';
        if (lightboxImage) lightboxImage.removeAttribute('src');
    }

    function showPrevPhoto() {
        if (!currentPhotoList.length) return;
        currentPhotoIndex = (currentPhotoIndex - 1 + currentPhotoList.length) % currentPhotoList.length;
        updateLightboxView();
        playClickSound();
    }

    function showNextPhoto() {
        if (!currentPhotoList.length) return;
        currentPhotoIndex = (currentPhotoIndex + 1) % currentPhotoList.length;
        updateLightboxView();
        playClickSound();
    }

    if (closeLightboxBtn) closeLightboxBtn.addEventListener('click', () => { playClickSound(); closeLightbox(); });
    if (prevPhotoBtn) prevPhotoBtn.addEventListener('click', showPrevPhoto);
    if (nextPhotoBtn) nextPhotoBtn.addEventListener('click', showNextPhoto);

    // Contact Form & Copy Email
    if (copyEmailBtn) {
        copyEmailBtn.addEventListener('click', () => {
            playClickSound();
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText('comanczr@gmail.com').catch(() => {});
            }
            copyEmailBtn.textContent = t().emailCopied;
            setTimeout(() => { copyEmailBtn.textContent = t().copyEmail; }, 1600);
        });
    }

    if (contactForm) {
        contactForm.addEventListener('submit', (ev) => {
            ev.preventDefault();
            playClickSound();
            const nameVal = document.getElementById('nume')?.value.trim() || '';
            const emailVal = document.getElementById('email')?.value.trim() || '';
            const companyVal = document.getElementById('companie')?.value.trim() || '-';
            const msgVal = document.getElementById('mesaj')?.value.trim() || '';

            const subject = encodeURIComponent(`[Portfolio] Message from ${nameVal}`);
            const body = encodeURIComponent(`Name: ${nameVal}\nEmail: ${emailVal}\nCompany: ${companyVal}\n\n${msgVal}`);
            if (confirmOpenMail) {
                confirmOpenMail.href = `mailto:comanczr@gmail.com?subject=${subject}&body=${body}`;
            }

            closeWindowEl(document.getElementById('formWindow'));
            if (confirmationMessage) confirmationMessage.style.display = 'flex';
        });

        contactForm.addEventListener('reset', playClickSound);
    }

    if (closeConfirmationBtn) {
        closeConfirmationBtn.addEventListener('click', () => {
            playClickSound();
            if (confirmationMessage) confirmationMessage.style.display = 'none';
            if (contactForm) contactForm.reset();
        });
    }

    // Download CV (PDF)
    function printResumePdf() {
        const cvMetaEl = document.querySelector('#cvWindow .cv-meta');
        const activeBlock = document.querySelector(`#cvWindow [data-lang-block="${currentLang}"]`);
        if (!cvMetaEl || !activeBlock) return;

        const iframe = document.createElement('iframe');
        iframe.setAttribute('aria-hidden', 'true');
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = '0';
        document.body.appendChild(iframe);

        const doc = iframe.contentDocument || iframe.contentWindow.document;
        doc.open();
        doc.write(`<!DOCTYPE html>
<html lang="${currentLang}">
<head>
<meta charset="UTF-8">
<title>Cezar-Adrian Coman — CV</title>
<style>
  @page { size: A4; margin: 16mm; }
  body { font-family: Arial, Helvetica, sans-serif; color: #1a1a1a; background: #fff; margin: 0; font-size: 11pt; line-height: 1.45; }
  h2 { margin: 0 0 6px; font-size: 20pt; color: #111; letter-spacing: 0.04em; }
  .cv-meta { font-size: 9.5pt; color: #444; display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 14px; padding-bottom: 10px; border-bottom: 2px solid #222; }
  .cv-meta a { color: #111; text-decoration: none; }
  .cv-section { margin-bottom: 12px; }
  .cv-section h3 { margin: 0 0 6px; font-size: 11pt; text-transform: uppercase; letter-spacing: 0.06em; color: #222; border-bottom: 1px solid #ccc; padding-bottom: 2px; }
  .cv-item { margin-bottom: 6px; }
  .cv-skills-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px; }
  .cv-skill-box { font-size: 10pt; }
</style>
</head>
<body>
  <h2>CEZAR-ADRIAN COMAN</h2>
  <div class="cv-meta">${cvMetaEl.innerHTML}</div>
  ${activeBlock.innerHTML}
</body>
</html>`);
        doc.close();

        const cleanup = () => {
            setTimeout(() => {
                if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
            }, 500);
        };

        try {
            iframe.contentWindow.focus();
            iframe.contentWindow.onafterprint = cleanup;
            iframe.contentWindow.print();
        } catch {
            // ignore print restrictions
        }
        setTimeout(cleanup, 4000);
    }

    if (downloadCvBtn) {
        downloadCvBtn.addEventListener('click', () => {
            playClickSound();
            const pdfUrl = window.PORTFOLIO_CV_PDF_URL;
            if (pdfUrl && typeof pdfUrl === 'string' && pdfUrl.trim()) {
                const a = document.createElement('a');
                a.href = pdfUrl.trim();
                a.download = 'Cezar_Adrian_Coman_CV.pdf';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
            } else {
                printResumePdf();
            }
        });
    }

    // Language Switcher
    function applyLanguage(lang) {
        currentLang = lang === 'ro' ? 'ro' : 'en';
        const dict = t();
        document.documentElement.lang = currentLang;

        if (langBtn) langBtn.textContent = currentLang.toUpperCase();

        // Icons
        document.querySelectorAll('[data-i18n-icon]').forEach(el => {
            const k = el.dataset.i18nIcon;
            if (dict.icons[k]) el.textContent = dict.icons[k];
        });

        // Window titles
        document.querySelectorAll('[data-i18n-win]').forEach(el => {
            const k = el.dataset.i18nWin;
            if (dict.windows[k]) el.textContent = dict.windows[k];
        });

        document.querySelectorAll('.form-window > .form-header .minimize-btn').forEach(btn => {
            if (dict.minimizeWindowLabel) btn.title = dict.minimizeWindowLabel;
        });

        // Generic data-i18n
        document.querySelectorAll('[data-i18n]').forEach(el => {
            const k = el.dataset.i18n;
            if (dict[k]) el.textContent = dict[k];
        });

        // Placeholders
        const phMap = {
            nume: 'formNamePh',
            email: 'formEmailPh',
            companie: 'formCompanyPh',
            mesaj: 'formMessagePh',
            terminalInput: 'termPlaceholder'
        };
        Object.entries(phMap).forEach(([id, key]) => {
            const el = document.getElementById(id);
            if (el && dict[key]) el.placeholder = dict[key];
        });

        // CV bilingual toggle
        document.querySelectorAll('[data-lang-block]').forEach(el => {
            el.style.display = el.dataset.langBlock === currentLang ? '' : 'none';
        });

        renderProjectFilters();
        renderProjects();
        renderGallery();
        refreshTaskbar();
        if (window.MinesweeperApp) window.MinesweeperApp.updateLanguage();
    }

    if (langBtn) {
        langBtn.addEventListener('click', () => {
            playClickSound();
            applyLanguage(currentLang === 'en' ? 'ro' : 'en');
        });
    }

    // Keyboard Shortcuts
    window.addEventListener('keydown', (ev) => {
        if (lightbox && lightbox.style.display !== 'none' && lightbox.style.display !== '') {
            if (ev.key === 'ArrowLeft') showPrevPhoto();
            else if (ev.key === 'ArrowRight') showNextPhoto();
            else if (ev.key === 'Escape') {
                closeLightbox();
                playClickSound();
            }
            return;
        }
        if (ev.key === 'Escape') {
            const openWins = getOpenWindows();
            if (openWins.length > 0) {
                openWins.sort((a, b) => Number(b.style.zIndex || 500) - Number(a.style.zIndex || 500));
                closeWindowEl(openWins[0]);
                playClickSound();
            }
        }
    });

    // Initialize Apps
    setupWindowDragging();

    if (window.MinesweeperApp) {
        window.MinesweeperApp.init({
            board: document.getElementById('minesweeperBoard'),
            minesLeft: document.getElementById('msMinesLeft'),
            timer: document.getElementById('msTimer'),
            bestTime: document.getElementById('msBestTime'),
            status: document.getElementById('msStatus'),
            resetBtn: document.getElementById('msResetBtn'),
            flagModeBtn: document.getElementById('msFlagModeBtn'),
            diffBtns: document.querySelectorAll('.ms-diff-btn')
        }, {
            getLang: () => currentLang,
            onSound: playClickSound
        });
    }

    if (window.TerminalApp) {
        window.TerminalApp.init({
            output: document.getElementById('terminalOutput'),
            form: document.getElementById('terminalForm'),
            input: document.getElementById('terminalInput'),
            chips: document.querySelectorAll('.term-chip')
        }, {
            openWindow: openWindowById,
            setLanguage: applyLanguage
        });
    }

    applyLanguage('en');

    const DEEP_LINK_WINDOWS = {
        projects: 'projectsWindow',
        cv: 'cvWindow',
        resume: 'cvWindow',
        terminal: 'terminalWindow',
        minesweeper: 'minesweeperWindow',
        gallery: 'photosWindow',
        photos: 'photosWindow',
        contact: 'formWindow',
        map: 'mapWindow',
        location: 'mapWindow'
    };

    function resolveDeepLinkWindow() {
        const hashKey = String(window.location.hash || '').replace(/^#/, '').trim().toLowerCase();
        const queryKey = String(new URLSearchParams(window.location.search).get('open') || '').trim().toLowerCase();
        return DEEP_LINK_WINDOWS[hashKey] || DEEP_LINK_WINDOWS[queryKey] || null;
    }

    function instantBootToWindow(winId) {
        if (!winId) return;
        isPowerOn = true;
        isTransitioning = false;
        powerButtons.forEach(btn => {
            btn.disabled = false;
            btn.classList.add('pressed');
            btn.setAttribute('aria-pressed', 'true');
        });
        if (powerLed) powerLed.classList.add('active');
        if (monitor) monitor.classList.add('on');
        if (standbyScreen) {
            standbyScreen.classList.remove('is-powering-on');
            standbyScreen.classList.add('is-hidden');
        }
        if (crtWakeBeam) crtWakeBeam.classList.remove('active');
        if (bootText) bootText.style.display = 'none';
        if (shutdownText) shutdownText.style.display = 'none';
        if (desktop) desktop.classList.add('shown');
        if (osTaskbar) osTaskbar.classList.add('shown');
        openWindowById(winId);
    }

    const initialDeepLink = resolveDeepLinkWindow();
    if (initialDeepLink) {
        instantBootToWindow(initialDeepLink);
    }

    window.addEventListener('hashchange', () => {
        const targetWin = resolveDeepLinkWindow();
        if (!targetWin) return;
        if (!isPowerOn) {
            instantBootToWindow(targetWin);
        } else {
            openWindowById(targetWin);
        }
    });

    window.CezarOS = {
        openWindow: openWindowById,
        closeWindow: (id) => closeWindowEl(document.getElementById(id)),
        minimizeWindow: (id) => minimizeWindowEl(document.getElementById(id)),
        resizeWindow,
        clampWindows: clampAllOpenWindows,
        setLanguage: applyLanguage,
        openFolder,
        openLightbox,
        closeLightbox,
        showPrevPhoto,
        showNextPhoto,
        getState: () => ({
            isPowerOn,
            currentLang,
            currentFolderId,
            openWindows: getOpenWindows().map(w => w.id),
            minimizedWindows: Array.from(minimizedWindows)
        })
    };
});
