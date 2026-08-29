"use client";

import TeacherShell from "../_components/TeacherShell";
import GestureTrainingStudio from "@/src/components/gesture/GestureTrainingStudio";

export default function TeacherTrainingPage() {
  return (
    <TeacherShell>
      <GestureTrainingStudio liveTranslateHref="/teacher/live-translate" />
    </TeacherShell>
  );
}
