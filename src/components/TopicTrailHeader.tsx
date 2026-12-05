import React, { useId, useMemo } from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface TopicTrailHeaderProps {
  title: string;
  subtitle?: string;
  accentColor?: string;
}

export const TopicTrailHeader: React.FC<TopicTrailHeaderProps> = ({
  title,
  subtitle,
  accentColor = '#8B5CF6',
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const shouldReduceMotion = useReducedMotion();
  const cleanTitle = title.trim() || 'Topic';

  const { textWidth, viewWidth } = useMemo(() => {
    const approx = Math.max(120, Math.min(360, cleanTitle.length * 13.5 + 24));
    return { textWidth: approx, viewWidth: Math.max(220, approx + 56) };
  }, [cleanTitle]);

  const startX = 16;
  const endX = Math.min(viewWidth - 22, startX + textWidth);
  const sweepWidth = endX - startX + 18;
  const duration = shouldReduceMotion ? 0.25 : 1.7;

  const ribbonId = `sfMiniRibbon_${uid}`;
  const goldId = `sfMiniGold_${uid}`;
  const clipId = `sfMiniClip_${uid}`;

  return (
    <div className="min-w-0 flex-1">
      <div className="relative w-full max-w-[360px]">
        <svg
          viewBox={`0 0 ${viewWidth} 48`}
          className="w-full h-11 overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={ribbonId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={accentColor} stopOpacity="0.25" />
              <stop offset="60%" stopColor="#8B5CF6" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="1" />
            </linearGradient>
            <linearGradient id={goldId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FDE68A" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
            <clipPath id={clipId}>
              <motion.rect
                x={startX - 8}
                y={4}
                height={34}
                initial={{ width: shouldReduceMotion ? sweepWidth : 0 }}
                animate={{ width: sweepWidth }}
                transition={{ duration, ease: 'linear' }}
              />
            </clipPath>
          </defs>

          {/* Topic Title Slowly Revealed Behind the Graduation Hat */}
          <g clipPath={`url(#${clipId})`}>
            <text
              x={startX}
              y="28"
              fontFamily="Georgia, 'Times New Roman', serif"
              fontStyle="italic"
              fontWeight="700"
              fontSize="20"
              className="fill-slate-900 dark:fill-white"
            >
              {cleanTitle}
            </text>
          </g>

          {/* Golden Ink Trail Line */}
          <motion.path
            d={`M${startX} 36 Q${Math.round((startX + endX) / 2)} 42 ${endX} 35`}
            fill="none"
            stroke={`url(#${ribbonId})`}
            strokeWidth="2.2"
            strokeLinecap="round"
            initial={{ pathLength: shouldReduceMotion ? 1 : 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration, ease: 'linear' }}
          />

          {/* Miniature Graduation Hat Moving Across the Topic Name */}
          <motion.g
            initial={{ x: shouldReduceMotion ? endX : startX, opacity: 0 }}
            animate={{ x: endX, opacity: [0, 1, 1, 0.9] }}
            transition={{
              x: { duration, ease: 'linear' },
              opacity: { duration: duration + 0.15, times: [0, 0.1, 0.9, 1] },
            }}
          >
            <motion.g
              animate={
                shouldReduceMotion
                  ? { y: 0 }
                  : { y: [0, -3, 1, -3, 1, -2, 0] }
              }
              transition={{ duration, ease: 'easeInOut' }}
            >
              <circle cx="0" cy="34" r="2.3" fill="#FBBF24" />
              <g transform="translate(-11, 8)">
                <path
                  d="M-8 10 L-8 17 Q0 20 8 17 L8 10 Z"
                  fill="#312E81"
                  stroke="#818CF8"
                  strokeWidth="0.9"
                />
                <polygon
                  points="0,0 15,7 0,14 -15,7"
                  fill="#6366F1"
                  stroke="#C4B5FD"
                  strokeWidth="1"
                  strokeLinejoin="round"
                />
                <circle cx="0" cy="7" r="1.4" fill={`url(#${goldId})`} />
                <path
                  d="M0 7 Q8 9 11 15 L11 26"
                  fill="none"
                  stroke={`url(#${goldId})`}
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
                <circle cx="11" cy="26" r="1.4" fill="#FDE68A" />
              </g>
            </motion.g>
          </motion.g>
        </svg>
        <h2 className="sr-only">{cleanTitle}</h2>
      </div>
      {subtitle && (
        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
          {subtitle}
        </p>
      )}
    </div>
  );
};
