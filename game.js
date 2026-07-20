const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const coinsEl = document.getElementById('coins');
const bestEl = document.getElementById('best');
const stageEl = document.getElementById('stage');
const hpEl = document.getElementById('hp');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlayTitle');
const overlayText = document.getElementById('overlayText');
const stageBanner = document.getElementById('stageBanner');
const primaryAction = document.getElementById('primaryAction');

const W = canvas.width;
const H = canvas.height;
const groundY = 596;
const maxHp = 3;
const gravity = 2250;
const jumpVelocity = 840;
const baseSpeed = 330;
const maxSpeed = 760;
const maxAirJumps = 1;

const stages = [
  {
    title: '第 1 关  绿野起步',
    desc: '节奏较慢，适合熟悉跳跃和落地。',
    skyTop: '#1e365f', skyMid: '#132038', skyBottom: '#0a111a',
    mountain: '#21344e', farMountain: '#16263b',
    groundTop: '#4a7c4c', ground: '#233324', groundDark: '#17211a',
    obstacle: '#d94b5a', obstacleDark: '#8b2740',
    coin: '#ffd84c', coinDark: '#d69d1b',
    cloud: 'rgba(220, 240, 255, 0.16)',
    speedBonus: 0, obstacleMin: 0.74, coinMin: 0.9, coinMax: 1.15,
  },
  {
    title: '第 2 关  工厂轨道',
    desc: '障碍更密，速度更快，开始考验反应。',
    skyTop: '#22335c', skyMid: '#111c2e', skyBottom: '#091016',
    mountain: '#314055', farMountain: '#1d2736',
    groundTop: '#6d6b47', ground: '#3d3a2a', groundDark: '#1b1a17',
    obstacle: '#ff7664', obstacleDark: '#a63d34',
    coin: '#ffe15f', coinDark: '#c79a2d',
    cloud: 'rgba(235, 232, 210, 0.12)',
    speedBonus: 55, obstacleMin: 0.55, coinMin: 0.8, coinMax: 1.05,
  },
  {
    title: '第 3 关  夜城高架',
    desc: '速度最高，障碍更像连续跳点。',
    skyTop: '#101d3e', skyMid: '#0b1223', skyBottom: '#06080f',
    mountain: '#1f2341', farMountain: '#13172b',
    groundTop: '#4d5f8d', ground: '#222b44', groundDark: '#131822',
    obstacle: '#ff5b91', obstacleDark: '#851d53',
    coin: '#ffe67e', coinDark: '#cc9f2d',
    cloud: 'rgba(167, 188, 255, 0.10)',
    speedBonus: 120, obstacleMin: 0.42, coinMin: 0.72, coinMax: 0.95,
  },
];

let running = false;
let gameOver = false;
let score = 0;
let coins = 0;
let stageIndex = 0;
let best = Number(localStorage.getItem('jump_game_best') || 0);
let speed = baseSpeed;
let lastTime = 0;
let spawnTimer = 0;
let coinTimer = 0;
let stepTimer = 0;
let cloudOffset = 0;
let bannerTimer = 0;
let levelTransitionTimer = 0;
let jumpLock = false;
let audioReady = false;
let audioCtx = null;
let soundEnabled = true;
let cameraShake = 0;

const player = {
  x: 178,
  y: groundY - 58,
  w: 46,
  h: 58,
  vy: 0,
  onGround: true,
  runPhase: 0,
  anim: 0,
  squash: 0,
  invincible: 0,
  hp: maxHp,
  airJumps: maxAirJumps,
};

let obstacles = [];
let coinsOnScreen = [];
let particles = [];

function currentStage() {
  if (score >= 700) return stages[2];
  if (score >= 300) return stages[1];
  return stages[0];
}

function setStage(index, announce) {
  stageIndex = index;
  const stage = stages[stageIndex];
  stageEl.textContent = String(stageIndex + 1);
  if (announce) {
    stageBanner.textContent = `${stage.title}  ·  ${stage.desc}`;
    stageBanner.classList.remove('hidden');
    bannerTimer = 1.8;
    playSound('stage');
  }
}

