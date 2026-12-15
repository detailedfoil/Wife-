/* British DLC: Pothole Patrol. The puzzle, clock, Easy Mode saves and payout all belong to puff. */
(function (PN) {
  'use strict';
  const G = PN.Games, game = G.ext.puff, tr = PN.L;
  if (!PN.Theme?.geezer || !game?.useSkin) return;

  PN.GAMES.puff.preview = 'pothole';
  Object.assign(PN.Theme.words, {
    'Puffer Sweeper': ['Pothole Patrol', 'Kuoppapartio'],
    'Minesweeper-style game. Find and flag the pufferfish.': ['Check the puddles. Cone off the potholes and uncover every safe patch of road.', 'Tutki lätäköt. Merkitse kuopat kartioilla ja avaa kaikki turvalliset ruudut.'],
    'to clear the ice': ['to reopen the road', 'tien avaamiseen'],
    'Pufferfish': ['Cones', 'Kartioita'],
    'Tap any tile to start. Hold a tile to flag it.': ['Tap a puddle to start. Hold to drop a cone.', 'Aloita napauttamalla lätäkköä. Aseta kartio painamalla pitkään.'],
    'Pufferfish spotted and flagged!': ['Dave spotted it! Cone down.', 'Dave huomasi kuopan ja merkitsi sen!'],
    'Pufferfish!': ['That was repaired Tuesday.', 'Sehän korjattiin tiistaina.'],
    'You woke a pufferfish. No coins this time.': ['Dave’s got a boot full of water. No coins this time.', 'Daven saapas on täynnä vettä. Ei kolikoita tällä kertaa.'],
    'All clear!': ['Road open!', 'Tie auki!'],
    'road|Reveal': ['Reveal', 'Avaa'],
    'road|Cone': ['Cone', 'Kartio'],
    'road|Puddle': ['Puddle', 'Lätäkkö'],
    'road|Clear': ['Clear road', 'Ehjä tie'],
    'road|Hole': ['Pothole', 'Kuoppa'],
    'road|Start': ['Tap any puddle. The first one’s safe.', 'Napauta lätäkköä. Eka on turvallinen.'],
    'road|Goal': ['Clear the safe patches quickly for more coins.', 'Saat nopeudesta lisää kolikoita.'],
    'road|Count': ['Count nearby holes, including diagonals.', 'Luku kertoo viereiset kuopat, myös vinottain.'],
    'road|Mark': ['Hold a puddle or switch to Cone to mark it.', 'Paina pitkään tai valitse Kartio.'],
  });
  G.TUTORIALS.puff = {
    start: { do: 'tap', target: '#puffBoard .pf-c', glow: '#puffBoard .pf-grid', lines: ['road|Start', 'road|Goal'] },
    open: { lines: ['road|Count', 'road|Mark'] },
  };

  const hud = document.getElementById('gamehud'), top = hud.querySelector('.g-top');
  const scene = document.createElement('div');
  scene.className = 'pp-scene';
  scene.setAttribute('aria-hidden', 'true');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Each droplet follows a different arc. Anchor to the struck cell and to Dave's boot, even on rotation.
  function splash(parent, boot) {
    if (reduce.matches) return;
    const burst = document.createElement('span');
    burst.className = 'pp-burst';
    burst.setAttribute('aria-hidden', 'true');
    parent.appendChild(burst);
    const scale = boot ? parent.clientWidth * .11 : parent.clientWidth;
    for (let n = 0; n < 16; n++) {
      const drop = document.createElement('i');
      burst.appendChild(drop);
      const dx = (n % 2 ? 1 : -1) * (.2 + Math.random()) * scale, dy = (.55 + Math.random()) * scale;
      const frames = [];
      for (let f = 0; f <= 10; f++) {
        const t = f / 10;
        frames.push({ transform: 'translate(' + dx * t + 'px,' + (4 * dy * t * (t - 1)) + 'px)', opacity: Math.min(1, 3 - 3 * t) });
      }
      drop.animate(frames, { duration: 420 + 210 * dy / scale, delay: n * 5 + (boot ? 110 : 0), easing: 'linear' });
    }
    setTimeout(() => burst.remove(), 1000);
  }

  game.useSkin({
    // The street is drawn by the HUD. No lake, fish or 3D actor to render behind it.
    view() {
      const stage = new THREE.Scene();
      stage.background = new THREE.Color(0x212129);
      return { scene: stage, camera: new THREE.PerspectiveCamera() };
    },
    start(board) {
      hud.classList.add('pp');
      hud.prepend(scene);
      top.appendChild(board.querySelector('.pf-prize'));
      board.querySelector('.pf-tip').setAttribute('role', 'status');
    },
    stop() {
      document.querySelector('#puffBoard .pf-bar').prepend(top.querySelector('.pf-prize'));
      scene.remove();
      hud.classList.remove('pp', 'pp-won', 'pp-lost');
    },
    controls(buttons) {
      buttons[0].textContent = tr('road|Reveal');
      buttons[1].textContent = tr('road|Cone');
    },
    tile(c) {
      const label = c.classList.contains('flag') ? 'road|Cone' : c.classList.contains('open') ? 'road|Clear' : 'road|Puddle';
      c.setAttribute('aria-label', c.textContent || tr(label));
    },
    finish(won, tile) {
      hud.classList.add(won ? 'pp-won' : 'pp-lost');
      if (won) {
        // Run the council's new white line straight across a coned-off pothole.
        const grid = hud.querySelector('.pf-grid'), cones = grid.querySelectorAll('.flag');
        const side = Math.sqrt(grid.childElementCount);
        const row = Math.floor(+cones[Math.floor(cones.length / 2)].dataset.i / side);
        grid.style.setProperty('--stripe', (row + .5) / side * 100 + '%');
        return;
      }
      hud.querySelectorAll('.pf-c.puff').forEach(c => c.setAttribute('aria-label', tr('road|Hole')));
      PN.Audio.play('splash');
      splash(tile, false);
      splash(scene, true);
    },
  });
})(window.PN);
