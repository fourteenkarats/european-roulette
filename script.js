/* script.js
   - 3D roulette wheel logic + betting UI
   - Copy the whole file into script.js and open index.html
*/

const wheelOrder = [
  0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,
  10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26
];
const redNumbers = new Set([32,19,21,25,34,27,36,30,23,5,16,1,14,9,18,7,12,3]);

// DOM refs
const wheel = document.getElementById('wheel');
const segmentsEl = document.getElementById('segments');
const numbersEl = document.getElementById('numbers');
const wheelStage = document.getElementById('wheelStage');

const spinBtn = document.getElementById('spinBtn');
const fastSpinBtn = document.getElementById('fastSpinBtn');
const clearBtn = document.getElementById('clearBtn');

const balanceEl = document.getElementById('balance');
const lastResultEl = document.getElementById('lastResult');
const selectedChipEl = document.getElementById('selectedChip');
const totalBetEl = document.getElementById('totalBet');
const bettingTable = document.getElementById('bettingTable');
const historyEl = document.getElementById('history');

const chipButtons = document.querySelectorAll('.chip');

let balance = 1000;
let selectedChip = null;
let placedBets = [];
let lastPlaced = [];
let spinning = false;

/* ---------- Render wheel segments & numbers (conic-gradient + labels) ---------- */
function buildWheelVisuals(){
  const nSeg = wheelOrder.length; // 37
  const segAngle = 360 / nSeg;

  // build conic-gradient stops for colors (green for 0)
  const parts = [];
  for(let i=0;i<nSeg;i++){
    const num = wheelOrder[i];
    const color = num === 0 ? '#0fb56b' : (redNumbers.has(num) ? '#e24646' : '#0b1220');
    parts.push(`${color} ${i*segAngle}deg ${(i+1)*segAngle}deg`);
  }
  segmentsEl.style.background = `conic-gradient(${parts.join(',')})`;
  segmentsEl.style.borderRadius = '50%';

  // numbers: position each label at the middle of its segment
  numbersEl.innerHTML = '';
  for(let i=0;i<nSeg;i++){
    const num = wheelOrder[i];
    const el = document.createElement('div');
    el.className = 'num';
    el.textContent = num;
    // compute angle per segment and set transform so label faces up
    const midAngle = i*segAngle + segAngle/2;
    el.style.transform = `rotate(${midAngle}deg) translate(-50%,-210px) rotate(${-midAngle}deg)`;
    // color contrast
    el.style.background = num===0 ? 'rgba(15,181,107,0.94)' : (redNumbers.has(num) ? 'rgba(226,70,70,0.92)' : 'rgba(0,0,0,0.85)');
    numbersEl.appendChild(el);
  }
}
buildWheelVisuals();

/* ---------- Betting table rendering ---------- */
function renderBettingTable(){
  bettingTable.innerHTML = '';
  // grid: show 0 separately on top row, then numbers 1..36 in three columns, then extras
  const zeroCell = makeCell('0','straight','0','green');
  bettingTable.appendChild(zeroCell);

  // numbers 1..36 (12 rows x 3)
  for(let r=0;r<12;r++){
    for(let c=3;c>=1;c--){
      const n = r*3 + c;
      const cls = redNumbers.has(n) ? 'red' : '';
      const cell = makeCell(String(n),'straight',String(n), cls);
      bettingTable.appendChild(cell);
    }
  }

  // extras: red/black, even/odd, 1-18/19-36, dozens
  const extras = [
    ['Red','color','red'], ['Black','color','black'],
    ['Even','parity','even'], ['Odd','parity','odd'],
    ['1-18','range','low'], ['19-36','range','high'],
    ['1st 12','dozen','1'], ['2nd 12','dozen','2'], ['3rd 12','dozen','3']
  ];
  extras.forEach(([label,type,val])=>{
    const el = makeCell(label,type,val, ''); bettingTable.appendChild(el);
  });

  // attach click listeners
  bettingTable.querySelectorAll('.bet-cell').forEach(el=>{
    el.addEventListener('click', onBetCellClick);
  });
}
function makeCell(label,type,value, extraCls){
  const d = document.createElement('div');
  d.className = `bet-cell ${extraCls||''}`;
  d.textContent = label;
  d.dataset.type = type;
  d.dataset.value = value;
  return d;
}
renderBettingTable();

/* ---------- Chip selection ---------- */
chipButtons.forEach(btn=>{
  btn.addEventListener('click', ()=>{
    chipButtons.forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    selectedChip = Number(btn.dataset.value);
    selectedChipEl.textContent = `€${selectedChip}`;
  });
});

/* ---------- Betting interactions ---------- */
function onBetCellClick(e){
  if (!selectedChip) { alert('Избери чип.'); return; }
  if (selectedChip > balance) { alert('Недостатъчно средства.'); return; }

  const el = e.currentTarget;
  const bet = { type: el.dataset.type, value: el.dataset.value, amount: selectedChip, el };
  placedBets.push(bet);

  // visual & balance update
  el.classList.add('placed');
  balance -= selectedChip;
  updateUI();
}

function updateUI(){
  balanceEl.textContent = `€${balance}`;
  totalBetEl.textContent = `€${placedBets.reduce((s,b)=>s+b.amount,0)}`;
}

/* clear */
clearBtn.addEventListener('click', ()=>{
  const refund = placedBets.reduce((s,b)=>s+b.amount,0);
  balance += refund;
  placedBets = [];
  document.querySelectorAll('.placed').forEach(x=>x.classList.remove('placed'));
  updateUI();
});