function syncOverlay(mode) {
  if (mode === 'start') {
    overlayTitle.textContent = '横版跳跃闯关';
    overlayText.textContent = '三阶段版本已就绪：前期练习节奏，中期障碍变密，后期速度更快。支持二段跳、掉血和短暂无敌。';
    primaryAction.textContent = '开始游戏';
  } else if (mode === 'gameover') {
    overlayTitle.textContent = '游戏结束';
    overlayText.textContent = '按 R 重新开始。你可以继续让我加滑铲、更多敌人或真正的关卡地图。';
    primaryAction.textContent = '重新开始';
  }
}

function resetGame() {
  running = false;
  gameOver = false;
  score = 0;
  coins = 0;
  speed = baseSpeed;
  spawnTimer = 0;
  coinTimer = 0;
  stepTimer = 0;
  cloudOffset = 0;
  bannerTimer = 0;
  levelTransitionTimer = 0;
  jumpLock = false;
  cameraShake = 0;
  obstacles = [];
  coinsOnScreen = [];
  particles = [];
  player.y = groundY - player.h;
  player.vy = 0;
  player.onGround = true;
  player.runPhase = 0;
  player.anim = 0;
  player.squash = 0;
  player.invincible = 0;
  player.hp = maxHp;
  player.airJumps = maxAirJumps;
  setStage(0, false);
  overlay.classList.remove('hidden');
  syncOverlay('start');
  syncHud();
  draw();
}

function startGame() {
  if (gameOver) return;
  running = true;
  overlay.classList.add('hidden');
}

function endGame() {
  gameOver = true;
  running = false;
  if (score > best) {
    best = Math.floor(score);
    localStorage.setItem('jump_game_best', String(best));
  }
  overlay.classList.remove('hidden');
  syncOverlay('gameover');
  syncHud();
  playSound('hit');
}

function syncHud() {
  scoreEl.textContent = Math.floor(score);
  coinsEl.textContent = coins;
  bestEl.textContent = best;
  stageEl.textContent = String(stageIndex + 1);
  hpEl.textContent = '♥'.repeat(player.hp) + '♡'.repeat(maxHp - player.hp);
}

function unlockJump() {
  jumpLock = false;
}

function jump() {
  if (!running && !gameOver) startGame();
  if (gameOver) return;
  if (player.onGround && !jumpLock) {
    jumpLock = true;
    player.vy = -jumpVelocity;
    player.onGround = false;
    player.airJumps = maxAirJumps;
    player.squash = 0;
    spawnDust(player.x + player.w * 0.5, player.y + player.h, 10);
    playSound('jump');
    return;
  }
  if (!player.onGround && player.airJumps > 0 && !jumpLock) {
    jumpLock = true;
    player.airJumps -= 1;
    player.vy = -jumpVelocity * 0.92;
    player.squash = 0;
    spawnDust(player.x + player.w * 0.5, player.y + player.h * 0.72, 7);
    playSound('jump');
  }
}

function ensureAudio() {
  if (audioReady) return;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) {
    soundEnabled = false;
    return;
  }
  audioCtx = new Ctor();
  audioReady = true;
}

function tone(type, freq, freq2, duration, volume) {
  if (!soundEnabled) return;
  ensureAudio();
  if (!audioCtx) return;
  if (audioCtx.state === 'suspended') audioCtx.resume();

  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = type === 'coin' ? 1800 : 1100;
  osc.type = type === 'jump' ? 'square' : type === 'coin' ? 'triangle' : type === 'stage' ? 'sine' : 'sawtooth';
  osc.frequency.setValueAtTime(freq, now);
  if (freq2 !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(freq2, now + duration * 0.85);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(filter);
  filter.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.03);
}

