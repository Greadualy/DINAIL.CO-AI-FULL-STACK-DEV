'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

interface SmoothScrollProviderProps {
  children: ReactNode;
}

/** Instance Lenis aktif (module-level) agar bisa dipakai komponen lain untuk scroll terprogram. */
let activeLenis: Lenis | null = null;

/**
 * Scroll halus ke sebuah elemen yang kompatibel dengan Lenis.
 * Lenis mengendalikan posisi scroll window, sehingga `window.scrollTo` / `scrollIntoView`
 * native akan langsung ditimpa oleh frame Lenis berikutnya. Gunakan helper ini.
 */
export function smoothScrollToElement(el: HTMLElement, offset = 0) {
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  if (activeLenis) {
    activeLenis.scrollTo(el, {
      offset: -offset,
      duration: prefersReduced ? 0 : 0.9,
      immediate: Boolean(prefersReduced),
      force: true,
    });
    return;
  }

  const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY - offset);
  window.scrollTo({ top, behavior: prefersReduced ? 'auto' : 'smooth' });
}

export default function SmoothScrollProvider({ children }: SmoothScrollProviderProps) {
  const pathname = usePathname();
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      prevent: (node) => {
        let el: HTMLElement | null = node;
        while (el && el !== document.body) {
          if (el.hasAttribute('data-lenis-prevent')) {
            return true;
          }
          const style = window.getComputedStyle(el);
          const overflowY = style.overflowY;
          if (
            (overflowY === 'auto' || overflowY === 'scroll') &&
            el.scrollHeight > el.clientHeight
          ) {
            return true;
          }
          el = el.parentElement;
        }
        return false;
      },
    });
    lenisRef.current = lenis;
    activeLenis = lenis;
    lenis.scrollTo(0, { immediate: true, force: true });

    const onScroll = () => {
      ScrollTrigger.update();
    };

    const onTick = (time: number) => {
      lenis.raf(time * 1000);
    };

    lenis.on('scroll', onScroll);
    gsap.ticker.add(onTick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(onTick);
      lenis.off('scroll', onScroll);
      lenis.destroy();
      lenisRef.current = null;
      if (activeLenis === lenis) activeLenis = null;
    };
  }, []);

  useEffect(() => {
    lenisRef.current?.scrollTo(0, { immediate: true, force: true });
    const rafId = window.requestAnimationFrame(() => {
      lenisRef.current?.scrollTo(0, { immediate: true, force: true });
    });
    const timer = setTimeout(() => {
      ScrollTrigger.refresh();
    }, 100);
    return () => {
      window.cancelAnimationFrame(rafId);
      clearTimeout(timer);
    };
  }, [pathname]);

  return <>{children}</>;
}
