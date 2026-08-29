# -*- coding: utf-8 -*-
from pathlib import Path

ROOT = Path(r"C:\Users\HP\OneDrive\Desktop\SignSight\SignSightfront-main")

# --- GestureTrainingStudio from TrainingPage ---
src = (ROOT / "src/app/dashboard/DictionaryPage/TrainingPage/page.jsx").read_text(
    encoding="utf-8"
)
src = src.replace(
    'import DashboardNavbar from "@/src/components/layout/DashboardNavbar";\n', ""
)
if 'from "next/link"' not in src:
    src = src.replace(
        "import React, { useCallback, useEffect, useRef, useState } from 'react';",
        "import React, { useCallback, useEffect, useRef, useState } from 'react';\n"
        'import Link from "next/link";',
    )

src = src.replace(
    "function TrainingPage() {",
    'export default function GestureTrainingStudio({ liveTranslateHref = "/teacher/live-translate" } = {}) {',
)

old_return_start = """  return (
    <div className=\"flex min-h-screen bg-background\" dir=\"rtl\">
      <DashboardNavbar />
      <main className=\"flex-1 p-6 lg:p-12 pt-20 lg:pt-28 space-y-8\">"""
new_return_start = """  return (
    <div className=\"space-y-8\" dir=\"rtl\">"""
if old_return_start not in src:
    raise SystemExit("training return start not found")
src = src.replace(old_return_start, new_return_start)

src = src.replace(
    """      </main>
    </div>
  );
}

export default TrainingPage;
""",
    """    </div>
  );
}
""",
)

old_h = """          <h1 className=\"text-3xl font-extrabold text-foreground\">رفع الفيديوهات وتسجيل الحركات</h1>
          <p className=\"text-sm text-muted-foreground mt-2\">
            اكتبي كلمة واحدة وسجّلي لها {VIDEOS_PER_WORD} فيديوهات — الذكاء الاصطناعي يتعلّم منها كلها كحركة واحدة، وليس صفاً مكرراً في الجدول
          </p>
        </header>"""
new_h = """          <div className=\"flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between\">
            <div>
              <h1 className=\"text-3xl font-extrabold text-foreground\">تدريب القاموس — رفع فيديوهات الإشارات</h1>
              <p className=\"text-sm text-muted-foreground mt-2\">
                بصفتك أستاذاً: سجّلي {VIDEOS_PER_WORD} فيديوهات لكل كلمة لتدريب الذكاء الاصطناعي. بعد التحليل تصبح الحركة جاهزة فوراً في الترجمة المباشرة للصم وغير الصم.
              </p>
            </div>
            <Link
              href={liveTranslateHref}
              className=\"inline-flex shrink-0 items-center justify-center rounded-2xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-md hover:opacity-90\"
            >
              جرّب الترجمة المباشرة
            </Link>
          </div>
        </header>"""
if old_h not in src:
    raise SystemExit("header not found")
src = src.replace(old_h, new_h)

src = src.replace(
    "يمكنك ترجمتها الآن في صفحة الترجمة المباشرة.",
    "يمكنك تجربتها الآن من «الترجمة المباشرة» في لوحة الأستاذ.",
)
src = src.replace("source: 'training_page'", "source: 'teacher_training'")

out = ROOT / "src/components/gesture/GestureTrainingStudio.jsx"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(src, encoding="utf-8")
print("wrote", out)

# --- LiveTranslationStudio ---
src2 = (ROOT / "src/app/dashboard/DictionaryPage/page.jsx").read_text(encoding="utf-8")
src2 = src2.replace("// صفحة الترجمة\n\n", "")
src2 = src2.replace(
    'import DashboardNavbar from "@/src/components/layout/DashboardNavbar";\n', ""
)
if 'from "next/link"' not in src2:
    src2 = src2.replace('"use client";\n', '"use client";\nimport Link from "next/link";\n')

src2 = src2.replace(
    "function RealTimeTranslationPage() {",
    "export default function LiveTranslationStudio({\n"
    "  trainingHref = null,\n"
    "  showTrainingCta = false,\n"
    '  audienceHint = "يقارن حركتك مع الفيديوهات التي درّبها الأستاذ ويُترجم إلى نص وصوت",\n'
    "} = {}) {",
)

old_r = """  return (
    <div className=\"flex min-h-screen bg-background\" dir=\"rtl\">
      <DashboardNavbar />
      <main className=\"flex-1 p-4 lg:p-10 pt-20 lg:pt-28\">"""