function playSound(kind) {
  if (!soundEnabled) return;
  if (kind === 'jump') tone('jump', 440, 260, 0.12, 0.08);
  if (kind === 'coin') {
    tone('coin', 880, 1320, 0.08, 0.06);
    setTimeout(() => tone('coin', 1320, 1760, 0.08, 0.04), 25);
  }
  if (kind === 'hit') tone('hit', 180, 70, 0.22, 0.12);
  if (kind === 'stage') {
    tone('stage', 520, 760, 0.07, 0.05);
    setTimeout(() => tone('stage', 660, 990, 0.07, 0.05), 65);
    setTimeout(() => tone('stage', 880, 1320, 0.08, 0.05), 130);
  }
  if (kind === 'hurt') tone('hit', 320, 120, 0.12, 0.06);
  if (kind === 'step') tone('jump', 170, 130, 0.045, 0.025);
}

function spawnDust(x, y, count) {
  for (let i = 0; i < count; i++) {
    particles.push({
      x,
      y,
      vx: (Math.random() * 2 - 1) * 130,
      vy: -Math.random() * 190 - 30,
      life: 0.34 + Math.random() * 0.22,
      size: 2 + Math.random() * 4,
      color: Math.random() > 0.5 ? '#f6d9a0' : '#ffffff',
    });
  }
}

function spawnObstacle() {
  const stage = currentStage();
  const variants = [
    { w: 36, h: 58 },
    { w: 50, h: 86 },
    { w: 68, h: 52 },
    { w: 44, h: 114 },
  ];
  const pick = variants[(Math.random() * variants.length) | 0];
  obstacles.push({
    x: W + 48,
    y: groundY - pick.h,
    w: pick.w,
    h: pick.h,
    passed: false,
    dead: false,
    tint: stage.obstacle,
    tintDark: stage.obstacleDark,
  });
}

function spawnCoin() {
  const lane = [groundY - 120, groundY - 180, groundY - 240, groundY - 88];
  const y = lane[(Math.random() * lane.length) | 0];
  coinsOnScreen.push({
    x: W + 50,
    y,
    r: 15,
    collected: false,
    bob: Math.random() * Math.PI * 2,
  });
}

function rectHit(a, b) {
  return a.x < b.x + b.w &&
         a.x + a.w > b.x &&
         a.y < b.y + b.h &&
         a.y + a.h > b.y;
}

function circleRectHit(circle, rect) {
  const cx = Math.max(rect.x, Math.min(circle.x, rect.x + rect.w));
  const cy = Math.max(rect.y, Math.min(circle.y, rect.y + rect.h));
  const dx = circle.x - cx;
  const dy = circle.y - cy;
  return dx * dx + dy * dy <= circle.r * circle.r;
}

function levelForScore(value) {
  if (value >= 700) return 2;
  if (value >= 300) return 1;
  return 0;
}

function updateStage() {
  const next = levelForScore(score);
  if (next !== stageIndex) {
    setStage(next, true);
    levelTransitionTimer = 1.6;
  }
}

