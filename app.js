const $ = selector => document.querySelector(selector);
const colors = ['#ffe487', '#ffcc48', '#ffedb3', '#ffb455', '#f5d878', '#ffd694', '#ead29b', '#fff0ce'];
const tabs = [...document.querySelectorAll('.tab')];
const modes = {
  wheel: ['轉轉轉', '每次轉動，都會隨機選一張指針圖片'],
  dice: ['擲骰子，下好離手！', '每一面都會隨機挑選對應點數的圖片'],
  coin: ['丟起來！', '正面是「對」，反面是「錯」']
};

// The coordinates are the fingertip in the original image, before mirroring.
const pointerAnchors = {
  '指針/圖片1.png': { x: 91, y: 35, angle: -33, size: .62 },
  '指針/圖片2.png': { x: 55.5, y: 47, angle: -17, size: 1 }
};

let options;
try {
  options = JSON.parse(localStorage.getItem('just-pick-options'));
} catch {}
if (!Array.isArray(options) || options.length < 2 || options.length > 20 ||
    options.some(value => typeof value !== 'string' || !value.trim())) {
  options = ['地瓜葉', '菠菜', '白菜', '空心菜', '高麗菜', '你的菜<3'];
}

let mode = 'wheel';
let busy = false;
let rotation = 0;
let assets = window.initialAssets;
let assetRequest;
const standalone = location.protocol === 'file:';
const assetEndpoint = window.assetManifest ?? './api/assets';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function random(count) {
  const value = new Uint32Array(1);
  const limit = Math.floor(4294967296 / count) * count;
  do {
    crypto.getRandomValues(value);
  } while (value[0] >= limit);
  return value[0] % count;
}

function pick(list) {
  return list.length ? list[random(list.length)] : null;
}

function setImage(element, path) {
  if (!path) {
    element.removeAttribute('src');
    return;
  }
  const url = path.split('/').map(encodeURIComponent).join('/');
  element.src = url + '?v=' + Date.now();
}

function setPointer() {
  const image = $('#pointer');
  const path = pick(assets.pointers);
  const anchor = pointerAnchors[path] ?? { x: 98, y: 50, angle: 0, size: .65 };
  image.style.setProperty('--tip-x', anchor.x + '%');
  image.style.setProperty('--tip-y', -anchor.y + '%');
  image.style.setProperty('--pointer-angle', anchor.angle + 'deg');
  image.style.setProperty('--pointer-size', anchor.size);
  setImage(image, path);
}

function draw() {
  const ctx = $('#wheel').getContext('2d');
  const step = 2 * Math.PI / options.length;
  ctx.clearRect(0, 0, 800, 800);
  options.forEach((label, index) => {
    const start = index * step;
    ctx.beginPath();
    ctx.moveTo(400, 400);
    ctx.arc(400, 400, 395, start, start + step);
    ctx.fillStyle = colors[index % colors.length];
    ctx.fill();
    ctx.strokeStyle = '#fffdf2';
    ctx.lineWidth = 4;
    ctx.stroke();

    const angle = start + step / 2;
    const flip = Math.cos(angle) < -0.001;
    ctx.save();
    ctx.translate(400 + 237 * Math.cos(angle), 400 + 237 * Math.sin(angle));
    ctx.rotate(angle + (flip ? Math.PI : 0));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#2d2415';
    ctx.font = 'bold ' + (options.length > 12 ? 27 : 36) + 'px "Microsoft JhengHei", sans-serif';
    const chars = Array.from(label);
    ctx.fillText(chars.length > 9 ? chars.slice(0, 8).join('') + '…' : label, 0, 0, 255);
    ctx.restore();
  });
}

function renderOptions() {
  const list = $('#options');
  list.replaceChildren();
  options.forEach((label, index) => {
    const row = document.createElement('li');
    const dot = document.createElement('i');
    const text = document.createElement('span');
    const button = document.createElement('button');
    dot.style.background = colors[index % colors.length];
    text.textContent = label;
    button.textContent = '×';
    button.setAttribute('aria-label', '移除選項：' + label);
    button.disabled = busy || options.length <= 2;
    button.onclick = () => {
      if (busy || options.length <= 2) return;
      options.splice(index, 1);
      saveOptions();
    };
    row.append(dot, text, button);
    list.append(row);
  });
  $('#count').textContent = options.length + ' 個';
  draw();
}

function showReady() {
  $('#result-caption').textContent = '準備好了嗎？孩子們';
  $('#result').textContent = '臻的準備好了嗎???';
}

function saveOptions() {
  try {
    localStorage.setItem('just-pick-options', JSON.stringify(options));
  } catch {}
  rotation = 0;
  $('#wheel').style.transform = 'rotate(0deg)';
  showReady();
  renderOptions();
}

$('#add-form').onsubmit = event => {
  event.preventDefault();
  const input = $('#new-option');
  const value = input.value.trim();
  if (busy || !value) return;
  if (options.length >= 20) {
    alert('最多可以放入 20 個選項');
    return;
  }
  options.push(value);
  input.value = '';
  saveOptions();
};

const faceTransforms = ['rotateY(0deg)', 'rotateY(180deg)', 'rotateY(90deg)', 'rotateY(-90deg)', 'rotateX(90deg)', 'rotateX(-90deg)'];
const dieFaces = faceTransforms.map((transform, index) => {
  const face = document.createElement('div');
  const image = document.createElement('img');
  face.className = 'die-face';
  face.style.transform = transform + ' translateZ(75px)';
  image.alt = '骰子 ' + (index + 1) + ' 點';
  face.append(image);
  $('#die').append(face);
  return image;
});

function setDice() {
  dieFaces.forEach((image, index) => setImage(image, pick(assets.dice[index + 1])));
}

