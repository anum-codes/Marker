import { NarrationSegment } from '../lesson-schema/schema.ts';
import { WordTiming } from '../stage-engine/timeline.ts';
import { cleanForSpeech, stripVocalTags } from './speech-text.ts';

export interface ParsedWavPcm {
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
  samples: Int16Array;
  durationMs: number;
}

/**
 * Scans RIFF/WAVE chunks cleanly so extra chunks (LIST, fact, etc.) never corrupt audio or duration reads.
 */
export function parseWavBuffer(wavBuffer: Buffer): ParsedWavPcm {
  let sampleRate = 24000;
  let channels = 1;
  let bitsPerSample = 16;
  let dataOffset = Math.min(44, wavBuffer.length);
  let dataSize = Math.max(0, wavBuffer.length - dataOffset);

  if (
    wavBuffer.length >= 12 &&
    wavBuffer.toString('ascii', 0, 4) === 'RIFF' &&
    wavBuffer.toString('ascii', 8, 12) === 'WAVE'
  ) {
    let offset = 12;
    let foundData = false;
    while (offset + 8 <= wavBuffer.length) {
      const chunkId = wavBuffer.toString('ascii', offset, offset + 4);
      const chunkSize = wavBuffer.readUInt32LE(offset + 4);
      const bodyStart = offset + 8;
      if (chunkId === 'fmt ' && bodyStart + 16 <= wavBuffer.length) {
        channels = Math.max(1, wavBuffer.readUInt16LE(bodyStart + 2) || 1);
        sampleRate = Math.max(8000, wavBuffer.readUInt32LE(bodyStart + 4) || 24000);
        bitsPerSample = Math.max(8, wavBuffer.readUInt16LE(bodyStart + 14) || 16);
      } else if (chunkId === 'data') {
        dataOffset = bodyStart;
        dataSize = Math.min(chunkSize, Math.max(0, wavBuffer.length - bodyStart));
        foundData = true;
        break;
      }
      const paddedSize = chunkSize + (chunkSize % 2);
      offset = bodyStart + paddedSize;
      if (paddedSize <= 0) break;
    }
    if (!foundData && wavBuffer.length >= 28) {
      sampleRate = wavBuffer.readUInt32LE(24) || 24000;
    }
  }

  const bytesPerSample = Math.max(1, Math.floor(bitsPerSample / 8));
  const frameBytes = bytesPerSample * channels;
  const numFrames = Math.floor(dataSize / frameBytes);
  const mono = new Int16Array(numFrames);

  for (let i = 0; i < numFrames; i++) {
    let sum = 0;
    for (let ch = 0; ch < channels; ch++) {
      const pos = dataOffset + i * frameBytes + ch * bytesPerSample;
      if (pos + 1 < wavBuffer.length && bitsPerSample === 16) {
        sum += wavBuffer.readInt16LE(pos);
      } else if (pos < wavBuffer.length && bitsPerSample === 8) {
        sum += (wavBuffer.readUInt8(pos) - 128) * 256;
      }
    }
    mono[i] = Math.round(sum / channels);
  }

  const durationMs = Math.max(0, Math.round((numFrames / sampleRate) * 1000));
  return { sampleRate, channels: 1, bitsPerSample: 16, samples: mono, durationMs };
}

function encodeMono16Wav(samples: Int16Array, sampleRate: number): Buffer {
  const dataBytes = samples.length * 2;
  const buffer = Buffer.alloc(44 + dataBytes);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataBytes, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataBytes, 40);
  for (let i = 0; i < samples.length; i++) {
    buffer.writeInt16LE(samples[i], 44 + i * 2);
  }
  return buffer;
}

