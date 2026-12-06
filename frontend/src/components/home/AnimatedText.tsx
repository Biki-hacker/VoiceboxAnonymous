import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';

export type AnimatedTextElement = 'span' | 'div' | 'p' | 'h1' | 'h2' | 'h3';

export interface AnimatedTextProps {
  text: string;
  down?: boolean;
  size?: string;
  el?: AnimatedTextElement;
}

const MOTION_ELEMENTS = {
  span: motion.span,
  div: motion.div,
  p: motion.p,
  h1: motion.h1,
  h2: motion.h2,
  h3: motion.h3,
} as const;

export default function AnimatedText({
  text,
  down = false,
  size = 'sm',
  el = 'span',
}: AnimatedTextProps): React.ReactElement {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const MotionTag = MOTION_ELEMENTS[el] ?? motion.span;

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>): void => {
    const container = containerRef.current;
    if (!container) return;

    const letters = container.children;
    const containerRect = container.getBoundingClientRect();
    const mouseX = e.clientX - containerRect.left;

    Array.from(letters).forEach((letter, index) => {
      const letterRect = letter.getBoundingClientRect();
      const letterCenterX = letterRect.left + letterRect.width / 2 - containerRect.left;
      const distance = Math.abs(mouseX - letterCenterX);

      if (distance <= 10) {
        setHoveredIndex(index);
      }
    });
  };

  const handleMouseLeave = (): void => {
    setHoveredIndex(null);
  };

  return (
    <MotionTag
      ref={containerRef as React.RefObject<HTMLHeadingElement & HTMLParagraphElement & HTMLSpanElement & HTMLDivElement>}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`font-bold inline-flex items-center cursor-pointer text-${size} text-white uppercase`}
    >
      {text.split('').map((letter, index) => (
        <motion.span
          key={index}
          animate={{
            scaleY:
              hoveredIndex === null
                ? 1
                : Math.max(1, 1.3638 - Math.abs(index - hoveredIndex) * 0.1),
          }}
          transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          style={{
            display: 'inline-block',
            transformOrigin: down ? 'top' : 'bottom',
          }}
        >
          {letter}
        </motion.span>
      ))}
    </MotionTag>
  );
}
