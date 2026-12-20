// Touch friendly conversation box: big portrait, big words that type out,
// tap anywhere to keep going, big buttons for choices.
import './talk.css';
import { blip, sfx } from './audio.js';

let box, nameEl, roleEl, textEl, choicesEl, portraitEl, nextEl;
let typing = null;   // { full, i, done }
let waiter = null;   // resolves when the player taps on
let speaker = null;

function build() {
  if (box) return;
  box = document.createElement('div');
  box.id = 'talk';
  box.innerHTML = `
    <div class="tk-card" role="dialog" aria-live="polite">
      <div class="tk-portrait"><img alt="" /></div>
      <div class="tk-main">
        <div class="tk-name"><b></b><small></small></div>
        <p class="tk-text"></p>
        <div class="tk-choices"></div>
      </div>
      <div class="tk-next" aria-hidden="true"></div>
    </div>`;
  document.body.appendChild(box);
  nameEl = box.querySelector('.tk-name b');
  roleEl = box.querySelector('.tk-name small');
  textEl = box.querySelector('.tk-text');
  choicesEl = box.querySelector('.tk-choices');
  portraitEl = box.querySelector('.tk-portrait img');
  nextEl = box.querySelector('.tk-next');
  box.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) { e.preventDefault(); advance(); } });
  window.addEventListener('keydown', (e) => {
    if (!box.classList.contains('on')) return;
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'e') {
      e.preventDefault(); e.stopImmediatePropagation();
      const btns = choicesEl.querySelectorAll('button');
      if (btns.length && !typing) return; // pick with a tap or number key
      advance();
    }
    const n = parseInt(e.key, 10);
    if (n >= 1) { const b = choicesEl.querySelectorAll('button')[n - 1]; if (b && !typing) b.click(); }
  }, true);
}

function advance() {
  if (typing) { finishTyping(); return; }
  if (waiter && !choicesEl.children.length) { const w = waiter; waiter = null; sfx('tap'); w(); }
}

function finishTyping() {
  if (!typing) return;
  textEl.textContent = typing.full;
  typing.done?.();
  typing = null;
}

function typeOut(text) {
  return new Promise((done) => {
    textEl.textContent = '';
    typing = { full: text, i: 0, done };
    const step = () => {
      if (!typing || typing.full !== text) return;
      typing.i += 1;
      textEl.textContent = text.slice(0, typing.i);
      const ch = text[typing.i - 1];
      if (speaker?.npc?.person) speaker.npc.person.talk = 0.25;
      if (typing.i % 2 === 0 && /\w/.test(ch)) blip(speaker?.voice || 1);
      if (typing.i >= text.length) { typing = null; done(); return; }
      setTimeout(step, /[.!?]/.test(ch) ? 160 : /,/.test(ch) ? 90 : 28);
    };
    step();
  });
}

// who = { name, role, portrait, voice, color, npc }
export function openTalk(who) {
  build();
  speaker = who;
  nameEl.textContent = who.name;
  roleEl.textContent = who.role || '';
  box.style.setProperty('--tk-color', who.color || '#ff5fa2');
  portraitEl.src = who.portrait || '';
  box.querySelector('.tk-portrait').classList.toggle('none', !who.portrait);
  choicesEl.innerHTML = '';
  textEl.textContent = '';
  document.body.classList.add('talking');
  requestAnimationFrame(() => box.classList.add('on'));
}

export function closeTalk() {
  if (!box) return;
  box.classList.remove('on');
  document.body.classList.remove('talking');
  typing = null; waiter = null; speaker = null;
}

export const isTalking = () => !!box && box.classList.contains('on');

// Say one line and wait for a tap
export async function say(text) {
  choicesEl.innerHTML = '';
  nextEl.hidden = true;
  await typeOut(text);
  nextEl.hidden = false;
  await new Promise((r) => { waiter = r; });
}

// Say a line, then offer big buttons. Returns the index picked.
export async function ask(text, options) {
  choicesEl.innerHTML = '';
  nextEl.hidden = true;
  await typeOut(text);
  return new Promise((resolve) => {
    choicesEl.innerHTML = options.map((o, i) => `<button class="tk-choice" data-i="${i}" style="animation-delay:${i * 70}ms"></button>`).join('');
    [...choicesEl.children].forEach((b, i) => {
      b.textContent = options[i];
      b.onclick = (e) => { e.stopPropagation(); sfx('tap'); choicesEl.innerHTML = ''; resolve(i); };
    });
  });
}

// a shower of paper confetti for big moments
export function confetti(n = 90) {
  const cols = ['#ff5fa2', '#ffc21a', '#7a5cff', '#3cc9a3', '#4fb3ff', '#ff8a5b'];
  const wrap = document.createElement('div');
  wrap.className = 'confetti';
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    p.style.left = Math.random() * 100 + 'vw';
    p.style.background = cols[i % cols.length];
    p.style.animationDelay = Math.random() * 0.8 + 's';
    p.style.animationDuration = 2.2 + Math.random() * 1.6 + 's';
    p.style.setProperty('--x', (Math.random() * 2 - 1) * 120 + 'px');
    p.style.setProperty('--r', Math.random() * 720 + 'deg');
    wrap.appendChild(p);
  }
  document.body.appendChild(wrap);
  setTimeout(() => wrap.remove(), 4800);
}