function update(dt) {
  cloudOffset += dt * 10;

  if (!running) {
    draw();
    return;
  }

  if (bannerTimer > 0) {
    bannerTimer -= dt;
    if (bannerTimer <= 0) stageBanner.classList.add('hidden');
  }

  if (levelTransitionTimer > 0) levelTransitionTimer -= dt;
  if (cameraShake > 0) cameraShake = Math.max(0, cameraShake - dt * 2.8);

  const stage = currentStage();
  speed = Math.min(maxSpeed, baseSpeed + stage.speedBonus + score * 0.22 + coins * 1.2);
  score += dt * 18 + speed * dt * 0.03;
  updateStage();

  player.invincible = Math.max(0, player.invincible - dt);
  player.anim += dt * 12;
  player.runPhase += dt * (player.onGround ? Math.max(6, speed / 42) : 1.6);
  player.squash = Math.max(0, player.squash - dt * 3.0);

  player.vy += gravity * dt;
  player.y += player.vy * dt;
  if (player.y >= groundY - player.h) {
    const wasFalling = player.vy > 160;
    player.y = groundY - player.h;
    player.vy = 0;
    player.onGround = true;
    player.airJumps = maxAirJumps;
    if (wasFalling) {
      player.squash = 0.18;
      spawnDust(player.x + player.w * 0.5, groundY, 9);
      playSound('step');
    }
  } else {
    player.onGround = false;
  }

  spawnTimer += dt;
  coinTimer += dt;
  stepTimer += dt;

  const obstacleInterval = Math.max(stage.obstacleMin, 1.18 - (score / 1200) - stageIndex * 0.14);
  const coinInterval = Math.max(stage.coinMin, stage.coinMax - stageIndex * 0.06);

  if (spawnTimer >= obstacleInterval) {
    spawnTimer = 0;
    spawnObstacle();
    if (Math.random() < 0.18 + stageIndex * 0.06) {
      spawnObstacle();
      obstacles[obstacles.length - 1].x += 120 + Math.random() * 80;
    }
  }

  if (coinTimer >= coinInterval) {
    coinTimer = 0;
    spawnCoin();
  }

  for (const obstacle of obstacles) {
    obstacle.x -= speed * dt;
    if (!obstacle.passed && obstacle.x + obstacle.w < player.x) {
      obstacle.passed = true;
      score += 20;
    }
    if (!obstacle.dead && rectHit(player, obstacle)) {
      if (player.invincible <= 0) {
        obstacle.dead = true;
        player.hp -= 1;
        player.invincible = 1.25;
        player.squash = 0.1;
        player.vy = Math.min(player.vy, -220);
        cameraShake = 0.28;
        spawnDust(player.x + player.w * 0.35, player.y + player.h, 12);
        playSound('hurt');
        syncHud();
        if (player.hp <= 0) {
          endGame();
          break;
        }
      }
    }
  }

  for (const coin of coinsOnScreen) {
    coin.x -= speed * dt;
    coin.bob += dt * 8;
    if (!coin.collected && circleRectHit(coin, player)) {
      coin.collected = true;
      coins += 1;
      score += 45;
      spawnDust(coin.x, coin.y, 6);
      playSound('coin');
    }
  }

  particles = particles.filter((p) => p.life > 0);
  for (const p of particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += gravity * 0.5 * dt;
  }

  obstacles = obstacles.filter((o) => o.x + o.w > -120);
  coinsOnScreen = coinsOnScreen.filter((c) => c.x + c.r > -60);

  if (score > best) {
    best = Math.floor(score);
    localStorage.setItem('jump_game_best', String(best));
  }

  if (player.onGround && running && stepTimer >= Math.max(0.16, 0.32 - stageIndex * 0.04)) {
    stepTimer = 0;
    playSound('step');
  }

  syncHud();
  draw();
}

function drawBackground(stage) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, stage.skyTop);
  sky.addColorStop(0.52, stage.skyMid);
  sky.addColorStop(1, stage.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  const starCount = stageIndex === 2 ? 68 : 38;
  for (let i = 0; i < starCount; i++) {
    const x = (i * 97 + 57) % W;
    const y = (i * 59 + 23) % 250;
    ctx.fillRect(x, y, 2, 2);
  }

  if (stageIndex >= 1) {
    ctx.fillStyle = stageIndex === 2 ? 'rgba(255, 230, 150, 0.3)' : 'rgba(255, 255, 255, 0.18)';
    ctx.fillRect(1010, 70, 38, 4);
    ctx.fillRect(1006, 74, 46, 4);
    ctx.fillRect(1002, 78, 54, 4);
  }

  const parallaxA = stageIndex === 2 ? 10 : 16;
  const parallaxB = stageIndex === 2 ? 16 : 26;
  ctx.fillStyle = stage.farMountain;
  for (let i = 0; i < 8; i++) {
    const baseX = ((i * 220) - (cloudOffset * parallaxB)) % (W + 300) - 150;
    mountainShape(baseX, 320 + (i % 2) * 10, 260, 150);
  }
  ctx.fillStyle = stage.mountain;
  for (let i = 0; i < 9; i++) {
    const baseX = ((i * 200) - (cloudOffset * parallaxA)) % (W + 280) - 160;
    mountainShape(baseX, 360 + (i % 3) * 6, 220, 140);
  }

  ctx.fillStyle = stage.cloud;
  for (let i = 0; i < 6; i++) {
    const x = ((i * 280) - cloudOffset * 28) % (W + 300) - 120;
    const y = 60 + (i % 3) * 34;
    ctx.fillRect(x, y, 54, 8);
    ctx.fillRect(x + 18, y - 6, 38, 8);
    ctx.fillRect(x + 34, y + 6, 32, 8);
  }
}

