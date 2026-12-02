# Prism Break

An original arcade game for make.fun's best-arcade-game bounty: a
Breakout-style game with a twist. Break the shards, bend the ball,
chase the combo.

- **Prism bricks** shatter the ball into two. **Gravity bricks** bend
  nearby balls toward themselves. **Twin shards** take two hits.
- Falling capsules: **W** wide paddle, **M** multiball, **S** slow ball,
  **+** extra life.
- Combo multiplier up to x5 for breaking shards without touching the
  paddle; edge saves pay +25.
- 6 hand-drawn waves, escalating ball speed, 3 lives, synthesized
  WebAudio sound (no audio files), mouse or arrow-key control.

Play it: serve `game/` with any static server and open `index.html`.
Screenshots are staged renders of the game's own code via
`?shot=start|play|end&seed=1`.

Entry program: `main.ts` (Node 22, standard library only) copies
`game/` + `screenshots/` to `/output` and writes `dossier.json`.
