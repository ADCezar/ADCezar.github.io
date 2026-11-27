# Cezar-OS — Interactive Retro CRT Desktop Portfolio

An interactive personal portfolio website styled as a phosphor-green CRT workstation and desktop operating system, built with **vanilla HTML5, CSS3, and modular JavaScript** (zero build tools or external frameworks).

🌐 **Live Demo:** [https://adcezar.github.io](https://adcezar.github.io)

---

## Key Features

- **CRT Workstation Boot & Audio:** Power-on the PC tower (or monitor button on mobile) to trigger BIOS POST diagnostics, fan ambient audio fade-in/out with volume slider & mute control, CRT scanline toggle, and fullscreen mode.
- **Windowed Desktop Environment:** Draggable windows, taskbar open-window tabs, z-index focus stacking, keyboard shortcuts (`Escape`, arrow keys), and responsive `clamp()` icon scaling across desktop and mobile viewports.
- **Projects Explorer (`Projects`):** Filterable portfolio cards (`All`, `Full-Stack`, `AI / ML`, `Hardware / IoT`, `Coursework`) linking to published repositories and live demos.
- **Interactive Terminal (`Terminal`):** Working command prompt with quick-run chips and history (`ArrowUp` / `ArrowDown`) supporting `help`, `whoami`, `about`, `education`, `skills`, `projects`, `contact`, `neofetch`, `minesweeper`, `cv`, `gallery`, `map`, `lang <en|ro>`, `date`, and `clear`.
- **Playable Minesweeper (`Minesweeper.exe`):** Three difficulties (`9×9`, `12×12`, `16×12`), guaranteed-safe first click, flood-fill, chord reveal, touch-friendly Flag Mode, live timer, and `localStorage` best-time tracking.
- **Folder-Based Photo Gallery & Lightbox:** Organized engineering, IoT hardware, FTC robotics, diagnostics, ML, and 3D gallery folders with breadcrumb navigation and full-screen lightbox (`ArrowLeft` / `ArrowRight` / `Escape`).
- **Bilingual Support (`EN / RO`) & Privacy-Safe Resume:** Instant English/Romanian switching across UI icons, windows, and the built-in CRT Resume/CV (with A4 PDF export), plus a working `mailto:` contact composer and Bucharest OpenStreetMap embed.

---

## Project Structure

```text
ADCezar.github.io/
├── index.html              # Workstation shell, desktop icons, OS windows & taskbar
├── css/
│   ├── main.css            # Base reset, custom green SVG cursors & startup prompt
│   ├── layout.css          # Responsive PC tower + monitor grid, scanlines & desktop
│   ├── components.css      # Power button, taskbar, windows, gallery & lightbox
│   ├── animations.css      # Keyframes (fade, glitch, blink, pulse)
│   └── apps.css            # Projects, CV, Terminal, Minesweeper & Map styles
├── js/
│   ├── data.js             # EN/RO i18n strings, project catalog & gallery folders
│   ├── minesweeper.js      # Minesweeper engine & state management
│   ├── terminal.js         # Interactive shell command parser & history
│   └── main.js             # OS boot, audio, window manager, gallery & language switch
├── assets/
│   ├── photos/             # Portfolio photography
│   └── sound/              # Ambient fan & mechanical click audio
└── tests/
    └── runner.html         # Browser-based automated test suite
```

---

## Running Locally & Testing

Start any static HTTP server from the repository root:

```bash
python -m http.server 8000
```

- **Portfolio:** open `http://localhost:8000/`
- **Automated Test Suite:** open `http://localhost:8000/tests/runner.html`
