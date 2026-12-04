'use client';

import React, { useEffect, useRef, useState } from 'react';

interface FadeInSectionProps {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
  enableGlow?: boolean;
}

export const FadeInSection: React.FC<FadeInSectionProps> = ({
  children,
  className = '',
  delayMs = 0,
  enableGlow = true,
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const sectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Fallback ensures tall grids (like 20+ creator cards) never remain stuck at opacity-0
    const fallbackTimer = setTimeout(() => {
      setIsVisible(true);
    }, 200);

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(entry.target);
        }
      },
      {
        threshold: 0,
        rootMargin: '120px 0px',
      }
    );

    const el = sectionRef.current;
    if (el) {
      observer.observe(el);
    }

    return () => {
      clearTimeout(fallbackTimer);
      if (el) observer.unobserve(el);
    };
  }, []);

  // Mouse move handler for white spotlight glow
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!enableGlow || !sectionRef.current) return;
    const rect = sectionRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    sectionRef.current.style.setProperty('--mouse-x', `${x}px`);
    sectionRef.current.style.setProperty('--mouse-y', `${y}px`);
  };

  return (
    <div
      ref={sectionRef}
      onMouseMove={handleMouseMove}
      style={{
        transitionDelay: `${delayMs}ms`,
      }}
      className={`transition-all duration-700 ease-out will-change-transform ${
        isVisible 
          ? 'opacity-100 translate-y-0 scale-100' 
          : 'opacity-0 translate-y-6 scale-[0.99]'
      } ${enableGlow ? 'section-glow' : ''} ${className}`}
    >
      {children}
    </div>
  );
};