function setCoin() {
  setImage($('#heads'), pick(assets.coin.heads));
  setImage($('#tails'), pick(assets.coin.tails));
}

function showAssetStatus(message = '') {
  const diceCount = Object.values(assets.dice).flat().length;
  const coinCount = Object.values(assets.coin).flat().length;
  $('#asset-status').textContent =
    '已讀取 ' + assets.pointers.length + ' 張指針、' + diceCount + ' 張骰子、' +
    coinCount + ' 張硬幣圖片。' + message;
}

function syncAssets() {
  if (standalone) return Promise.resolve();
  if (!assetRequest) {
    assetRequest = fetch(assetEndpoint, { cache: 'no-store', signal: AbortSignal.timeout(2000) })
      .then(response => {
        if (!response.ok) throw new Error('讀取素材清單失敗');
        return response.json();
      })
      .then(nextAssets => {
        assets = nextAssets;
        showAssetStatus();
      })
      .catch(() => showAssetStatus('暫時無法讀取新圖片，稍後會自動重試。'))
      .finally(() => { assetRequest = undefined; });
  }
  return assetRequest;
}

tabs.forEach(tab => {
  tab.onclick = () => {
    if (busy || mode === tab.dataset.mode) return;
    mode = tab.dataset.mode;
    tabs.forEach(item => {
      const active = item === tab;
      item.classList.toggle('active', active);
      item.setAttribute('aria-pressed', String(active));
      $('#' + item.dataset.mode + '-stage').hidden = !active;
    });
    $('#options-panel').hidden = mode !== 'wheel';
    $('#info-panel').hidden = mode === 'wheel';
    $('#info-title').textContent = mode === 'dice' ? '骰子點數' : '硬幣結果';
    $('#info-copy').textContent = mode === 'dice'
      ? '1 到 6 點的機會相同。'
      : '想好一個問題再擲硬幣。正面代表「對」，反面代表「錯」。';
    $('#go').textContent = modes[mode][0];
    $('#hint').textContent = modes[mode][1];
    showReady();
  };
});

async function animate(element, frames, duration) {
  const animation = element.animate(frames, {
    duration: reducedMotion ? 150 : duration,
    easing: 'cubic-bezier(.15,.65,.12,1)',
    fill: 'forwards'
  });
  await animation.finished;
  element.style.transform = frames.at(-1).transform;
  animation.cancel();
}

async function spinWheel() {
  setPointer();
  const index = random(options.length);
  const step = 360 / options.length;
  // The fixed pointer is at 3 o'clock, the canvas's zero-degree axis.
  const target = (360 - (index + .5) * step) % 360;
  const next = rotation + 1800 + (target - rotation % 360 + 360) % 360;
  await animate($('#wheel'), [
    { transform: 'rotate(' + rotation + 'deg)' },
    { transform: 'rotate(' + next + 'deg)' }
  ], 4300);
  rotation = next % 360;
  $('#wheel').style.transform = 'rotate(' + rotation + 'deg)';
  return options[index];
}

async function rollDice() {
  setDice();
  const index = random(6);
  const endings = [
    'rotateX(0deg) rotateY(0deg)', 'rotateX(0deg) rotateY(-180deg)',
    'rotateX(0deg) rotateY(-90deg)', 'rotateX(0deg) rotateY(90deg)',
    'rotateX(-90deg) rotateY(0deg)', 'rotateX(90deg) rotateY(0deg)'
  ];
  await animate($('#die'), [
    { transform: 'translateY(0) rotateX(0deg) rotateY(0deg)' },
    { transform: 'translateY(-110px) rotateX(480deg) rotateY(560deg)', offset: .4 },
    { transform: endings[index] }
  ], 1900);
  return (index + 1) + ' 點';
}

async function flipCoin() {
  setCoin();
  const tails = random(2);
  await animate($('#coin'), [
    { transform: 'translateY(0) rotateY(0deg) scale(1)' },
    { transform: 'translateY(-110px) rotateY(990deg) scale(1.15)', offset: .4 },
    { transform: 'translateY(0) rotateY(' + (2160 + tails * 180) + 'deg) scale(1)' }
  ], 2200);
  return tails ? '反面 · 錯' : '正面 · 對';
}

const actions = {
  wheel: { ready: () => assets.pointers.length > 0, run: spinWheel },
  dice: { ready: () => Object.values(assets.dice).every(list => list.length), run: rollDice },
  coin: { ready: () => assets.coin.heads.length && assets.coin.tails.length, run: flipCoin }
};
const actionControls = [$('#go'), $('#new-option'), $('#add-form button'), ...tabs];

function setBusy(value) {
  busy = value;
  actionControls.forEach(element => { element.disabled = value; });
  $('#options').querySelectorAll('button').forEach(button => {
    button.disabled = value || options.length <= 2;
  });
}

$('#go').onclick = async () => {
  if (busy) return;
  setBusy(true);
  try {
    await syncAssets();
    const action = actions[mode];
    if (!action.ready()) {
      $('#result-caption').textContent = '素材不足';
      $('#result').textContent = '加入所需圖片後再試一次';
      return;
    }
    $('#result-caption').textContent = '抽選中';
    $('#result').textContent = '';
    const result = await action.run();
    $('#result-caption').textContent = '就決定是…';
    $('#result').textContent = result;
  } catch {
    $('#result').textContent = '動畫中斷，請再試一次';
  } finally {
    setBusy(false);
  }
};

renderOptions();
setPointer();
setDice();
setCoin();
showAssetStatus(standalone ? '使用啟動檔開啟網頁即可自動讀取新圖片。' : '');
if (!standalone) {
  syncAssets();
  setInterval(() => { if (!document.hidden) syncAssets(); }, 10000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) syncAssets();
  });
}