function resampleLinear(samples: Int16Array, srcRate: number, dstRate: number): Int16Array {
  if (srcRate === dstRate || samples.length === 0) return samples;
  const outLen = Math.max(1, Math.round((samples.length * dstRate) / srcRate));
  const out = new Int16Array(outLen);
  const ratio = srcRate / dstRate;
  for (let i = 0; i < outLen; i++) {
    const pos = i * ratio;
    const lo = Math.floor(pos);
    const hi = Math.min(samples.length - 1, lo + 1);
    const frac = pos - lo;
    out[i] = Math.round(samples[lo] * (1 - frac) + samples[hi] * frac);
  }
  return out;
}

function trimEdgeSilence(samples: Int16Array, sampleRate: number): {
  trimmed: Int16Array;
  leadingActiveMs: number;
  trailingActiveMs: number;
} {
  if (samples.length === 0) {
    return { trimmed: samples, leadingActiveMs: 0, trailingActiveMs: 0 };
  }
  const frameLen = Math.max(1, Math.floor(sampleRate * 0.02));
  const energies: number[] = [];
  for (let offset = 0; offset < samples.length; offset += frameLen) {
    const end = Math.min(samples.length, offset + frameLen);
    let sumSq = 0;
    for (let i = offset; i < end; i++) {
      const n = samples[i] / 32768;
      sumSq += n * n;
    }
    energies.push(Math.sqrt(sumSq / Math.max(1, end - offset)));
  }

  const threshold = 0.011;
  let first = 0;
  while (first < energies.length && energies[first] < threshold) first++;
  let last = energies.length - 1;
  while (last > first && energies[last] < threshold) last--;

  if (first >= energies.length) {
    const fullMs = Math.round((samples.length / sampleRate) * 1000);
    return { trimmed: samples, leadingActiveMs: 0, trailingActiveMs: fullMs };
  }

  const padBefore = Math.floor(sampleRate * 0.045);
  const padAfter = Math.floor(sampleRate * 0.075);
  const startSample = Math.max(0, first * frameLen - padBefore);
  const endSample = Math.min(samples.length, (last + 1) * frameLen + padAfter);
  const sliced = samples.subarray(startSample, endSample);

  const leadingActiveMs = Math.max(0, Math.round(((first * frameLen - startSample) / sampleRate) * 1000));
  const trailingActiveMs = Math.max(
    leadingActiveMs + 120,
    Math.round((((last + 1) * frameLen - startSample) / sampleRate) * 1000)
  );

  return {
    trimmed: sliced,
    leadingActiveMs,
    trailingActiveMs,
  };
}

function computeWordWeights(words: string[]): number[] {
  return words.map((w) => {
    const spoken = cleanForSpeech(w) || w;
    const cleanLen = spoken.replace(/[^a-zA-Z0-9\u0600-\u06FF\u0900-\u097F]/g, '').length;
    const punctPause = /[.!?؟۔]$/.test(w) ? 1.8 : /[,;:،]$/.test(w) ? 0.9 : 0;
    return Math.max(1, Math.ceil(cleanLen / 3)) + punctPause;
  });
}

function distributeWordsInWindow(
  segmentId: string,
  words: string[],
  weights: number[],
  windowStartMs: number,
  windowEndMs: number
): WordTiming[] {
  if (words.length === 0) return [];
  const totalWeight = Math.max(1, weights.reduce((a, b) => a + b, 0));
  const span = Math.max(120, windowEndMs - windowStartMs);
  const timings: WordTiming[] = [];
  let cursor = windowStartMs;

  words.forEach((word, idx) => {
    const dur = Math.max(55, Math.round((weights[idx] / totalWeight) * span));
    const startMs = Math.round(cursor);
    const endMs =
      idx === words.length - 1
        ? Math.max(startMs + 60, Math.round(windowEndMs))
        : Math.min(Math.round(windowEndMs), Math.round(cursor + dur));
    timings.push({ segmentId, wordIndex: idx, word, startMs, endMs });
    cursor += dur;
  });
  return timings;
}

/**
 * Stitches individual per-segment neural TTS WAV clips into ONE seamless WAV buffer
 * with deterministic inter-segment pauses and ZERO cumulative timing drift across segments.
 */
