/**
 * 贪吃蛇游戏 - Snake Game
 * 
 * 一个现代化的贪吃蛇游戏实现
 */

// ==========================================
// 游戏配置
// ==========================================
const CONFIG = {
    GRID_SIZE: 20,           // 网格大小（20x20）
    CELL_SIZE: 30,           // 每个格子的像素大小（增大到30）
    INITIAL_SPEED: 200,      // 初始速度（毫秒）
    SPEED_INCREMENT: 3,      // 每吃一个食物加速
    MIN_SPEED: 80,           // 最快速度
    BOOST_SPEED: 60,         // 加速模式速度（长按时）
    SCORE_PER_FOOD: 10,      // 每个食物的分数
    INITIAL_LENGTH: 3,       // 蛇的初始长度
};

// 方向枚举
const DIRECTION = {
    UP: { x: 0, y: -1 },
    DOWN: { x: 0, y: 1 },
    LEFT: { x: -1, y: 0 },
    RIGHT: { x: 1, y: 0 },
};

// 游戏状态枚举
const GAME_STATE = {
    IDLE: 'idle',
    PLAYING: 'playing',
    PAUSED: 'paused',
    GAME_OVER: 'game_over',
};

// ==========================================
// 蛇类
// ==========================================
class Snake {
    constructor() {
        this.reset();
    }

    reset() {
        // 初始化蛇身，从中间开始
        const startX = Math.floor(CONFIG.GRID_SIZE / 2);
        const startY = Math.floor(CONFIG.GRID_SIZE / 2);

        this.body = [];
        for (let i = 0; i < CONFIG.INITIAL_LENGTH; i++) {
            this.body.push({ x: startX - i, y: startY });
        }

        this.direction = DIRECTION.RIGHT;
        this.nextDirection = DIRECTION.RIGHT;
        this.growing = false;
    }

    get head() {
        return this.body[0];
    }

    setDirection(newDirection) {
        // 防止180度转向
        const isOpposite =
            this.direction.x + newDirection.x === 0 &&
            this.direction.y + newDirection.y === 0;

        if (!isOpposite) {
            this.nextDirection = newDirection;
        }
    }

    move() {
        this.direction = this.nextDirection;

        // 计算新的头部位置
        const newHead = {
            x: this.head.x + this.direction.x,
            y: this.head.y + this.direction.y,
        };

        // 将新头部添加到数组开头
        this.body.unshift(newHead);

        // 如果不是在增长，移除尾部
        if (!this.growing) {
            this.body.pop();
        } else {
            this.growing = false;
        }
    }

    grow() {
        this.growing = true;
    }

    checkSelfCollision() {
        // 检查头部是否与身体其他部分碰撞
        for (let i = 1; i < this.body.length; i++) {
            if (this.head.x === this.body[i].x && this.head.y === this.body[i].y) {
                return true;
            }
        }
        return false;
    }

    checkWallCollision() {
        return (
            this.head.x < 0 ||
            this.head.x >= CONFIG.GRID_SIZE ||
            this.head.y < 0 ||
            this.head.y >= CONFIG.GRID_SIZE
        );
    }

    occupies(x, y) {
        return this.body.some(segment => segment.x === x && segment.y === y);
    }
}

// ==========================================
// 食物类
// ==========================================
class Food {
    constructor() {
        this.position = { x: 0, y: 0 };
        this.hue = 0; // 用于颜色动画
    }

    spawn(snake) {
        let newPosition;
        do {
            newPosition = {
                x: Math.floor(Math.random() * CONFIG.GRID_SIZE),
                y: Math.floor(Math.random() * CONFIG.GRID_SIZE),
            };
        } while (snake.occupies(newPosition.x, newPosition.y));

        this.position = newPosition;
        this.hue = Math.random() * 360; // 随机颜色
    }

    isEaten(snakeHead) {
        return this.position.x === snakeHead.x && this.position.y === snakeHead.y;
    }
}

