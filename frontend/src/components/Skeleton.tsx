import type { CSSProperties } from 'react';

export interface SkeletonProps {
  className?: string;
  style?: CSSProperties;
}

export default function Skeleton({ className = '', style }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`warm-skeleton-block bg-[#ECE6E0]/80 animate-pulse ${className}`.trim()}
      style={{
        borderRadius: 10,
        ...style,
      }}
    />
  );
}
