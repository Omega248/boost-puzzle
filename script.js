const rootStyles = getComputedStyle(document.documentElement);
const LIGHT    = rootStyles.getPropertyValue('--light-green').trim();
const CONNECT  = rootStyles.getPropertyValue('--connect-green').trim();
const H_FILL   = 'rgba(20,30,21,0.50)';
const H_BORDER = '#1A946B';

// Particle system for visual effects
const particles = [];

const HEAD_FONT  = 32;   
const SEQ_FONT   = 64;
const TIMER_FONT = 18;
const V_GAP      = 20;

// Animation timing constants
const CONNECTING_ANIM_SPEED = 300;
const PULSE_SPEED = 200;
const BLINK_SPEED = 400;

const HEAD_C  = HEAD_FONT/2 + V_GAP;
const SEQ_C   = HEAD_C + HEAD_FONT/2 + V_GAP + SEQ_FONT/2;
const TIMER_C = SEQ_C + SEQ_FONT/2 + V_GAP + TIMER_FONT/2;
const BOX_Y   = TIMER_C + TIMER_FONT/2 + V_GAP;

const WIDTH  = 800, HEIGHT = 700;
const ROWS   = 8, COLS   = 10;
const CW     = 57.5, CH     = 50;
const SHIFT_INTERVAL = 1750;
let GAME_TIME     = 15000;
let TARGET_SCORE  = 10;
const CONNECT_TIME = 2000;
const OFFSET_X     = (WIDTH - COLS * CW) / 2;

const DIFFICULTIES = [
  { label: 'B', time: 12000, score: 10 },
  { label: 'A', time: 9000,  score: 12 },
  { label: 'A+', time: 8000, score: 12 },
  { label: 'S', time: 8000,  score: 15 }
];

let grid, target, curR, curC;
let lastShift, startTime;
let score = 0, fails = 0;
let state = 'menu', stateStart = 0, menuIndex = 0;

function randPair() {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  return A[Math.floor(Math.random()*26)] + A[Math.floor(Math.random()*26)];
}
const ORDER = [];
for (let r = ROWS-1; r >= 0; r--) {
  for (let c = COLS-1; c >= 0; c--) {
    ORDER.push([r,c]);
  }
}
function shiftPuzzle(g) {
  const flat = ORDER.map(([r,c])=>g[r][c]);
  flat.unshift(flat.pop());
  ORDER.forEach(([r,c],i)=>g[r][c]=flat[i]);
}
function nextCell(r,c){ 
  c++; 
  if (c>=COLS) { c=0; r++; }
  if (r>=ROWS) r=0; 
  return [r,c]; 
}

function newRound() {
  grid = Array.from({length:ROWS}, ()=>Array.from({length:COLS}, randPair));
  target = [randPair(),randPair(),randPair(),randPair()];
  const start = Math.floor(Math.random()*ORDER.length);
  for (let i=0; i<4; i++) {
    const [r,c] = ORDER[(start+i)%ORDER.length];
    grid[r][c] = target[i];
  }
  curR = Math.floor(ROWS/2);
  curC = Math.max(0, Math.floor(COLS/2)-2);
  lastShift  = performance.now();
  startTime  = performance.now();
  state       = 'connecting';
  stateStart  = performance.now();
}

function initGame() {
  score = 0;
  fails = 0;
  GAME_TIME    = DIFFICULTIES[menuIndex].time;
  TARGET_SCORE = DIFFICULTIES[menuIndex].score;
  newRound();
}

const canvas = document.getElementById('game');
const ctx    = canvas.getContext('2d');
ctx.textBaseline = 'middle';

// Particle class for visual effects
class Particle {
  constructor(x, y, color, speedX, speedY) {
    this.x = x;
    this.y = y;
    this.color = color;
    this.speedX = speedX || (Math.random() - 0.5) * 4;
    this.speedY = speedY || (Math.random() - 0.5) * 4;
    this.life = 1.0;
    this.decay = 0.02;
    this.size = Math.random() * 3 + 2;
  }
  
  update() {
    this.x += this.speedX;
    this.y += this.speedY;
    this.life -= this.decay;
    this.speedY += 0.1; // Gravity
  }
  
  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = this.life;
    ctx.fillStyle = this.color;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  
  isDead() {
    return this.life <= 0;
  }
}

function createParticles(x, y, count, color) {
  for (let i = 0; i < count; i++) {
    particles.push(new Particle(x, y, color));
  }
}

