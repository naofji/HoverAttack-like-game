// 母艦の甲板・敵の頭の上を A/D で歩くと、歩きの姿勢が進むこと。
// 甲板の上には足元の探りが無く毎フレーム「着地」し直すので、着地のたびに
// walkFrame を直立（2）に戻していたころは 2223 の繰り返しになり、滑って見えた。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Player } from '../src/js/entities/Player.js';
import { CARRIER_WIDTH, CARRIER_HEIGHT, PLAYER_MAX_SPEED, GRAVITY } from '../src/js/utils/Constants.js';

const openMap = { isSolidAtPixel: () => false, isSolidPoint: () => false, hasShapedTileIn: () => false };

/** 足場（top）の上に立たせて、右へ歩かせた 24 フレームぶんの walkFrame を返す。 */
function walkFrames(game, top, startX) {
  const p = Object.create(Player.prototype);
  p.game = game;
  p.width = 16; p.height = 20;
  p.y = top - p.height; p.vy = 0;
  p.docked = false; p.onGround = true; p.facingRight = true;
  p.walkFrame = 2; p.walkTimer = 0;
  p.motion = { speed: 1, gravity: 1 };
  const frames = [];
  for (let i = 0; i < 24; i++) {
    // 甲板の幅は狭いので、毎フレーム同じ位置へ戻して歩き続けさせる（姿勢だけを見る）
    p.x = startX;
    p.vx = PLAYER_MAX_SPEED;
    p.vy += GRAVITY;
    p._moveAndCollide();
    assert.equal(p.onGround, true, '足場に乗り続けている');
    p._updateWalkAnimation();
    frames.push(p.walkFrame);
  }
  return frames;
}

/** 歩きの4つの姿勢を全部通っていれば歩いている。滑っていた頃は 2 と 3 しか出なかった。 */
function assertWalks(frames) {
  assert.deepEqual([...new Set(frames)].sort(), [0, 1, 2, 3], `姿勢: ${frames.join('')}`);
}

test('母艦の甲板の上を歩くと、歩きの姿勢が順に進む', () => {
  const carrier = { x: 100, y: 200, width: CARRIER_WIDTH, height: CARRIER_HEIGHT, vx: 0, vy: 0,
    alive: true, platformLeft: 16, platformRight: 48 };
  assertWalks(walkFrames({ map: openMap, carrier, enemies: [] }, carrier.y, carrier.x + 24));
});

test('敵の頭の上を歩くと、歩きの姿勢が順に進む', () => {
  const enemy = { x: 100, y: 200, width: 40, height: 30, vx: 0, alive: true };
  assertWalks(walkFrames({ map: openMap, carrier: null, enemies: [enemy] }, enemy.y, enemy.x + 10));
});
