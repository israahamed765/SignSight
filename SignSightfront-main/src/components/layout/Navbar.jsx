"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "../../../components/ui/button";
import { ModeToggle } from "../mode-toggle";
import { Menu, X } from "lucide-react";
import SignSightLogo from "@/components/SignSightLogo";

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  const toggleMenu = () => setIsOpen(!isOpen);

  const getLinkStyle = (path) => {
    return pathname === path
      ? "text-sm font-bold text-primary transition-colors relative after:absolute after:-bottom-1 after:left-0 after:w-full after:h-0.5 after:bg-primary after:rounded-full cursor-pointer"
      : "text-sm font-medium text-foreground/80 hover:text-primary transition-colors cursor-pointer";
  };

  const go = (href) => (event) => {
    // يضمن الانتقال حتى لو علّق Client Router من عملية Next قديمة
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (event.button !== 0) return;
    event.preventDefault();
    setIsOpen(false);
    if (pathname !== href) router.push(href);
  };

  return (
    <header className="sticky top-0 z-[100] w-full border-b border-border bg-background/80 backdrop-blur-md transition-colors overflow-x-hidden">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
        <div className="flex items-center gap-3 order-1 md:order-3">
          <ModeToggle />
          <div className="hidden md:block">
            <Link href="/login" onClick={go("/login")}>
              <Button className="bg-primary text-primary-foreground font-black px-5 rounded-xl hover:bg-primary/90 shadow-md shadow-primary/10 transition-all active:scale-95">
                تسجيل الدخول
              </Button>
            </Link>
          </div>

          <button
            type="button"
            className="md:hidden p-2 text-foreground rounded-xl hover:bg-secondary transition-colors"
            onClick={toggleMenu}
            aria-label="Toggle Menu"
          >
            {isOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>

        <nav className="hidden md:flex items-center gap-8 order-2 relative z-[101]" dir="rtl">
          <Link href="/" onClick={go("/")} className={getLinkStyle("/")}>
            الرئيسية
          </Link>
          <Link href="/about" onClick={go("/about")} className={getLinkStyle("/about")}>
            عن المشروع
          </Link>
          <Link href="/features" onClick={go("/features")} className={getLinkStyle("/features")}>
            المميزات
          </Link>
          <Link href="/contact" onClick={go("/contact")} className={getLinkStyle("/contact")}>
            اتصل بنا
          </Link>
        </nav>

        <div className="flex items-center gap-2.5 order-3 md:order-1">
          <SignSightLogo className="size-12" />
          <h1 className="text-xl font-black tracking-tight text-foreground select-none">
            Sign<span className="text-primary">Sight</span>
          </h1>
        </div>
      </div>

      {isOpen && (
        <div className="md:hidden bg-background/95 backdrop-blur-lg border-b border-border animate-in fade-in slide-in-from-top-4 duration-300">
          <nav className="flex flex-col items-center gap-5 py-6 px-4" dir="rtl">
            <Link href="/" onClick={go("/")} className={`${getLinkStyle("/")} text-base py-1`}>
              الرئيسية
            </Link>
            <Link href="/about" onClick={go("/about")} className={`${getLinkStyle("/about")} text-base py-1`}>
              عن المشروع
            </Link>
            <Link href="/features" onClick={go("/features")} className={`${getLinkStyle("/features")} text-base py-1`}>
              المميزات
            </Link>
            <Link href="/contact" onClick={go("/contact")} className={`${getLinkStyle("/contact")} text-base py-1`}>
              اتصل بنا
            </Link>

            <div className="w-full pt-2 border-t border-border/60">
              <Link href="/login" onClick={go("/login")} className="w-full block">
                <Button className="w-full bg-primary text-primary-foreground font-black rounded-xl py-5">
                  تسجيل الدخول
                </Button>
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
