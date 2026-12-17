// Decorative 3D-style illustrations (hand-built SVG gradients, no raster images). All are aria-hidden.
type Art = { className?: string };

export function LeetCodeObject({ className }: Art) {
  return (
    <svg className={className} viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="lc-a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFE3C4" /><stop offset="1" stopColor="#FFBF84" /></linearGradient>
        <linearGradient id="lc-b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFB26A" /><stop offset="1" stopColor="#F58A3E" /></linearGradient>
        <linearGradient id="lc-c" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FB923C" /><stop offset="1" stopColor="#E2590F" /></linearGradient>
        <linearGradient id="lc-d" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#F2751F" /><stop offset="1" stopColor="#B84308" /></linearGradient>
        <radialGradient id="lc-s"><stop offset="0" stopColor="#7C2D0A" stopOpacity="0.38" /><stop offset="1" stopColor="#7C2D0A" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="60" cy="108" rx="40" ry="8" fill="url(#lc-s)" />
      <path d="M58 6 L12 52 L50 70 Z" fill="url(#lc-a)" />
      <path d="M58 6 L50 70 L98 56 Z" fill="url(#lc-b)" />
      <path d="M12 52 L50 70 L60 108 Z" fill="url(#lc-c)" />
      <path d="M50 70 L98 56 L60 108 Z" fill="url(#lc-d)" />
      <path d="M58 6 L50 70 M50 70 L12 52 M50 70 L98 56 M50 70 L60 108" stroke="#fff" strokeOpacity="0.4" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M58 6 L98 56" stroke="#fff" strokeOpacity="0.35" strokeWidth="1.2" />
      <path d="M58 6 L12 52 L50 70 Z" fill="#fff" fillOpacity="0.18" />
    </svg>
  );
}

export function CodeforcesBars({ className }: Art) {
  // Three stepped boxes seen from the front-right: lit top, periwinkle face, darker side (soft clay look).
  const box = (x: number, top: number, k: string) => {
    const w = 24, dx = 10, dy = -7, base = 100;
    return (
      <g key={k} strokeLinejoin="round" strokeWidth="3">
        <path d={`M${x + w} ${top} L${x + w + dx} ${top + dy} L${x + w + dx} ${base - 6} L${x + w} ${base} Z`} fill="url(#cf-side)" stroke="#4A55D2" />
        <rect x={x} y={top} width={w} height={base - top} rx="3" fill="url(#cf-face)" stroke="#6479EE" />
        <path d={`M${x} ${top} L${x + dx} ${top + dy} L${x + w + dx} ${top + dy} L${x + w} ${top} Z`} fill="url(#cf-top)" stroke="#9AAAF8" />
        <rect x={x + 4} y={top + 6} width="4" height={base - top - 14} rx="2" fill="#fff" fillOpacity="0.22" stroke="none" />
      </g>
    );
  };
  return (
    <svg className={className} viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="cf-face" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7B8FF3" /><stop offset="1" stopColor="#5667E3" /></linearGradient>
        <linearGradient id="cf-side" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5A63DD" /><stop offset="1" stopColor="#3F47C2" /></linearGradient>
        <linearGradient id="cf-top" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#B7C3FB" /><stop offset="1" stopColor="#8F9FF6" /></linearGradient>
        <radialGradient id="cf-s"><stop offset="0" stopColor="#3B2A8B" stopOpacity="0.3" /><stop offset="1" stopColor="#3B2A8B" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="58" cy="106" rx="50" ry="8" fill="url(#cf-s)" />
      {box(6, 72, "a")}{box(36, 50, "b")}{box(66, 22, "c")}
    </svg>
  );
}

