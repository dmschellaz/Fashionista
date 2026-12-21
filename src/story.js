// The people of Sugarplum Town and the story you play through with them.
//
// Main story (one step at a time, saved in state.story.step):
//   Nana Pearl -> find 3 treasures -> Leo wants a superhero cape -> Poppy's lost puppy Biscuit
//   -> Mr. Bo's shop gift -> Coco the Poodle's night show -> Nana names you Star Designer.
// Side quests: neighbours with a heart bubble wish for a material from your backpack.
import * as THREE from 'three';
import { Person, skateboard, wateringCan, bubbleTexture } from './people.js';
import { openTalk, closeTalk, say, ask, confetti } from './dialogue.js';
import { state, save, capacity } from './state.js';
import { ITEMS, lootFor } from './data.js';
import { sfx } from './audio.js';
import { toast } from './ui.js';
import { pick } from './util.js';

const TOWN = 'Sugarplum Town';
const BENCH = new THREE.Vector3(Math.cos(Math.PI / 4) * 7.2, 0, Math.sin(Math.PI / 4) * 7.2);

// Who lives in town. look = how they're built, see people.js
const CAST = [
  {
    id: 'nana', name: 'Nana Pearl', short: 'Nana', role: 'Costume maker', color: '#9b7bff', bg: '#efe6ff', voice: 0.85,
    look: { skin: '#f0c7a6', hair: '#eeeaf4', brow: '#c9c2d6', hairStyle: 'bun', top: '#b38cff', bottom: '#6d5aa8', bottomType: 'skirt', shoes: '#6d5aa8', glasses: '#c79a4a', necklace: '#fbf4ea', sleeves: 'long', tights: '#e9d8c8' },
    pose: 'sit', pos: BENCH.clone().addScaledVector(new THREE.Vector3(1, 0, 1).normalize(), -0.12), rot: Math.PI / 4,
    chat: ['Every stitch is a little bit of love.', 'When I was little, I made a dress out of my mom\'s old curtains!', 'Mix the colours you love. There are no wrong answers in fashion!'],
    wishFor: 'a cosy patchwork quilt',
  },
  {
    id: 'leo', name: 'Leo', short: 'Leo', role: 'Skater', color: '#2f9bff', bg: '#dff1ff', voice: 1.35, scale: 0.8,
    look: { skin: '#8d5a3b', hair: '#2b1d14', hairStyle: 'short', hat: 'cap', hatColor: '#4fb3ff', top: '#ffd23f', pattern: 'stripes', topInk: '#ff8a5b', bottom: '#4d74b0', bottomType: 'shorts', shoes: '#ff5fa2' },
    pose: 'skate', path: [[10.2, -8.4], [15.4, -8.4]], speed: 2.6,
    chat: ['Wanna see a kickflip? ...Maybe later.', 'Superheroes need snacks. I\'m getting a juice box!', 'This cape makes me go ten times faster. Probably.'],
    wishFor: 'my skateboard stickers',
  },
  {
    id: 'poppy', name: 'Poppy', short: 'Poppy', role: 'Puppy owner', color: '#2fb592', bg: '#dcfff3', voice: 1.1,
    look: { skin: '#ffd9c2', hair: '#e0663a', hairStyle: 'curly', top: '#3cc9a3', pattern: 'dots', topInk: '#ffffff', bottom: '#3cc9a3', bottomType: 'dress', shoes: '#ff8fc8', sleeves: 'none' },
    pose: 'stand', pos: new THREE.Vector3(-34, 0, -9.2), rot: Math.PI / 2,
    chat: ['Biscuit\'s favourite snack is cheese. Shh, it\'s a secret!', 'Have you smelled the flowers in the park? So lovely.'],
    wishFor: 'Biscuit\'s new bed',
  },
  {
    id: 'biscuit', name: 'Biscuit', short: 'Biscuit', role: 'Poppy\'s puppy', color: '#d98a3d', bg: '#fff0dc', voice: 1.8,
    look: { kind: 'dog', fur: '#e6a862', ears: '#a86b3c', collar: '#ff5fa2' },
    pose: 'dog', pos: new THREE.Vector3(33, 0, 31), rot: 0,
    chat: ['Woof!', '(Biscuit rolls over for a belly rub.)', 'Arf arf! (That means "I love you" in puppy.)'],
  },
  {
    id: 'bo', name: 'Mr. Bo', short: 'Mr. Bo', role: 'Button Box shopkeeper', color: '#1f9e7d', bg: '#dcfff3', voice: 0.75,
    look: { skin: '#c58c64', hair: '#3a2a20', hairStyle: 'short', mustache: true, glasses: '#2b2140', top: '#ffffff', pattern: 'stripes', topInk: '#9fe6cf', apron: '#2fb592', bottom: '#3c3a4a', bottomType: 'pants', shoes: '#6b4b33' },
    pose: 'stand', pos: new THREE.Vector3(25, 0, -10.8), rot: -0.3,
    chat: ['Did you know some buttons are made from shells?', 'A ribbon can make any outfit fancier!', 'My shop smells like new fabric. Best smell ever.'],
    wishFor: 'my shop window',
  },
  {
    id: 'coco', name: 'Coco the Poodle', short: 'Coco', role: 'Runway judge', color: '#ff5fa2', bg: '#ffe3f0', voice: 1.2,
    look: { head: 'poodle', skin: '#fbf7f4', top: '#ff8fc8', bottom: '#ff8fc8', bottomType: 'dress', shoes: '#ff5fa2', necklace: '#fbf4ea', bow: '#ff5fa2', sleeves: 'none' },
    pose: 'stand', pos: new THREE.Vector3(-16.5, 0, 11.2), rot: Math.PI - 0.4,
    chat: ['Strut, darling, strut!', 'The secret to a great show? Confidence... and sparkles.', 'I have 47 bows. One for every mood!'],
    wishFor: 'my fanciest hat',
  },
  {
    id: 'joe', name: 'Grandpa Joe', short: 'Grandpa Joe', role: 'Gardener', color: '#f07a3a', bg: '#fff0e0', voice: 0.7,
    look: { skin: '#e8b892', hair: '#dcdcdc', hairStyle: 'side', mustache: true, hat: 'sun', top: '#ff8a5b', pattern: 'checks', topInk: '#ffd23f', bottom: '#5b6b8f', bottomType: 'pants', shoes: '#6b4b33', sleeves: 'long' },
    pose: 'stand', pos: new THREE.Vector3(44.5, 0, -9.5), rot: -Math.PI / 2, hold: wateringCan,
    chat: ['My tomatoes are as red as a fire truck!', 'Water, sunshine, and a song. That\'s how flowers grow.'],
    wishFor: 'my scarecrow, Mr. Crow-ton',
    alwaysWish: true,
  },
  {
    id: 'mo', name: 'Mo', short: 'Mo', role: 'Mail carrier', color: '#3d6fd6', bg: '#e3ecff', voice: 1.0,
    look: { skin: '#6b4429', hair: '#1d1410', hairStyle: 'short', hat: 'mail', top: '#7fb2ff', bottom: '#2c3e7a', bottomType: 'shorts', shoes: '#2b2140', bag: '#c68a4a' },
    pose: 'walk', path: Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return [Math.cos(a) * 12, Math.sin(a) * 12]; }), speed: 1.4,
    chat: ['Special delivery! Oh wait, that one\'s not for you.', 'I walk around the whole town every day. Super strong legs!'],
    wishFor: 'my mailbag',
    alwaysWish: true,
  },
];

