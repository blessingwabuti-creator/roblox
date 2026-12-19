import type { AvatarConfig } from '../../shared/types.ts';

interface AvatarPreviewProps {
  config: AvatarConfig;
  size?: number;
}

export function AvatarPreview({ config, size = 160 }: AvatarPreviewProps) {
  const {
    skinColor,
    shirtColor,
    pantsColor,
    hairColor,
    face,
    hair,
    shirtStyle,
    pantsStyle,
    hat,
    back,
    customShirtDataUrl,
    customPantsDataUrl,
  } = config;
  const isTux = shirtStyle === 'tux';
  const sleeveFill = isTux ? '#0f172a' : shirtColor;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 156 172"
      aria-label="Avatar preview"
      className="block select-none drop-shadow-sm"
    >
      {/* Back Accessories behind avatar */}
      {back === 'wings' && (
        <g>
          <polygon points="62,74 10,50 18,74 28,78 14,94 34,94 26,108 62,96" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" strokeLinejoin="round" />
          <polygon points="94,74 146,50 138,74 128,78 142,94 122,94 130,108 94,96" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" strokeLinejoin="round" />
        </g>
      )}
      {back === 'cape' && (
        <polygon
          points="48,66 108,66 118,142 38,142"
          fill={shirtColor === '#dc2626' ? '#1d4ed8' : '#dc2626'}
          stroke="rgba(15,23,42,0.28)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      )}
      {back === 'sword' && (
        <g transform="translate(78 86) rotate(36)">
          <rect x="-5" y="-56" width="10" height="72" rx="2" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.8" />
          <rect x="-14" y="-6" width="28" height="6" rx="2" fill="#facc15" stroke="#a16207" strokeWidth="1.5" />
          <rect x="-3.5" y="-22" width="7" height="16" rx="2" fill="#1e293b" />
        </g>
      )}
      {back === 'guitar' && (
        <g transform="translate(78 90) rotate(-36)">
          <rect x="-3.5" y="-52" width="7" height="58" rx="1.5" fill="#b45309" stroke="#451a03" strokeWidth="1.2" />
          <circle cx="0" cy="14" r="16" fill="#ef4444" stroke="#991b1b" strokeWidth="2" />
          <rect x="-6" y="-58" width="12" height="8" rx="1.5" fill="#1e293b" />
        </g>
      )}
      {back === 'jetpack' && (
        <g>
          <rect x="38" y="70" width="12" height="36" rx="5" fill="#94a3b8" stroke="#475569" strokeWidth="1.8" />
          <rect x="106" y="70" width="12" height="36" rx="5" fill="#94a3b8" stroke="#475569" strokeWidth="1.8" />
          <circle cx="44" cy="70" r="6" fill="#ef4444" />
          <circle cx="112" cy="70" r="6" fill="#ef4444" />
          <polygon points="39,106 49,106 44,118" fill="#f97316" />
          <polygon points="107,106 117,106 112,118" fill="#f97316" />
        </g>
      )}
      {back === 'backpack' && (
        <rect x="44" y="68" width="68" height="38" rx="6" fill="#f59e0b" stroke="#b45309" strokeWidth="2" />
      )}

      {/* Ground shadow */}
      <ellipse cx="78" cy="158" rx="34" ry="7" fill="rgba(15,23,42,0.16)" />

      {/* Back Hair (Bob) */}
      {hair === 'bob' && (
        <rect x="52" y="28" width="52" height="40" rx="8" fill={hairColor} stroke="rgba(15,23,42,0.22)" strokeWidth="2" />
      )}
      {/* Twin Puffs behind head */}
      {hair === 'puffs' && (
        <g>
          <circle cx="51" cy="24" r="12" fill={hairColor} stroke="rgba(15,23,42,0.2)" strokeWidth="1.8" />
          <circle cx="105" cy="24" r="12" fill={hairColor} stroke="rgba(15,23,42,0.2)" strokeWidth="1.8" />
        </g>
      )}
      {/* Afro */}
      {hair === 'afro' && (
        <ellipse cx="78" cy="30" rx="31" ry="26" fill={hairColor} stroke="rgba(15,23,42,0.2)" strokeWidth="2" />
      )}

      {/* Left & Right Legs */}
      <g>
        <rect x="56" y="112" width="20" height="36" rx="4" fill={pantsColor} stroke="rgba(15,23,42,0.22)" strokeWidth="2" />
        <rect x="80" y="112" width="20" height="36" rx="4" fill={pantsColor} stroke="rgba(15,23,42,0.22)" strokeWidth="2" />
        {pantsStyle === 'shorts' && (
          <g>
            <rect x="57" y="130" width="18" height="17" fill={skinColor} />
            <rect x="81" y="130" width="18" height="17" fill={skinColor} />
          </g>
        )}
        {pantsStyle === 'joggers' && (
          <g fill="rgba(255,255,255,0.8)">
            <rect x="59" y="113" width="2.8" height="30" />
            <rect x="94" y="113" width="2.8" height="30" />
          </g>
        )}
        {pantsStyle === 'camo' && (
          <g fill="rgba(20,83,45,0.55)">
            <circle cx="63" cy="126" r="5" />
            <circle cx="92" cy="130" r="6" />
            <circle cx="71" cy="138" r="4" />
          </g>
        )}
        {pantsStyle === 'slacks' && (
          <g fill="rgba(255,255,255,0.22)">
            <rect x="65" y="114" width="2" height="32" />
            <rect x="89" y="114" width="2" height="32" />
          </g>
        )}
        {customPantsDataUrl && (
          <g>
            <image
              href={customPantsDataUrl}
              x="56"
              y="112"
              width="20"
              height="36"
              preserveAspectRatio="none"
              style={{ imageRendering: 'pixelated' }}
            />
            <image
              href={customPantsDataUrl}
              x="80"
              y="112"
              width="20"
              height="36"
              preserveAspectRatio="none"
              style={{ imageRendering: 'pixelated' }}
            />
          </g>
        )}
      </g>

      {/* Shoes */}
      <rect x="54" y="142" width="22" height="10" rx="3" fill="#f8fafc" stroke="rgba(15,23,42,0.25)" strokeWidth="2" />
      <rect x="80" y="142" width="22" height="10" rx="3" fill="#f8fafc" stroke="rgba(15,23,42,0.25)" strokeWidth="2" />
      <rect x="54" y="149" width="22" height="4" rx="1.5" fill="#1e293b" />
      <rect x="80" y="149" width="22" height="4" rx="1.5" fill="#1e293b" />

      {/* Arms */}
      <rect x="34" y="68" width="18" height="28" rx="4" fill={sleeveFill} stroke="rgba(15,23,42,0.22)" strokeWidth="2" />
      <rect x="35" y="94" width="16" height="14" rx="4" fill={skinColor} stroke="rgba(15,23,42,0.2)" strokeWidth="2" />
      <rect x="104" y="68" width="18" height="28" rx="4" fill={sleeveFill} stroke="rgba(15,23,42,0.22)" strokeWidth="2" />
      <rect x="105" y="94" width="16" height="14" rx="4" fill={skinColor} stroke="rgba(15,23,42,0.2)" strokeWidth="2" />

      {/* Torso */}
      <rect x="54" y="66" width="48" height="46" rx="5" fill={isTux ? '#0f172a' : shirtColor} stroke="rgba(15,23,42,0.22)" strokeWidth="2" />
      {customShirtDataUrl ? (
        <image
          href={customShirtDataUrl}
          x="55"
          y="67"
          width="46"
          height="44"
          preserveAspectRatio="none"
          style={{ imageRendering: 'pixelated' }}
        />
      ) : null}
      {!customShirtDataUrl && shirtStyle === 'striped' && (
        <g fill="rgba(255,255,255,0.85)">
          <rect x="55" y="74" width="46" height="5" />
          <rect x="55" y="86" width="46" height="5" />
          <rect x="55" y="98" width="46" height="5" />
        </g>
      )}
      {shirtStyle === 'hoodie' && (
        <g>
          <path d="M 68 67 A 10 8 0 0 0 88 67" fill="rgba(0,0,0,0.2)" />
          <line x1="73" y1="70" x2="72" y2="88" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
          <line x1="83" y1="70" x2="84" y2="88" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
          <polygon points="65,94 91,94 94,104 62,104" fill="rgba(0,0,0,0.18)" />
        </g>
      )}
      {shirtStyle === 'tux' && (
        <g>
          <polygon points="69,67 87,67 83,96 73,96" fill="#f8fafc" />
          <polygon points="69,67 74,67 75,92 66,82" fill={shirtColor} />
          <polygon points="87,67 82,67 81,92 90,82" fill={shirtColor} />
          <polygon points="78,73 71,69 71,77" fill="#dc2626" />
          <polygon points="78,73 85,69 85,77" fill="#dc2626" />
        </g>
      )}
      {shirtStyle === 'varsity' && (
        <g>
          <rect x="76.5" y="67" width="3" height="39" fill="#f8fafc" />
          <rect x="55" y="102" width="46" height="3" fill="#f8fafc" />
          <text x="65" y="88" fontSize="14" fontWeight="800" fill="#facc15" textAnchor="middle">S</text>
        </g>
      )}
      {shirtStyle === 'flannel' && (
        <g fill="rgba(0,0,0,0.2)">
          <rect x="64" y="67" width="6" height="39" />
          <rect x="86" y="67" width="6" height="39" />
          <rect x="55" y="76" width="46" height="5" />
          <rect x="55" y="92" width="46" height="5" />
        </g>
      )}
      {shirtStyle === 'star' && (
        <polygon points="78,73 81.5,82 91,82 83.5,88 86,97 78,91.5 70,97 72.5,88 65,82 74.5,82" fill="#facc15" />
      )}
      {shirtStyle === 'checkered' && (
        <g fill="#ffffff" opacity="0.88">
          <rect x="55" y="67" width="11" height="10" />
          <rect x="77" y="67" width="11" height="10" />
          <rect x="66" y="77" width="11" height="10" />
          <rect x="88" y="77" width="12" height="10" />
          <rect x="55" y="87" width="11" height="10" />
          <rect x="77" y="87" width="11" height="10" />
        </g>
      )}

      {/* Belt */}
      <rect x="54" y="106" width="48" height="7" rx="1" fill="#0f172a" />
      <rect x="72" y="106" width="12" height="7" rx="1.5" fill="#e2e8f0" />

      {/* Head */}
      <rect x="58" y="30" width="40" height="36" rx="8" fill={skinColor} stroke="rgba(15,23,42,0.22)" strokeWidth="2" />

      {/* Hair top/front */}
      {hair === 'spikes' && (
        <g fill={hairColor} stroke="rgba(15,23,42,0.2)" strokeWidth="1.2">
          <polygon points="56,36 62,18 70,30 78,13 86,30 94,18 100,36" strokeLinejoin="round" />
        </g>
      )}
      {hair === 'bob' && (
        <rect x="56" y="28" width="44" height="11" rx="4" fill={hairColor} />
      )}
      {hair === 'swoop' && (
        <path d="M 56 36 C 58 20, 96 18, 102 34 L 94 38 C 84 32, 68 34, 56 38 Z" fill={hairColor} />
      )}
      {hair === 'puffs' && (
        <rect x="56" y="28" width="44" height="10" rx="4" fill={hairColor} />
      )}

      {/* Faces */}
      {face === 'cool' ? (
        <g>
          <rect x="61" y="42" width="15" height="9" rx="2" fill="#0f172a" />
          <rect x="80" y="42" width="15" height="9" rx="2" fill="#0f172a" />
          <rect x="75" y="44" width="6" height="3" fill="#0f172a" />
          <line x1="64" y1="43" x2="62" y2="50" stroke="rgba(255,255,255,0.5)" strokeWidth="2" />
          <line x1="83" y1="43" x2="81" y2="50" stroke="rgba(255,255,255,0.5)" strokeWidth="2" />
          <path d="M 70 57 Q 79 60 86 55" fill="none" stroke="#1e293b" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      ) : face === 'wink' ? (
        <g>
          <ellipse cx="70" cy="47" rx="2.8" ry="4" fill="#1e293b" />
          <circle cx="71.1" cy="45.4" r="1" fill="#ffffff" />
          <path d="M 82 48 Q 86 44 90 48" fill="none" stroke="#1e293b" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M 69 55 Q 78 62 87 55" fill="none" stroke="#1e293b" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      ) : face === 'grin' ? (
        <g>
          <ellipse cx="70" cy="45" rx="2.8" ry="4" fill="#1e293b" />
          <ellipse cx="86" cy="45" rx="2.8" ry="4" fill="#1e293b" />
          <path d="M 69 52 H 87 A 9 9 0 0 1 69 52 Z" fill="#1e293b" />
          <rect x="71" y="52" width="14" height="3" fill="#ffffff" />
        </g>
      ) : face === 'surprised' ? (
        <g>
          <circle cx="70" cy="45" r="3.4" fill="#1e293b" />
          <circle cx="86" cy="45" r="3.4" fill="#1e293b" />
          <ellipse cx="78" cy="56" rx="3.4" ry="4.4" fill="#1e293b" />
        </g>
      ) : face === 'serious' ? (
        <g>
          <line x1="64" y1="42" x2="74" y2="44.5" stroke="#1e293b" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="92" y1="42" x2="82" y2="44.5" stroke="#1e293b" strokeWidth="2.4" strokeLinecap="round" />
          <ellipse cx="70" cy="48" rx="2.6" ry="3.2" fill="#1e293b" />
          <ellipse cx="86" cy="48" rx="2.6" ry="3.2" fill="#1e293b" />
          <line x1="72" y1="57" x2="84" y2="57" stroke="#1e293b" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      ) : face === 'cat' ? (
        <g>
          <ellipse cx="70" cy="47" rx="2.8" ry="3.8" fill="#1e293b" />
          <ellipse cx="86" cy="47" rx="2.8" ry="3.8" fill="#1e293b" />
          <path d="M 71 55 Q 74.5 59 78 55 Q 81.5 59 85 55" fill="none" stroke="#1e293b" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      ) : face === 'starry' ? (
        <g>
          <polygon points="70,41 71.5,45 75.5,45 72.3,47.5 73.5,51.5 70,49 66.5,51.5 67.7,47.5 64.5,45 68.5,45" fill="#f59e0b" />
          <polygon points="86,41 87.5,45 91.5,45 88.3,47.5 89.5,51.5 86,49 82.5,51.5 83.7,47.5 80.5,45 84.5,45" fill="#f59e0b" />
          <path d="M 69 55 Q 78 62 87 55" fill="none" stroke="#1e293b" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      ) : (
        <g>
          <ellipse cx="70" cy="47" rx="2.8" ry="4" fill="#1e293b" />
          <ellipse cx="86" cy="47" rx="2.8" ry="4" fill="#1e293b" />
          <circle cx="71.1" cy="45.4" r="1" fill="#ffffff" />
          <circle cx="87.1" cy="45.4" r="1" fill="#ffffff" />
          <ellipse cx="64" cy="53" rx="3" ry="1.6" fill="rgba(244,114,182,0.35)" />
          <ellipse cx="92" cy="53" rx="3" ry="1.6" fill="rgba(244,114,182,0.35)" />
          <path d="M 69 54 Q 78 61 87 54" fill="none" stroke="#1e293b" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      )}

      {/* Hats */}
      {hat === 'cap' && (
        <g>
          <rect x="55" y="19" width="46" height="14" rx="5" fill={shirtColor} stroke="rgba(15,23,42,0.22)" strokeWidth="2" />
          <rect x="60" y="28" width="46" height="6" rx="3" fill={shirtColor} stroke="rgba(15,23,42,0.22)" strokeWidth="1.8" />
          <rect x="74" y="16" width="8" height="4" rx="1.5" fill="#ffffff" stroke="rgba(15,23,42,0.2)" strokeWidth="1.2" />
        </g>
      )}
      {hat === 'crown' && (
        <g>
          <polygon points="56,31 56,16 66,24 78,12 90,24 100,16 100,31" fill="#facc15" stroke="#a16207" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="78" cy="25" r="3" fill="#ef4444" />
        </g>
      )}
      {hat === 'wizard' && (
        <g>
          <ellipse cx="78" cy="30" rx="30" ry="6" fill="#4338ca" stroke="#1e1b4b" strokeWidth="2" />
          <polygon points="60,29 78,4 96,29" fill="#4338ca" stroke="#1e1b4b" strokeWidth="2" strokeLinejoin="round" />
          <rect x="63" y="25" width="30" height="4" fill="#facc15" />
        </g>
      )}
      {hat === 'headphones' && (
        <g>
          <path d="M 56 44 C 54 18, 102 18, 100 44" fill="none" stroke="#1e293b" strokeWidth="5" strokeLinecap="round" />
          <rect x="50" y="39" width="9" height="16" rx="4" fill="#0ea5e9" stroke="#0c4a6e" strokeWidth="1.8" />
          <rect x="97" y="39" width="9" height="16" rx="4" fill="#0ea5e9" stroke="#0c4a6e" strokeWidth="1.8" />
        </g>
      )}
      {hat === 'halo' && (
        <ellipse cx="78" cy="14" rx="18" ry="5" fill="none" stroke="#facc15" strokeWidth="4" />
      )}
      {hat === 'tophat' && (
        <g>
          <rect x="50" y="27" width="56" height="5" rx="2" fill="#1e293b" />
          <rect x="60" y="10" width="36" height="19" rx="2" fill="#1e293b" />
          <rect x="60" y="22" width="36" height="5" fill="#dc2626" />
        </g>
      )}
      {hat === 'bunny' && (
        <g>
          <rect x="62" y="6" width="11" height="24" rx="5" fill="#f8fafc" stroke="rgba(15,23,42,0.22)" strokeWidth="2" />
          <rect x="65" y="10" width="5" height="15" rx="2.5" fill="#f472b6" />
          <rect x="83" y="6" width="11" height="24" rx="5" fill="#f8fafc" stroke="rgba(15,23,42,0.22)" strokeWidth="2" />
          <rect x="86" y="10" width="5" height="15" rx="2.5" fill="#f472b6" />
        </g>
      )}
      {hat === 'viking' && (
        <g>
          <path d="M 55 32 A 23 18 0 0 1 101 32 Z" fill="#64748b" stroke="#334155" strokeWidth="2" />
          <rect x="55" y="28" width="46" height="6" rx="2" fill="#facc15" />
          <polygon points="56,28 40,14 58,20" fill="#fef3c7" stroke="#92400e" strokeWidth="1.6" strokeLinejoin="round" />
          <polygon points="100,28 116,14 98,20" fill="#fef3c7" stroke="#92400e" strokeWidth="1.6" strokeLinejoin="round" />
        </g>
      )}
      {hat === 'cowboy' && (
        <g>
          <ellipse cx="78" cy="30" rx="33" ry="6" fill="#78350f" stroke="#451a03" strokeWidth="2" />
          <rect x="61" y="13" width="34" height="16" rx="4" fill="#78350f" stroke="#451a03" strokeWidth="2" />
          <rect x="61" y="23" width="34" height="5" fill="#dc2626" />
        </g>
      )}
      {hat === 'beanie' && (
        <g>
          <path d="M 56 32 A 22 18 0 0 1 100 32 Z" fill={shirtColor} stroke="rgba(15,23,42,0.2)" strokeWidth="2" />
          <rect x="55" y="27" width="46" height="8" rx="3" fill={shirtColor} stroke="rgba(15,23,42,0.25)" strokeWidth="1.8" />
          <circle cx="78" cy="11" r="6" fill="#f8fafc" stroke="rgba(15,23,42,0.2)" strokeWidth="1.5" />
        </g>
      )}
      {hat === 'astronaut' && (
        <g>
          <rect x="52" y="24" width="52" height="46" rx="14" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2.5" />
          <rect x="60" y="34" width="36" height="24" rx="7" fill="#38bdf8" fillOpacity="0.82" stroke="#0284c7" strokeWidth="2" />
          <line x1="98" y1="24" x2="104" y2="10" stroke="#64748b" strokeWidth="2.5" />
          <circle cx="104" cy="9" r="3.5" fill="#ef4444" />
        </g>
      )}
    </svg>
  );
}