// ==========================================
// 游戏类
// ==========================================
class Game {
    constructor() {
        // 获取DOM元素
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.scoreElement = document.getElementById('score');
        this.highScoreElement = document.getElementById('highScore');
        this.overlay = document.getElementById('overlay');
        this.overlayTitle = document.getElementById('overlayTitle');
        this.overlayMessage = document.getElementById('overlayMessage');
        this.startBtn = document.getElementById('startBtn');
        this.pauseBtn = document.getElementById('pauseBtn');
        this.restartBtn = document.getElementById('restartBtn');
        this.pauseText = document.getElementById('pauseText');

        // 加载图片素材
        this.images = {
            head: new Image(),
            body: new Image(),
            food: new Image(),
            pocket: new Image(),
        };
        this.imagesLoaded = 0;
        this.totalImages = 4;

        this.images.head.src = 'doraemon_head.png';
        this.images.body.src = 'body.png';
        this.images.food.src = 'dorayaki.png';
        this.images.pocket.src = 'pocket.png';

        // 图片加载完成后重新渲染
        Object.values(this.images).forEach(img => {
            img.onload = () => {
                this.imagesLoaded++;
                if (this.imagesLoaded >= this.totalImages) {
                    this.render();
                }
            };
        });

        // 初始化游戏对象
        this.snake = new Snake();
        this.food = new Food();

        // 游戏状态
        this.state = GAME_STATE.IDLE;
        this.score = 0;
        this.highScore = this.loadHighScore();
        this.speed = CONFIG.INITIAL_SPEED;
        this.gameLoop = null;
        this.animationFrame = null;

        // 加速状态
        this.isBoosting = false;
        this.boostIndicator = null;

        // 更新最高分显示
        this.highScoreElement.textContent = this.highScore;

        // 绑定事件
        this.bindEvents();

        // 初始渲染
        this.render();
    }

    loadHighScore() {
        return parseInt(localStorage.getItem('snakeHighScore')) || 0;
    }

    saveHighScore() {
        localStorage.setItem('snakeHighScore', this.highScore.toString());
    }

    bindEvents() {
        // 键盘控制
        document.addEventListener('keydown', (e) => this.handleKeyDown(e));
        document.addEventListener('keyup', (e) => this.handleKeyUp(e));

        // 按钮控制
        this.startBtn.addEventListener('click', () => this.start());
        this.pauseBtn.addEventListener('click', () => this.togglePause());
        this.restartBtn.addEventListener('click', () => this.restart());

        // 移动端方向控制
        document.getElementById('upBtn').addEventListener('click', () => {
            this.snake.setDirection(DIRECTION.UP);
        });
        document.getElementById('downBtn').addEventListener('click', () => {
            this.snake.setDirection(DIRECTION.DOWN);
        });
        document.getElementById('leftBtn').addEventListener('click', () => {
            this.snake.setDirection(DIRECTION.LEFT);
        });
        document.getElementById('rightBtn').addEventListener('click', () => {
            this.snake.setDirection(DIRECTION.RIGHT);
        });

        // 触摸滑动控制
        let touchStartX = 0;
        let touchStartY = 0;

        this.canvas.addEventListener('touchstart', (e) => {
            touchStartX = e.touches[0].clientX;
            touchStartY = e.touches[0].clientY;
        });

        this.canvas.addEventListener('touchmove', (e) => {
            e.preventDefault();
        }, { passive: false });

        this.canvas.addEventListener('touchend', (e) => {
            const touchEndX = e.changedTouches[0].clientX;
            const touchEndY = e.changedTouches[0].clientY;

            const dx = touchEndX - touchStartX;
            const dy = touchEndY - touchStartY;

            if (Math.abs(dx) > Math.abs(dy)) {
                // 水平滑动
                if (dx > 30) {
                    this.snake.setDirection(DIRECTION.RIGHT);
                } else if (dx < -30) {
                    this.snake.setDirection(DIRECTION.LEFT);
                }
            } else {
                // 垂直滑动
                if (dy > 30) {
                    this.snake.setDirection(DIRECTION.DOWN);
                } else if (dy < -30) {
                    this.snake.setDirection(DIRECTION.UP);
                }
            }
        });
    }

    handleKeyDown(e) {
        // 检测是否是方向键
        const isDirectionKey = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
            'w', 'W', 'a', 'A', 's', 'S', 'd', 'D'].includes(e.key);

        // 长按方向键加速
        if (isDirectionKey && !this.isBoosting && this.state === GAME_STATE.PLAYING) {
            this.startBoost();
        }

