(() => {
    let els = {};
    let callbacks = {};
    const history = [];
    let historyIdx = -1;

    function appendLine(text, cls = '') {
        if (!els.output) return;
        const div = document.createElement('div');
        div.className = 'term-line' + (cls ? ' ' + cls : '');
        div.textContent = text;
        els.output.appendChild(div);
        els.output.scrollTop = els.output.scrollHeight;
    }

    function appendLink(prefix, url) {
        if (!els.output) return;
        const div = document.createElement('div');
        div.className = 'term-line';
        div.appendChild(document.createTextNode(prefix));
        const link = document.createElement('a');
        link.className = 'term-link';
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = `${url} ↗`;
        div.appendChild(link);
        els.output.appendChild(div);
        els.output.scrollTop = els.output.scrollHeight;
    }

    function printBanner() {
        appendLine('Cezar-OS v2.0 Shell — Type "help" for available commands.');
    }

    function execute(rawCommand) {
        const trimmed = String(rawCommand || '').trim();
        if (!trimmed) return '';

        appendLine(`cezar@acs:~$ ${trimmed}`, 'cmd');
        history.push(trimmed);
        historyIdx = history.length;

        const parts = trimmed.split(/\s+/);
        const cmd = parts[0].toLowerCase();
        const arg = parts[1]?.toLowerCase() || '';

        let result = '';

        switch (cmd) {
            case 'help':
                result = [
                    'Available commands:',
                    '  whoami       - Profile summary',
                    '  about        - Background & interests',
                    '  education    - University & high school',
                    '  skills       - Technical stack',
                    '  projects     - List portfolio projects (or open Projects)',
                    '  contact      - Email, GitHub & LinkedIn',
                    '  typing       - Touch-typing profile (keybr.com)',
                    '  neofetch     - System & stack overview',
                    '  minesweeper  - Launch Minesweeper.exe',
                    '  cv           - Open Resume / CV window',
                    '  gallery      - Open Photo Gallery',
                    '  map          - Open Location window',
                    '  lang <en|ro> - Switch OS language',
                    '  date         - Current local time',
                    '  clear        - Clear terminal buffer'
                ].join('\n');
                break;

            case 'whoami':
                result = 'Cezar-Adrian Coman | Systems Engineering (Applied Informatics) @ UPB ACS, Bucharest';
                break;

            case 'about':
                result = 'Systems Engineering student at UPB ACS focused on full-stack web apps, interpretable ML, embedded ESP32 systems, Chrome AI tooling, and game architecture.';
                break;

            case 'education':
                result = [
                    '1. B.Sc. Systems Engineering (Applied Informatics) — UPB ACS (2024 – Present)',
                    '2. Baccalaureate Diploma — Ion Creanga National College (2020 – 2024)'
                ].join('\n');
                break;

            case 'skills':
                result = [
                    'Advanced:     C, C++, AI Prompt Engineering & System Design',
                    'Intermediate: Python (scikit-learn, OpenPyXL), JavaScript / TypeScript (React, Vite, Chrome MV3, Leaflet), Java (Spring Boot), HTML/CSS, Luau & Rojo, Embedded C/C++ (ESP32), SQL (PostgreSQL/SQLite), Docker, Linux/Bash, Git, MATLAB',
                    'Basic:        Blender 3D, Azure VM, REST APIs, Hardware Soldering & Diagnostics, Cybersecurity Fundamentals'
                ].join('\n');
                break;

            case 'projects': {
                const projs = window.PORTFOLIO_PROJECTS || [];
                result = projs.map((p, i) => `${i + 1}. ${p.title} [${p.tags.join(', ')}]`).join('\n');
                if (callbacks.openWindow) callbacks.openWindow('projectsWindow');
                break;
            }

            case 'contact':
                result = [
                    'Email:     comanczr@gmail.com',
                    'GitHub:    https://github.com/ADCezar',
                    'LinkedIn:  https://www.linkedin.com/in/cezarcoman/',
                    'TryHackMe: https://tryhackme.com/p/koceanu'
                ].join('\n');
                break;

            case 'typing': {
                const url = 'https://www.keybr.com/profile/h4ejo0k';
                appendLink('Touch-typing profile: ', url);
                return `Touch-typing profile: ${url}`;
            }

            case 'neofetch':
                result = [
                    '   ______                     ____  _____ ',
                    '  / ____/__  ____  ____ _____/ __ \\/ ___/ ',
                    ' / /   / _ \\/_  / / __ `/ ___/ / / /\\__ \\ ',
                    '/ /___/  __/ / /_/ /_/ / /  / /_/ /___/ / ',
                    '\\____/\\___/ /___/\\__,_/_/   \\____//____/  ',
                    '------------------------------------------',
                    'Host:     UPB ACS Workstation (Bucharest)',
                    'OS:       Cezar-OS v2.0 (CRT Phosphor Edition)',
                    'Stack:    C/C++ | Python | Java | JS | ESP32',
                    'GitHub:   github.com/ADCezar',
                    'Typing:   keybr.com/profile/h4ejo0k'
                ].join('\n');
                break;

            case 'minesweeper':
                result = 'Launching Minesweeper.exe...';
                if (callbacks.openWindow) callbacks.openWindow('minesweeperWindow');
                break;

            case 'cv':
                result = 'Opening Resume / CV...';
                if (callbacks.openWindow) callbacks.openWindow('cvWindow');
                break;

            case 'gallery':
                result = 'Opening Photo Gallery...';
                if (callbacks.openWindow) callbacks.openWindow('photosWindow');
                break;

            case 'map':
                result = 'Opening Location window...';
                if (callbacks.openWindow) callbacks.openWindow('mapWindow');
                break;

            case 'lang':
                if (arg === 'en' || arg === 'ro') {
                    if (callbacks.setLanguage) callbacks.setLanguage(arg);
                    result = `Language set to ${arg.toUpperCase()}.`;
                } else {
                    appendLine('Usage: lang en | lang ro', 'err');
                    return 'Usage: lang en | lang ro';
                }
                break;

            case 'date':
                result = new Date().toString();
                break;

            case 'clear':
                if (els.output) els.output.innerHTML = '';
                return '';

            default:
                result = `Command not found: ${cmd}. Type "help" for available commands.`;
                appendLine(result, 'err');
                return result;
        }

        if (result) appendLine(result);
        return result;
    }

    function init(elements, cbs = {}) {
        els = elements || {};
        callbacks = cbs;
        if (els.output) {
            els.output.innerHTML = '';
            printBanner();
        }
        if (els.form && els.input) {
            els.form.addEventListener('submit', (ev) => {
                ev.preventDefault();
                const val = els.input.value;
                els.input.value = '';
                execute(val);
            });
            els.input.addEventListener('keydown', (ev) => {
                if (ev.key === 'ArrowUp') {
                    ev.preventDefault();
                    if (history.length > 0 && historyIdx > 0) {
                        historyIdx -= 1;
                        els.input.value = history[historyIdx];
                    }
                } else if (ev.key === 'ArrowDown') {
                    ev.preventDefault();
                    if (historyIdx < history.length - 1) {
                        historyIdx += 1;
                        els.input.value = history[historyIdx];
                    } else {
                        historyIdx = history.length;
                        els.input.value = '';
                    }
                }
            });
        }
        if (els.chips) {
            els.chips.forEach(chip => {
                chip.addEventListener('click', () => {
                    execute(chip.dataset.cmd || chip.textContent);
                });
            });
        }
    }

    window.TerminalApp = {
        init,
        execute,
        clear: () => {
            if (els.output) els.output.innerHTML = '';
        }
    };
})();
