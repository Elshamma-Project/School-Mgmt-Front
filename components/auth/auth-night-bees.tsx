"use client";

import { motion, useReducedMotion } from "framer-motion";

type BeeSpec = {
  top: string;
  left: string;
  size: number;
  delay: number;
  duration: number;
  opacity: number;
  flip?: boolean;
};

const BEES_LEFT: BeeSpec[] = [
  { top: "12%", left: "8%", size: 14, delay: 0, duration: 22, opacity: 0.22 },
  { top: "28%", left: "78%", size: 11, delay: 2.5, duration: 26, opacity: 0.18, flip: true },
  { top: "58%", left: "14%", size: 12, delay: 5, duration: 24, opacity: 0.16 },
  { top: "72%", left: "70%", size: 13, delay: 1.2, duration: 28, opacity: 0.2, flip: true },
  { top: "44%", left: "48%", size: 10, delay: 3.8, duration: 20, opacity: 0.14 },
];

const BEES_RIGHT: BeeSpec[] = [
  { top: "18%", left: "72%", size: 12, delay: 1, duration: 24, opacity: 0.16, flip: true },
  { top: "62%", left: "18%", size: 11, delay: 4, duration: 27, opacity: 0.14 },
  { top: "38%", left: "58%", size: 10, delay: 2.2, duration: 21, opacity: 0.12 },
];

function BeeGlyph({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      className="text-[#F5C518]"
    >
      {/* Ailes */}
      <ellipse cx="8" cy="9" rx="4.2" ry="2.6" fill="currentColor" opacity="0.35" />
      <ellipse cx="16" cy="9" rx="4.2" ry="2.6" fill="currentColor" opacity="0.35" />
      {/* Corps */}
      <ellipse cx="12" cy="13" rx="4.5" ry="5.2" fill="currentColor" opacity="0.85" />
      <path
        d="M8.2 11.2h7.6M8.2 13.4h7.6M8.6 15.6h6.8"
        stroke="#0A1E44"
        strokeWidth="1.1"
        strokeLinecap="round"
        opacity="0.55"
      />
      {/* Tête */}
      <circle cx="12" cy="7.2" r="2.1" fill="currentColor" />
    </svg>
  );
}

type AuthNightBeesProps = {
  side?: "left" | "right";
};

/** Abeilles décoratives — mode nuit uniquement, très discrètes. */
export function AuthNightBees({ side = "left" }: AuthNightBeesProps) {
  const reduceMotion = useReducedMotion();
  const bees = side === "right" ? BEES_RIGHT : BEES_LEFT;

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-0 hidden overflow-hidden dark:block"
    >
      {bees.map((bee, i) => (
        <motion.div
          key={i}
          className="absolute"
          style={{
            top: bee.top,
            left: bee.left,
            opacity: bee.opacity,
            scaleX: bee.flip ? -1 : 1,
          }}
          animate={
            reduceMotion
              ? undefined
              : {
                  x: [0, 12, -6, 8, 0],
                  y: [0, -10, 4, -8, 0],
                  rotate: [0, 6, -4, 3, 0],
                  opacity: [
                    bee.opacity * 0.7,
                    bee.opacity,
                    bee.opacity * 0.75,
                    bee.opacity,
                  ],
                }
          }
          transition={{
            duration: bee.duration,
            delay: bee.delay,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        >
          <BeeGlyph size={bee.size} />
        </motion.div>
      ))}
    </div>
  );
}