function mountainShape(x, y, w, h) {
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x + w * 0.5, y);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(x + w * 0.36, y + h * 0.56, w * 0.18, h * 0.12);
}

function drawGround(stage) {
  ctx.fillStyle = stage.groundDark;
  ctx.fillRect(0, groundY, W, H - groundY);

  const g = ctx.createLinearGradient(0, groundY, 0, H);
  g.addColorStop(0, stage.groundTop);
  g.addColorStop(1, stage.ground);
  ctx.fillStyle = g;
  ctx.fillRect(0, groundY, W, 14);
  ctx.fillRect(0, groundY + 14, W, H - groundY - 14);

  const tile = 32;
  for (let y = groundY + 14; y < H; y += tile) {
    for (let x = 0; x < W; x += tile) {
      const shade = ((x / tile) + (y / tile)) % 2 === 0;
      ctx.fillStyle = shade ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(x, y, tile, tile);
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.fillRect(x + 5, y + 6, 4, 4);
    }
  }
}

function drawPlayer(stage) {
  const x = Math.round(player.x);
  const y = Math.round(player.y);
  const run = Math.sin(player.runPhase);
  const run2 = Math.sin(player.runPhase + Math.PI);
  const bob = player.onGround ? Math.sin(player.runPhase * 2) * 1.5 : 0;
  const flash = player.invincible > 0 && Math.floor(player.invincible * 12) % 2 === 0;
  const alpha = flash ? 0.45 : 1;
  const lean = player.onGround ? run * 1.8 : -7;
  const squash = player.onGround ? player.squash : 0;

  ctx.save();
  if (cameraShake > 0) {
    ctx.translate((Math.random() - 0.5) * 8 * cameraShake * 10, (Math.random() - 0.5) * 6 * cameraShake * 10);
  }
  ctx.globalAlpha = alpha;
  ctx.translate(x, y + bob);
  ctx.translate(22, 29);
  ctx.rotate((lean * Math.PI) / 180);
  ctx.translate(-22, -29);
  ctx.scale(1 - squash * 0.25, 1 + squash * 0.8);

  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(6, 56, 34, 5);

  ctx.fillStyle = '#1b2741';
  ctx.fillRect(11, 38, 8, 12 + (player.onGround ? run * 2 : 0));
  ctx.fillRect(26, 38, 8, 12 + (player.onGround ? run2 * 2 : 0));
  ctx.fillStyle = '#2d4161';
  ctx.fillRect(10, 50, 10, 5);
  ctx.fillRect(25, 50, 10, 5);

  ctx.fillStyle = stageIndex === 2 ? '#ffd5b1' : '#ffe08a';
  ctx.fillRect(9, 16, 28, 24);
  ctx.fillStyle = '#f7b733';
  ctx.fillRect(11, 18, 24, 20);
  ctx.fillStyle = '#20344b';
  ctx.fillRect(12, 20, 22, 16);
  ctx.fillStyle = '#ffcf60';
  ctx.fillRect(13, 21, 20, 6);

  ctx.fillStyle = '#ffd97d';
  ctx.fillRect(11, 2, 24, 16);
  ctx.fillStyle = '#fff1c2';
  ctx.fillRect(13, 4, 20, 12);
  ctx.fillStyle = '#13203a';
  ctx.fillRect(21, 7, 3, 3);
  ctx.fillRect(27, 7, 3, 3);
  ctx.fillRect(23, 13, 4, 2);

  ctx.fillStyle = '#ffcf60';
  ctx.fillRect(2, 20, 9, 6);
  ctx.fillRect(36, 20, 8, 6);
  ctx.fillStyle = '#20344b';
  ctx.fillRect(0, 24, 8, 4 + (player.onGround ? run * 2 : 0));
  ctx.fillRect(37, 24, 7, 4 + (player.onGround ? run2 * 2 : 0));

  ctx.fillStyle = stage.obstacleDark;
  ctx.fillRect(12, 30, 22, 4);

  ctx.restore();
}

