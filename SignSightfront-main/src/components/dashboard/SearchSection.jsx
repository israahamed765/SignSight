"use client";

import { useState } from "react";
import { Search } from "lucide-react";

export default function SearchSection({ onSearch }) {
  const [searchTerm, setSearchTerm] = useState("");

  const handleSearch = () => {
    onSearch(searchTerm);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  return (
    <div className="relative">
      <div className="pointer-events-none absolute inset-y-0 right-4 flex items-center">
        <Search className="text-2xl text-primary" size={24} />
      </div>

      <input
        type="text"
        value={searchTerm}
        onChange={(e) => {
          setSearchTerm(e.target.value);
          onSearch(e.target.value);
        }}
        onKeyDown={handleKeyDown}
        className="h-14 w-full rounded-xl border border-slate-200 bg-slate-50 pl-4 pr-12 text-lg text-slate-900 outline-none transition-all focus:border-transparent focus:ring-2 focus:ring-primary"
        placeholder="ابحث عن كلمة، جملة، أو حرف..."
      />

      <button
        type="button"
        onClick={handleSearch}
        className="absolute inset-y-2 left-2 rounded-lg bg-gradient-to-r from-primary to-secondary px-6 text-sm font-bold text-white transition-opacity hover:opacity-90"
      >
        بحث سريع
      </button>
    </div>
  );
}