new_r = """  return (
    <div className=\"space-y-6\" dir=\"rtl\">"""
if old_r not in src2:
    raise SystemExit("dict return not found")
src2 = src2.replace(old_r, new_r)

src2 = src2.replace(
    """      </main>
    </div>
  );
}

export default RealTimeTranslationPage;
""",
    """    </div>
  );
}
""",
)

old_header_block = """        <header className=\"rounded-3xl bg-card p-6 shadow-sm border border-border\">
          <span className=\"text-xs font-bold text-primary bg-primary/10 px-3 py-1 rounded-full border border-primary/20\">
            ترجمة فورية — نص + صوت
          </span>
          <h1 className=\"text-2xl font-black text-foreground mt-2\">
            الترجمة الفورية بلغة الإشارة
          </h1>
          <p className=\"text-sm text-muted-foreground mt-1\">
            يقارن حركتك مع كل الفيديوهات المُدرَّبة ويُترجم الحركة الأعلى تطابقاً
            {trainedCount > 0 && (
              <span className=\"text-primary font-bold\"> ({trainedCount} حركة مُدرَّبة)</span>
            )}
          </p>"""

new_header_block = """        <header className=\"rounded-3xl bg-card p-6 shadow-sm border border-border\">
          <div className=\"flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between\">
            <div>
          <span className=\"text-xs font-bold text-primary bg-primary/10 px-3 py-1 rounded-full border border-primary/20\">
            ترجمة فورية — نص + صوت
          </span>
          <h1 className=\"text-2xl font-black text-foreground mt-2\">
            الترجمة الفورية بلغة الإشارة
          </h1>
          <p className=\"text-sm text-muted-foreground mt-1\">
            {audienceHint}
            {trainedCount > 0 && (
              <span className=\"text-primary font-bold\"> ({trainedCount} حركة مُدرَّبة)</span>
            )}
          </p>
            </div>
            {showTrainingCta && trainingHref ? (
              <Link
                href={trainingHref}
                className=\"inline-flex shrink-0 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10 px-5 py-3 text-sm font-bold text-primary hover:bg-primary/15\"
              >
                تدريب القاموس (رفع فيديوهات)
              </Link>
            ) : null}
          </div>"""

if old_header_block not in src2:
    raise SystemExit("dict header not found")
src2 = src2.replace(old_header_block, new_header_block)

src2 = src2.replace(
    '"لا توجد حركات مُحلَّلة بعد — ارفعي فيديو من «رفع الفيديوهات» وانتظري «تم التحليل»"',
    '"لا توجد حركات مُحلَّلة بعد — الأستاذ يرفع فيديوهات التدريب من بوابة المعلم ثم ينتظر اكتمال التحليل"',
)
src2 = src2.replace(
    'toast.error("لم يُحمَّل أي حركة — ارفعي فيديو من «رفع الفيديوهات» أولاً");',
    "toast.error(\n"
    "              showTrainingCta\n"
    '                ? "لم يُحمَّل أي حركة — ارفعي فيديوهات من «تدريب القاموس» أولاً"\n'
    '                : "لم يُحمَّل أي حركة بعد — انتظري تدريب الأستاذ للقاموس"\n'
    "            );",
)

# fix toast that still mentions رفع for non-teacher when vocab=0 at start - already replaced first
# also need showTrainingCta in startTranslation toast for teacher - the first toast always uses student wording; refine:
src2 = src2.replace(
    """    if (vocabCount === 0) {
      toast(
        \"لا توجد حركات مُحلَّلة بعد — الأستاذ يرفع فيديوهات التدريب من بوابة المعلم ثم ينتظر اكتمال التحليل\",
        { icon: \"⚠️\", duration: 6000 }
      );
    }""",
    """    if (vocabCount === 0) {
      toast(
        showTrainingCta
          ? \"لا توجد حركات مُحلَّلة بعد — ارفعي فيديوهات من «تدريب القاموس» وانتظري اكتمال التحليل\"
          : \"لا توجد حركات مُحلَّلة بعد — القاموس يُدرَّب من بوابة الأستاذ ثم يصبح متاحاً للترجمة\",
        { icon: \"⚠️\", duration: 6000 }
      );
    }""",
)

out2 = ROOT / "src/components/gesture/LiveTranslationStudio.jsx"
out2.write_text(src2, encoding="utf-8")
print("wrote", out2)
print("ok")