const WISH_POOL = [...lootFor('trash'), ...lootFor('closet'), ...lootFor('ground')];
const WHERE = { trash: 'the recycling bins', closet: 'the neighbours\' closets', ground: 'the gift bundles on the ground' };

export class People {
  constructor(game, town) {
    this.game = game;
    this.town = town;
    this.npcs = {};
    this.spots = [];
    this.shotState = null;
    state.story = { step: 0, snap: 0, dogFollow: false, wishes: {}, ...(state.story || {}) };
    for (const c of CAST) this.add(c);
    this.applyStory();
  }

  add(c) {
    const person = new Person(c.look);
    const npc = { ...c, person, root: person.root, wp: 0, dir: 1, moving: 0, chatI: Math.floor(Math.random() * 9) };
    if (c.pose === 'skate') { npc.board = skateboard(); npc.board.scale.setScalar(1 / 0.8); person.root.add(npc.board); person.body.position.y = 0.12; }
    if (c.hold) person.arms[0].add(c.hold());
    const start = c.path ? new THREE.Vector3(c.path[0][0], 0, c.path[0][1]) : c.pos;
    person.root.position.copy(start);
    person.root.rotation.y = c.rot || 0;
    this.town.scene.add(person.root);
    // bubble above their head
    npc.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTexture('!'), transparent: true, depthWrite: false }));
    npc.bubble.scale.setScalar(0.75);
    npc.bubble.renderOrder = 5;
    npc.bubble.visible = false;
    this.town.scene.add(npc.bubble);
    // they bump into you like any other thing in town
    if (c.pose !== 'sit' && c.pose !== 'dog') { npc.col = { x: start.x, z: start.z, r: 0.42 }; this.town.colliders.push(npc.col); }
    npc.spot = { kind: 'talk', pos: person.root.position, r: c.pose === 'dog' ? 2.2 : c.pose === 'sit' ? 2.9 : 2.5, label: c.id === 'biscuit' ? 'Pet Biscuit' : `Talk to ${c.short}`, npc, ready: true };
    this.spots.push(npc.spot);
    this.npcs[c.id] = npc;
  }

  // restore things the story has already changed
  applyStory() {
    const s = state.story;
    if (s.leoCape) this.npcs.leo.person.addCape(s.leoCape);
    if (s.step >= 6) { this.npcs.biscuit.person.bowGroup.visible = true; this.dogHome(); }
  }

  dogHome() {
    const p = this.npcs.poppy.root.position;
    this.npcs.biscuit.root.position.set(p.x + 1.2, 0, p.z + 0.9);
  }

  // pins on the town map so you can tap a person and walk to them
  addMapPins(map) {
    const icons = { nana: '👵', leo: '🛹', poppy: '🌷', biscuit: '🐶', bo: '🧷', coco: '🐩', joe: '🌻', mo: '✉️' };
    for (const n of Object.values(this.npcs)) {
      map.addPlace({ id: 'npc-' + n.id, name: n.name, icon: icons[n.id] || '🙂', color: n.color, pos: () => n.root.position, desc: n.role });
    }
  }

  onEnterTown() {
    // a following puppy comes back out with you
    if (state.story.dogFollow) {
      const g = this.game.girl.root.position;
      this.npcs.biscuit.root.position.set(g.x + 1, 0, g.z + 1);
    }
  }

  // ---------- what each person is up to ----------
  storyOwner() {
    const s = state.story;
    return ['nana', 'nana', 'leo', 'leo', 'poppy', s.dogFollow ? 'poppy' : 'biscuit', 'bo', 'bo', 'coco', 'coco', 'nana'][s.step] ?? null;
  }

  stepDone() {
    const s = state.story, g = state.goals;
    switch (s.step) {
      case 1: return g.found - s.snap >= 3;
      case 3: return capes() > s.snap;
      case 5: return s.dogFollow;
      case 7: return g.bought > s.snap;
      case 9: return g.shows > s.snap;
      default: return true;
    }
  }

  wishOf(id) {
    const npc = this.npcs[id];
    if (!npc.wishFor || (!npc.alwaysWish && state.story.step < 11)) return null;
    const w = state.story.wishes[id] || (state.story.wishes[id] = { item: pick(WISH_POOL), asked: false });
    if ((npc.cool || 0) > 0) return null;
    return w;
  }

  marker(id) {
    if (this.storyOwner() === id) {
      if (state.story.step === 0 || [2, 4, 6, 8].includes(state.story.step) || (id === 'biscuit')) return '!';
      if (this.stepDone()) return '★';
    }
    const w = this.wishOf(id);
    if (w) return !w.asked ? '♥' : state.bag.includes(w.item) ? '★' : null;
    return null;
  }

  // The goal pill + yellow arrow while the story is going on
  goal() {
    const s = state.story, n = this.npcs, t = this.town;
    const full = state.bag.length >= capacity();
    const owner = (text) => ({ text, target: n[this.storyOwner()].root.position });
    switch (s.step) {
      case 0: return owner('Say hi to Nana Pearl by the fountain');
      case 1: {
        if (this.stepDone()) return owner('Show Nana Pearl your treasures');
        if (full) return { text: 'Your bag is full! Off to the Workshop', target: t.workshopDoor };
        return { text: `Find 3 treasures for Nana (${Math.max(0, state.goals.found - s.snap)}/3)`, target: 'loot' };
      }
      case 2: return owner('Meet Leo the skater near Button Box');
      case 3: {
        if (this.stepDone()) return owner('Bring the cape to Leo');
        const hasFabric = state.bag.some((id) => ITEMS[id].kind === 'fabric');
        if (!hasFabric && !full) return { text: 'Find some fabric for Leo\'s cape', target: 'loot' };
        return { text: 'Sew a Cape for Leo in the Workshop', target: t.workshopDoor };
      }
      case 4: return owner('Help Poppy by the pink house');
      case 5: return s.dogFollow ? owner('Bring Biscuit home to Poppy') : { text: 'Find Biscuit the puppy in the park', target: n.biscuit.root.position };
      case 6: return owner('Say hi to Mr. Bo at Button Box');
      case 7: {
        if (this.stepDone()) return owner('Tell Mr. Bo what you bought');
        if (state.sparkles < 4) return { text: 'Win sparkles at the Starlight Runway', target: t.runwayDoor };
        return { text: 'Buy something at Button Box', target: t.storeDoor };
      }
      case 8: return owner('Meet Coco the Poodle at the Starlight Runway');
      case 9: return this.stepDone() ? owner('Tell Coco about your show') : { text: 'Put on a show at the Starlight Runway', target: t.runwayDoor };
      case 10: return owner('Tell Nana Pearl the big news!');
      default: return null;
    }
  }

  // ---------- every frame ----------
  update(dt, t) {
    const girl = this.game.girl.root.position;
    const talkingTo = this.talkingTo;
    for (const npc of Object.values(this.npcs)) {
      const r = npc.root, p = r.position;
      const d = Math.hypot(girl.x - p.x, girl.z - p.z);
      r.visible = d < 52;
      let speed = 0;
      const faceGirl = talkingTo === npc || (d < 4.2 && npc.pose !== 'skate');
      const toGirl = Math.atan2(girl.x - p.x, girl.z - p.z);

      if (npc.pose === 'dog') speed = this.updateDog(npc, dt, t, girl, d);
      else if (npc.path && talkingTo !== npc && d > (npc.pose === 'skate' ? 3.6 : 2.8)) {
        const [tx, tz] = npc.path[npc.wp];
        const dx = tx - p.x, dz = tz - p.z, dist = Math.hypot(dx, dz);
        if (dist < 0.3) {
          if (npc.pose === 'skate') { npc.dir = npc.wp === 0 ? 1 : -1; npc.wp = npc.wp === 0 ? 1 : 0; npc.pause = 0.6; } else npc.wp = (npc.wp + 1) % npc.path.length;
        } else if ((npc.pause -= dt) <= 0) {
          const v = Math.min(npc.speed, dist / dt);
          p.x += (dx / dist) * v * dt; p.z += (dz / dist) * v * dt;
          turnTo(r, Math.atan2(dx, dz), dt, npc.pose === 'skate' ? 5 : 8);
          speed = npc.speed / 4;
        }
      }
      if (npc.pose !== 'dog') {
        if (faceGirl && npc.pose !== 'sit') turnTo(r, toGirl, dt, 6);
        else if (!npc.path && npc.pose !== 'sit') turnTo(r, npc.rot, dt, 3);
        // head follows you when you're close (or the person is seated)
        let rel = toGirl - r.rotation.y; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
        npc.person.lookYaw = d < 6 ? THREE.MathUtils.clamp(rel, -1.1, 1.1) : 0;
        npc.person.update(dt, speed, npc.pose === 'walk' ? 'stand' : npc.pose);
      }
      if (npc.col) { npc.col.x = p.x; npc.col.z = p.z; }
      // a puppy trotting at your heels shouldn't steal the talk button from Poppy
      npc.spot.ready = !(npc.id === 'biscuit' && state.story.dogFollow);
      // greet the player once when they come near
      if (d < 4 && !npc.greeted) { npc.greeted = true; if (npc.pose !== 'dog') npc.person.wave = 1.2; else npc.person.hop = 0.6; }
      if (d > 9) npc.greeted = false;
      if (npc.cool > 0) npc.cool -= dt;
      // bubble
      const mk = talkingTo ? null : this.marker(npc.id);
      npc.bubble.visible = !!mk && r.visible;
      if (mk) {
        if (npc.bubble.userData.mk !== mk) { npc.bubble.material.map = bubbleTexture(mk); npc.bubble.material.needsUpdate = true; npc.bubble.userData.mk = mk; }
        const top = npc.person.topY * (npc.look.kind === 'dog' ? 1 : (npc.scale || 1)) + (npc.pose === 'sit' ? -0.27 : 0) + (npc.pose === 'skate' ? 0.12 : 0);
        npc.bubble.position.set(p.x, top + 0.45 + Math.sin(t * 3 + p.x) * 0.08, p.z);
      }
    }
  }

  updateDog(npc, dt, t, girl, d) {
    const s = state.story, p = npc.root.position, per = npc.person;
    per.happy = s.dogFollow || s.step >= 6;
    let speed = 0, target = null;
    if (s.dogFollow) {
      if (d > 18) { p.set(girl.x + 1, 0, girl.z + 1); }
      if (d > 1.7) target = girl;
    } else if (this.talkingTo === npc) {
      turnTo(npc.root, Math.atan2(girl.x - p.x, girl.z - p.z), dt, 6);
    } else {
      // lost: chase an imaginary butterfly in little circles. Home: potter around Poppy.
      const home = s.step >= 6 ? this.npcs.poppy.root.position.clone().add(new THREE.Vector3(1.3, 0, 1)) : npc.pos;
      const a = t * 0.6;
      const goal = new THREE.Vector3(home.x + Math.cos(a) * 1.4, 0, home.z + Math.sin(a) * 1.4);
      if (d < 3.5) turnTo(npc.root, Math.atan2(girl.x - p.x, girl.z - p.z), dt, 5); else target = goal;
    }
    if (target) {
      const dx = target.x - p.x, dz = target.z - p.z, dist = Math.hypot(dx, dz);
      const v = s.dogFollow ? Math.min(6.5, dist * 2.5) : 1.3;
      if (dist > 0.1) { p.x += (dx / dist) * v * dt; p.z += (dz / dist) * v * dt; turnTo(npc.root, Math.atan2(dx, dz), dt, 8); speed = v / 4; }
      this.town.collide(p, 0.3);
    }
    per.update(dt, speed);
    return speed;
  }

  // Camera framing both of them while they chat
  shot() {
    const s = this.shotState;
    if (!s) return null;
    return s;
  }

  // ---------- conversations ----------
  async talk(npc) {
    if (this.talkingTo) return;
    const game = this.game;
    this.talkingTo = npc;
    game.talking = true;
    // face each other and frame them both
    const g = game.girl.root.position, p = npc.root.position;
    game.girl.root.rotation.y = Math.atan2(p.x - g.x, p.z - g.z);
    const mid = new THREE.Vector3().addVectors(g, p).multiplyScalar(0.5);
    const dir = new THREE.Vector3().subVectors(p, g).setY(0).normalize();
    let side = new THREE.Vector3(-dir.z, 0, dir.x);
    if (side.dot(new THREE.Vector3().subVectors(game.cameraPos(), mid)) < 0) side.negate();
    const gap = Math.max(2.2, g.distanceTo(p));
    this.shotState = { pos: this.findShot(mid, side, dir, gap), target: mid.clone().setY(0.75) };
    // if the girl has a talking face (character detail work), let her look at them and smile
    const head = npc.person.head.getWorldPosition(new THREE.Vector3());
    game.girl.lookAt?.(head);
    game.girl.setExpression?.('grin', 2);
    openTalk({ name: npc.name, role: npc.role, portrait: npc.portrait, voice: npc.voice, color: npc.color, npc });
    try { await this.script(npc); } finally {
      closeTalk();
      game.girl.lookAt?.(null);
      this.talkingTo = null;
      this.shotState = null;
      game.talking = false;
      save();
      game.refreshHud();
    }
  }

  // Pick a camera spot that sees both of them: side-on if we can, never through a wall, tree or lamp post.
  findShot(mid, side, dir, gap) {
    const cols = this.town.colliders.filter((c) => !Object.values(this.npcs).some((n) => n.col === c));
    const hit = (x, z) => cols.some((c) => (c.r !== undefined ? Math.hypot(x - c.x, z - c.z) < c.r + (c.r > 0.5 ? 1.1 : 0.35) : x > c.minX - 0.3 && x < c.maxX + 0.3 && z > c.minZ - 0.3 && z < c.maxZ + 0.3));
    const clear = (cam) => { for (let k = 2; k <= 14; k++) { const f = k / 14; if (hit(mid.x + (cam.x - mid.x) * f, mid.z + (cam.z - mid.z) * f)) return false; } return true; };
    const base = Math.atan2(side.x, side.z);
    for (const dist of [2.6 + gap * 0.9, 3 + gap * 0.5]) {
      for (const off of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, Math.PI, Math.PI + 0.4, Math.PI - 0.4, 1.4, -1.4]) {
        const a = base + off;
        const cam = mid.clone().add(new THREE.Vector3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(dist)).addScaledVector(dir, -0.4 * Math.cos(off)).setY(2.1);
        if (clear(cam)) return cam;
      }
    }
    return mid.clone().addScaledVector(side, 2.6 + gap * 0.9).setY(2.4);
  }

  reward(n) {
    state.sparkles += n;
    save();
    this.game.refreshHud();
    sfx('buy');
    toast(`<b>+${n} ✦ sparkles!</b>`, 2200);
  }

  next(step, snap = 0) { state.story.step = step; state.story.snap = snap; save(); }

  async script(npc) {
    const s = state.story, me = state.name || 'friend', id = npc.id, girl = this.game.girl, per = npc.person;
    if (this.storyOwner() === id) {
      switch (s.step) {
        case 0: {
          per.wave = 1.2;
          await say('Oh! Hello there, sweet pea. I\'m Nana Pearl.');
          await say('For fifty years I sewed every costume for the Starlight Runway!');
          await say(`But my fingers are tired now, and ${TOWN} needs a brand new designer...`);
          let c = await ask(`Would you like to be ${TOWN}'s new fashion designer?`, ['Yes, I\'d love to!', 'What does a designer do?']);
          if (c === 1) {
            await say('A designer dreams up clothes, then makes them real! Capes, tutus, crowns... anything!');
            await ask('So, will you try? I just know you\'ll be wonderful.', ['Yes! Let\'s go!']);
          }
          girl.celebrate = 1; girl.setExpression?.('cheer', 2); sfx('fanfare');
          await say('Wonderful! Every designer starts with treasures.');
          await say('Look for sparkly rings around bins and closets, and little gift bundles on the ground.');
          await say('Find 3 treasures, then come back and show me!');
          this.next(1, state.goals.found);
          return;
        }
        case 1: {
          if (!this.stepDone()) { await say(`Keep looking, dear! Sparkly rings mean treasure. You have ${state.goals.found - s.snap} of 3.`); return; }
          await say('Ooh, look at those! You have a real eye for treasure.');
          this.reward(5);
          await say('Here are 5 sparkles to start your very own design business.');
          await say('Now, my friend Leo needs help. He\'s zooming around on his skateboard near Button Box. Go say hi!');
          this.next(2);
          return;
        }
        case 2: {
          per.hop = 0.5;
          await say('Whoa, hi! I\'m Leo! Watch this trick!');
          await say('...Okay, I almost fell. But it was still cool, right?');
          await say('There\'s a big skate show on Saturday, and I want to look like a SUPERHERO.');
          await ask('Can you make me a cape? Pleeeease?', ['Of course I can!', 'A superhero cape? Yes!']);
          await say('YES! Go to the Workshop. It\'s the purple building with the giant spool of thread on top.');
          await say('You can sew a cape from any fabric. Surprise me!');
          this.next(3, capes());
          return;
        }
        case 3: {
          if (!this.stepDone()) { await say('Is my cape ready yet? The Workshop is the purple building with the spool on top!'); return; }
          const cape = [...state.made].reverse().find((m) => m.piece === 'cape');
          s.leoCape = ITEMS[cape?.item]?.color || '#ff5fa2';
          per.addCape(s.leoCape);
          per.hop = 0.8; sfx('fanfare');
          girl.setExpression?.('grin', 3);
          await say('Is that... MY CAPE?! It\'s AMAZING!');
          await say('I\'m the fastest superhero in the whole town now. Zoom!');
          this.reward(8);
          await say('Here, take 8 sparkles. You earned them!');
          await say('Oh! I almost forgot. My aunt Poppy is super sad. Her puppy ran away! She\'s by the pink house.');
          this.next(4);
          return;
        }
        case 4: {
          await say('Oh, hello... I\'m Poppy.');
          await say('My puppy Biscuit chased a butterfly and ran away!');
          await say('He has golden fur and a pink collar. I think he ran toward the park with the pond.');
          await ask('Could you help me find him?', ['I\'ll find him!', 'Don\'t worry, Poppy!']);
          await say('Thank you! When you find him, give him a pat. He\'ll follow you home.');
          this.next(5);
          return;
        }
        case 5: {
          if (id === 'poppy') {
            if (!s.dogFollow) { await say('Biscuit loves the park by the pond. Can you look there? Follow the yellow arrow!'); return; }
            // Biscuit is home!
            s.dogFollow = false;
            this.npcs.biscuit.person.hop = 1.2;
            per.hop = 1; sfx('fanfare');
            await say('BISCUIT! You found him!');
            await say('(Biscuit jumps into Poppy\'s arms and licks her nose.)');
            this.reward(10);
            await say(`Thank you so, so much, ${me}! Here are 10 sparkles.`);
            this.npcs.biscuit.person.bowGroup.visible = true;
            await say('And look, I tied a little bow on him. Doesn\'t he look fancy?');
            await say('Mr. Bo at Button Box was asking about you. I think he has a surprise!');
            this.next(6);
            return;
          }
          per.hop = 1;
          await say('Woof! Woof woof!');
          await say('(Biscuit wags his tail so fast that his whole body wiggles!)');
          await ask('Biscuit looks a little lost.', ['Come on, Biscuit! Let\'s go home!']);
          s.dogFollow = true; save();
          sfx('pickup');
          toast('<b>Biscuit is following you!</b><br>Take him to Poppy.', 3000);
          return;
        }
        case 6: {
          // Mr. Bo
          await say('Well, hello there! I\'m Mr. Bo, and Button Box is my shop.');
          await say('Buttons, ribbons, and the shiniest fabrics in town!');
          await say('Leo told me all about his cape. A real designer in town! This is for you.');
          if (state.bag.length < capacity()) { state.bag.push('pink_ribbon'); sfx('pickup'); toast('<b>You got Pink Ribbon!</b>', 2200); this.game.refreshHud(); } else this.reward(4);
          await say('Now, come inside and spend your sparkles on something special. Go on, try it!');
          this.next(7, state.goals.bought);
          return;
        }
        case 7: {
          if (!this.stepDone()) {
            await say(state.sparkles < 4 ? 'Hmm, you need a few more sparkles. The runway show gives you sparkles!' : 'Come on in! The door is right over here.');
            return;
          }
          per.hop = 0.5;
          await say('Ooh, great choice! You really have style.');
          await say('Psst... Coco the Poodle is a judge at the Starlight Runway. She wants to meet you!');
          this.next(8);
          return;
        }
        case 8: {
          per.wave = 1.2;
          await say('Bonjour, darling! I am Coco, the most fabulous judge in town.');
          await say(`Everybody is talking about you, ${me}!`);
          const c = await ask('Will you walk in my night show and dazzle us all?', ['Yes! I\'m ready!', 'I\'m a little nervous...']);
          if (c === 1) await say('Oh, darling, everyone gets nervous! Just smile and strut. You will sparkle.');
          await say('Put on your best outfit, then walk through the big yellow door!');
          this.next(9, state.goals.shows);
          return;
        }
        case 9: {
          if (!this.stepDone()) { await say('The stage is waiting, darling! Just through the big yellow door.'); return; }
          per.hop = 0.8; sfx('applause');
          await say('Magnifique! You were a true star up there!');
          this.reward(10);
          await say('Here are 10 sparkles. Now go and tell Nana Pearl. She will be so proud!');
          this.next(10);
          return;
        }
        case 10: {
          await say('I watched your show from the very front row... I\'m so proud of you!');
          await say(`${TOWN} has a real designer again.`);
          sfx('fanfare'); confetti(); girl.celebrate = 2; girl.spin = 1.2; girl.setExpression?.('proud', 4);
          await say(`${me}, I name you ${TOWN}'s STAR DESIGNER!`);
          this.reward(20);
          await say('Here are 20 sparkles. Keep making beautiful things, every single day.');
          await say('And look out for neighbours with a pink heart bubble. They\'d love your help!');
          this.next(11);
          return;
        }
      }
    }
    const w = this.wishOf(id);
    if (w) {
      const it = ITEMS[w.item];
      if (!w.asked) {
        await say(`Oh, ${me}! I have a wish. I\'d love some ${it.name} for ${npc.wishFor}.`);
        const c = await ask(`Could you find some for me? Try ${WHERE[it.where]}.`, ['I\'ll find some!', 'Maybe later']);
        if (c === 0) { w.asked = true; save(); await say('Thank you! Come back when you have it.'); }
        else await say('That\'s okay! Come back any time.');
        return;
      }
      const i = state.bag.indexOf(w.item);
      if (i >= 0) {
        state.bag.splice(i, 1);
        delete state.story.wishes[id];
        npc.cool = 90;
        per.hop = 0.8;
        await say(`You brought ${it.name}! It\'s perfect, thank you!`);
        this.reward(4);
        await say('Here are 4 sparkles for being such a kind neighbour.');
        return;
      }
      await say(`Still looking for ${it.name}? Try ${WHERE[it.where]}!`);
      return;
    }
    // plain chit-chat
    if (id === 'biscuit' && s.step < 5) { await say('Woof? (This puppy seems far from home. Maybe someone in town is looking for him.)'); return; }
    await say(npc.chat[npc.chatI++ % npc.chat.length]);
  }

  // ---------- portraits for the talk box ----------
  // Renders each face once, while the loading screen is still up.
  makePortraits(renderer, env) {
    const S = 160;
    const pr = renderer.getPixelRatio();
    const size = renderer.getSize(new THREE.Vector2());
    if (size.x < S || size.y < S) return;
    const scene = new THREE.Scene();
    scene.environment = env;
    scene.environmentIntensity = 0.7;
    scene.add(new THREE.HemisphereLight('#ffffff', '#ffd6e8', 1.2));
    const key = new THREE.DirectionalLight('#fff4e6', 2.4); key.position.set(1.5, 2.5, 3); scene.add(key);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 20);
    const out = document.createElement('canvas'); out.width = out.height = 256;
    const ctx = out.getContext('2d');
    renderer.setScissorTest(true);
    renderer.setScissor(0, 0, S, S);
    renderer.setViewport(0, 0, S, S);
    for (const npc of Object.values(this.npcs)) {
      const r = npc.root, parent = r.parent, pos = r.position.clone(), rot = r.rotation.y;
      scene.add(r);
      r.position.set(0, 0, 0); r.rotation.y = 0;
      npc.person.lookYaw = 0; npc.person.head.rotation.set(0, 0, 0);
      npc.person.update(0.016, 0, npc.pose === 'sit' ? 'stand' : npc.pose);
      r.updateMatrixWorld(true);
      const h = npc.person.head.getWorldPosition(new THREE.Vector3());
      const sc = r.scale.x;
      if (npc.look.kind === 'dog') { cam.position.set(h.x + 0.35, h.y + 0.08, h.z + 0.95); cam.lookAt(h.x, h.y - 0.02, h.z); }
      else { const c = h.clone().add(new THREE.Vector3(0, 0.2 * sc, 0)); cam.position.set(c.x + 0.25 * sc, c.y + 0.05 * sc, c.z + 1.25 * sc); cam.lookAt(c.x, c.y - 0.04 * sc, c.z); }
      scene.background = new THREE.Color(npc.bg);
      renderer.render(scene, cam);
      ctx.clearRect(0, 0, 256, 256);
      ctx.drawImage(renderer.domElement, 0, renderer.domElement.height - S * pr, S * pr, S * pr, 0, 0, 256, 256);
      npc.portrait = out.toDataURL('image/png');
      parent.add(r); r.position.copy(pos); r.rotation.y = rot;
    }
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, size.x, size.y);
  }
}

function capes() { return state.made.filter((m) => m.piece === 'cape').length; }

function turnTo(obj, yaw, dt, rate) {
  let d = yaw - obj.rotation.y;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  obj.rotation.y += d * (1 - Math.exp(-dt * rate));
}

