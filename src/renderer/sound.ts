// Web Audio API によるサウンドエンジン（T26）
// AudioContext + OscillatorNode + GainNode でビープ音を生成する

import type { SoundSettings } from '../shared/types'

type SoundType = SoundSettings['workEndSound']

let audioCtx: AudioContext | null = null

// AudioContext を取得（未初期化または閉じられている場合は再作成）
function getAudioContext(): AudioContext {
  if (!audioCtx || audioCtx.state === 'closed') {
    audioCtx = new AudioContext()
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume()
  }
  return audioCtx
}

// 単音を鳴らす内部関数
function playTone(
  ctx: AudioContext,
  frequency: number,
  duration: number,
  startTime: number,
  gain: number
): void {
  const oscillator = ctx.createOscillator()
  const gainNode = ctx.createGain()

  oscillator.connect(gainNode)
  gainNode.connect(ctx.destination)

  oscillator.type = 'sine'
  oscillator.frequency.value = frequency

  // エンベロープ: 指定 gain から 0 へ指数的にフェードアウト
  gainNode.gain.setValueAtTime(gain, startTime)
  gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + duration)

  oscillator.start(startTime)
  oscillator.stop(startTime + duration)
}

// セッション完了音を再生（T26）
// volume: 0〜100
export function playSound(type: SoundType, volume: number): void {
  const ctx = getAudioContext()
  const gain = (volume / 100) * 0.5 // 最大 gain 0.5（過大音量防止）
  const now = ctx.currentTime

  switch (type) {
    case 'beep-high':
      // 880Hz, 0.3s
      playTone(ctx, 880, 0.3, now, gain)
      break
    case 'beep-low':
      // 440Hz, 0.3s
      playTone(ctx, 440, 0.3, now, gain)
      break
    case 'double-beep':
      // 660Hz × 2（50ms 間隔）
      playTone(ctx, 660, 0.15, now, gain)
      playTone(ctx, 660, 0.15, now + 0.2, gain)
      break
  }
}

// ティック音を再生（T27）
// タイマー動作中に毎秒呼び出す小さな時計音
// volume: 0〜100
export function playTick(volume: number): void {
  const ctx = getAudioContext()
  const gain = (volume / 100) * 0.12 // ティックは小さめ
  const now = ctx.currentTime

  playTone(ctx, 600, 0.04, now, gain)
}
