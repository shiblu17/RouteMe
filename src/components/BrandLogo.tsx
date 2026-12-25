export function BrandLogo({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 128 128"
      fill="none"
      className={className}
      aria-label="RouteMe logo"
    >
      <rect width="128" height="128" rx="30" fill="#C84B31" />
      <rect
        x="6"
        y="6"
        width="116"
        height="116"
        rx="25"
        stroke="#F7F4EE"
        strokeOpacity="0.24"
        strokeWidth="2.5"
      />
      <path
        d="M36 92C36 68 58 76 66 56C72 41 82 36 92 36"
        stroke="#F7F4EE"
        strokeWidth="9.5"
        strokeLinecap="round"
      />
      <circle cx="36" cy="92" r="9" fill="#F7F4EE" />
      <circle cx="92" cy="36" r="14" fill="#F7F4EE" />
      <circle cx="92" cy="36" r="6" fill="#C84B31" />
    </svg>
  );
}
