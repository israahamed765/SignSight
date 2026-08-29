"use client";

import TeacherShell from "../_components/TeacherShell";
import LiveTranslationStudio from "@/src/components/gesture/LiveTranslationStudio";

export default function TeacherLiveTranslatePage() {
  return (
    <TeacherShell>
      <LiveTranslationStudio
        showTrainingCta
        trainingHref="/teacher/training"
        audienceHint="بعد تدريب القاموس من هذه البوابة، اختبري الترجمة هنا: إشارة → نص وصوت. نفس المحرك الذي يستخدمه الصم وغير الصم في لوحة التعلّم."
      />
    </TeacherShell>
  );
}
