/** نطق عربي سريع وواضح — حروف وكلمات فقط (بدون جمل توجيه طويلة) */

const ARABIC_LETTER_NAMES = {
  ا: "أَلِف",
  أ: "أَلِف",
  إ: "أَلِف",
  آ: "أَلِف",
  ى: "أَلِف",
  ب: "باء",
  ت: "تاء",
  ث: "ثاء",
  ج: "جيم",
  ح: "حاء",
  خ: "خاء",
  د: "دال",
  ذ: "ذال",
  ر: "راء",
  ز: "زاي",
  س: "سين",
  ش: "شين",
  ص: "صاد",
  ض: "ضاد",
  ط: "طاء",
  ظ: "ظاء",
  ع: "عَين",
  غ: "غَين",
  ف: "فاء",
  ق: "قاف",
  ك: "كاف",
  ل: "لام",
  م: "ميم",
  ن: "نون",
  ه: "هاء",
  ة: "تاء مربوطة",
  و: "واو",
  ي: "ياء",
  ء: "هَمزة",
};

const PREFERRED_VOICE_HINTS = [
  "Microsoft Hoda",
  "Microsoft Naayf",
  "Google",
  "Maged",
  "Tarik",
  "Laila",
  "Amira",
  "Arabic",
];

let cachedArabicVoice = null;

function normalizeForSpeech(text) {
  const raw = String(text || "").trim();
  if (!raw) return "";

  if (raw.length === 1 && ARABIC_LETTER_NAMES[raw]) {
    return ARABIC_LETTER_NAMES[raw];
  }

  return raw;
}

export function pickArabicVoice() {
  if (typeof window === "undefined" || !window.speechSynthesis) return null;
  if (cachedArabicVoice) return cachedArabicVoice;

  const voices = window.speechSynthesis.getVoices() || [];
  const arabicVoices = voices.filter((v) =>
    v.lang?.toLowerCase().startsWith("ar")
  );

  for (const hint of PREFERRED_VOICE_HINTS) {
    const match = arabicVoices.find((v) =>
      v.name.toLowerCase().includes(hint.toLowerCase())
    );
    if (match) {
      cachedArabicVoice = match;
      return match;
    }
  }

  cachedArabicVoice =
    arabicVoices.find((v) => v.localService) || arabicVoices[0] || null;
  return cachedArabicVoice;
}

if (typeof window !== "undefined" && window.speechSynthesis) {
  window.speechSynthesis.onvoiceschanged = () => {
    cachedArabicVoice = null;
    pickArabicVoice();
  };
}

/** أوقفي أي نطق سابق فوراً */
export function stopSpeaking() {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    /* ignore */
  }
}

/**
 * انطقي الكلمة فوراً (بدون تأخير وبدون جمل إضافية).
 * أي نطق سابق يُلغى حتى لا يتراكم الصوت ويتأخر.
 */
export function speakArabic(text) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;

  const spoken = normalizeForSpeech(text);
  if (!spoken) return;

  const synth = window.speechSynthesis;
  try {
    synth.cancel();
  } catch {
    /* ignore */
  }

  const utterance = new SpeechSynthesisUtterance(spoken);
  utterance.lang = "ar-SA";
  // أسرع من السابق — كلمات قصيرة تُنطق بسرعة
  utterance.rate = spoken.length <= 2 ? 1.05 : spoken.length <= 6 ? 1.12 : 1.2;
  utterance.pitch = 1;
  utterance.volume = 1;

  const voice = pickArabicVoice();
  if (voice) utterance.voice = voice;

  // بعض متصفحات ويندوز تحتاج resume بعد cancel
  try {
    synth.resume();
  } catch {
    /* ignore */
  }

  synth.speak(utterance);
}