export function ChefHat({ className }: Art) {
  // Soft clay chef hat: three puffy lobes, tapered body, bottom rim, thin brown band with a small buckle.
  return (
    <svg className={className} viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id="ch-p" cx="0.36" cy="0.3" r="0.85"><stop offset="0" stopColor="#FFF7EE" /><stop offset="0.55" stopColor="#FCE5D0" /><stop offset="1" stopColor="#EDBE9C" /></radialGradient>
        <linearGradient id="ch-b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#FFF1E3" /><stop offset="0.5" stopColor="#F9DDC6" /><stop offset="1" stopColor="#E7B792" /></linearGradient>
        <linearGradient id="ch-r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FBE6D3" /><stop offset="1" stopColor="#EDC3A1" /></linearGradient>
        <radialGradient id="ch-s"><stop offset="0" stopColor="#8A4B22" stopOpacity="0.32" /><stop offset="1" stopColor="#8A4B22" stopOpacity="0" /></radialGradient>
        <filter id="ch-blur"><feGaussianBlur stdDeviation="1.6" /></filter>
      </defs>
      <ellipse cx="62" cy="111" rx="38" ry="6" fill="url(#ch-s)" />
      <g transform="rotate(-7 60 66)">
        <circle cx="35" cy="52" r="17" fill="url(#ch-p)" />
        <circle cx="87" cy="47" r="15" fill="url(#ch-p)" />
        <circle cx="62" cy="34" r="25" fill="url(#ch-p)" />
        <path d="M35 60 C33 78 34 92 38 99 C47 107 75 107 84 99 C88 92 89 78 87 60 C75 66 47 66 35 60 Z" fill="url(#ch-b)" />
        <ellipse cx="61" cy="62" rx="26" ry="5" fill="#C98E69" opacity="0.28" filter="url(#ch-blur)" />
        <ellipse cx="61" cy="99" rx="25" ry="9" fill="url(#ch-r)" />
        <ellipse cx="61" cy="98" rx="17" ry="5.5" fill="#F6D9C0" />
        <path d="M36 84 C48 90 74 90 86 84" stroke="#B5683F" strokeWidth="2.6" strokeLinecap="round" />
        <rect x="42" y="84" width="9" height="7" rx="2" fill="#C98A52" stroke="#9C5A2E" strokeWidth="1" />
        <ellipse cx="52" cy="22" rx="11" ry="6" fill="#fff" opacity="0.75" filter="url(#ch-blur)" />
        <ellipse cx="28" cy="46" rx="5" ry="3" fill="#fff" opacity="0.6" filter="url(#ch-blur)" />
      </g>
    </svg>
  );
}

export function Flame({ className }: Art) {
  // Puffy "inflated" flame: coral body with a bright carved-in core, lit rim top-left, shaded rim bottom-right.
  const outer = "M60 112C34 112 18 95 18 73C18 57 26 45 34 37C34 49 40 55 46 53C44 37 52 17 66 6C66 22 76 31 84 41C91 35 93 29 91 23C104 37 108 53 106 73C106 96 88 112 60 112Z";
  const inner = "M62 55C70 67 82 75 82 89C82 101 72 107 61 107C50 107 42 101 42 89C42 75 54 65 62 55Z";
  return (
    <svg className={className} viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="fl-o" x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stopColor="#FFA766" /><stop offset="0.55" stopColor="#F2733A" /><stop offset="1" stopColor="#DC4F1B" /></linearGradient>
        <radialGradient id="fl-i" cx="0.5" cy="0.65" r="0.65"><stop offset="0" stopColor="#FFF2B8" /><stop offset="0.6" stopColor="#FFCB6B" /><stop offset="1" stopColor="#FF9F4A" /></radialGradient>
        <linearGradient id="fl-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFF" stopOpacity="0.8" /><stop offset="0.5" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#A63408" stopOpacity="0.5" /></linearGradient>
        <linearGradient id="fl-hole" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#B6430F" stopOpacity="0.55" /><stop offset="0.5" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#FFF4C8" stopOpacity="0.9" /></linearGradient>
        <radialGradient id="fl-s"><stop offset="0" stopColor="#7C2D0A" stopOpacity="0.36" /><stop offset="1" stopColor="#7C2D0A" stopOpacity="0" /></radialGradient>
        <filter id="fl-blur"><feGaussianBlur stdDeviation="0.8" /></filter>
      </defs>
      <ellipse cx="62" cy="111" rx="34" ry="6" fill="url(#fl-s)" />
      <path d={outer} fill="url(#fl-o)" />
      <path d={outer} stroke="url(#fl-rim)" strokeWidth="5" filter="url(#fl-blur)" />
      <path d={inner} fill="url(#fl-i)" />
      <path d={inner} stroke="url(#fl-hole)" strokeWidth="4" filter="url(#fl-blur)" />
      <ellipse cx="60" cy="92" rx="11" ry="9" fill="#FFF6CF" opacity="0.7" filter="url(#fl-blur)" />
    </svg>
  );
}

export function GroupShapes({ className }: Art) {
  return (
    <svg className={className} viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id="gr-a" cx="0.32" cy="0.28" r="0.85"><stop offset="0" stopColor="#D4F8C4" /><stop offset="0.45" stopColor="#6FD27A" /><stop offset="1" stopColor="#1F8F3F" /></radialGradient>
        <radialGradient id="gr-b" cx="0.32" cy="0.28" r="0.85"><stop offset="0" stopColor="#B6F0A6" /><stop offset="0.5" stopColor="#4CC25C" /><stop offset="1" stopColor="#157A33" /></radialGradient>
        <radialGradient id="gr-s"><stop offset="0" stopColor="#14532D" stopOpacity="0.35" /><stop offset="1" stopColor="#14532D" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="62" cy="108" rx="44" ry="8" fill="url(#gr-s)" />
      <circle cx="40" cy="74" r="28" fill="url(#gr-b)" />
      <circle cx="72" cy="40" r="26" fill="url(#gr-a)" />
      <circle cx="82" cy="82" r="24" fill="url(#gr-b)" />
      <ellipse cx="32" cy="62" rx="8" ry="5" fill="#fff" opacity="0.4" />
      <ellipse cx="66" cy="29" rx="8" ry="5" fill="#fff" opacity="0.45" />
    </svg>
  );
}

