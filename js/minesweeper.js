(() => {
    const DIFFICULTIES = {
        easy: { rows: 9, cols: 9, mines: 10 },
        medium: { rows: 12, cols: 12, mines: 22 },
        hard: { rows: 12, cols: 16, mines: 35 }
    };

    const BEST_KEY_PREFIX = 'cezar_os_ms_best_';

    let els = {};
    let getLangFn = () => 'en';
    let onActionSound = () => {};

    let state = {
        difficulty: 'easy',
        rows: 9,
        cols: 9,
        minesTotal: 10,
        board: [],
        started: false,
        gameOver: false,
        won: false,
        flagMode: false,
        revealedCount: 0,
        flaggedCount: 0,
        elapsed: 0,
        timerId: null
    };

    function t(key) {
        const lang = getLangFn();
        return (window.PORTFOLIO_I18N[lang] && window.PORTFOLIO_I18N[lang][key]) || key;
    }

    function stopTimer() {
        if (state.timerId !== null) {
            clearInterval(state.timerId);
            state.timerId = null;
        }
    }

    function startTimer() {
        stopTimer();
        state.timerId = setInterval(() => {
            state.elapsed += 1;
            if (els.timer) els.timer.textContent = String(state.elapsed);
        }, 1000);
    }

    function readBest(diff) {
        try {
            const raw = localStorage.getItem(BEST_KEY_PREFIX + diff);
            return raw ? Number(raw) : null;
        } catch {
            return null;
        }
    }

    function writeBest(diff, sec) {
        try {
            const prev = readBest(diff);
            if (prev === null || sec < prev) {
                localStorage.setItem(BEST_KEY_PREFIX + diff, String(sec));
            }
        } catch {
            // ignore storage limits
        }
    }

    function createEmptyBoard(rows, cols) {
        const board = [];
        for (let r = 0; r < rows; r++) {
            const row = [];
            for (let c = 0; c < cols; c++) {
                row.push({ mine: false, revealed: false, flagged: false, adj: 0 });
            }
            board.push(row);
        }
        return board;
    }

    function getNeighbors(r, c) {
        const res = [];
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                if (dr === 0 && dc === 0) continue;
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < state.rows && nc >= 0 && nc < state.cols) {
                    res.push([nr, nc]);
                }
            }
        }
        return res;
    }

    function placeMines(safeR, safeC) {
        const forbidden = new Set();
        forbidden.add(`${safeR},${safeC}`);
        const totalCells = state.rows * state.cols;
        if (totalCells - state.minesTotal >= 9) {
            for (const [nr, nc] of getNeighbors(safeR, safeC)) {
                forbidden.add(`${nr},${nc}`);
            }
        }

        const candidates = [];
        for (let r = 0; r < state.rows; r++) {
            for (let c = 0; c < state.cols; c++) {
                if (!forbidden.has(`${r},${c}`)) {
                    candidates.push([r, c]);
                }
            }
        }

        for (let i = candidates.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
        }

        for (let i = 0; i < state.minesTotal && i < candidates.length; i++) {
            const [mr, mc] = candidates[i];
            state.board[mr][mc].mine = true;
        }

        for (let r = 0; r < state.rows; r++) {
            for (let c = 0; c < state.cols; c++) {
                if (state.board[r][c].mine) continue;
                let count = 0;
                for (const [nr, nc] of getNeighbors(r, c)) {
                    if (state.board[nr][nc].mine) count += 1;
                }
                state.board[r][c].adj = count;
            }
        }
    }

    function floodReveal(startR, startC) {
        const queue = [[startR, startC]];
        while (queue.length > 0) {
            const [r, c] = queue.shift();
            const cell = state.board[r][c];
            if (cell.revealed || cell.flagged || cell.mine) continue;
            cell.revealed = true;
            state.revealedCount += 1;
            if (cell.adj === 0) {
                for (const [nr, nc] of getNeighbors(r, c)) {
                    const nb = state.board[nr][nc];
                    if (!nb.revealed && !nb.flagged && !nb.mine) {
                        queue.push([nr, nc]);
                    }
                }
            }
        }
    }

    function checkWin() {
        const safeTotal = state.rows * state.cols - state.minesTotal;
        if (state.revealedCount >= safeTotal && !state.gameOver) {
            state.gameOver = true;
            state.won = true;
            stopTimer();
            for (let r = 0; r < state.rows; r++) {
                for (let c = 0; c < state.cols; c++) {
                    if (state.board[r][c].mine && !state.board[r][c].flagged) {
                        state.board[r][c].flagged = true;
                        state.flaggedCount += 1;
                    }
                }
            }
            writeBest(state.difficulty, state.elapsed);
        }
    }

    function revealAllMines() {
        for (let r = 0; r < state.rows; r++) {
            for (let c = 0; c < state.cols; c++) {
                if (state.board[r][c].mine) {
                    state.board[r][c].revealed = true;
                }
            }
        }
    }

    function revealCell(r, c) {
        if (state.gameOver) return false;
        const cell = state.board[r]?.[c];
        if (!cell || cell.flagged || cell.revealed) return false;

        if (!state.started) {
            state.started = true;
            placeMines(r, c);
            startTimer();
        }

        if (cell.mine) {
            state.gameOver = true;
            state.won = false;
            stopTimer();
            revealAllMines();
            render();
            return true;
        }

        floodReveal(r, c);
        checkWin();
        render();
        return true;
    }

    function toggleFlag(r, c) {
        if (state.gameOver) return false;
        const cell = state.board[r]?.[c];
        if (!cell || cell.revealed) return false;
        cell.flagged = !cell.flagged;
        state.flaggedCount += cell.flagged ? 1 : -1;
        render();
        return true;
    }

    function chordCell(r, c) {
        if (state.gameOver) return false;
        const cell = state.board[r]?.[c];
        if (!cell || !cell.revealed || cell.adj === 0) return false;
        const nbs = getNeighbors(r, c);
        const flaggedAround = nbs.filter(([nr, nc]) => state.board[nr][nc].flagged).length;
        if (flaggedAround !== cell.adj) return false;

        let changed = false;
        for (const [nr, nc] of nbs) {
            const nb = state.board[nr][nc];
            if (!nb.revealed && !nb.flagged) {
                revealCell(nr, nc);
                changed = true;
                if (state.gameOver) break;
            }
        }
        return changed;
    }

    function renderStatsAndStatus() {
        if (els.minesLeft) {
            els.minesLeft.textContent = String(state.minesTotal - state.flaggedCount);
        }
        if (els.timer) {
            els.timer.textContent = String(state.elapsed);
        }
        if (els.bestTime) {
            const best = readBest(state.difficulty);
            els.bestTime.textContent = best !== null ? `${best}s` : '--';
        }
        if (els.status) {
            els.status.classList.remove('lost');
            if (state.won) {
                els.status.textContent = `${t('msWon')} ${state.elapsed}s`;
            } else if (state.gameOver) {
                els.status.textContent = t('msLost');
                els.status.classList.add('lost');
            } else {
                els.status.textContent = t('msReady');
            }
        }
        if (els.flagModeBtn) {
            els.flagModeBtn.classList.toggle('active', state.flagMode);
            els.flagModeBtn.setAttribute('aria-pressed', String(state.flagMode));
        }
        if (els.diffBtns) {
            els.diffBtns.forEach(btn => {
                const isActive = btn.dataset.diff === state.difficulty;
                btn.classList.toggle('active', isActive);
                btn.setAttribute('aria-pressed', String(isActive));
            });
        }
    }

    function renderBoard() {
        if (!els.board) return;
        els.board.style.gridTemplateColumns = `repeat(${state.cols}, auto)`;
        els.board.innerHTML = '';

        for (let r = 0; r < state.rows; r++) {
            for (let c = 0; c < state.cols; c++) {
                const cell = state.board[r][c];
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'ms-cell';
                btn.dataset.row = String(r);
                btn.dataset.col = String(c);
                btn.setAttribute('aria-label', `Row ${r + 1} Column ${c + 1}`);

                if (cell.revealed) {
                    btn.classList.add('revealed');
                    if (cell.mine) {
                        btn.classList.add('mine');
                        btn.textContent = '*';
                    } else if (cell.adj > 0) {
                        btn.classList.add(`ms-n${cell.adj}`);
                        btn.textContent = String(cell.adj);
                    }
                } else if (cell.flagged) {
                    btn.classList.add('flagged');
                    btn.textContent = 'F';
                }

                btn.addEventListener('click', () => {
                    onActionSound();
                    if (cell.revealed) {
                        chordCell(r, c);
                    } else if (state.flagMode) {
                        toggleFlag(r, c);
                    } else {
                        revealCell(r, c);
                    }
                });

                btn.addEventListener('contextmenu', (ev) => {
                    ev.preventDefault();
                    onActionSound();
                    toggleFlag(r, c);
                });

                els.board.appendChild(btn);
            }
        }
    }

    function render() {
        renderStatsAndStatus();
        renderBoard();
    }

    function newGame(diff) {
        const chosen = DIFFICULTIES[diff] ? diff : state.difficulty;
        const cfg = DIFFICULTIES[chosen];
        stopTimer();
        state.difficulty = chosen;
        state.rows = cfg.rows;
        state.cols = cfg.cols;
        state.minesTotal = cfg.mines;
        state.board = createEmptyBoard(cfg.rows, cfg.cols);
        state.started = false;
        state.gameOver = false;
        state.won = false;
        state.revealedCount = 0;
        state.flaggedCount = 0;
        state.elapsed = 0;
        render();
    }

    function setFlagMode(enabled) {
        state.flagMode = !!enabled;
        renderStatsAndStatus();
    }

    function init(elements, opts = {}) {
        els = elements || {};
        if (typeof opts.getLang === 'function') getLangFn = opts.getLang;
        if (typeof opts.onSound === 'function') onActionSound = opts.onSound;

        if (els.diffBtns) {
            els.diffBtns.forEach(btn => {
                btn.addEventListener('click', () => {
                    onActionSound();
                    newGame(btn.dataset.diff);
                });
            });
        }
        if (els.resetBtn) {
            els.resetBtn.addEventListener('click', () => {
                onActionSound();
                newGame(state.difficulty);
            });
        }
        if (els.flagModeBtn) {
            els.flagModeBtn.addEventListener('click', () => {
                onActionSound();
                setFlagMode(!state.flagMode);
            });
        }

        newGame('easy');
    }

    window.MinesweeperApp = {
        init,
        newGame,
        revealCell,
        toggleFlag,
        chordCell,
        setFlagMode,
        updateLanguage: renderStatsAndStatus,
        getState: () => ({
            difficulty: state.difficulty,
            rows: state.rows,
            cols: state.cols,
            minesTotal: state.minesTotal,
            started: state.started,
            gameOver: state.gameOver,
            won: state.won,
            flagMode: state.flagMode,
            revealedCount: state.revealedCount,
            flaggedCount: state.flaggedCount,
            elapsed: state.elapsed,
            board: state.board
        })
    };
})();
