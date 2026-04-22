let audioCtx = null;
let audioBuffer = null;

let voices = {};
let colors = {};

let started = false;
let startButton;

let balaoImg;
let cnv;

// ==========================
//
// ==========================
if (navigator.audioSession) {
  navigator.audioSession.type = 'playback';
}

// ==========================
function preload() {
  balaoImg = loadImage('balao.png');
}

// ==========================
function setup() {
  cnv = createCanvas(windowWidth, windowHeight);
  textAlign(CENTER, CENTER);
  imageMode(CENTER);

  startButton = createButton("START");
  startButton.position(width/2 - 60, height/2 - 20);
  startButton.size(120, 40);

  startButton.mousePressed(startApp);
  startButton.touchStarted(startApp);

  // bloquear gestos
  cnv.elt.addEventListener("touchmove", e => e.preventDefault(), { passive:false });
  document.body.addEventListener("touchmove", e => e.preventDefault(), { passive:false });
  document.body.addEventListener("gesturestart", e => e.preventDefault());
}

// ==========================
async function startApp() {

  if (navigator.audioSession) {
    navigator.audioSession.type = 'playback';
  }

  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  await audioCtx.resume();

  // unlock iOS
  let buffer = audioCtx.createBuffer(1,1,22050);
  let src = audioCtx.createBufferSource();
  let gain = audioCtx.createGain();

  gain.gain.value = 0.001;
  src.buffer = buffer;

  src.connect(gain);
  gain.connect(audioCtx.destination);

  src.start();
  src.stop();

  // load audio
  let res = await fetch('balao.mp3');
  let arr = await res.arrayBuffer();
  audioBuffer = await audioCtx.decodeAudioData(arr);

  started = true;
  startButton.hide();
}

// ==========================
function draw() {
  background(20);

  if (!started || !audioBuffer) {
    fill(255);
    text("START", width/2, height/2);
    return;
  }

  for (let id in voices) {
    let v = voices[id];

    // gliss
    v.currentRate = lerp(v.currentRate, v.targetRate, 0.1);
    v.source.playbackRate.value = v.currentRate;

    // volume
    v.gain.gain.setTargetAtTime(v.baseAmp, audioCtx.currentTime, 0.01);

    // pan
    v.panner.pan.setTargetAtTime(v.pan, audioCtx.currentTime, 0.01);

    // desenho
    tint(colors[id]);

    let w = 100;
    let h = balaoImg.height / balaoImg.width * w;

    image(balaoImg, v.x, v.y, w, h);

    noTint();

    fill(255);
    text(
      `${v.freq.toFixed(1)} Hz\n${v.db.toFixed(1)} dB`,
      v.x,
      v.y - h * 0.8
    );
  }
}

// ==========================
function touchStarted() {
  if (!started || !audioBuffer) return false;

  for (let t of touches) {
    if (!voices[t.id]) createVoice(t.id, t.x, t.y);
  }
  return false;
}

function touchMoved() {
  for (let t of touches) {
    updateVoice(t.id, t.x, t.y);
  }
  return false;
}

function touchEnded() {
  let active = touches.map(t => t.id);

  for (let id in voices) {
    if (!active.includes(Number(id))) removeVoice(id);
  }
  return false;
}

// ==========================
function createVoice(id, x, y) {

  let source = audioCtx.createBufferSource();
  source.buffer = audioBuffer;
  source.loop = true;

  let gain = audioCtx.createGain();
  let panner = audioCtx.createStereoPanner();

  gain.gain.value = 0.001;

  source.connect(gain);
  gain.connect(panner);
  panner.connect(audioCtx.destination);

  source.start();

  voices[id] = {
    source,
    gain,
    panner,
    x, y,
    currentRate: 1,
    targetRate: 1,
    baseAmp: 0,
    pan: 0,
    freq: 0,
    db: 0
  };

  colors[id] = color(random(100,255), random(100,255), random(100,255), 200);

  updateVoice(id, x, y);
}

// ==========================
function updateVoice(id, x, y) {
  let v = voices[id];
  if (!v) return;

  v.x = x;
  v.y = y;

  // ==========================
  // Y → frequência (exp)
  // ==========================
  let minFreq = 50;
  let maxFreq = 3000;

  let normY = 1 - (y / height);
  let freq = minFreq * Math.pow(maxFreq / minFreq, normY);

  v.targetRate = freq / 440;
  v.freq = freq;

  // ==========================
  // Y → volume (exp)
  // ==========================
  let minDb = -60;
  let maxDb = 0;

  let db = minDb + (maxDb - minDb) * normY;
  v.db = db;

  v.baseAmp = Math.pow(10, db / 20);

  // ==========================
  // X → pan
  // ==========================
  let pan = map(x, 0, width, -1, 1);
  v.pan = pan;
}

// ==========================
function removeVoice(id) {
  if (voices[id]) {
    voices[id].source.stop();
    delete voices[id];
    delete colors[id];
  }
}

// ==========================
function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}