export function SageOrbs({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 180 180" fill="none" aria-hidden="true">
                  <defs>
                    <radialGradient id="sage-orb-lg" cx="35%" cy="30%" r="70%">
                      <stop offset="0%" stopColor="#D9F99D"></stop>
                      <stop offset="55%" stopColor="#84CC16"></stop>
                      <stop offset="100%" stopColor="#4D7C0F"></stop>
                    </radialGradient>
                    <radialGradient id="sage-orb-sm" cx="35%" cy="30%" r="70%">
                      <stop offset="0%" stopColor="#ECFCCB"></stop>
                      <stop offset="60%" stopColor="#A3E635"></stop>
                      <stop offset="100%" stopColor="#65A30D"></stop>
                    </radialGradient>
                  </defs>
                  <circle cx="132" cy="136" r="44" fill="url(#sage-orb-lg)" opacity="0.72"></circle>
                  <circle cx="88" cy="154" r="24" fill="url(#sage-orb-sm)" opacity="0.82"></circle>
                  <circle cx="152" cy="84" r="18" fill="url(#sage-orb-sm)" opacity="0.76"></circle>
                </svg>
  );
}

export function PeopleBlue({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 110 110" fill="none" aria-hidden="true">
                    <defs>
                      <radialGradient id="blue-3d-main" cx="35%" cy="28%" r="72%">
                        <stop offset="0%" stopColor="#93C5FD"></stop>
                        <stop offset="55%" stopColor="#477BE8"></stop>
                        <stop offset="100%" stopColor="#1E40AF"></stop>
                      </radialGradient>
                      <radialGradient id="blue-3d-side" cx="35%" cy="28%" r="72%">
                        <stop offset="0%" stopColor="#BFDBFE"></stop>
                        <stop offset="60%" stopColor="#60A5FA"></stop>
                        <stop offset="100%" stopColor="#1D4ED8"></stop>
                      </radialGradient>
                    </defs>
                    <ellipse cx="55" cy="98" rx="42" ry="6" fill="#1E3A8A" opacity="0.22"></ellipse>
                    
                    <circle cx="28" cy="54" r="11" fill="url(#blue-3d-side)"></circle>
                    <path d="M12 88 C12 73, 44 73, 44 88 Z" fill="url(#blue-3d-side)"></path>
                    
                    <circle cx="82" cy="54" r="11" fill="url(#blue-3d-side)"></circle>
                    <path d="M66 88 C66 73, 98 73, 98 88 Z" fill="url(#blue-3d-side)"></path>
                    
                    <circle cx="55" cy="42" r="15" fill="url(#blue-3d-main)"></circle>
                    <path d="M32 92 C32 68, 78 68, 78 92 Z" fill="url(#blue-3d-main)"></path>
                  </svg>
  );
}

export function Calendar3D({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 110 110" fill="none" aria-hidden="true">
                    <defs>
                      <linearGradient id="cal-body" x1="20" y1="25" x2="90" y2="95" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#FFF7ED"></stop>
                        <stop offset="100%" stopColor="#FED7AA"></stop>
                      </linearGradient>
                      <linearGradient id="cal-top" x1="20" y1="18" x2="88" y2="40" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#FB923C"></stop>
                        <stop offset="100%" stopColor="#EA580C"></stop>
                      </linearGradient>
                    </defs>
                    <ellipse cx="58" cy="98" rx="32" ry="6" fill="#9A3412" opacity="0.20"></ellipse>
                    <g transform="rotate(-10 55 55)">
                      <rect x="20" y="24" width="70" height="66" rx="14" fill="url(#cal-body)"></rect>
                      <path d="M20 38 C20 30.2 26.2 24 34 24 H76 C83.8 24 90 30.2 90 38 V44 H20 Z" fill="url(#cal-top)"></path>
                      <rect x="34" y="16" width="8" height="14" rx="4" fill="#FFF7ED"></rect>
                      <rect x="68" y="16" width="8" height="14" rx="4" fill="#FFF7ED"></rect>
                      
                      <rect x="31" y="54" width="11" height="10" rx="2.5" fill="#FDBA74"></rect>
                      <rect x="49" y="54" width="11" height="10" rx="2.5" fill="#F97316"></rect>
                      <rect x="67" y="54" width="11" height="10" rx="2.5" fill="#FDBA74"></rect>
                      <rect x="31" y="70" width="11" height="10" rx="2.5" fill="#FDBA74"></rect>
                      <rect x="49" y="70" width="11" height="10" rx="2.5" fill="#FDBA74"></rect>
                      <rect x="67" y="70" width="11" height="10" rx="2.5" fill="#FB923C"></rect>
                    </g>
                  </svg>
  );
}
