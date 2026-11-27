import React, { useEffect, useState } from 'react';
import { formatPaise } from '../lib/money';

interface AnimatedCounterProps {
  paise: bigint;
  durationMs?: number;
  className?: string;
  showPaise?: boolean;
}

export const AnimatedCounter: React.FC<AnimatedCounterProps> = ({
  paise,
  durationMs = 600,
  className = '',
  showPaise = false,
}) => {
  const [displayPaise, setDisplayPaise] = useState<bigint>(0n);

  useEffect(() => {
    let startTimestamp: number | null = null;
    const target = paise;
    const startValue = 0n;

    const step = (timestamp: number) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const progress = Math.min((timestamp - startTimestamp) / durationMs, 1);
      
      // Smooth ease-out cubic curve
      const easeProgress = 1 - Math.pow(1 - progress, 3);
      
      const current = BigInt(Math.round(Number(target - startValue) * easeProgress));
      setDisplayPaise(current);

      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        setDisplayPaise(target);
      }
    };

    requestAnimationFrame(step);
  }, [paise, durationMs]);

  return (
    <span className={`inline-block font-mono tracking-tight ${className}`}>
      {formatPaise(displayPaise, { showPaise })}
    </span>
  );
};
