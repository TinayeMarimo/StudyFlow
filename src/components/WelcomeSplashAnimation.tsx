import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { getGradeMeta } from '../constants/gradeLevels';

export type LaunchAnimationVariant = 'welcome' | 'section';

interface WelcomeSplashAnimationProps {
  variant?: LaunchAnimationVariant;
  sectionTitle?: string;
  studentName: string;
  gradeOrProgram: string;
  school: string;
  isNewUser: boolean;
  onComplete: () => void;
}

export const WelcomeSplashAnimation: React.FC<WelcomeSplashAnimationProps> = ({
  variant = 'welcome',
  sectionTitle = 'Dashboard',
  studentName,
  gradeOrProgram,
  school,
  isNewUser,
  onComplete,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [exiting, setExiting] = useState(false);
  const finishedRef = useRef(false);

  const isSection = variant === 'section';
  const displayText = isSection ? sectionTitle.trim() || 'Dashboard' : 'Welcome';
  const firstName = studentName.trim().split(/\s+/)[0] || 'Scholar';
  const gradeMeta = getGradeMeta(gradeOrProgram);

  const trailDuration = shouldReduceMotion ? 0.35 : 2.25;
  const trailDelay = shouldReduceMotion ? 0.05 : 0.35;

  const geometry = useMemo(() => {
    const len = displayText.length;
    const fontSize = !isSection
      ? 74
      : len <= 8
        ? 70
        : len <= 11
          ? 60
          : len <= 15
            ? 48
            : Math.max(32, Math.floor(640 / len));

    const estimatedWidth = Math.min(504, Math.max(220, len * fontSize * 0.56));
    const startX = Math.max(56, Math.round(320 - estimatedWidth / 2 - 20));
    const endX = Math.min(584, Math.round(320 + estimatedWidth / 2 + 20));
    const sweepWidth = endX - startX + 36;
    const midLeftX = Math.round((startX + 320) / 2);

    const sparkCount = 7;
    const sparkPoints = Array.from({ length: sparkCount }, (_, idx) => {
      const progress = (idx + 0.5) / sparkCount;
      const x = Math.round(startX + 12 + (endX - startX - 24) * progress);
      const y = idx % 2 === 0 ? 152 : 138;
      const delay = Number((trailDelay + trailDuration * progress * 0.92).toFixed(2));
      const size = idx % 3 === 0 ? 7 : idx % 2 === 0 ? 5 : 6;
      return { x, y, delay, size };
    });

    return {
      fontSize,
      startX,
      endX,
      sweepWidth,
      midLeftX,
      sparkPoints,
    };
  }, [displayText, isSection, trailDelay, trailDuration]);

  const finishNow = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setExiting(true);
    window.setTimeout(() => {
      onComplete();
    }, 220);
  }, [onComplete]);

  useEffect(() => {
    finishedRef.current = false;
    setExiting(false);

    // Slow writing trail (~2.25s) followed by brief hold and smooth exit
    const exitMs = shouldReduceMotion ? 700 : isSection ? 3050 : 3450;
    const doneMs = shouldReduceMotion ? 950 : isSection ? 3450 : 3850;

    const exitTimer = window.setTimeout(() => {
      if (!finishedRef.current) {
        setExiting(true);
      }
    }, exitMs);

    const completeTimer = window.setTimeout(() => {
      if (!finishedRef.current) {
        finishedRef.current = true;
        onComplete();
      }
    }, doneMs);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(completeTimer);
    };
  }, [displayText, isSection, onComplete, shouldReduceMotion]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        finishNow();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [finishNow]);

  const { fontSize, startX, endX, sweepWidth, midLeftX, sparkPoints } = geometry;

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={isSection ? `Opening ${displayText}` : 'Welcome to StudyFlow'}
      initial={{ opacity: 0 }}
      animate={exiting ? { opacity: 0, scale: 1.02 } : { opacity: 1, scale: 1 }}
      transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-50 overflow-hidden bg-[#050814] text-white flex flex-col items-center justify-center px-4 sm:px-6 py-8 select-none"
    >
      {/* Atmospheric Halo */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.75 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1.0, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute h-[520px] w-[520px] rounded-full bg-gradient-to-tr from-violet-600/20 via-indigo-500/15 to-amber-400/10 blur-3xl"
      />
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.88 }}
        animate={
          shouldReduceMotion
            ? { opacity: 0.25 }
            : { opacity: [0.15, 0.32, 0.22], scale: [0.96, 1.04, 1] }
        }
        transition={{ duration: 2.6, ease: 'easeInOut' }}
        className="pointer-events-none absolute h-[380px] w-[380px] rounded-full border border-violet-400/20"
      />

      <div className="relative flex flex-col items-center text-center max-w-2xl w-full">
        {/* Main Choreographed SVG Stage */}
        <div className="relative w-full max-w-[640px]">
          <svg
            viewBox="0 0 640 270"
            className="w-full h-auto overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="sfTrailTextGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#FDE68A" />
                <stop offset="45%" stopColor="#FFFFFF" />
                <stop offset="80%" stopColor="#C4B5FD" />
                <stop offset="100%" stopColor="#F59E0B" />
              </linearGradient>

              <linearGradient id="sfTrailRibbon" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.15" />
                <stop offset="50%" stopColor="#A78BFA" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#FBBF24" stopOpacity="1" />
              </linearGradient>

              <linearGradient id="sfGoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="50%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#D97706" />
              </linearGradient>

              <linearGradient id="sfHatTopGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#8B5CF6" />
                <stop offset="55%" stopColor="#4F46E5" />
                <stop offset="100%" stopColor="#1E295B" />
              </linearGradient>

              <linearGradient id="sfHatCrownGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#312E81" />
                <stop offset="100%" stopColor="#15193B" />
              </linearGradient>

              <linearGradient id="sfStudentHoodie" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#6366F1" />
                <stop offset="100%" stopColor="#312E81" />
              </linearGradient>

              <filter id="sfTrailGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>

              {/* Clip path synced strictly with the moving pen/hat x-sweep */}
              <clipPath id="sfSlowTrailClip">
                <motion.rect
                  x={startX - 18}
                  y={90}
                  height={140}
                  initial={{ width: shouldReduceMotion ? sweepWidth : 0 }}
                  animate={{ width: sweepWidth }}
                  transition={{
                    duration: trailDuration,
                    delay: trailDelay,
                    ease: 'linear',
                  }}
                />
              </clipPath>
            </defs>

            {/* Subtle Luminous Writing Line / Desk Horizon */}
            <motion.line
              x1="52"
              y1="196"
              x2="588"
              y2="196"
              stroke="#24325D"
              strokeWidth="1.5"
              strokeDasharray="4 6"
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.7 }}
              transition={{ duration: 0.5 }}
            />

            {/* Student Seated Above Desk (Welcome Variant) */}
            {!isSection && (
              <motion.g
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              >
                <ellipse cx="320" cy="112" rx="95" ry="52" fill="#4F46E5" opacity="0.12" />

                <path
                  d="M256 122 C260 88, 286 74, 320 74 C354 74, 380 88, 384 122 Z"
                  fill="url(#sfStudentHoodie)"
                  stroke="#818CF8"
                  strokeWidth="1.5"
                />
                <path
                  d="M298 76 L320 100 L342 76"
                  fill="none"
                  stroke="#C4B5FD"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <rect x="311" y="54" width="18" height="22" rx="7" fill="#E2A87E" />
                <circle cx="320" cy="40" r="24" fill="#F1BE98" />
                <path
                  d="M295 38 C295 16, 312 10, 328 12 C344 14, 347 28, 344 38 C338 26, 316 23, 295 38 Z"
                  fill="#1E1B4B"
                />
                <ellipse cx="311" cy="43" rx="2.3" ry="1.8" fill="#1E1B4B" />
                <ellipse cx="329" cy="43" rx="2.3" ry="1.8" fill="#1E1B4B" />
                <path
                  d="M313 51 Q320 56 327 51"
                  fill="none"
                  stroke="#9A5B3D"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <rect
                  x="303"
                  y="37"
                  width="14"
                  height="10"
                  rx="3"
                  fill="none"
                  stroke="#C7D2FE"
                  strokeWidth="1.4"
                />
                <rect
                  x="323"
                  y="37"
                  width="14"
                  height="10"
                  rx="3"
                  fill="none"
                  stroke="#C7D2FE"
                  strokeWidth="1.4"
                />
                <line x1="317" y1="42" x2="323" y2="42" stroke="#C7D2FE" strokeWidth="1.4" />
                <path
                  d="M268 106 Q244 114 235 123"
                  fill="none"
                  stroke="#4F46E5"
                  strokeWidth="11"
                  strokeLinecap="round"
                />
                <circle cx="233" cy="124" r="6" fill="#F1BE98" />
              </motion.g>
            )}

            {/* Slowly Revealed Word ("Welcome" or Current Section/Topic Name) */}
            <g clipPath="url(#sfSlowTrailClip)">
              <text
                x="320"
                y="180"
                textAnchor="middle"
                fontFamily="Georgia, 'Times New Roman', serif"
                fontStyle="italic"
                fontWeight="700"
                fontSize={fontSize}
                letterSpacing="1"
                fill="none"
                stroke="#8B5CF6"
                strokeWidth="3.5"
                opacity="0.35"
                filter="url(#sfTrailGlow)"
              >
                {displayText}
              </text>

              <text
                x="320"
                y="180"
                textAnchor="middle"
                fontFamily="Georgia, 'Times New Roman', serif"
                fontStyle="italic"
                fontWeight="700"
                fontSize={fontSize}
                letterSpacing="1"
                fill="url(#sfTrailTextGrad)"
              >
                {displayText}
              </text>
            </g>

            {/* Calligraphic Ink Ribbon Underlay Drawn Slowly Along Baseline */}
            <motion.path
              d={`M${startX} 196 Q${midLeftX} 214 320 196 T${endX} 192`}
              fill="none"
              stroke="url(#sfTrailRibbon)"
              strokeWidth="3.5"
              strokeLinecap="round"
              filter="url(#sfTrailGlow)"
              initial={{ pathLength: shouldReduceMotion ? 1 : 0, opacity: 0.4 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{
                duration: trailDuration,
                delay: trailDelay,
                ease: 'linear',
              }}
            />

            {/* Floating Trail Sparks Appearing Behind the Pen / Graduation Hat */}
            {!shouldReduceMotion &&
              sparkPoints.map((pt, idx) => (
                <motion.circle
                  key={idx}
                  cx={pt.x}
                  cy={pt.y}
                  r={pt.size * 0.55}
                  fill="#FDE68A"
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{
                    opacity: [0, 1, 0],
                    scale: [0.3, 1.35, 0.2],
                    y: [0, -14, -22],
                  }}
                  transition={{
                    duration: 1.0,
                    delay: pt.delay,
                    ease: 'easeOut',
                  }}
                />
              ))}

            {/* Moving Writer Head: Student Hand + Pen (Welcome) OR Graduation Hat + Tassel (Any Section/Topic) */}
            <motion.g
              initial={{ x: shouldReduceMotion ? endX : startX, opacity: 0 }}
              animate={{
                x: endX,
                opacity: [0, 1, 1, 0.95],
              }}
              transition={{
                x: {
                  duration: trailDuration,
                  delay: trailDelay,
                  ease: 'linear',
                },
                opacity: {
                  duration: trailDuration + 0.3,
                  delay: Math.max(0, trailDelay - 0.15),
                  times: [0, 0.08, 0.9, 1],
                },
              }}
            >
              {!isSection ? (
                <motion.g
                  animate={
                    shouldReduceMotion
                      ? { y: 0, rotate: 0 }
                      : {
                          y: [0, -14, 5, -13, 4, -12, 3, -10, 0],
                          rotate: [-4, 4, -3, 4, -4, 3, -2, 2, 0],
                        }
                  }
                  transition={{
                    duration: trailDuration,
                    delay: trailDelay,
                    ease: 'easeInOut',
                  }}
                  style={{ originX: '0px', originY: '176px' }}
                >
                  <circle cx="0" cy="176" r="10" fill="#FBBF24" opacity="0.28" filter="url(#sfTrailGlow)" />
                  <circle cx="0" cy="176" r="3.5" fill="#FEF08A" />

                  <g transform="translate(0, 176) rotate(38)">
                    <polygon points="0,0 -5,-14 5,-14" fill="url(#sfGoldGrad)" />
                    <rect x="-4.5" y="-66" width="9" height="52" rx="3" fill="#4F46E5" stroke="#C4B5FD" strokeWidth="1.2" />
                    <rect x="-5" y="-22" width="10" height="5" rx="1.5" fill="url(#sfGoldGrad)" />
                    <circle cx="1" cy="-34" r="9.5" fill="#F1BE98" />
                    <path
                      d="M-6 -44 L10 -44 L14 -78 L-8 -78 Z"
                      fill="#6366F1"
                      stroke="#A5B4FC"
                      strokeWidth="1.2"
                    />
                  </g>
                </motion.g>
              ) : (
                <motion.g
                  animate={
                    shouldReduceMotion
                      ? { y: 0, rotate: 0 }
                      : {
                          y: [0, -14, 4, -12, 5, -11, 3, -9, 0],
                          rotate: [-6, 3, -5, 4, -4, 3, -2, 2, 0],
                        }
                  }
                  transition={{
                    duration: trailDuration,
                    delay: trailDelay,
                    ease: 'easeInOut',
                  }}
                  style={{ originX: '0px', originY: '176px' }}
                >
                  {/* Luminous Tassel Trail Tip at (0, 176) */}
                  <circle cx="0" cy="176" r="11" fill="#FBBF24" opacity="0.32" filter="url(#sfTrailGlow)" />
                  <circle cx="0" cy="176" r="3.8" fill="#FEF08A" />

                  {/* Graduation Hat positioned so golden tassel tip touches writing trail */}
                  <g transform="translate(-44, 72)">
                    <path
                      d="M-30 34 L-30 58 Q0 70 30 58 L30 34 Z"
                      fill="url(#sfHatCrownGrad)"
                      stroke="#818CF8"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M-30 52 Q0 63 30 52"
                      fill="none"
                      stroke="url(#sfGoldGrad)"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                    <polygon
                      points="0,-2 54,24 0,48 -54,24"
                      fill="url(#sfHatTopGrad)"
                      stroke="#C4B5FD"
                      strokeWidth="2"
                      strokeLinejoin="round"
                    />
                    <circle cx="0" cy="23" r="4" fill="url(#sfGoldGrad)" />
                    <path
                      d="M0 23 Q30 30 44 50 L44 88"
                      fill="none"
                      stroke="url(#sfGoldGrad)"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <polygon points="44,86 38,104 50,104" fill="url(#sfGoldGrad)" />
                    <circle cx="44" cy="86" r="3" fill="#FEF08A" />
                  </g>
                </motion.g>
              )}
            </motion.g>
          </svg>
        </div>

        {/* Personalized Subheading & Grade Metadata */}
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: shouldReduceMotion ? 0.1 : 0.65 }}
          className="mt-1 text-sm font-semibold tracking-wide text-amber-300"
        >
          {isSection
            ? `Opening ${displayText}`
            : isNewUser
              ? 'Your Academic Workspace Is Ready'
              : 'Welcome Back to StudyFlow'}
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: shouldReduceMotion ? 0.15 : 0.9 }}
          className="mt-2 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-sm text-slate-300"
        >
          <span className="font-semibold text-white">{firstName}</span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span>{gradeMeta.value}</span>
          {school.trim() && (
            <>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span>{school.trim()}</span>
            </>
          )}
        </motion.div>

        {/* Smooth Launch Sweep Bar */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.35, delay: shouldReduceMotion ? 0.1 : 0.75 }}
          className="mt-7 w-full max-w-xs"
        >
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#131C3A] border border-[#23315C]">
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{
                duration: shouldReduceMotion ? 0.5 : isSection ? 2.3 : 2.65,
                delay: shouldReduceMotion ? 0.05 : 0.35,
                ease: 'linear',
              }}
              style={{ originX: 0 }}
              className="h-full w-full rounded-full bg-gradient-to-r from-violet-500 via-indigo-400 to-amber-300"
            />
          </div>
          <p className="mt-2 text-xs text-slate-400">
            {isSection
              ? `Preparing your ${displayText.toLowerCase()} section...`
              : `Setting up your ${gradeMeta.stageLabel.toLowerCase()} study tools...`}
          </p>
        </motion.div>
      </div>

      {/* Skip Action */}
      <motion.button
        type="button"
        onClick={finishNow}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.4 }}
        className="mt-8 inline-flex items-center gap-1.5 rounded-xl border border-[#24325D] bg-[#0D142B]/80 hover:bg-[#162044] px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
      >
        <span>{isSection ? `Skip to ${displayText}` : 'Enter Planner Now'}</span>
        <ArrowRight className="h-3.5 w-3.5" />
      </motion.button>
    </motion.div>
  );
};
