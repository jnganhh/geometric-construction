import React, { useMemo } from 'react';
import katex from 'katex';

interface MathTextProps {
  math: string;
  block?: boolean;
  className?: string;
}

export const MathText: React.FC<MathTextProps> = ({ math, block = false, className = '' }) => {
  const html = useMemo(() => {
    try {
      return katex.renderToString(math, {
        displayMode: block,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return math;
    }
  }, [math, block]);

  return (
    <span
      className={`${block ? 'block my-1.5 overflow-x-auto' : 'inline-block align-baseline'} ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};
