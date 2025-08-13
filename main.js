class SoundManager {
    constructor(scene) {
        this.scene = scene;
        this.audioContext = null;
        this.enabled = true;
        this.loadFromStorage();
    }

    loadFromStorage() {
        const saved = localStorage.getItem('emojiRushSound');
        this.enabled = saved === null ? true : saved === 'true';
    }

    saveToStorage() {
        localStorage.setItem('emojiRushSound', this.enabled.toString());
    }

    toggle() {
        this.enabled = !this.enabled;
        this.saveToStorage();
        return this.enabled;
    }

    initAudio() {
        if (!this.audioContext) {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }
    }

    playTone(frequency, duration = 0.1, type = 'sine') {
        if (!this.enabled || !this.audioContext) return;

        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();

        oscillator.type = type;
        oscillator.frequency.value = frequency;
        gainNode.gain.value = 0.1;

        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);

        gainNode.gain.exponentialRampToValueAtTime(
            0.0001,
            this.audioContext.currentTime + duration
        );

        oscillator.start();
        oscillator.stop(this.audioContext.currentTime + duration);
    }

    playCorrect() {
        this.playTone(880, 0.15, 'square');
        this.playTone(1318.51, 0.15, 'square');
    }

    playWrong() {
        this.playTone(220, 0.3, 'sawtooth');
    }

    playClick() {
        this.playTone(523.25, 0.05, 'sine');
    }
}

class BootScene extends Phaser.Scene {
    constructor() {
        super('Boot');
    }

    preload() {
        // No assets to load since we're using system emojis
    }

    create() {
        this.scene.start('Menu');
    }
}

class MenuScene extends Phaser.Scene {
    constructor() {
        super('Menu');
    }

    create() {
        this.soundManager = new SoundManager(this);
        this.soundManager.initAudio();

        // Load settings from localStorage
        this.bestScore = parseInt(localStorage.getItem('emojiRushBestScore')) || 0;
        this.soundEnabled = this.soundManager.enabled;

        // Background
        this.add.rectangle(0, 0, this.cameras.main.width, this.cameras.main.height, 0x4a6fa5)
            .setOrigin(0);

        // Title
        this.add.text(
            this.cameras.main.centerX,
            this.cameras.main.centerY - 150,
            '🎮 Emoji Rush 🎮',
            {
                fontSize: '48px',
                fontFamily: 'Arial',
                color: '#ffffff',
                stroke: '#000000',
                strokeThickness: 4,
                shadow: { offsetX: 2, offsetY: 2, color: '#000000', blur: 2, stroke: true }
            }
        ).setOrigin(0.5);

        // Best score
        this.add.text(
            this.cameras.main.centerX,
            this.cameras.main.centerY - 70,
            `🏆 Best Score: ${this.bestScore}`,
            {
                fontSize: '24px',
                fontFamily: 'Arial',
                color: '#ffffff',
                stroke: '#000000',
                strokeThickness: 2
            }
        ).setOrigin(0.5);

        // Start button
        const startButton = this.add.text(
            this.cameras.main.centerX,
            this.cameras.main.centerY + 20,
            '▶️ Start Game',
            {
                fontSize: '32px',
                fontFamily: 'Arial',
                color: '#ffffff',
                backgroundColor: '#2ecc71',
                padding: { x: 20, y: 10 },
                stroke: '#000000',
                strokeThickness: 2
            }
        ).setOrigin(0.5).setInteractive();

        // Sound toggle button
        const soundButton = this.add.text(
            this.cameras.main.centerX,
            this.cameras.main.centerY + 80,
            this.soundEnabled ? '🔊 Sound: ON' : '🔇 Sound: OFF',
            {
                fontSize: '24px',
                fontFamily: 'Arial',
                color: '#ffffff',
                backgroundColor: '#3498db',
                padding: { x: 20, y: 10 },
                stroke: '#000000',
                strokeThickness: 2
            }
        ).setOrigin(0.5).setInteractive();

        // How to play
        this.add.text(
            this.cameras.main.centerX,
            this.cameras.main.centerY + 150,
            'How to play:\nTap the target emoji before time runs out!\nLonger streaks give more points!',
            {
                fontSize: '18px',
                fontFamily: 'Arial',
                color: '#ffffff',
                align: 'center',
                stroke: '#000000',
                strokeThickness: 1
            }
        ).setOrigin(0.5);

        // Button interactions
        startButton.on('pointerover', () => startButton.setScale(1.05));
        startButton.on('pointerout', () => startButton.setScale(1));
        startButton.on('pointerdown', () => {
            this.soundManager.playClick();
            this.scene.start('Game');
        });

        soundButton.on('pointerover', () => soundButton.setScale(1.05));
        soundButton.on('pointerout', () => soundButton.setScale(1));
        soundButton.on('pointerdown', () => {
            this.soundManager.playClick();
            this.soundEnabled = this.soundManager.toggle();
            soundButton.setText(this.soundEnabled ? '🔊 Sound: ON' : '🔇 Sound: OFF');
        });

        // Handle keyboard input
        this.input.keyboard.on('keydown-ENTER', () => {
            this.soundManager.playClick();
            this.scene.start('Game');
        });
        this.input.keyboard.on('keydown-S', () => {
            this.soundManager.playClick();
            this.soundEnabled = this.soundManager.toggle();
            soundButton.setText(this.soundEnabled ? '🔊 Sound: ON' : '🔇 Sound: OFF');
        });
    }
}

