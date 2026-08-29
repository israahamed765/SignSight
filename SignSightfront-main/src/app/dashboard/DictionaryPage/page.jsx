"use client";

import DashboardNavbar from "@/src/components/layout/DashboardNavbar";
import LiveTranslationStudio from "@/src/components/gesture/LiveTranslationStudio";

export default function RealTimeTranslationPage() {
  return (
    <div className="flex min-h-screen bg-background" dir="rtl">
      <DashboardNavbar />
      <main className="flex-1 p-4 lg:p-10 pt-20 lg:pt-28">
        <LiveTranslationStudio
          audienceHint="يقارن حركتك مع الفيديوهات التي درّبها الأستاذ ويُترجم إلى نص عربي وصوت — لتسهيل التواصل بين الصم وغير الصم"
        />
      </main>
    </div>
  );
}