export function stitchSegmentWavClips(
  clips: Array<{ segment: NarrationSegment; wavBuffer: Buffer }>
): { wavBuffer: Buffer; wordTimings: WordTiming[]; durationMs: number } {
  if (clips.length === 0) {
    return { wavBuffer: Buffer.alloc(0), wordTimings: [], durationMs: 0 };
  }

  const parsedFirst = parseWavBuffer(clips[0].wavBuffer);
  const targetRate = parsedFirst.sampleRate || 24000;

  const prepared: Array<{
    segment: NarrationSegment;
    samples: Int16Array;
    leadingActiveMs: number;
    trailingActiveMs: number;
    clipDurationMs: number;
    pauseSamples: number;
  }> = [];

  clips.forEach((clip, idx) => {
    const parsed = parseWavBuffer(clip.wavBuffer);
    const resampled = resampleLinear(parsed.samples, parsed.sampleRate, targetRate);
    const { trimmed, leadingActiveMs, trailingActiveMs } = trimEdgeSilence(resampled, targetRate);
    const clipDurationMs = Math.max(150, Math.round((trimmed.length / targetRate) * 1000));
    const pauseMs =
      idx < clips.length - 1 ? Math.min(420, Math.max(120, clip.segment.pauseAfterMs ?? 280)) : 0;
    const pauseSamples = Math.round((pauseMs / 1000) * targetRate);
    prepared.push({
      segment: clip.segment,
      samples: trimmed,
      leadingActiveMs,
      trailingActiveMs: Math.min(clipDurationMs, trailingActiveMs),
      clipDurationMs,
      pauseSamples,
    });
  });

  const totalSamples = prepared.reduce((acc, p) => acc + p.samples.length + p.pauseSamples, 0);
  const stitchedSamples = new Int16Array(totalSamples);
  const wordTimings: WordTiming[] = [];

  let sampleCursor = 0;
  prepared.forEach((item) => {
    const segStartMs = Math.round((sampleCursor / targetRate) * 1000);
    stitchedSamples.set(item.samples, sampleCursor);
    sampleCursor += item.samples.length + item.pauseSamples;

    const words = stripVocalTags(item.segment.text).split(/\s+/).filter(Boolean);
    const weights = computeWordWeights(words);
    const activeStart = segStartMs + item.leadingActiveMs;
    const activeEnd = segStartMs + Math.max(item.leadingActiveMs + 120, item.trailingActiveMs);
    wordTimings.push(...distributeWordsInWindow(item.segment.id, words, weights, activeStart, activeEnd));
  });

  const wavBuffer = encodeMono16Wav(stitchedSamples, targetRate);
  const durationMs = Math.max(400, Math.round((totalSamples / targetRate) * 1000));
  return { wavBuffer, wordTimings, durationMs };
}

/**
 * Inspects a single WAV buffer from Gemini TTS to measure real audio duration and
 * speech energy silence valleys, snapping segment boundaries to actual breath pauses.
 */
