import React, { useMemo } from 'react';
import { AppIconId, appIconSvg } from './appIconSvgs';

/** Glossy app-style icon. The markup is generated locally from fixed artwork (no user input). */
export const AppIcon: React.FC<{ id: AppIconId; className?: string; title?: string }> = ({ id, className = 'w-12 h-12 inline-block', title }) => {
  const html = useMemo(() => appIconSvg(id, title), [id, title]);
  return (
    <span
      className={`app-icon shrink-0 drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)] [&>svg]:w-full [&>svg]:h-full ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};
