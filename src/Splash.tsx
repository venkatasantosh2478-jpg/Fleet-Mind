import { motion, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';

/**
 * Video splash screen: plays the user's intro video (/splash-video.mp4) full-screen.
 * Automatically transitions to /login when the video ends (or after a safety timeout),
 * and provides a crisp Skip button in the bottom-right corner at all times.
 */
export default function Splash({ done }: { done: () => void }) {
  const still = useReducedMotion();
  const cb = useRef(done);
  cb.current = done;
  const videoRef = useRef<HTMLVideoElement>(null);
  const [fading, setFading] = useState(false);

  const finish = () => {
    setFading(true);
    setTimeout(() => cb.current(), still ? 120 : 380);
  };

  useEffect(() => {
    const v = videoRef.current;
    if (v) {
      v.play().catch(() => {
        // If browser blocks autoplay, move cleanly to Login shortly
        setTimeout(() => cb.current(), 600);
      });
    }
    // Safety fallback in case onEnded never fires
    const safety = setTimeout(() => finish(), 12000);
    return () => clearTimeout(safety);
  }, []);

  return (
    <motion.main
      className="fixed inset-0 z-50 bg-[#0F172A] flex items-center justify-center overflow-hidden"
      initial={{ opacity: 1 }}
      animate={{ opacity: fading ? 0 : 1 }}
      transition={{ duration: still ? 0.12 : 0.38, ease: 'easeInOut' }}
    >
      <video
        ref={videoRef}
        src="/splash-video.mp4"
        className="w-full h-full object-cover"
        autoPlay
        muted
        playsInline
        preload="auto"
        onEnded={finish}
        onError={() => cb.current()}
      />

      <button
        type="button"
        onClick={finish}
        className="fixed bottom-6 right-6 z-50 rounded-xl border border-white/50 bg-black/45 backdrop-blur-md px-5 py-2 text-xs font-semibold text-white shadow-lg transition-colors hover:bg-black/65 hover:border-white"
      >
        Skip
      </button>
    </motion.main>
  );
}
