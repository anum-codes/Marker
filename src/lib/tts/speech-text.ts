/**
 * Removes expressive TTS direction tags (<breath>, <gasp>, |...|) so visible captions
 * and word timing aligners stay clean.
 */
export function stripVocalTags(raw: string): string {
  return raw
    .replace(/<(?:breath|laugh|gasp|sigh)>/gi, ' ')
    .replace(/\|[^|]{1,12}\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normalizes markdown, inline LaTeX, and scientific/math symbols into natural
 * spoken phrasing (supporting both English and Urdu narration) so neural TTS
 * pronounces equations cleanly and WAV word alignment matches spoken duration.
 */
export function cleanForSpeech(
  raw: string,
  language = 'en',
  options?: { keepVocalTags?: boolean }
): string {
  const isUrdu = language.toLowerCase().startsWith('ur');
  const preCleaned = options?.keepVocalTags ? raw : stripVocalTags(raw);
  return preCleaned
    .replace(/[`*_~]/g, '')
    .replace(/\$([^$]+)\$/g, '$1')
    .replace(/\\text\{([^}]+)\}/g, '$1')
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, isUrdu ? '$1 بٹا $2' : '$1 over $2')
    .replace(/\\lambda\b/g, isUrdu ? ' ویولینتھ ' : ' wavelength ')
    .replace(/\\propto\b/g, isUrdu ? ' متناسب ہے ' : ' is proportional to ')
    .replace(/\\approx\b/g, isUrdu ? ' تقریباً ' : ' is approximately ')
    .replace(/\\(?:times|cdot)\b/g, isUrdu ? ' ضرب ' : ' times ')
    .replace(/\\(?:theta|alpha|beta|gamma|delta|pi|sigma|mu)/g, (m) => ` ${m.slice(1)} `)
    .replace(/[{}]/g, '')
    .replace(/\bCO[₂2]\b/g, isUrdu ? 'کاربن ڈائی آکسائیڈ' : 'carbon dioxide')
    .replace(/\bH[₂2]O\b/g, isUrdu ? 'پانی' : 'water')
    .replace(/\bO[₂2]\b/g, isUrdu ? 'آکسیجن' : 'oxygen')
    .replace(/\bN[₂2]\b/g, isUrdu ? 'نائٹروجن' : 'nitrogen')
    .replace(/([a-zA-Z0-9)])\s*\^\s*2\b/g, isUrdu ? '$1 مربع' : '$1 squared')
    .replace(/([a-zA-Z0-9)])\s*\^\s*3\b/g, isUrdu ? '$1 مکعب' : '$1 cubed')
    .replace(/([a-zA-Z0-9)])\s*\^\s*4\b/g, isUrdu ? '$1 کی طاقت چار' : '$1 to the fourth power')
    .replace(/₁/g, ' 1')
    .replace(/₂/g, ' 2')
    .replace(/₃/g, ' 3')
    .replace(/λ/g, isUrdu ? ' ویولینتھ ' : ' wavelength ')
    .replace(/θ/g, ' theta ')
    .replace(/π/g, ' pi ')
    .replace(/α/g, ' alpha ')
    .replace(/β/g, ' beta ')
    .replace(/γ/g, ' gamma ')
    .replace(/Δ/g, ' delta ')
    .replace(/σ/g, ' sigma ')
    .replace(/μ/g, ' mu ')
    .replace(/∝/g, isUrdu ? ' متناسب ہے ' : ' is proportional to ')
    .replace(/≈/g, isUrdu ? ' تقریباً ' : ' is approximately ')
    .replace(/≤/g, isUrdu ? ' کم یا برابر ہے ' : ' is less than or equal to ')
    .replace(/≥/g, isUrdu ? ' زیادہ یا برابر ہے ' : ' is greater than or equal to ')
    .replace(/≠/g, isUrdu ? ' برابر نہیں ' : ' is not equal to ')
    .replace(/→|=>|←/g, isUrdu ? ' بناتا ہے ' : ' leads to ')
    .replace(/×/g, isUrdu ? ' ضرب ' : ' times ')
    .replace(/÷/g, isUrdu ? ' تقسیم ' : ' divided by ')
    .replace(/(\d+)\s*%/g, isUrdu ? '$1 فیصد' : '$1 percent')
    .replace(/°/g, isUrdu ? ' ڈگری' : ' degrees')
    .replace(/\s+/g, ' ')
    .trim();
}
