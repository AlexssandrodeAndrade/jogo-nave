(() => {
  /** ====== Setup ====== */
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");

  const scoreEl = document.getElementById("score");
  const livesEl = document.getElementById("lives");

  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlayText = document.getElementById("overlayText");
  const btnRestart = document.getElementById("btnRestart");

  const W = canvas.width;
  const H = canvas.height;

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const rand = (min, max) => Math.random() * (max - min) + min;

  function aabb(a, b) {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  }

  /** ====== Input ====== */
  const keys = new Set();
  window.addEventListener("keydown", (e) => {
    // Evita scroll com setas/space
    if (["ArrowLeft", "ArrowRight", " ", "Space"].includes(e.key)) e.preventDefault();

    keys.add(e.key);

    if (e.key === "Enter" && state.mode !== "playing") restart();
    if ((e.key === "p" || e.key === "P") && state.mode !== "gameover") togglePause();
  });

  window.addEventListener("keyup", (e) => keys.delete(e.key));

  btnRestart.addEventListener("click", restart);

  /** ====== Game State ====== */
  const state = {
    mode: "playing", // playing | paused | gameover
    score: 0,
    lives: 3,
    lastTime: 0,
    shootCooldown: 0,
    enemySpawnTimer: 0,
    enemySpawnInterval: 0.9, // segundos (vai diminuir com a dificuldade)
    difficultyTimer: 0
  };

  const player = {
    x: W / 2 - 18,
    y: H - 70,
    w: 36,
    h: 28,
    speed: 280 // px/s
  };

  const bullets = [];
  const enemies = [];

  /** ====== Game Functions ====== */
  function showOverlay(title, text) {
    overlayTitle.textContent = title;
    overlayText.innerHTML = text;
    overlay.hidden = false;
  }

  function hideOverlay() {
    overlay.hidden = true;
  }

  function togglePause() {
    if (state.mode === "playing") {
      state.mode = "paused";
      showOverlay("Pausado", 'Pressione <strong>P</strong> para continuar.');
    } else if (state.mode === "paused") {
      state.mode = "playing";
      hideOverlay();
      // reseta o delta para nao "pular" quando volta
      state.lastTime = performance.now();
      requestAnimationFrame(loop);
    }
  }

  function gameOver() {
    state.mode = "gameover";
    showOverlay(
      "Game Over",
      `Sua pontuacao: <strong>${state.score}</strong><br/>Pressione <strong>Enter</strong> para reiniciar.`
    );
  }

  function restart() {
    state.mode = "playing";
    state.score = 0;
    state.lives = 3;
    state.lastTime = performance.now();
    state.shootCooldown = 0;
    state.enemySpawnTimer = 0;
    state.enemySpawnInterval = 0.9;
    state.difficultyTimer = 0;

    player.x = W / 2 - player.w / 2;

    bullets.length = 0;
    enemies.length = 0;

    scoreEl.textContent = String(state.score);
    livesEl.textContent = String(state.lives);

    hideOverlay();
    requestAnimationFrame(loop);
  }

  function shoot() {
    bullets.push({
      x: player.x + player.w / 2 - 3,
      y: player.y - 10,
      w: 6,
      h: 12,
      vy: -520 // px/s
    });
  }

  function spawnEnemy() {
    const w = rand(26, 44);
    const h = rand(18, 32);
    enemies.push({
      x: rand(10, W - 10 - w),
      y: -h - 5,
      w,
      h,
      vy: rand(80, 140) + state.score * 0.02 // sobe um pouco com score
    });
  }

  /** ====== Update & Render ====== */
  function update(dt) {
    // Input movimento
    const left = keys.has("ArrowLeft") || keys.has("a") || keys.has("A");
    const right = keys.has("ArrowRight") || keys.has("d") || keys.has("D");

    if (left) player.x -= player.speed * dt;
    if (right) player.x += player.speed * dt;
    player.x = clamp(player.x, 8, W - player.w - 8);

    // Tiro (Space)
    state.shootCooldown -= dt;
    const fire = keys.has(" ") || keys.has("Spacebar") || keys.has("Space");
    if (fire && state.shootCooldown <= 0) {
      shoot();
      state.shootCooldown = 0.18; // cadencia
    }

    // Spawn inimigos
    state.enemySpawnTimer += dt;
    if (state.enemySpawnTimer >= state.enemySpawnInterval) {
      state.enemySpawnTimer = 0;
      spawnEnemy();
    }

    // Dificuldade progressiva
    state.difficultyTimer += dt;
    if (state.difficultyTimer >= 6) {
      state.difficultyTimer = 0;
      state.enemySpawnInterval = Math.max(0.35, state.enemySpawnInterval - 0.06);
    }

    // Atualiza tiros
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.y += b.vy * dt;
      if (b.y + b.h < 0) bullets.splice(i, 1);
    }

    // Atualiza inimigos + colisoes
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      e.y += e.vy * dt;

      // Inimigo passou do fundo: perde vida
      if (e.y > H + 10) {
        enemies.splice(i, 1);
        state.lives -= 1;
        livesEl.textContent = String(state.lives);
        if (state.lives <= 0) {
          gameOver();
          return;
        }
        continue;
      }

      // Colisao inimigo com player
      if (aabb(e, player)) {
        enemies.splice(i, 1);
        state.lives -= 1;
        livesEl.textContent = String(state.lives);
        if (state.lives <= 0) {
          gameOver();
          return;
        }
        continue;
      }

      // Colisao inimigo com tiros
      for (let j = bullets.length - 1; j >= 0; j--) {
        const b = bullets[j];
        if (aabb(e, b)) {
          enemies.splice(i, 1);
          bullets.splice(j, 1);

          state.score += 10;
          scoreEl.textContent = String(state.score);
          break;
        }
      }
    }
  }

  function render() {
    // Fundo
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#05080f";
    ctx.fillRect(0, 0, W, H);
    drawStarfield();

    // Nave
    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.90)";
    ctx.fillRect(player.x, player.y, player.w, player.h);
    // bico simples
    ctx.fillRect(player.x + player.w / 2 - 6, player.y - 8, 12, 8);
    ctx.restore();

    // Tiros
    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    for (const b of bullets) ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.restore();

    // Inimigos
    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.60)";
    for (const e of enemies) ctx.fillRect(e.x, e.y, e.w, e.h);
    ctx.restore();

    // Linha de chao discreta
    ctx.save();
    ctx.globalAlpha = 0.20;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, H - 1, W, 1);
    ctx.restore();
  }

  // Starfield simples (procedural por frame, barato e ok para starter)
  function drawStarfield() {
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = "#fff";
    // algumas estrelas pseudo-aleatorias dependentes do score (anima leve)
    const t = state.score * 0.002 + performance.now() * 0.0002;
    for (let i = 0; i < 80; i++) {
      const x = (Math.sin(i * 999 + t) * 0.5 + 0.5) * W;
      const y = (Math.cos(i * 555 + t * 1.3) * 0.5 + 0.5) * H;
      ctx.fillRect(x, y, 1, 1);
    }
    ctx.restore();
  }

  /** ====== Main Loop ====== */
  function loop(ts) {
    if (state.mode !== "playing") return;

    const dt = Math.min(0.033, (ts - state.lastTime) / 1000); // limita delta
    state.lastTime = ts;

    update(dt);
    render();

    if (state.mode === "playing") requestAnimationFrame(loop);
  }

  /** ====== Start ====== */
  restart();
})();
