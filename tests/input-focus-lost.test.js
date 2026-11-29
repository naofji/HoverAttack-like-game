// フォーカスを失ったときの入力の解放とポーズ。
// keyup はフォーカスを持つアプリへ送られるので、移動キーを押したまま他のアプリへ
// フォーカスを取られると keys が true のまま残り、自機が流れ続けた（Windows で実際に発生）。
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Input } from '../src/js/utils/Input.js';
import { Game } from '../src/js/main.js';
import { DEFAULT_SETTINGS } from '../src/js/utils/settings.js';

let savedWindow, savedDocument;

/** window / document の代わり。本物の EventTarget なので addEventListener の経路をそのまま通る。 */
beforeEach(() => {
  savedWindow = globalThis.window;
  savedDocument = globalThis.document;
  globalThis.window = new EventTarget();
  const doc = new EventTarget();
  doc.visibilityState = 'visible';
  globalThis.document = doc;
});
afterEach(() => {
  globalThis.window = savedWindow;
  globalThis.document = savedDocument;
});

const canvas = { width: 960, height: 540, getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 540 }) };

function key(type, code) {
  const e = new Event(type);
  e.code = code; e.key = code; e.repeat = false; e.preventDefault = () => {};
  window.dispatchEvent(e);
}

test('押したままフォーカスを失うと、keyup が来なくてもキーは離された扱いになる', () => {
  const input = new Input(canvas);
  key('keydown', 'KeyD');
  input.endFrame();
  assert.equal(input.isKeyDown('KeyD'), true);
  window.dispatchEvent(new Event('blur'));
  assert.equal(input.isKeyDown('KeyD'), false);
});

test('フォーカスを失うとマウスのボタンも離された扱いになる（従来どおり）', () => {
  const input = new Input(canvas);
  const e = new Event('mousedown'); e.button = 0;
  window.dispatchEvent(e);
  assert.equal(input.mouse.left, true);
  window.dispatchEvent(new Event('blur'));
  assert.equal(input.mouse.left, false);
});

test('ページが隠れたときもキーは離された扱いになる', () => {
  const input = new Input(canvas);
  key('keydown', 'ArrowLeft');
  document.visibilityState = 'hidden';
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(input.isKeyDown('ArrowLeft'), false);
});

test('ページが見えるようになっただけではキーを消さない', () => {
  const input = new Input(canvas);
  key('keydown', 'KeyA');
  document.dispatchEvent(new Event('visibilitychange'));  // visible のまま
  assert.equal(input.isKeyDown('KeyA'), true);
});

test('戻ってから押し直すと「押した」が立つ', () => {
  const input = new Input(canvas);
  key('keydown', 'KeyP');
  input.endFrame();
  window.dispatchEvent(new Event('blur'));
  input.endFrame();
  key('keydown', 'KeyP');
  assert.equal(input.isKeyPressed('KeyP'), true);
});

test('フォーカスを失うと onFocusLost が呼ばれる', () => {
  const input = new Input(canvas);
  let calls = 0;
  input.onFocusLost = () => { calls++; };
  window.dispatchEvent(new Event('blur'));
  assert.equal(calls, 1);
});

/** _pauseOnFocusLost を呼べる最小の game。 */
function makeGame(state) {
  const g = Object.create(Game);
  g.gameState = state;
  g.settings = { ...DEFAULT_SETTINGS };
  g.settingsReturnTo = null;
  return g;
}

test('プレイ中にフォーカスを失うとポーズ（設定画面）に入り、戻り先はプレイ中', () => {
  const g = makeGame('playing');
  g._pauseOnFocusLost();
  assert.equal(g.gameState, 'settings');
  assert.equal(g.settingsReturnTo, 'playing');
});

test('すでにポーズ中なら戻り先を書き換えない', () => {
  const g = makeGame('settings');
  g.settingsReturnTo = 'playing';
  g._pauseOnFocusLost();
  assert.equal(g.gameState, 'settings');
  assert.equal(g.settingsReturnTo, 'playing');
});

for (const state of ['title', 'gameover', 'mission_clear', 'ranking_entry', 'stage_select']) {
  test(`${state} ではフォーカスを失っても画面を変えない`, () => {
    const g = makeGame(state);
    g._pauseOnFocusLost();
    assert.equal(g.gameState, state);
  });
}