function drawObstacles(stage) {
  for (const obstacle of obstacles) {
    const top = stage.obstacle;
    const dark = stage.obstacleDark;
    ctx.fillStyle = dark;
    ctx.fillRect(Math.round(obstacle.x), Math.round(obstacle.y), obstacle.w, obstacle.h);
    ctx.fillStyle = top;
    ctx.fillRect(Math.round(obstacle.x + 4), Math.round(obstacle.y + 4), obstacle.w - 8, obstacle.h - 8);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.round(obstacle.x + 6), Math.round(obstacle.y + 8), Math.max(8, obstacle.w - 12), 5);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(Math.round(obstacle.x + 8), Math.round(obstacle.y + obstacle.h - 14), Math.max(8, obstacle.w - 16), 8);
  }
}

function drawCoins(stage) {
  for (const coin of coinsOnScreen) {
    if (coin.collected) continue;
    const bobY = Math.sin(coin.bob) * 5;
    ctx.fillStyle = stage.coinDark;
    ctx.fillRect(Math.round(coin.x - 14), Math.round(coin.y - 14 + bobY), 28, 28);
    ctx.fillStyle = stage.coin;
    ctx.fillRect(Math.round(coin.x - 11), Math.round(coin.y - 11 + bobY), 22, 22);
    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    ctx.fillRect(Math.round(coin.x - 7), Math.round(coin.y - 7 + bobY), 6, 6);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(Math.round(coin.x - 4), Math.round(coin.y - 4 + bobY), 14, 14);
  }
}

function drawParticles() {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / 0.6);
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawStageLabel() {
  if (levelTransitionTimer > 0) {
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.fillRect(0, 0, W, H);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  ctx.fillRect(0, 0, W, 4);
  ctx.fillStyle = stageIndex === 2 ? 'rgba(255,230,126,0.14)' : 'rgba(122,215,255,0.12)';
  ctx.fillRect(0, groundY - 2, W, 2);
}

function draw() {
  const stage = currentStage();
  ctx.imageSmoothingEnabled = false;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  drawBackground(stage);
  drawGround(stage);
  drawCoins(stage);
  drawObstacles(stage);
  drawParticles();
  drawPlayer(stage);
  drawStageLabel();
}

function loop(t) {
  if (!lastTime) lastTime = t;
  const dt = Math.min(0.033, (t - lastTime) / 1000);
  lastTime = t;
  update(dt);
  requestAnimationFrame(loop);
}

primaryAction.addEventListener('click', () => {
  ensureAudio();
  if (gameOver) {
    resetGame();
  } else {
    startGame();
  }
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    ensureAudio();
    jump();
  }
  if (e.key === 'r' || e.key === 'R') {
    resetGame();
  }
  if (e.key === 'm' || e.key === 'M') {
    soundEnabled = !soundEnabled;
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') unlockJump();
});

window.addEventListener('pointerdown', () => {
  ensureAudio();
  jump();
});

window.addEventListener('resize', draw);

resetGame();
requestAnimationFrame(loop);
