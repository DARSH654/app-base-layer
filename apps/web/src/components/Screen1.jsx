"use client";

import React, { useState, useRef } from "react";
import OffGuardNavbar from "./OffGuardNavbar";
import { Check, Upload, Camera, X, Sparkles, Loader2, Image as ImageIcon } from "lucide-react";

const STYLES = [
  {
    id: "35mm-flash",
    name: "35mm Flash",
    tagline: "Party flash & film grain",
    image: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "hinge-candid",
    name: "Hinge Candid",
    tagline: "Natural & approachable",
    image: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "golden-hour",
    name: "Golden Hour",
    tagline: "Warm sunset radiance",
    image: "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "old-money",
    name: "Old Money",
    tagline: "Quiet luxury aesthetic",
    image: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=600&q=80",
  },
];

export default function Screen1() {
  const [selectedStyleId, setSelectedStyleId] = useState("35mm-flash");
  const [uploadedImage, setUploadedImage] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationComplete, setGenerationComplete] = useState(false);

  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const imageUrl = URL.createObjectURL(file);
      setUploadedImage(imageUrl);
      setGenerationComplete(false);
    }
  };

  const removeImage = () => {
    setUploadedImage(null);
    setGenerationComplete(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (cameraInputRef.current) cameraInputRef.current.value = "";
  };

  const handleGenerate = () => {
    if (!uploadedImage || isGenerating) return;
    setIsGenerating(true);
    setTimeout(() => {
      setIsGenerating(false);
      setGenerationComplete(true);
    }, 2400);
  };

  return (
    <div className="min-h-screen w-full bg-white dark:bg-[#121212] text-zinc-900 dark:text-zinc-100 flex flex-col transition-colors duration-200">
      {/* Top Navbar */}
      <OffGuardNavbar />

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-xl mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6">
        
        {/* ── Section: Pick Your Style ── */}
        <section className="flex flex-col gap-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
              Pick Your Style
            </h2>
            <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2.5 py-1 rounded-full border border-blue-200/60 dark:border-blue-800/40">
              1-Tap Presets
            </span>
          </div>

          {/* 2-by-2 Grid */}
          <div className="grid grid-cols-2 gap-3.5 sm:gap-4">
            {STYLES.map((style) => {
              const isSelected = selectedStyleId === style.id;
              return (
                <div
                  key={style.id}
                  onClick={() => setSelectedStyleId(style.id)}
                  className={`group relative aspect-square rounded-2xl overflow-hidden cursor-pointer transition-all duration-200 shadow-sm hover:shadow-md ${
                    isSelected
                      ? "ring-2 ring-blue-600 dark:ring-blue-500 border-2 border-blue-600 dark:border-blue-500 scale-[1.01]"
                      : "border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700"
                  }`}
                >
                  {/* Background Placeholder Image */}
                  <img
                    src={style.image}
                    alt={style.name}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />

                  {/* Gradient Overlay for Readability */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20 pointer-events-none" />

                  {/* Top-Right Tick / Check Badge (Select Photos style) */}
                  {isSelected && (
                    <div className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-lg border-2 border-white dark:border-zinc-900 animate-in zoom-in-75 duration-150">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </div>
                  )}

                  {/* Bottom-Right Translucent Black Pill */}
                  <div className="absolute bottom-2.5 right-2.5 px-3 py-1 rounded-full bg-black/65 backdrop-blur-md text-white text-[11px] sm:text-xs font-semibold tracking-wide border border-white/15 shadow-sm pointer-events-none">
                    {style.name}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ── Section: Photo Upload Box (The Big Box) ── */}
        <section className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Your Photo
            </h3>
            {uploadedImage && (
              <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Photo ready
              </span>
            )}
          </div>

          {/* Hidden File Inputs */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="user"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Big Uplifted Card Container */}
          <div className="relative w-full aspect-[4/3] sm:aspect-[16/10] rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-900/60 shadow-sm overflow-hidden flex flex-col items-center justify-center transition-all">
            {uploadedImage ? (
              /* When Image is Uploaded: Show full preview with cross button */
              <div className="relative w-full h-full">
                <img
                  src={uploadedImage}
                  alt="Uploaded selfie"
                  className="w-full h-full object-cover"
                />

                {/* Top-Right Cross Button */}
                <button
                  onClick={removeImage}
                  aria-label="Remove photo"
                  className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center shadow-lg backdrop-blur-sm border border-white/20 transition-transform active:scale-90 cursor-pointer"
                >
                  <X className="w-4 h-4 stroke-[2.5]" />
                </button>

                {/* Bottom pill indication */}
                <div className="absolute bottom-3 left-3 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md text-white text-xs font-medium border border-white/15">
                  1 photo selected
                </div>
              </div>
            ) : (
              /* When NO Image: Show Upload Buttons */
              <div className="w-full max-w-xs px-4 flex flex-col items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 flex items-center justify-center mb-1">
                  <ImageIcon className="w-6 h-6 stroke-[1.8]" />
                </div>

                {/* Upload Image Button (in clean gray) */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-3 px-4 rounded-xl font-bold text-sm bg-zinc-200 dark:bg-zinc-800 hover:bg-zinc-300 dark:hover:bg-zinc-700 text-zinc-900 dark:text-zinc-100 flex items-center justify-center gap-2 transition-all shadow-sm active:scale-[0.98] cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-zinc-700 dark:text-zinc-300 stroke-[2.2]" />
                  Upload Image
                </button>

                {/* Click Photo / Selfie Button */}
                <button
                  type="button"
                  onClick={() => {
                    if (cameraInputRef.current) {
                      cameraInputRef.current.click();
                    } else {
                      fileInputRef.current?.click();
                    }
                  }}
                  className="w-full py-2.5 px-4 rounded-xl font-semibold text-xs sm:text-sm bg-white dark:bg-zinc-900/80 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center gap-2 transition-all shadow-xs active:scale-[0.98] cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-zinc-500 dark:text-zinc-400 stroke-[2]" />
                  Click Selfie / Photo
                </button>
              </div>
            )}
          </div>
        </section>

        {/* ── Generate Button ── */}
        <div className="pt-2 pb-6">
          <button
            type="button"
            disabled={!uploadedImage || isGenerating}
            onClick={handleGenerate}
            className={`w-full py-4 px-6 rounded-2xl font-extrabold text-base flex items-center justify-center gap-2 transition-all duration-200 ${
              uploadedImage && !isGenerating
                ? "bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-500/25 active:scale-[0.98] cursor-pointer"
                : "bg-zinc-200 dark:bg-zinc-800/80 text-zinc-400 dark:text-zinc-600 cursor-not-allowed border border-transparent"
            }`}
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Generating Transformation...
              </>
            ) : generationComplete ? (
              <>
                <Sparkles className="w-5 h-5 text-amber-300 fill-amber-300" />
                Transformation Ready! Tap to View
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" />
                Generate
              </>
            )}
          </button>
        </div>

      </main>
    </div>
  );
}