function updateParticles() {
  for (let i = particles.length - 1; i >= 0; i--) {
    particles[i].update();
    if (particles[i].isDead()) {
      particles.splice(i, 1);
    }
  }
}

function drawParticles() {
  particles.forEach(p => p.draw(ctx));
}

function drawText(txt, size, y, color, glow = false) {
  ctx.fillStyle = color;
  ctx.font = `bold ${size}px Consolas`;
  ctx.textAlign = 'center';
  
  if (glow) {
    ctx.shadowColor = color;
    ctx.shadowBlur = 20;
    ctx.fillText(txt, WIDTH/2, y);
    ctx.shadowBlur = 0;
  } else {
    ctx.fillText(txt, WIDTH/2, y);
  }
}

function update(){
  const now = performance.now();

  if (state==='connecting') {
    if (now - stateStart >= CONNECT_TIME) {
      state     = 'playing';
      startTime = now;
      // Create particles when connection is established
      createParticles(WIDTH/2, SEQ_C, 30, LIGHT);
    }
  }
  else if (state==='playing') {
    if (now - lastShift >= SHIFT_INTERVAL) {
      shiftPuzzle(grid);
      lastShift = now;
    }
    if (now - startTime >= GAME_TIME) {
      fails++;
      score = Math.max(0, score - 2);
      state = fails >= 5 ? 'totalfail' : 'timeout';
      stateStart = now;
    }
  }
  
  updateParticles();
}

