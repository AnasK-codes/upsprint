// Decorative illustrations from the Solar Tactile design. All are aria-hidden.

export function LeetCodeObject({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 110 110" fill="none" aria-hidden="true">
                  <defs>
                    <linearGradient id="lc-prism-a" x1="22" y1="18" x2="82" y2="92" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#FED7AA"></stop>
                      <stop offset="45%" stopColor="#FB923C"></stop>
                      <stop offset="100%" stopColor="#EA580C"></stop>
                    </linearGradient>
                    <linearGradient id="lc-prism-b" x1="55" y1="30" x2="96" y2="96" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#F97316"></stop>
                      <stop offset="100%" stopColor="#9A3412"></stop>
                    </linearGradient>
                    <linearGradient id="lc-prism-top" x1="30" y1="20" x2="88" y2="62" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#FFF7ED"></stop>
                      <stop offset="100%" stopColor="#FDBA74"></stop>
                    </linearGradient>
                  </defs>
                  <ellipse cx="62" cy="96" rx="30" ry="6" fill="#9A3412" opacity="0.22"></ellipse>
                  <polygon points="56,20 94,58 60,94 24,62" fill="url(#lc-prism-a)"></polygon>
                  <polygon points="56,20 94,58 64,66" fill="url(#lc-prism-top)" opacity="0.82"></polygon>
                  <polygon points="24,62 56,20 64,66" fill="#FFEDD5" opacity="0.42"></polygon>
                  <polygon points="60,94 94,58 96,86" fill="url(#lc-prism-b)"></polygon>
                </svg>
  );
}

export function CodeforcesBars({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 110 110" fill="none" aria-hidden="true">
                  <defs>
                    <linearGradient id="cf-bar" x1="0" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#93C5FD"></stop>
                      <stop offset="45%" stopColor="#477BE8"></stop>
                      <stop offset="100%" stopColor="#1E40AF"></stop>
                    </linearGradient>
                    <linearGradient id="cf-bar-side" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#3B82F6"></stop>
                      <stop offset="100%" stopColor="#1E3A8A"></stop>
                    </linearGradient>
                  </defs>
                  <ellipse cx="64" cy="102" rx="36" ry="6" fill="#1E3A8A" opacity="0.22"></ellipse>
                  
                  <rect x="26" y="60" width="18" height="44" rx="5" fill="url(#cf-bar)" opacity="0.82"></rect>
                  <rect x="26" y="60" width="18" height="6" rx="3" fill="#DBEAFE" opacity="0.72"></rect>
                  
                  <rect x="50" y="42" width="19" height="62" rx="5" fill="url(#cf-bar)" opacity="0.92"></rect>
                  <rect x="50" y="42" width="19" height="7" rx="3.5" fill="#DBEAFE" opacity="0.78"></rect>
                  
                  <rect x="76" y="20" width="21" height="84" rx="6" fill="url(#cf-bar)"></rect>
                  <rect x="89" y="24" width="8" height="80" rx="4" fill="url(#cf-bar-side)" opacity="0.45"></rect>
                  <rect x="76" y="20" width="21" height="9" rx="4.5" fill="#EFF6FF" opacity="0.85"></rect>
                </svg>
  );
}

export function ChefHat({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 110 110" fill="none" aria-hidden="true">
                  <defs>
                    <radialGradient id="cc-puff" cx="35%" cy="30%" r="70%">
                      <stop offset="0%" stopColor="#FFFFFF"></stop>
                      <stop offset="70%" stopColor="#FDE6CA"></stop>
                      <stop offset="100%" stopColor="#E7BA8D"></stop>
                    </radialGradient>
                    <linearGradient id="cc-band" x1="25" y1="62" x2="78" y2="84" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#FFFBF2"></stop>
                      <stop offset="100%" stopColor="#D9A87B"></stop>
                    </linearGradient>
                  </defs>
                  <ellipse cx="60" cy="96" rx="28" ry="6" fill="#78350F" opacity="0.2"></ellipse>
                  <g transform="rotate(-14 58 58)">
                    <circle cx="34" cy="42" r="18" fill="url(#cc-puff)"></circle>
                    <circle cx="58" cy="30" r="20" fill="url(#cc-puff)"></circle>
                    <circle cx="78" cy="46" r="16" fill="url(#cc-puff)"></circle>
                    <rect x="30" y="56" width="48" height="30" rx="7" fill="url(#cc-band)"></rect>
                    <line x1="34" y1="78" x2="74" y2="78" stroke="#C2593F" strokeWidth="3" strokeLinecap="round"></line>
                  </g>
                </svg>
  );
}

export function Flame({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 110 110" fill="none" aria-hidden="true">
                  <defs>
                    <linearGradient id="flame-outer" x1="55" y1="12" x2="55" y2="98" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#FCD34D"></stop>
                      <stop offset="50%" stopColor="#F97316"></stop>
                      <stop offset="100%" stopColor="#C2410C"></stop>
                    </linearGradient>
                    <linearGradient id="flame-inner" x1="55" y1="42" x2="55" y2="94" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#FEF3C7"></stop>
                      <stop offset="100%" stopColor="#F59E0B"></stop>
                    </linearGradient>
                  </defs>
                  <ellipse cx="58" cy="100" rx="26" ry="5" fill="#9A3412" opacity="0.22"></ellipse>
                  <path d="M62 14C66 34 88 46 88 70C88 88 74 98 56 98C38 98 26 85 26 68C26 52 36 41 44 32C42 44 48 50 54 45C58 34 59 24 62 14Z" fill="url(#flame-outer)"></path>
                  <path d="M59 48C64 59 74 66 74 78C74 88 66 95 56 95C46 95 40 88 40 78C40 68 49 59 59 48Z" fill="url(#flame-inner)"></path>
                </svg>
  );
}

export function GroupShapes({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 110 110" fill="none" aria-hidden="true">
                  <defs>
                    <radialGradient id="grp-orb-1" cx="35%" cy="30%" r="70%">
                      <stop offset="0%" stopColor="#BBF7D0"></stop>
                      <stop offset="65%" stopColor="#4ADE80"></stop>
                      <stop offset="100%" stopColor="#16A34A"></stop>
                    </radialGradient>
                    <radialGradient id="grp-orb-2" cx="35%" cy="30%" r="70%">
                      <stop offset="0%" stopColor="#86EFAC"></stop>
                      <stop offset="100%" stopColor="#15803D"></stop>
                    </radialGradient>
                  </defs>
                  <ellipse cx="64" cy="102" rx="30" ry="5" fill="#14532D" opacity="0.2"></ellipse>
                  <circle cx="44" cy="78" r="24" fill="url(#grp-orb-2)" opacity="0.8"></circle>
                  <circle cx="68" cy="66" r="22" fill="url(#grp-orb-1)" opacity="0.92"></circle>
                  <circle cx="84" cy="86" r="20" fill="url(#grp-orb-2)"></circle>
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
