interface SobloxLogoProps {
  size?: number;
  className?: string;
}

/**
 * Iconic tilted-square Soblox emblem (inspired by classic block-world portals).
 */
export function SobloxLogo({ size = 24, className = '' }: SobloxLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <g transform="rotate(-14 16 16)">
        <rect x="4" y="4" width="24" height="24" rx="5.5" fill="currentColor" />
        <rect x="12.2" y="12.2" width="7.6" height="7.6" rx="1.6" fill="#ffffff" />
      </g>
    </svg>
  );
}
