export function Mark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
      <path d="M17 2H33L28 10H17a8 8 0 0 0 0 16h15l-5 8H17a16 16 0 1 1 0-32Z" fill="currentColor" />
      <path d="M16 14H35L30 22H11Z" fill="#8095ff" />
    </svg>
  );
}