class GameScene extends Phaser.Scene {
    constructor() {
        super('Game');
        this.gridSize = 3;
        this.currentLevel = 1;
        this.score = 0;
        this.streak = 0;
        this.timeLeft = 0;
        this.targetEmoji = '';
        this.cells = [];
        this.timerEvent = null;
        this.emojis = ['🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🐔', '🐧', '🐦', '🐤', '🦄', '🐝', '🐛', '🦋', '🐌', '🐞', '🐜', '🦟', '🦗', '🕷', '🦂', '🍎', '🍐', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓', '🍈', '🍒', '🍑', '🍍', '🥝', '🍅', '🥑', '🥦', '🥕', '🌽', '🥔', '🍠', '🥐', '🍞', '🥖', '🥨', '🥞', '🧀', '🍗', '🥩', '🥓', '🍔', '🍟', '🍕', '🌭', '🥪', '🌮', '🌯', '🍿', '🍩', '🍪', '🎂', '🍰', '🧁', '🥧', '🍫', '🍬', '🍭', '🍮', '🍯', '⚽', '🏀', '🏈', '⚾', '🎾', '🏐', '🏉', '🎱', '🏓', '🏸', '🥅', '🏒', '🏑', '🏏', '🥍', '🏹', '🎣', '🥊', '🥋', '🎽', '⛸', '🥌', '🛷', '🎯', '🎮', '🎲', '🎳', '🎭', '🎨', '🧩', '🚗', '🚕', '🚙', '🚌', '🚎', '🏎', '🚓', '🚑', '🚒', '🚐', '🚚', '🚛', '🚜', '🛴', '🚲', '🛵', '🏍', '🚨', '🚔', '🚍', '🚘', '🚖', '🚡', '🚠', '🚟', '🚃', '🚋', '🚞', '🚝', '🚄', '🚅', '🚈', '🚂', '🚆', '🚇', '🚊', '🚉', '✈️', '🛫', '🛬', '🛩', '💺', '🛰', '🚀', '🛸', '🚁', '🛶', '⛵', '🚤', '🛥', '🛳', '⛴', '🚢', '⚓', '⛽', '🚧', '🚦', '🚥', '🚏', '🗺', '🗿', '🗽', '🗼', '🏰', '🏯', '🏟', '🎡', '🎢', '🎠', '⛲', '⛱', '🏖', '🏝', '🏜', '🌋', '⛰', '🏔', '🗻', '🏕', '⛺', '🏠', '🏡', '🏘', '🏚', '🏗', '🏭', '🏢', '🏬', '🏣', '🏤', '🏥', '🏦', '🏨', '🏪', '🏫', '🏩', '💒', '🏛', '⛪', '🕌', '🕍', '🛕', '🕋', '⛩', '⌚', '📱', '📲', '💻', '⌨️', '🖥', '🖨', '🖱', '🖲', '🕹', '🗜', '💽', '💾', '💿', '📀', '📼', '📷', '📸', '📹', '🎥', '📽', '🎞', '📞', '☎️', '📟', '📠', '📺', '📻', '🎙', '🎚', '🎛', '🧭', '⏱', '⏲', '⏰', '🕰', '⌛', '⏳', '📡', '🔋', '🔌', '💡', '🔦', '🕯', '🧯', '🪔', '💸', '💵', '💴', '💶', '💷', '💰', '💳', '💎', '⚖️', '🧰', '🔧', '🔨', '⚒', '🛠', '⛏', '🔩', '⚙️', '🧱', '⛓', '🧲', '🔫', '💣', '🧨', '🪓', '🔪', '🗡', '⚔️', '🛡', '🚬', '⚰️', '🪦', '⚱️', '🏺', '🔮', '📿', '🧿', '💈', '⚗️', '🔭', '🔬', '🕳', '🩹', '🩺', '💊', '💉', '🩸', '🧬', '🦠', '🧫', '🧪', '🌡', '🧹', '🧺', '🧻', '🚽', '🚰', '🚿', '🛁', '🧼', '🪒', '🧽', '🧴', '🛎', '🔑', '🗝', '🚪', '🪑', '🛋', '🛏', '🛌', '🧸', '🖼', '🛍', '🛒', '🎁', '🎈', '🎏', '🎀', '🎊', '🎉', '🎎', '🏮', '🎐', '🧧', '✉️', '📩', '📨', '📧', '💌', '📥', '📤', '📦', '🏷', '📪', '📫', '📬', '📭', '📮', '📯', '📜', '📃', '📄', '📑', '🧾', '📊', '📈', '📉', '🗒', '🗓', '📆', '📅', '🗑', '📇', '🗃', '🗳', '🗄', '📋', '📁', '📂', '🗂', '🗞', '📰', '📓', '📔', '📒', '📕', '📗', '📘', '📙', '📚', '📖', '🔖', '🧷', '🔗', '📎', '🖇', '📐', '📏', '🧮', '📌', '✂️', '📍', '🚩', '🏳️', '🏴', '🏁', '🏴‍☠️', '🇺🇳'];
    }

    init() {
        this.soundManager = new SoundManager(this);
        this.soundManager.initAudio();
    }

    create() {
        // Background
        this.add.rectangle(0, 0, this.cameras.main.width, this.cameras.main.height, 0x2c3e50)
            .setOrigin(0);

        // Create grid
        this.createGrid();

        // Start timer
        this.startRound();

        // Pause button
        const pauseButton = this.add.text(
            this.cameras.main.width - 20,
            20,
            '⏸',
            {
                fontSize: '32px',
                fontFamily: 'Arial',
                color: '#ffffff',
                stroke: '#000000',
                strokeThickness: 2
            }
        ).setOrigin(1, 0).setInteractive();

        pauseButton.on('pointerdown', () => {
            this.soundManager.playClick();
            this.scene.pause();
            this.scene.launch('HUD', { 
                score: this.score,
                level: this.currentLevel,
                timeLeft: this.timeLeft,
                streak: this.streak,
                paused: true
            });
        });

        // Handle keyboard input
        this.input.keyboard.on('keydown-ESC', () => {
            this.soundManager.playClick();
            this.scene.pause();
            this.scene.launch('HUD', { 
                score: this.score,
                level: this.currentLevel,
                timeLeft: this.timeLeft,
                streak: this.streak,
                paused: true
            });
        });

        // Handle window resize
        this.scale.on('resize', this.resize, this);
    }

    createGrid() {
        // Clear previous grid if exists
        this.cells.forEach(cell => cell.destroy());
        this.cells = [];

        const gridWidth = this.gridSize;
        const gridHeight = this.gridSize;
        const cellPadding = 10;
        const maxCellWidth = (this.cameras.main.width - (gridWidth + 1) * cellPadding) / gridWidth;
        const maxCellHeight = (this.cameras.main.height - (gridHeight + 1) * cellPadding - 100) / gridHeight;
        const cellSize = Math.min(maxCellWidth, maxCellHeight);

        // Calculate grid position to center it
        const gridTotalWidth = gridWidth * cellSize + (gridWidth - 1) * cellPadding;
        const gridTotalHeight = gridHeight * cellSize + (gridHeight - 1) * cellPadding;
        const startX = (this.cameras.main.width - gridTotalWidth) / 2;
        const startY = (this.cameras.main.height - gridTotalHeight) / 2 + 30;

        // Create cells
        const availableEmojis = [...this.emojis];
        this.targetEmoji = availableEmojis.splice(Math.floor(Math.random() * availableEmojis.length), 1)[0];

        for (let y = 0; y < gridHeight; y++) {
            for (let x = 0; x < gridWidth; x++) {
                const cellX = startX + x * (cellSize + cellPadding);
                const cellY = startY + y * (cellSize + cellPadding);

                // Choose a random emoji for this cell (sometimes use target emoji)
                const isTarget = x === Math.floor(gridWidth / 2) && y === Math.floor(gridHeight / 2);
                const emoji = isTarget ? this.targetEmoji : 
                    availableEmojis.splice(Math.floor(Math.random() * availableEmojis.length), 1)[0];

                const cell = this.add.text(cellX, cellY, emoji, {
                    fontSize: cellSize * 0.8 + 'px',
                    fontFamily: 'Arial',
                    padding: { x: 10, y: 10 },
                    backgroundColor: '#34495e',
                    color: '#ffffff'
                }).setOrigin(0).setInteractive();

                cell.on('pointerdown', () => this.handleCellClick(cell, emoji));

                this.cells.push(cell);
            }
        }
    }

    handleCellClick(cell, emoji) {
        if (emoji === this.targetEmoji) {
            // Correct emoji clicked
            this.streak++;
            const points = 100 * this.currentLevel * Math.min(this.streak, 5);
            this.score += points;

            // Visual feedback
            cell.setBackgroundColor('#27ae60');
            this.tweens.add({
                targets: cell,
                scaleX: 1.2,
                scaleY: 1.2,
                duration: 100,
                yoyo: true,
                ease: 'Power2'
            });

            // Sound feedback
            this.soundManager.playCorrect();

            // Update HUD
            this.scene.get('HUD').updateScore(this.score, this.streak);

            // Next round
            this.timeLeft = 0; // Force timer to end
        } else {
            // Wrong emoji clicked
            this.streak = 0;
            cell.setBackgroundColor('#e74c3c');
            this.tweens.add({
                targets: cell,
                scaleX: 0.9,
                scaleY: 0.9,
                duration: 100,
                yoyo: true,
                ease: 'Power2'
            });

            // Sound feedback
            this.soundManager.playWrong();

            // Update HUD
            this.scene.get('HUD').updateScore(this.score, this.streak);
        }
    }

    startRound() {
        // Clear previous timer if exists
        if (this.timerEvent) {
            this.timerEvent.remove();
        }

        // Calculate time based on grid size (bigger grid = more time)
        const baseTime = 5;
        const timePerCell = 0.5;
        this.timeLeft = baseTime + (this.gridSize * this.gridSize * timePerCell);

        // Start timer
        this.timerEvent = this.time.addEvent({
            delay: 1000,
            callback: this.updateTimer,
            callbackScope: this,
            loop: true
        });

        // Launch HUD scene
        this.scene.launch('HUD', { 
            score: this.score,
            level: this.currentLevel,
            timeLeft: this.timeLeft,
            streak: this.streak,
            paused: false
        });
    }

    updateTimer() {
        this.timeLeft--;
        this.scene.get('HUD').updateTimer(this.timeLeft);

        if (this.timeLeft <= 0) {
            this.timerEvent.remove();
            this.endRound();
        }
    }

    endRound() {
        // Check if we should level up (every 3 rounds)
        if (this.score >= this.currentLevel * 500 && this.gridSize < 6) {
            this.currentLevel++;
            this.gridSize = Math.min(this.gridSize + 1, 6); // Max 6x6 grid
        }

        // Destroy current grid
        this.cells.forEach(cell => cell.destroy());
        this.cells = [];

        // Start new round
        this.createGrid();
        this.startRound();
    }

    resize(gameSize) {
        const { width, height } = gameSize;
        
        if (width === 0 || height === 0) return;

        this.cameras.resize(width, height);
        
        // Recreate grid on resize
        this.createGrid();
    }

    shutdown() {
        // Clean up
        this.input.keyboard.off('keydown-ESC');
        this.scale.off('resize');
    }
}

class HUDScene extends Phaser.Scene {
    constructor() {
        super('HUD');
        this.isPaused = false;
    }

