"use client";

import React from "react";

export default function OffGuardLogo({ size = 28, className = "" }) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      {/* Sleek Camera Aperture / Lens Flash Icon */}
      <div 
        className="relative flex items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-blue-400 text-white shadow-md shadow-blue-500/25"
        style={{ width: size, height: size }}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ width: size * 0.6, height: size * 0.6 }}
        >
          {/* Shutter / Lens icon */}
          <circle cx="12" cy="12" r="9" />
          <path d="M12 3v6" />
          <path d="M19.8 7.5l-5.2 3" />
          <path d="M19.8 16.5l-5.2-3" />
          <path d="M12 21v-6" />
          <path d="M4.2 16.5l5.2-3" />
          <path d="M4.2 7.5l5.2 3" />
        </svg>
        {/* Glow spark */}
        <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-300 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-400"></span>
        </span>
      </div>

      <div className="flex flex-col">
        <div className="flex items-center gap-1.5">
          <span className="font-extrabold text-lg sm:text-xl tracking-tight text-zinc-950 dark:text-white">
            Off Guard
          </span>
          <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-md bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300 border border-blue-200 dark:border-blue-700/50">
            AI
          </span>
        </div>
      </div>
    </div>
  );
}
