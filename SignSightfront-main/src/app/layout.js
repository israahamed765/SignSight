import RootProvider from "./providers/RootProvider";
import { AccessibilityProvider } from "../context/AccessibilityContext";
import "./globals.css";

export default function RootLayout({ children }) {
  return (
    <html 
      lang="ar" 
      dir="rtl" 
      suppressHydrationWarning 
      className="overflow-x-hidden max-w-full w-full select-none"
    >
      <head>
        <title>SignSight</title>
        <link rel="icon" href="/signsight-brand.png" type="image/png" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font -- Material Symbols غير متاح عبر next/font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,0,0&display=optional"
        />
      </head>
      <body className="overflow-x-hidden max-w-full w-full min-h-screen relative antialiased">
        <RootProvider>
          <AccessibilityProvider>
            {children}
          </AccessibilityProvider>
        </RootProvider>
      </body>
    </html>
  );
}