function draw(){
  ctx.clearRect(0,0,WIDTH,HEIGHT);

  if (state==='menu') {
    drawText("The Boosting Palace", HEAD_FONT, HEAD_C, LIGHT, true);
    drawText('Select Difficulty',
             SEQ_FONT/2,
             HEAD_C + HEAD_FONT/2 + V_GAP + SEQ_FONT/4,
             LIGHT);
    
    const w=120, h=160, g=30,
          total=DIFFICULTIES.length*w+(DIFFICULTIES.length-1)*g,
          startX=(WIDTH-total)/2;
    
    DIFFICULTIES.forEach((opt,i)=>{
      const x=startX+i*(w+g), y=BOX_Y;
      const isSelected = i === menuIndex;
      
      // Add gradient and glow for selected difficulty
      if (isSelected) {
        ctx.save();
        ctx.shadowColor = LIGHT;
        ctx.shadowBlur = 20;
        
        const gradient = ctx.createLinearGradient(x, y, x, y+h);
        gradient.addColorStop(0, LIGHT);
        gradient.addColorStop(1, CONNECT);
        ctx.fillStyle = gradient;
        ctx.fillRect(x, y, w, h);
        
        ctx.shadowBlur = 0;
        ctx.restore();
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(x, y, w, h);
      }
      
      // Enhanced border
      ctx.strokeStyle = isSelected ? LIGHT : 'rgba(37,239,154,0.5)';
      ctx.lineWidth = isSelected ? 4 : 2;
      ctx.strokeRect(x, y, w, h);
      
      // Draw label with shadow
      ctx.fillStyle = isSelected ? 'rgba(0,0,0,0.9)' : LIGHT;
      ctx.font = 'bold 48px Consolas';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      
      if (isSelected) {
        ctx.shadowColor = LIGHT;
        ctx.shadowBlur = 10;
      }
      
      ctx.fillText(opt.label, x+w/2, y+h/2);
      ctx.shadowBlur = 0;
      
      // Add time and score info
      ctx.font = '14px Consolas';
      ctx.fillStyle = isSelected ? 'rgba(0,0,0,0.7)' : 'rgba(37,239,154,0.6)';
      ctx.fillText(`${opt.time/1000}s`, x+w/2, y+h-25);
      ctx.fillText(`Score: ${opt.score}`, x+w/2, y+h-10);
    });
    
    drawParticles();
    return;
  }

  if (state==='connecting' || state==='playing') {
    drawText('CONNECTING TO THE HOST', HEAD_FONT, HEAD_C, LIGHT, true);
  }

  if (state==='connecting') {
    // Animated connecting text
    const dots = '.'.repeat(Math.floor((performance.now() / CONNECTING_ANIM_SPEED) % 4));
    drawText('CONNECTING' + dots, HEAD_FONT, HEAD_C + HEAD_FONT + V_GAP, LIGHT, true);
    
    // Draw particles during connection
    drawParticles();
    return;
  }

  if (state!=='playing') {
    const ok=['connected','boostsuccess'];
    const col = ok.includes(state)? LIGHT : '#ff3366';
    const msgs={
      connected:   'CONNECTED!',
      boostsuccess:'SEQUENCE COMPLETED!',
      wrong:       'WRONG SEQUENCE!',
      timeout:     "TIME'S UP!",
      totalfail:   'BETTER LUCK NEXT TIME'
    };
    
    // Pulsing effect on message
    const pulse = 0.9 + Math.sin(performance.now() / PULSE_SPEED) * 0.1;
    ctx.save();
    ctx.translate(WIDTH/2, HEIGHT/2);
    ctx.scale(pulse, pulse);
    ctx.translate(-WIDTH/2, -HEIGHT/2);
    drawText(msgs[state], SEQ_FONT, HEIGHT/2, col, true);
    ctx.restore();
    
    // Animated "Press Any Key" prompt
    const alpha = 0.5 + Math.sin(performance.now() / BLINK_SPEED) * 0.5;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `bold ${TIMER_FONT}px Consolas`;
    ctx.textAlign = 'center';
    ctx.fillStyle = col;
    ctx.fillText('Press Any Key', WIDTH/2, HEIGHT/2 + SEQ_FONT/2 + V_GAP);
    ctx.restore();
    
    drawParticles();
    return;
  }

  drawText(target.slice().reverse().join(' '), SEQ_FONT, SEQ_C, LIGHT, true);

  const rem = ((GAME_TIME - (performance.now()-startTime))/1000).toFixed(2);
  const remColor = rem < 5 ? '#ff3366' : '#fff';
  drawText(rem.padStart(5,'0') + ' SEC LEFT', TIMER_FONT, TIMER_C, remColor, rem < 5);

  const R=12, x0=OFFSET_X, y0=BOX_Y, w0=COLS*CW, h0=ROWS*CH;
  
  // Draw grid background with subtle glow
  ctx.save();
  ctx.shadowColor = 'rgba(37,239,154,0.1)';
  ctx.shadowBlur = 15;
  ctx.fillStyle = 'black';
  ctx.beginPath();
  ctx.moveTo(x0+R,y0);
  ctx.lineTo(x0+w0-R,y0);
  ctx.quadraticCurveTo(x0+w0,y0,x0+w0,y0+R);
  ctx.lineTo(x0+w0,y0+h0-R);
  ctx.quadraticCurveTo(x0+w0,y0+h0,x0+w0-R,y0+h0);
  ctx.lineTo(x0+R,y0+h0);
  ctx.quadraticCurveTo(x0,y0+h0,x0,y0+h0-R);
  ctx.lineTo(x0,y0+R);
  ctx.quadraticCurveTo(x0,y0,x0+R,y0);
  ctx.closePath();
  ctx.fill();
  
  // Add border glow
  ctx.strokeStyle = 'rgba(37,239,154,0.3)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  ctx.font = 'bold 32px Consolas';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = LIGHT;
  ctx.shadowColor = LIGHT;
  ctx.shadowBlur = 8;
  for (let r=0; r<ROWS; r++) {
    for (let c=0; c<COLS; c++) {
      ctx.fillText(grid[r][c],
        OFFSET_X + c*CW + CW/2,
        BOX_Y     + r*CH + CH/2
      );
    }
  }
  ctx.shadowBlur=0;

  const cells=[]; let [rr,cc]=[curR,curC]; cells.push([rr,cc]);
  for (let i=0; i<3; i++) ([rr,cc]=nextCell(rr,cc), cells.push([rr,cc]));
  
  // Enhanced highlight with gradient
  ctx.save();
  cells.forEach(([r,c]) => {
    const gradient = ctx.createRadialGradient(
      OFFSET_X + c*CW + CW/2, BOX_Y + r*CH + CH/2, 0,
      OFFSET_X + c*CW + CW/2, BOX_Y + r*CH + CH/2, CW/2
    );
    gradient.addColorStop(0, 'rgba(37,239,154,0.3)');
    gradient.addColorStop(1, 'rgba(20,30,21,0.5)');
    ctx.fillStyle = gradient;
    ctx.fillRect(OFFSET_X+c*CW, BOX_Y+r*CH, CW, CH);
  });
  ctx.restore();

  ctx.strokeStyle = H_BORDER;
  ctx.lineWidth = 4;
  ctx.shadowColor = H_BORDER;
  ctx.shadowBlur = 10;
  const groups={};
  cells.forEach(([r,c])=>(groups[r]=groups[r]||[]).push(c));
  for (let row in groups) {
    const arr = groups[row].sort((a,b)=>a-b);
    ctx.strokeRect(
      OFFSET_X + arr[0]*CW,
      BOX_Y     + row*CH,
      (arr[arr.length-1] - arr[0] + 1)*CW,
      CH
    );
  }
  ctx.shadowBlur = 0;

  ctx.font = 'bold 32px Consolas';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = LIGHT;
  for (let r=0; r<ROWS; r++) {
    for (let c=0; c<COLS; c++) {
      ctx.fillText(grid[r][c],
        OFFSET_X + c*CW + CW/2,
        BOX_Y     + r*CH + CH/2
      );
    }
  }
  ctx.shadowBlur=0;

  const infoY = BOX_Y + ROWS*CH + V_GAP;
  ctx.font = 'bold 28px Consolas';
  ctx.textAlign = 'left';
  ctx.fillStyle = LIGHT;
  ctx.shadowColor = LIGHT;
  ctx.shadowBlur = 5;
  ctx.fillText(`Score: ${score}/${TARGET_SCORE}`, OFFSET_X, infoY);
  
  ctx.textAlign = 'right';
  ctx.fillStyle = fails >= 3 ? '#ff3366' : '#ff6666';
  ctx.shadowColor = fails >= 3 ? '#ff3366' : '#ff6666';
  ctx.fillText(`Fails: ${fails}/5`, OFFSET_X + COLS*CW, infoY);
  ctx.shadowBlur = 0;
  
  drawParticles();
}