    create(data) {
        this.score = data.score || 0;
        this.level = data.level || 1;
        this.timeLeft = data.timeLeft || 0;
        this.streak = data.streak || 0;
        this.isPaused = data.paused || false;

        // Score display
        this.scoreText = this.add.text(
            20,
            20,
            `Score: ${this.score}`,
            {
                fontSize: '24px',
                fontFamily: 'Arial',
                color: '#ffffff',
                stroke: '#000000',
                strokeThickness: 2
            }
        ).setOrigin(0, 0);

        // Level display
        this.levelText = this.add.text(
            this.cameras.main.centerX,
            20,
            `Level: ${this.level}`,
            {
                fontSize: '24px',
                fontFamily: 'Arial',
                color: '#ffffff',
                stroke: '#000000',
                strokeThickness: 2
            }
        ).setOrigin(0.5, 0);

        // Streak display
        this.streakText = this.add.text(
            this.cameras.main.width - 20,
            20,
            `Streak: x${this.streak}`,
            {
                fontSize: '24px',
                fontFamily: 'Arial',
                color: '#ffffff',
                stroke: '#000000',
                strokeThickness: 2
            }
        ).setOrigin(1, 0);

        // Timer display
        this.timerText = this.add.text(
            this.cameras.main.centerX,
            this.cameras.main.height - 30,
            `Time: ${this.timeLeft}`,
            {
                fontSize: '24px',
                fontFamily: 'Arial',
                color: '#ffffff',
                stroke: '#000000',
                strokeThickness: 2
            }
        ).setOrigin(0.5, 0);

        // Target emoji display (only in game scene)
        if (!this.isPaused && this.scene.isActive('Game')) {
            const gameScene = this.scene.get('Game');
            this.targetText = this.add.text(
                this.cameras.main.centerX,
                60,
                `Find: ${gameScene.targetEmoji}`,
                {
                    fontSize: '24px',
                    fontFamily: 'Arial',
                    color: '#ffffff',
                    stroke: '#000000',
                    strokeThickness: 2,
                    backgroundColor: '#34495e',
                    padding: { x: 10, y: 5 }
                }
            ).setOrigin(0.5, 0);
        }

        // Pause overlay
        if (this.isPaused) {
            this.createPauseOverlay();
        }
    }

