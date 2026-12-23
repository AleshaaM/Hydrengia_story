/* =====================================================================
   content.js — كل نصوص القصة وتوقيتاتها وحركاتها في هذا الملف فقط.
   عدّل هنا ما تشاء (أضف/احذف/غيّر عبارة) دون لمس أي ملف آخر.

   ---------------------------------------------------------------------
   بنية كل عبارة (phrase):
   {
     text:          "النص. لإبراز كلمة:  {كلمة}   أو بلون محدد: {كلمة:sage}
                     الألوان: accent (موف) | sage (مريمي) | gold (ذهبي) | rose (وردي)
                     ويمكن إبراز أكثر من كلمة معاً: {عوض الله}",
     stage:         رقم المرحلة (1..6) كما في stages أدناه،
     duration:      مدة العبارة بالميلي ثانية (من بدء ظهورها حتى نهايتها),
     overlap:       (اختياري) مقدار تداخلها مع العبارة التالية بالميلي ثانية,

     textAnimation: {
        type:         "softReveal" | "fadeUp" | "riseSlow" | "driftIn" | "bloomIn",
        stagger:      الفاصل بين ظهور كل كلمة وأخرى (ms),
        wordDuration: مدة ظهور الكلمة الواحدة (ms),
        delay:        تأخير أول كلمة بعد بدء العبارة (ms),
        exit:         "softFade" | "drift" | "dissolve" | false   (false = تبقى حتى النهاية),
        exitDuration: مدة الاختفاء الناعم (ms)
     },                       // أو اكتب اسم النوع فقط:  textAnimation: "fadeUp"

     flowerAction: {
        name:   اسم وصفي للحركة (للتوثيق فقط),
        reach:  (0..1) أين من مدة العبارة تبلغ الزهرة قيم "to"  (الافتراضي 0.92),
        to:     { grow, lean, wind, bloom, breath, light }   القيم عند reach,
        keys:   [ { at, lean, wind, ... }, ... ]             محطات داخل العبارة,
     }
   }

   قيم الزهرة (كلها تتحرك بسلاسة بين المحطات):
     grow   0..1    النمو (الساق، الأوراق، ظهور العنقود)
     lean  -1..1    الميل: 0 مستقيمة، 1 ساقطة نحو اليمين، قيم سالبة = تقاوم الريح
     wind   0..1    قوة الريح (اهتزاز الساق والأوراق وخطوط الهواء والبتلات الطائرة)
     bloom  0..1    تفتّح الزهرة وامتلاؤها
     breath 0..1    حركة التنفس الهادئة
     light  0..1    الضوء الشمسي الدافئ في المشهد

   "at" داخل keys يقبل:
     رقم 0..1          نسبة من مدة العبارة
     "word:5"          لحظة بدء ظهور الكلمة رقم 5 (تبدأ من 0)  ← للمزامنة الدقيقة مع النص
     "word:5+450"      بعد ظهور الكلمة بـ 450ms   (أو  "word:5-200")
     "ms:1800"         زمن مطلق بالميلي ثانية من بداية العبارة
   ===================================================================== */