function applyResult(ok) {
  ok = Boolean(ok);

  if (ok) {
    score = Math.min(TARGET_SCORE, score + 1);
    state = score >= TARGET_SCORE ? 'connected' : 'boostsuccess';
    // Success particles
    createParticles(WIDTH/2, HEIGHT/2, 50, LIGHT);
  } else {
    fails++;
    score = Math.max(0, score - 2);
    state = fails >= 5 ? 'totalfail' : 'wrong';
    // Error particles
    createParticles(WIDTH/2, HEIGHT/2, 50, '#ff3366');
  }

  stateStart = performance.now();
}

window.addEventListener('keydown', e=>{
  const now = performance.now();
  if (state==='menu') {
    if (e.key==='ArrowLeft') {
      menuIndex = (menuIndex-1 + DIFFICULTIES.length)%DIFFICULTIES.length;
      createParticles(WIDTH/2, BOX_Y + 80, 20, LIGHT);
    }
    if (e.key==='ArrowRight') {
      menuIndex = (menuIndex+1) % DIFFICULTIES.length;
      createParticles(WIDTH/2, BOX_Y + 80, 20, LIGHT);
    }
    if (e.key==='Enter') {
      initGame();
      createParticles(WIDTH/2, BOX_Y + 80, 40, LIGHT);
    }
    return;
  }
  if (state!=='playing' && now - stateStart>=CONNECT_TIME) {
    if (state==='totalfail' || state==='connected') state='menu';
    else newRound();
    return;
  }
  if (state==='playing') {
    if (e.key.startsWith('Arrow')) {
      if (e.key==='ArrowLeft')  { curC = curC>0 ? curC-1 : COLS-1; if(curC===COLS-1) curR=(curR-1+ROWS)%ROWS; }
      if (e.key==='ArrowRight') { curC = curC<COLS-1 ? curC+1 : 0;   if(curC===0)   curR=(curR+1)%ROWS; }
      if (e.key==='ArrowUp')    { curR = curR>0 ? curR-1 : ROWS-1;   if(curR===ROWS-1) curC=(curC-1+COLS)%COLS; }
      if (e.key==='ArrowDown')  { curR = curR<ROWS-1 ? curR+1 : 0;    if(curR===0)      curC=(curC+1)%COLS; }
    }
    if (e.key==='Enter') {
      let sel=[], [r,c]=[curR,curC];
      sel.push(grid[r][c]);
      for (let i=0;i<3;i++) ([r,c]=nextCell(r,c), sel.push(grid[r][c]));
      applyResult(sel.join(',')===target.slice().reverse().join(','));
    }
  }
});

(function loop(){
  update();
  draw();
  requestAnimationFrame(loop);
})();