    createPauseOverlay() {
        // Dark overlay
        this.add.rectangle(
            0,
            0,
            this.cameras.main.width,
            this.cameras.main.height,
            0x000000,
            0.7
        ).setOrigin(0);

        // Pause text
        this.add.text(
            this.cameras.main.centerX,
            this.cameras.main.centerY - 100,
            'PAUSED',
            {
                fontSize: '64px',
                fontFamily: 'Arial',
                color: '#ffffff',
                stroke: '#000000',
                strokeThickness: 4
            }
        ).setOrigin(0.5);

        // Resume button
        const resumeButton = this.add.text(
            this.cameras.main.centerX,
            this.cameras.main.centerY,
            '▶️ Resume',
            {
                fontSize: '32px',
                fontFamily: 'Arial',
                color: '#ffffff',
                backgroundColor: '#2ecc71',
                padding: { x: 20, y: 10 },
                stroke: '#000000',
                strokeThickness: 2
            }
        ).setOrigin(0.5).setInteractive();

        // Menu button
        const menuButton = this.add.text(
            this.cameras.main.centerX,
            this.cameras.main.centerY + 70,
            '🏠 Menu',
            {
                fontSize: '32px',
                fontFamily: 'Arial',
                color: '#ffffff',
                backgroundColor: '#3498db',
                padding: { x: 20, y: 10 },
                stroke: '#000000',
                strokeThickness: 2
            }
        ).setOrigin(0.5).setInteractive();

        // Button interactions
        resumeButton.on('pointerover', () => resumeButton.setScale(1.05));
        resumeButton.on('pointerout', () => resumeButton.setScale(1));
        resumeButton.on('pointerdown', () => {
            const soundManager = this.scene.get('Game').soundManager;
            soundManager.playClick();
            this.scene.resume('Game');
            this.scene.stop();
        });

        menuButton.on('pointerover', () => menuButton.setScale(1.05));
        menuButton.on('pointerout', () => menuButton.setScale(1));
        menuButton.on('pointerdown', () => {
            const soundManager = this.scene.get('Game').soundManager;
            soundManager.playClick();
            this.scene.stop('Game');
            this.scene.start('Menu');
        });

        // Handle keyboard input
        this.input.keyboard.once('keydown-ESC', () => {
            const soundManager = this.scene.get('Game').soundManager;
            soundManager.playClick();
            this.scene.resume('Game');
            this.scene.stop();
        });
    }

