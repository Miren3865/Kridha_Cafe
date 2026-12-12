import React from 'react';

/** The Kridha logo, cut round (public/logo-round.png, made from public/logo.jpeg). */
export const CAFE_LOGO = '/logo-round.png';

/** The logo from settings when one was uploaded, else the Kridha logo (old "/logo.png" never existed). */
export const cafeLogoUrl = (logoUrl?: string | null) =>
  logoUrl && logoUrl !== '/logo.png' && logoUrl !== '/logo.jpeg' ? logoUrl : CAFE_LOGO;

/** Round logo on a white disc with a soft ring. `className` sets the size, e.g. "w-10 h-10". */
export const CafeLogo: React.FC<{ src?: string | null; className?: string; ring?: string }> = ({
  src,
  className = 'w-10 h-10',
  ring = 'ring-2 ring-amber-200/80',
}) => (
  <span className={`inline-block shrink-0 rounded-full bg-white overflow-hidden shadow-sm ${ring} ${className}`}>
    <img src={cafeLogoUrl(src)} alt="Kridha logo" className="w-full h-full object-cover" />
  </span>
);