window.STORY_CONTENT = {

  meta: {
    title: "هيدرانجيا ♡ رحلة الثبات"
  },

  config: {
    leadIn: 1000,         // صمت قبل أول عبارة (ms)
    tailHold: 3200,       // مكوث المشهد الأخير بعد انتهاء النص (ms)
    overlap: 450,         // تداخل افتراضي بين عبارتين متتاليتين (ms)
    exitDuration: 1200,   // مدة الاختفاء الافتراضية (ms)
    autoplay: true,
    defaults: {
      textAnimation: {
        type: "softReveal", stagger: 300, wordDuration: 1300, delay: 350, exit: "softFade"
      }
    }
  },

  stages: [
    { id: 1, name: "اليقين" },
    { id: 2, name: "المحاولة والسقوط" },
    { id: 3, name: "الثبات" },
    { id: 4, name: "الطمأنينة" },
    { id: 5, name: "العوض" },
    { id: 6, name: "الختام" }
  ],

  // حالة الزهرة عند اللحظة صفر
  flowerInitial: { grow: 0, lean: 0, wind: 0.04, bloom: 0, breath: 0, light: 0 },

  phrases: [

    /* ─────────── ١ · اليقين : تبدأ الزهرة بالنمو مع الكلمات ─────────── */
    {
      text: "أؤمن {يقيناً}",
      stage: 1, duration: 4800,
      textAnimation: { type: "fadeUp", stagger: 560, wordDuration: 1600, delay: 700 },
      flowerAction: { name: "sprout", reach: 0.96, to: { grow: 0.3 } }
    },
    {
      text: "أن الترك لله {عبادة}",
      stage: 1, duration: 5000,
      textAnimation: { type: "softReveal", stagger: 420, wordDuration: 1400, delay: 400 },
      flowerAction: { name: "rise", reach: 0.96, to: { grow: 0.64, wind: 0.07 } }
    },
    {
      text: "لا يقوى عليها إلا من عرف الله {حق معرفته}،",
      stage: 1, duration: 7000,
      textAnimation: { type: "softReveal", stagger: 340, wordDuration: 1400, delay: 350 },
      flowerAction: { name: "reachUp", reach: 0.92, to: { grow: 1, bloom: 0.1, wind: 0.1 } }
    },

    /* ─────────── ٢ · المحاولة والسقوط : ريح لطيفة، تنحني وتحاول مراراً ─────────── */
    {
      text: "لا يقوى عليها إلا من {حاول} ثم {وقع}",
      stage: 2, duration: 6800,
      textAnimation: { type: "softReveal", stagger: 330, wordDuration: 1300, delay: 300 },
      flowerAction: {
        name: "firstFall", reach: 0.96, to: { lean: 0.84, wind: 0.62 },
        keys: [
          { at: "word:0",      wind: 0.3 },
          { at: "word:4",      wind: 0.55, lean: 0 },
          { at: "word:5+500",  lean: -0.2 },   // «حاول» : تقاوم الريح
          { at: "word:7+900",  lean: 0.95, wind: 0.7 }   // «وقع» : تسقط
        ]
      }
    },
    {
      text: "ثم {حاول} ثم {وقع}",
      stage: 2, duration: 5400,
      textAnimation: { type: "softReveal", stagger: 440, wordDuration: 1250, delay: 250 },
      flowerAction: {
        name: "secondFall", reach: 0.95, to: { lean: 0.9, wind: 0.78 },
        keys: [
          { at: "word:1+600", lean: -0.1, wind: 0.75 },
          { at: "word:3+350", lean: 1.0, wind: 0.85 }
        ]
      }
    },
    {
      text: "ثم {حاول}",
      stage: 2, duration: 4600,
      textAnimation: { type: "softReveal", stagger: 480, wordDuration: 1400, delay: 300 },
      flowerAction: {
        name: "thirdTry", reach: 0.96, to: { lean: 0.2, wind: 0.8 },
        keys: [
          { at: "word:1+500", lean: 0.05, wind: 0.85 },
          { at: 0.74, lean: 0.3 }
        ]
      }
    },

    /* ─────────── ٣ · الثبات : تستقيم تدريجياً عند «ثبَت» ─────────── */
    {
      text: "ثم {ثبَت:sage}",
      stage: 3, duration: 7200,
      textAnimation: { type: "riseSlow", stagger: 1000, wordDuration: 1900, delay: 500 },
      flowerAction: {
        name: "standUpright", reach: 0.86,
        to: { lean: 0, wind: 0.16, breath: 0.25, bloom: 0.2 },
        keys: [
          { at: "word:1",      lean: 0.2, wind: 0.7 },
          { at: "word:1+2000", lean: 0.0, wind: 0.38 }
        ]
      }
    },

    /* ─────────── ٤ · الطمأنينة : تهدأ الريح وتتنفس الزهرة ─────────── */
    {
      text: "هي {عبادة:sage} فيها {جهاد:sage}",
      stage: 4, duration: 5400,
      textAnimation: { type: "softReveal", stagger: 420, wordDuration: 1500, delay: 400 },
      flowerAction: { name: "calm", reach: 0.92, to: { wind: 0.07, breath: 0.75, bloom: 0.25 } }
    },
    {
      text: "إذا اعتادت عليه النفس {أَمِنت:sage} {وارتاحت:sage} {واطمأنت،:sage}",
      stage: 4, duration: 7000,
      textAnimation: { type: "softReveal", stagger: 440, wordDuration: 1500, delay: 300 },
      flowerAction: {
        name: "breathe", reach: 0.92, to: { wind: 0.04, breath: 1, bloom: 0.3 },
        keys: [{ at: "word:4", breath: 0.85 }]
      }
    },

    /* ─────────── ٥ · العوض : ضوء شمسي دافئ وتفتّح أجمل ─────────── */
    {
      text: "وقبل أن يأتي {عوض الله:gold} الحقيقي أجراً لك على ما تركت،",
      stage: 5, duration: 7400,
      textAnimation: { type: "softReveal", stagger: 290, wordDuration: 1400, delay: 300 },
      flowerAction: {
        name: "firstLight", reach: 0.95, to: { light: 0.4, bloom: 0.45, breath: 1 },
        keys: [{ at: "word:3", light: 0.1 }]
      }
    },
    {
      text: "تأتيك {سعادة ولذة:gold} لا شبيه لها،",
      stage: 5, duration: 5800,
      textAnimation: { type: "softReveal", stagger: 400, wordDuration: 1400, delay: 300 },
      flowerAction: { name: "warming", reach: 0.94, to: { light: 0.68, bloom: 0.68 } }
    },
    {
      text: "تسلو بها {وتصبر:gold} عن كل ما فقدت ونقص عنك،",
      stage: 5, duration: 6600,
      textAnimation: { type: "softReveal", stagger: 340, wordDuration: 1400, delay: 300 },
      flowerAction: { name: "opening", reach: 0.94, to: { light: 0.88, bloom: 0.86 } }
    },
    {
      text: "حتى ترى بعينك {خيراً:gold} لم تكن لتراه لو استمررت على شيء لا يحبه الله",
      stage: 5, duration: 9000,
      textAnimation: { type: "softReveal", stagger: 270, wordDuration: 1400, delay: 300 },
      flowerAction: {
        name: "fullBloom", reach: 0.9, to: { light: 1, bloom: 1 },
        keys: [{ at: "word:3", light: 0.94, bloom: 0.92 }]
      }
    },

    /* ─────────── ٦ · الختام : يستقر المشهد ─────────── */
    {
      text: "كم هو {لطيفٌ:rose} بحالنا",
      stage: 6, duration: 5600,
      textAnimation: { type: "fadeUp", stagger: 560, wordDuration: 1600, delay: 400, exitDuration: 1400 },
      flowerAction: { name: "gratitude", reach: 0.92, to: { light: 0.94, wind: 0.04, breath: 1 } }
    },
    {
      text: "وكم نحن {قساة:rose} على أنفسنا {وظالمين،:rose}",
      stage: 6, duration: 6000,
      textAnimation: { type: "fadeUp", stagger: 440, wordDuration: 1500, delay: 400, exitDuration: 1400 },
      flowerAction: {
        name: "humility", reach: 0.9, to: { light: 0.84, lean: 0.07 },
        keys: [{ at: "word:2", lean: 0.01 }]
      }
    },
    {
      text: "لا نجرّ لها سوى {المهالك:rose}",
      stage: 6, duration: 9500,
      textAnimation: { type: "riseSlow", stagger: 620, wordDuration: 1900, delay: 500, exit: false },
      flowerAction: {
        name: "settle", reach: 0.88,
        to: { light: 0.74, lean: 0.03, wind: 0.03, breath: 0.85, bloom: 1 }
      }
    }
  ]
};