export function alignWordsToWavBuffer(
  wavBuffer: Buffer,
  segments: NarrationSegment[]
): { wordTimings: WordTiming[]; durationMs: number } {
  const parsed = parseWavBuffer(wavBuffer);
  const sampleRate = parsed.sampleRate || 24000;
  const totalSamples = parsed.samples.length;
  const durationMs = Math.max(1200, Math.round((totalSamples / sampleRate) * 1000));

  const frameMs = 20;
  const frameSamples = Math.max(1, Math.floor(sampleRate * (frameMs / 1000)));
  const frameEnergies: number[] = [];
  for (let offset = 0; offset < totalSamples; offset += frameSamples) {
    let sumSq = 0;
    const end = Math.min(totalSamples, offset + frameSamples);
    for (let i = offset; i < end; i++) {
      const sample = parsed.samples[i] / 32768;
      sumSq += sample * sample;
    }
    frameEnergies.push(end > offset ? Math.sqrt(sumSq / (end - offset)) : 0);
  }

  const energyThreshold = 0.012;
  let firstActiveFrame = 0;
  while (firstActiveFrame < frameEnergies.length && frameEnergies[firstActiveFrame] < energyThreshold) {
    firstActiveFrame++;
  }
  let lastActiveFrame = frameEnergies.length - 1;
  while (lastActiveFrame > firstActiveFrame && frameEnergies[lastActiveFrame] < energyThreshold) {
    lastActiveFrame--;
  }

  const activeStartMs = Math.min(durationMs - 400, firstActiveFrame * frameMs);
  const activeEndMs = Math.max(activeStartMs + 400, (lastActiveFrame + 1) * frameMs);
  const activeSpanMs = Math.max(400, activeEndMs - activeStartMs);

  // Detect internal silence valleys (>= 140ms) inside active speech to anchor segment breaks
  const silenceValleys: Array<{ startMs: number; endMs: number; midMs: number; durMs: number }> = [];
  let inSilent = false;
  let silentStartFrame = 0;
  for (let f = firstActiveFrame + 4; f <= lastActiveFrame - 4; f++) {
    if (frameEnergies[f] < energyThreshold) {
      if (!inSilent) {
        inSilent = true;
        silentStartFrame = f;
      }
    } else if (inSilent) {
      inSilent = false;
      const durMs = (f - silentStartFrame) * frameMs;
      if (durMs >= 140) {
        const sMs = silentStartFrame * frameMs;
        const eMs = f * frameMs;
        silenceValleys.push({ startMs: sMs, endMs: eMs, midMs: Math.round((sMs + eMs) / 2), durMs });
      }
    }
  }

  const parsedSegments = segments.map((seg) => {
    const words = stripVocalTags(seg.text).split(/\s+/).filter(Boolean);
    const wordWeights = computeWordWeights(words);
    const segWeight = Math.max(1, wordWeights.reduce((a, b) => a + b, 0));
    return { seg, words, wordWeights, segWeight };
  });

  const totalWeight = Math.max(
    1,
    parsedSegments.reduce((acc, ps) => acc + ps.segWeight, 0)
  );

  // Compute expected boundary timestamps by weight, then snap to nearest prominent acoustic pause valley
  const boundaries: number[] = [activeStartMs];
  let cumWeight = 0;
  const usedValleys = new Set<number>();

  for (let i = 0; i < parsedSegments.length - 1; i++) {
    cumWeight += parsedSegments[i].segWeight;
    const expectedMs = activeStartMs + (cumWeight / totalWeight) * activeSpanMs;
    let bestValleyIdx = -1;
    let bestScore = Infinity;

    silenceValleys.forEach((v, vIdx) => {
      if (usedValleys.has(vIdx)) return;
      if (v.midMs <= boundaries[boundaries.length - 1] + 450) return;
      if (v.midMs >= activeEndMs - 450) return;
      const dist = Math.abs(v.midMs - expectedMs);
      if (dist <= activeSpanMs * 0.14) {
        const score = dist - Math.min(400, v.durMs * 0.6);
        if (score < bestScore) {
          bestScore = score;
          bestValleyIdx = vIdx;
        }
      }
    });

    if (bestValleyIdx >= 0) {
      usedValleys.add(bestValleyIdx);
      boundaries.push(silenceValleys[bestValleyIdx].midMs);
    } else {
      boundaries.push(Math.max(boundaries[boundaries.length - 1] + 250, Math.round(expectedMs)));
    }
  }
  boundaries.push(activeEndMs);

  const wordTimings: WordTiming[] = [];
  parsedSegments.forEach((ps, segIdx) => {
    const segStart = boundaries[segIdx];
    const segEnd = Math.max(segStart + 160, boundaries[segIdx + 1]);
    wordTimings.push(...distributeWordsInWindow(ps.seg.id, ps.words, ps.wordWeights, segStart, segEnd));
  });

  return { wordTimings, durationMs };
}