    updateScore(score, streak) {
        this.score = score;
        this.streak = streak;
        this.scoreText.setText(`Score: ${this.score}`);
        this.streakText.setText(`Streak: x${this.streak}`);
    }

    updateTimer(timeLeft) {
        this.timeLeft = timeLeft;
        this.timerText.setText(`Time: ${this.timeLeft}`);
    }
}

class EndScene extends Phaser.Scene {
    constructor() {
        super('End');
    }

    create(data) {
        const score = data.score || 0;
        const bestScore = parseInt(localStorage.getItem('emojiRushBestScore')) || 0;

        // Update best score if needed
        if (score > bestScore) {
            localStorage.setItem('emojiRushBestScore', score.toString());
        }

        // Background
        this.add.rectangle(0, 0, this.cameras.main.width, this.cameras.main.height, 0x2c3e50)
            .setOrigin(0);

        // Game over text
        this.add.text(
            this.cameras.main.centerX,
            this.cameras.main.centerY - 150,
            'Game Over',
            {
                fontSize: '64px',
                fontFamily: 'Arial',
                color: '#e74c3c',
                stroke: '#000000',
                strokeThickness: 4
            }
        ).setOrigin(0.5);

        // Score display
        this.add.text(
            this.cameras.main.centerX,
            this.cameras.main.centerY - 50,
            `Your Score: ${score}`,
            {
                fontSize: '36px',
                fontFamily: 'Arial',
                color: '#ffffff',
                stroke: '#000000',
                strokeThickness: 2
            }
        ).setOrigin(0.5);

        // Best score display
        this.add.text(
            this.cameras.main.centerX,
            this.cameras.main.centerY + 10,
            `Best Score: ${Math.max(score, bestScore)}`,
            {
                fontSize: '36px',
                fontFamily: 'Arial',
                color: '#f1c40f',
                stroke: '#000000',
                strokeThickness: 2
            }
        ).setOrigin(0.5);

        // Play again button
        const playAgainButton = this.add.text(
            this.cameras.main.centerX,
            this.cameras.main.centerY + 100,
            '🔄 Play Again',
            {
                fontSize: '32px',
                fontFamily: 'Arial',
                color: '#ffffff',
                backgroundColor: '#2ecc71',
                padding: { x: 20, y: 10 },
                stroke: '#000000',
                strokeThickness: 2
            }
        ).setOrigin(0.5).setInteractive();

        // Menu button
        const menuButton = this.add.text(
            this.cameras.main.centerX,
            this.cameras.main.centerY + 170,
            '🏠 Menu',
            {
                fontSize: '32px',
                fontFamily: 'Arial',
                color: '#ffffff',
                backgroundColor: '#3498db',
                padding: { x: 20, y: 10 },
                stroke: '#000000',
                strokeThickness: 2
            }
        ).setOrigin(0.5).setInteractive();

        // Button interactions
        playAgainButton.on('pointerover', () => playAgainButton.setScale(1.05));
        playAgainButton.on('pointerout', () => playAgainButton.setScale(1));
        playAgainButton.on('pointerdown', () => {
            this.sound.play('click');
            this.scene.start('Game');
        });

        menuButton.on('pointerover', () => menuButton.setScale(1.05));
        menuButton.on('pointerout', () => menuButton.setScale(1));
        menuButton.on('pointerdown', () => {
            this.sound.play('click');
            this.scene.start('Menu');
        });

        // Handle keyboard input
        this.input.keyboard.on('keydown-ENTER', () => {
            this.sound.play('click');
            this.scene.start('Game');
        });
        this.input.keyboard.on('keydown-M', () => {
            this.sound.play('click');
            this.scene.start('Menu');
        });
    }
}

const config = {
    type: Phaser.AUTO,
    scale: {
        mode: Phaser.Scale.RESIZE,
        parent: 'game-container',
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: '100%',
        height: '100%'
    },
    backgroundColor: '#f0f0f0',
    scene: [BootScene, MenuScene, GameScene, HUDScene, EndScene],
    fps: {
        target: 60,
        forceSetTimeOut: true
    },
    input: {
        activePointers: 2
    }
};

const game = new Phaser.Game(config);