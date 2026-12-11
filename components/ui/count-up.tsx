"use client";

import { useEffect, useState } from "react";

export function CountUp({ value, format }: { value: number; format: (value: number) => string }) {
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let animationFrame = 0;
    const start = (now: number) => {
      if (reducedMotion) {
        setDisplayValue(value);
        return;
      }
      const duration = 640;
      setDisplayValue(0);
      const animate = (frameTime: number) => {
        const progress = Math.min(1, (frameTime - now) / duration);
        const eased = 1 - (1 - progress) ** 3;
        setDisplayValue(value * eased);
        if (progress < 1) animationFrame = window.requestAnimationFrame(animate);
      };
      animationFrame = window.requestAnimationFrame(animate);
    };
    animationFrame = window.requestAnimationFrame(start);
    return () => window.cancelAnimationFrame(animationFrame);
  }, [value]);

  return <>{format(displayValue)}</>;
}
