'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export interface RevealTitleProps {
  text: string;
  italicText?: string;
  as?: 'h1' | 'h2' | 'h3';
  className?: string;
  style?: CSSProperties;
}

export default function RevealTitle({
  text,
  italicText,
  as: Tag = 'h2',
  className,
  style,
}: RevealTitleProps) {
  const containerRef = useRef<HTMLHeadingElement | null>(null);
  const rawBaseWords = text.trim() ? text.trim().split(/\s+/) : [];
  const rawItalicWords = italicText?.trim() ? italicText.trim().split(/\s+/) : [];
  // Restrict Playfair Display Italic (.font-editorial-italic) strictly to Hero H1 headings
  const allowEditorialItalic = Tag === 'h1' && rawItalicWords.length > 0;
  const baseWords = allowEditorialItalic ? rawBaseWords : [...rawBaseWords, ...rawItalicWords];
  const italicWords = allowEditorialItalic ? rawItalicWords : [];

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const ctx = gsap.context(() => {
      const wordEls = el.querySelectorAll('.reveal-title-word');
      if (wordEls.length === 0) return;

      gsap.fromTo(
        wordEls,
        {
          yPercent: 100,
          opacity: 0,
        },
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.75,
          stagger: 0.05,
          ease: 'power3.out',
          clearProps: 'willChange',
          scrollTrigger: {
            trigger: el,
            start: 'top 88%',
            once: true,
          },
        }
      );
    }, containerRef);

    const rafId = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });

    let active = true;
    if (typeof document !== 'undefined' && 'fonts' in document) {
      document.fonts.ready.then(() => {
        if (active) ScrollTrigger.refresh();
      });
    }

    return () => {
      active = false;
      window.cancelAnimationFrame(rafId);
      ctx.revert();
    };
  }, [text, italicText, Tag]);

  return (
    <Tag
      ref={containerRef}
      className={className}
      style={{
        fontFamily: 'var(--font-sans), sans-serif',
        fontStyle: 'normal',
        ...style,
      }}
    >
      {baseWords.map((word, index) => (
        <span key={`base-${word}-${index}`}>
          <span
            className="inline-block overflow-hidden"
            style={{
              display: 'inline-block',
              overflow: 'hidden',
              verticalAlign: 'top',
              paddingBottom: '0.1em',
              marginBottom: '-0.1em',
            }}
          >
            <span
              className="reveal-title-word"
              style={{
                display: 'inline-block',
                willChange: 'transform, opacity',
              }}
            >
              {word}
            </span>
          </span>
          {index < baseWords.length - 1 || italicWords.length > 0 ? ' ' : ''}
        </span>
      ))}

      {italicWords.length > 0 && (
        <span className="font-editorial-italic">
          {italicWords.map((word, index) => (
            <span key={`italic-${word}-${index}`}>
              <span
                className="inline-block overflow-hidden"
                style={{
                  display: 'inline-block',
                  overflow: 'hidden',
                  verticalAlign: 'top',
                  paddingBottom: '0.14em',
                  marginBottom: '-0.14em',
                  paddingRight: '0.08em',
                  marginRight: '-0.08em',
                  paddingLeft: '0.02em',
                  marginLeft: '-0.02em',
                }}
              >
                <span
                  className="reveal-title-word"
                  style={{
                    display: 'inline-block',
                    willChange: 'transform, opacity',
                  }}
                >
                  {word}
                </span>
              </span>
              {index < italicWords.length - 1 ? ' ' : ''}
            </span>
          ))}
        </span>
      )}
    </Tag>
  );
}