        // 方向键控制
        switch (e.key) {
            case 'ArrowUp':
            case 'w':
            case 'W':
                e.preventDefault();
                this.snake.setDirection(DIRECTION.UP);
                break;
            case 'ArrowDown':
            case 's':
            case 'S':
                e.preventDefault();
                this.snake.setDirection(DIRECTION.DOWN);
                break;
            case 'ArrowLeft':
            case 'a':
            case 'A':
                e.preventDefault();
                this.snake.setDirection(DIRECTION.LEFT);
                break;
            case 'ArrowRight':
            case 'd':
            case 'D':
                e.preventDefault();
                this.snake.setDirection(DIRECTION.RIGHT);
                break;
            case ' ':
                e.preventDefault();
                if (this.state === GAME_STATE.IDLE || this.state === GAME_STATE.GAME_OVER) {
                    this.start();
                } else {
                    this.togglePause();
                }
                break;
        }
    }

    handleKeyUp(e) {
        // 检测是否是方向键
        const isDirectionKey = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
            'w', 'W', 'a', 'A', 's', 'S', 'd', 'D'].includes(e.key);

        // 释放方向键停止加速
        if (isDirectionKey && this.isBoosting) {
            this.stopBoost();
        }
    }

    startBoost() {
        if (this.state !== GAME_STATE.PLAYING) return;
        this.isBoosting = true;
        this.canvas.classList.add('boosting');
        this.stopGameLoop();
        this.gameLoop = setInterval(() => this.update(), CONFIG.BOOST_SPEED);
        this.animate();
    }

    stopBoost() {
        this.isBoosting = false;
        this.canvas.classList.remove('boosting');
        if (this.state === GAME_STATE.PLAYING) {
            this.stopGameLoop();
            this.startGameLoop();
        }
    }

    start() {
        this.reset();
        this.state = GAME_STATE.PLAYING;
        this.overlay.classList.add('hidden');
        this.pauseBtn.disabled = false;
        this.food.spawn(this.snake);
        this.startGameLoop();
    }

    reset() {
        this.snake.reset();
        this.score = 0;
        this.speed = CONFIG.INITIAL_SPEED;
        this.scoreElement.textContent = '0';
        this.stopGameLoop();
    }

    restart() {
        this.start();
    }

    togglePause() {
        if (this.state === GAME_STATE.PLAYING) {
            this.pause();
        } else if (this.state === GAME_STATE.PAUSED) {
            this.resume();
        }
    }

    pause() {
        this.state = GAME_STATE.PAUSED;
        this.pauseText.textContent = '继续';
        this.stopGameLoop();

        this.overlayTitle.textContent = '游戏暂停';
        this.overlayMessage.textContent = '按空格键继续';
        this.startBtn.textContent = '继续游戏';
        this.overlay.classList.remove('hidden');
    }

    resume() {
        this.state = GAME_STATE.PLAYING;
        this.pauseText.textContent = '暂停';
        this.overlay.classList.add('hidden');
        this.startGameLoop();
    }

    gameOver() {
        this.state = GAME_STATE.GAME_OVER;
        this.stopGameLoop();
        this.pauseBtn.disabled = true;

        // 更新最高分
        if (this.score > this.highScore) {
            this.highScore = this.score;
            this.highScoreElement.textContent = this.highScore;
            this.saveHighScore();
        }

        this.overlay.classList.remove('hidden');
        this.overlay.classList.add('game-over');
        this.overlayTitle.textContent = '游戏结束';
        this.overlayMessage.textContent = `最终得分: ${this.score}`;
        this.startBtn.textContent = '重新开始';
    }

    startGameLoop() {
        this.stopGameLoop();
        this.gameLoop = setInterval(() => this.update(), this.speed);
        this.animate();
    }

    stopGameLoop() {
        if (this.gameLoop) {
            clearInterval(this.gameLoop);
            this.gameLoop = null;
        }
        if (this.animationFrame) {
            cancelAnimationFrame(this.animationFrame);
            this.animationFrame = null;
        }
    }

    animate() {
        if (this.state === GAME_STATE.PLAYING) {
            this.render();
            this.animationFrame = requestAnimationFrame(() => this.animate());
        }
    }

    update() {
        if (this.state !== GAME_STATE.PLAYING) return;

        this.snake.move();

        // 检查碰撞
        if (this.snake.checkWallCollision() || this.snake.checkSelfCollision()) {
            this.gameOver();
            return;
        }

        // 检查是否吃到食物
        if (this.food.isEaten(this.snake.head)) {
            this.snake.grow();
            this.score += CONFIG.SCORE_PER_FOOD;
            this.scoreElement.textContent = this.score;
            this.food.spawn(this.snake);

            // 加速
            if (this.speed > CONFIG.MIN_SPEED) {
                this.speed -= CONFIG.SPEED_INCREMENT;
                this.stopGameLoop();
                this.startGameLoop();
            }
        }
    }

    render() {
        const ctx = this.ctx;
        const cellSize = CONFIG.CELL_SIZE;

        // 清空画布
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // 绘制网格背景
        this.drawGrid();

        // 绘制食物
        this.drawFood();

        // 绘制蛇
        this.drawSnake();
    }

    drawGrid() {
        const ctx = this.ctx;
        const cellSize = CONFIG.CELL_SIZE;

        ctx.strokeStyle = 'rgba(0, 160, 220, 0.15)';
        ctx.lineWidth = 1;

        for (let i = 0; i <= CONFIG.GRID_SIZE; i++) {
            // 垂直线
            ctx.beginPath();
            ctx.moveTo(i * cellSize, 0);
            ctx.lineTo(i * cellSize, this.canvas.height);
            ctx.stroke();

            // 水平线
            ctx.beginPath();
            ctx.moveTo(0, i * cellSize);
            ctx.lineTo(this.canvas.width, i * cellSize);
            ctx.stroke();
        }
    }

    drawSnake() {
        const ctx = this.ctx;
        const cellSize = CONFIG.CELL_SIZE;
        const lastIndex = this.snake.body.length - 1;

        this.snake.body.forEach((segment, index) => {
            const x = segment.x * cellSize;
            const y = segment.y * cellSize;

            if (index === 0) {
                // 蛇头 - 哆啦A梦头像图片
                if (this.images.head.complete) {
                    ctx.save();

                    // 根据方向旋转图片
                    const centerX = x + cellSize / 2;
                    const centerY = y + cellSize / 2;
                    ctx.translate(centerX, centerY);

                    if (this.snake.direction === DIRECTION.UP) {
                        ctx.rotate(-Math.PI / 2);
                    } else if (this.snake.direction === DIRECTION.DOWN) {
                        ctx.rotate(Math.PI / 2);
                    } else if (this.snake.direction === DIRECTION.LEFT) {
                        ctx.rotate(Math.PI);
                    }
                    // RIGHT 是默认方向，不需要旋转

                    ctx.drawImage(this.images.head, -cellSize / 2, -cellSize / 2, cellSize, cellSize);
                    ctx.restore();
                }
            } else if (index === lastIndex) {
                // 蛇尾 - 四次元口袋图片
                if (this.images.pocket.complete) {
                    ctx.drawImage(this.images.pocket, x, y, cellSize, cellSize);
                }
            } else {
                // 蛇身 - 使用身体贴图
                if (this.images.body.complete) {
                    // 轻微旋转增加动态感
                    ctx.save();
                    const centerX = x + cellSize / 2;
                    const centerY = y + cellSize / 2;
                    ctx.translate(centerX, centerY);

                    // 根据位置微调旋转，让身体看起来有扭动感
                    const wobble = Math.sin(index * 0.5 + Date.now() / 200) * 0.1;
                    ctx.rotate(wobble);

                    ctx.drawImage(this.images.body, -cellSize / 2, -cellSize / 2, cellSize, cellSize);
                    ctx.restore();
                } else {
                    // 备用绘制逻辑
                    const centerX = x + cellSize / 2;
                    const centerY = y + cellSize / 2;
                    const radius = cellSize / 2 - 2;

                    ctx.fillStyle = '#00a0dc';
                    ctx.beginPath();
                    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        });

        ctx.shadowBlur = 0;
    }

    drawFood() {
        const ctx = this.ctx;
        const cellSize = CONFIG.CELL_SIZE;
        const x = this.food.position.x * cellSize;
        const y = this.food.position.y * cellSize;

        // 使用铜锣烧图片
        if (this.images.food.complete) {
            // 添加轻微的浮动动画效果
            const bounce = Math.sin(Date.now() / 200) * 2;
            ctx.drawImage(this.images.food, x - 2, y - 2 + bounce, cellSize + 4, cellSize + 4);
        } else {
            // 备用：手绘铜锣烧
            const centerX = x + cellSize / 2;
            const centerY = y + cellSize / 2;
            const radius = cellSize / 2 - 2;

            const gradient = ctx.createRadialGradient(centerX - 2, centerY - 2, 0, centerX, centerY, radius);
            gradient.addColorStop(0, '#f5d89a');
            gradient.addColorStop(0.5, '#d4a754');
            gradient.addColorStop(1, '#b8863f');

            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}

// ==========================================
// 初始化游戏
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    const game = new Game();
});
