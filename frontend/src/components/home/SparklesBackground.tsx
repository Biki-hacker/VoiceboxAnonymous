import React, { useMemo, useState, useEffect } from 'react';
import { motion } from 'framer-motion';

interface SparkleItem {
  startX: number;
  duration: number;
  driftX: number;
  blur: number;
}

interface HoverOffset {
  x: number;
  y: number;
}

const SparklesBackground: React.FC = () => {
  const [cursorPos, setCursorPos] = useState({ x: -100, y: -100 });
  const [glowIntensity, setGlowIntensity] = useState(0);
  const [hoverOffset, setHoverOffset] = useState<HoverOffset>({ x: 0, y: 0 });

  const sparkleData = useMemo<SparkleItem[]>(
    () =>
      Array.from({ length: 30 }).map(() => ({
        startX: Math.random() * window.innerWidth,
        duration: 4 + Math.random() * 6,
        driftX: (Math.random() - 0.5) * 50,
        blur: Math.random() * 2 + 1,
      })),
    []
  );

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      const x = e.clientX;
      const y = e.clientY;
      setCursorPos({ x, y });
      const cx = window.innerWidth / 2;
      const cy = window.innerHeight / 2;
      const dist = Math.hypot(x - cx, y - cy);
      setGlowIntensity(1 - Math.min(dist / (window.innerWidth * 0.4), 1));
      setHoverOffset({ x: x - cx, y: y - cy });
    };

    window.addEventListener('mousemove', onMouseMove);
    return () => window.removeEventListener('mousemove', onMouseMove);
  }, []);

  return (
    <>
      <motion.div
        className="fixed inset-0 pointer-events-none z-0"
        style={{ transform: `translate(${hoverOffset.x * 0.02}px, ${hoverOffset.y * 0.02}px)` }}
      >
        {sparkleData.map((d, i) => (
          <motion.div
            key={i}
            className="absolute"
            initial={{ y: window.innerHeight + 100, x: d.startX, opacity: 0, scale: 0.5 }}
            animate={{ y: -150, x: d.startX + d.driftX, opacity: [0, 1, 0], scale: [0.5, 1.2, 0.5] }}
            transition={{ duration: d.duration, repeat: Infinity, repeatDelay: 0, ease: 'linear' }}
            style={{
              background:
                'radial-gradient(circle, rgba(135,206,250,1) 0%, rgba(33,150,243,0.9) 50%, rgba(135,206,250,0) 100%)',
              filter: `blur(${d.blur}px)`,
              width: '4px',
              height: '4px',
              borderRadius: '50%',
            }}
          />
        ))}
      </motion.div>

      <motion.div
        className="fixed pointer-events-none z-20 mix-blend-screen"
        style={{
          left: cursorPos.x,
          top: cursorPos.y,
          transform: 'translate(-50%, -50%)',
          opacity: glowIntensity * 0.6,
        }}
        animate={{
          background: [
            'radial-gradient(circle, rgba(135,206,250,0.4) 0%, rgba(135,206,250,0) 60%)',
            'radial-gradient(circle, rgba(33,150,243,0.4) 0%, rgba(33,150,243,0) 60%)',
          ],
          scale: [1, 1.2, 1],
        }}
        transition={{ duration: 1.5, repeat: Infinity, repeatType: 'mirror' }}
      >
        <div className="w-24 h-24 blur-[40px] rounded-full bg-blue-300/40" />
        <div className="w-16 h-16 blur-[30px] rounded-full bg-blue-400/40 absolute inset-0 m-auto" />
      </motion.div>
    </>
  );
};

export default React.memo(SparklesBackground);
