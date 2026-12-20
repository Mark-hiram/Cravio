interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  className?: string;
}

export function BrandLogo({
  size = 'md',
  showTagline = false,
  className = '',
}: BrandLogoProps) {
  const markSize =
    size === 'sm' ? 'w-8 h-8 rounded-lg' : size === 'lg' ? 'w-11 h-11 rounded-xl' : 'w-9 h-9 rounded-lg';
  const titleClass =
    size === 'sm' ? 'text-xl' : size === 'lg' ? 'text-2xl' : 'text-[22px] sm:text-2xl';

  return (
    <span className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <img
        src="/src/assets/images/meza_chupa_emblem_1797619439476.jpg"
        alt="Cravio emblem"
        className={`${markSize} object-cover shrink-0 shadow-xs ring-1 ring-[#171614]/10`}
      />
      <span className="flex flex-col leading-none text-left">
        <span className={`font-display ${titleClass} font-semibold tracking-tight text-[#171614] whitespace-nowrap`}>
          Cravio
        </span>
        {showTagline && (
          <span className="mt-1 text-[10px] font-medium tracking-[0.08em] uppercase text-[#807A71] whitespace-nowrap">
            Nyeri Food &amp; Cellar
          </span>
        )}
      </span>
    </span>
  );
}