/* repeat */
document.getElementById('repeatBtn').addEventListener('click', ()=>{
  if (lastPlaced.length === 0) { alert('Няма предишни залози.'); return; }
  const need = lastPlaced.reduce((s,b)=>s+b.amount,0);
  if (need > balance) { alert('Недостатъчно средства.'); return; }

  placedBets = [];
  document.querySelectorAll('.placed').forEach(x=>x.classList.remove('placed'));

  lastPlaced.forEach(lp=>{
    // find matching cell
    const cell = Array.from(document.querySelectorAll('[data-type]'))
      .find(x => x.dataset.type === lp.type && String(x.dataset.value) === String(lp.value));
    if (cell){
      cell.classList.add('placed');
      placedBets.push({ type: lp.type, value: lp.value, amount: lp.amount, el: cell });
    }
  });

  balance -= need;
  updateUI();
});

/* place bet -> spin */
document.getElementById('placeBtn').addEventListener('click', ()=>{
  if (placedBets.length === 0) { alert('Няма залози.'); return; }
  lastPlaced = JSON.parse(JSON.stringify(placedBets.map(b=>({type:b.type,value:b.value,amount:b.amount}))));
  startSpin(false);
});

/* spin buttons */
spinBtn.addEventListener('click', ()=> startSpin(false));
fastSpinBtn.addEventListener('click', ()=> startSpin(true));

/* ---------- Spin logic with 3D tilt ---------- */
function startSpin(isFast){
  if (spinning) return;
  if (placedBets.length === 0) {
    // allow single click spin without bets (just demo) — comment out if not wanted
    // alert('Няма залози.'); return;
  }
  spinning = true;
  spinBtn.disabled = true;
  fastSpinBtn.disabled = true;

  // choose winner index randomly
  const idx = Math.floor(Math.random() * wheelOrder.length);
  const winner = wheelOrder[idx];

  const seg = 360 / wheelOrder.length;
  const midAngle = idx * seg + seg/2; // center angle of chosen segment

  // number of full extra rotations for effect
  const spins = isFast ? 6 : 4 + Math.floor(Math.random()*3); // faster if fast button
  // calculate target rotation such that chosen segment aligns to top marker
  // we rotate Z so that midAngle becomes 0: rotationZ = spins*360 - midAngle + random jitter
  const jitter = (Math.random() - 0.5) * (seg * 0.6); // small randomness less than segment width
  const rotationZ = spins * 360 - midAngle + jitter;

  // apply transform with tilt (rotateX) then rotateZ
  // we animate by changing style.transform and using CSS transition on .wheel
  // set transition duration shorter for fast mode
  wheel.style.transition = `transform ${isFast ? 2.2 : 4.2}s cubic-bezier(.16,.9,.16,1)`;
  wheel.style.transform = `rotateX(60deg) rotateZ(${rotationZ}deg)`;

  // After animation finishes, settle and calculate result
  const timeout = isFast ? 2300 : 4400;
  setTimeout(()=>{
    spinning = false;
    spinBtn.disabled = false;
    fastSpinBtn.disabled = false;

    // normalize rotation to compute landed index — but we already picked winner, so use it
    finalizeSpin(winner);
  }, timeout + 80);
}

/* finalize: compute payouts and update UI */
function finalizeSpin(winner){
  lastResultEl.textContent = winner;
  addHistory(`Result: ${winner}`);

  // compute payouts
  const wins = [];
  placedBets.forEach(b=>{
    let win = false;
    let payout = 0;

    if (b.type === 'straight'){
      if (Number(b.value) === winner){ win = true; payout = b.amount * 35; }
    } else if (b.type === 'color'){
      if (winner !== 0){
        const isRed = redNumbers.has(winner);
        if ((b.value === 'red' && isRed) || (b.value === 'black' && !isRed)) { win = true; payout = b.amount * 1; }
      }
    } else if (b.type === 'parity'){
      if (winner !== 0){
        if ((b.value === 'even' && winner % 2 === 0) || (b.value === 'odd' && winner % 2 === 1)) { win = true; payout = b.amount * 1; }
      }
    } else if (b.type === 'range'){
      if (winner !== 0){
        if ((b.value === 'low' && winner >= 1 && winner <= 18) || (b.value === 'high' && winner >= 19 && winner <= 36)) { win = true; payout = b.amount * 1; }
      }
    } else if (b.type === 'dozen'){
      if (winner !== 0){
        const n = Number(b.value);
        if ((n === 1 && winner >= 1 && winner <= 12) || (n === 2 && winner >= 13 && winner <= 24) || (n === 3 && winner >= 25 && winner <= 36)){
          win = true; payout = b.amount * 2;
        }
      }
    }

    if (win){
      balance += b.amount + payout; // return stake + payout
      wins.push({b,payout});
    }
  });

  // visual cleanup
  document.querySelectorAll('.placed').forEach(x=>x.classList.remove('placed'));
  placedBets = [];
  updateUI();

  if (wins.length === 0) addHistory('No winning bets.');
  else wins.forEach(w => addHistory(`Win +€${w.payout} (${w.b.type} ${w.b.value})`));
}

/* helper: add history */
function addHistory(text){
  const d = document.createElement('div');
  d.textContent = text;
  historyEl.prepend(d);
  // keep history short
  while(historyEl.children.length > 30) historyEl.removeChild(historyEl.lastChild);
}

/* initial UI updates */
balanceEl.textContent = `€${balance}`;

/* Accessibility: allow keyboard spin */
document.addEventListener('keydown', (e)=>{
  if (e.code === 'Space'){ e.preventDefault(); startSpin(false); }
});

/* Optional: gracefully stop wheel rotation accumulation
   (if user spins many times, rotation could get large — we normalize after each spin)
   We'll normalize transform once the spin is finished:
*/
const observer = new MutationObserver(()=>{ /* no-op placeholder if needed */ });
observer.observe(wheel, { attributes: true });

/* END */
