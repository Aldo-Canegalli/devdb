'use client'

export function RepoCoverArt({ type }: { type?: string }) {
  const kind = type === 'txt' ? 'document' : type || 'mixed'

  if (kind === 'code') {
    return (
      <svg
        className="repo-cover-art"
        viewBox="0 0 320 130"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="codeWin" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1b1208" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#0f0904" stopOpacity="0.98" />
          </linearGradient>
        </defs>
        {/* Terminal / Code window mockup */}
        <g transform="translate(88, 14) rotate(-3)">
          <rect
            x="0"
            y="0"
            width="216"
            height="108"
            rx="10"
            fill="url(#codeWin)"
            stroke="#fbbf24"
            strokeOpacity="0.32"
            strokeWidth="1.2"
          />
          {/* Window header dots */}
          <circle cx="14" cy="13" r="3" fill="#ea580c" opacity="0.85" />
          <circle cx="24" cy="13" r="3" fill="#fbbf24" opacity="0.85" />
          <circle cx="34" cy="13" r="3" fill="#fde68a" opacity="0.7" />
          <line x1="0" y1="24" x2="216" y2="24" stroke="#fbbf24" strokeOpacity="0.14" />

          {/* Line numbers */}
          <rect x="10" y="34" width="8" height="4" rx="2" fill="#78350f" />
          <rect x="10" y="47" width="8" height="4" rx="2" fill="#78350f" />
          <rect x="10" y="60" width="8" height="4" rx="2" fill="#78350f" />
          <rect x="10" y="73" width="8" height="4" rx="2" fill="#78350f" />
          <rect x="10" y="86" width="8" height="4" rx="2" fill="#78350f" />

          {/* Highlighted code snippet lines */}
          <rect x="26" y="33" width="42" height="5.5" rx="2.5" fill="#f59e0b" />
          <rect x="74" y="33" width="66" height="5.5" rx="2.5" fill="#fef3c7" opacity="0.88" />
          <rect x="146" y="33" width="24" height="5.5" rx="2.5" fill="#fb923c" />

          <rect x="38" y="46" width="54" height="5.5" rx="2.5" fill="#fde68a" opacity="0.85" />
          <rect x="98" y="46" width="84" height="5.5" rx="2.5" fill="#d97706" />

          <rect x="38" y="59" width="28" height="5.5" rx="2.5" fill="#fbbf24" />
          <rect x="72" y="59" width="96" height="5.5" rx="2.5" fill="#fef3c7" opacity="0.65" />

          <rect x="38" y="72" width="68" height="5.5" rx="2.5" fill="#fb923c" opacity="0.9" />
          <rect x="112" y="72" width="40" height="5.5" rx="2.5" fill="#fde68a" opacity="0.7" />

          <rect x="26" y="85" width="32" height="5.5" rx="2.5" fill="#b45309" />
          <rect x="64" y="85" width="7" height="8" rx="1.5" fill="#fbbf24" />
        </g>
        {/* Crisp code tag text badge watermark */}
        <text
          x="18"
          y="108"
          fill="#fde68a"
          opacity="0.28"
          fontFamily="ui-monospace, monospace"
          fontSize="26"
          fontWeight="800"
        >
          {'{ ; }'}
        </text>
      </svg>
    )
  }

  if (kind === 'game') {
    return (
      <svg
        className="repo-cover-art"
        viewBox="0 0 320 130"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="dsShell" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#352111" />
            <stop offset="55%" stopColor="#1f1309" />
            <stop offset="100%" stopColor="#120a04" />
          </linearGradient>
          <linearGradient id="dsInner" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#120a04" />
            <stop offset="100%" stopColor="#090502" />
          </linearGradient>
          <linearGradient id="dsStroke" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fde68a" stopOpacity="0.85" />
            <stop offset="50%" stopColor="#fbbf24" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#ea580c" stopOpacity="0.85" />
          </linearGradient>
          <linearGradient id="dsTouchpad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#26170b" />
            <stop offset="100%" stopColor="#140c05" />
          </linearGradient>
        </defs>
        {/* Subtle perspective horizon */}
        <path
          d="M104 128 L174 72 M194 128 L210 72 M276 128 L244 72 M78 96 L316 96 M64 112 L316 112"
          stroke="#fbbf24"
          strokeOpacity="0.14"
          strokeWidth="1"
        />
        {/* Ambient energy glow */}
        <circle cx="204" cy="64" r="52" fill="#ea580c" fillOpacity="0.18" />
        <polygon
          points="290,18 299,27 290,36 281,27"
          fill="#fbbf24"
          fillOpacity="0.2"
          stroke="#fbbf24"
          strokeWidth="1.3"
        />
        <circle cx="92" cy="30" r="9" stroke="#fb923c" strokeOpacity="0.28" strokeWidth="1.2" />
        <circle cx="92" cy="30" r="3" fill="#fde68a" fillOpacity="0.75" />

        {/* PS5 DualSense Controller */}
        <g transform="translate(106, 14) rotate(-3)">
          {/* L1 / R1 Shoulder Triggers */}
          <path
            d="M32 16 C40 7, 58 6, 68 12 L65 19 H28 Z"
            fill="#b45309"
            stroke="#fbbf24"
            strokeOpacity="0.65"
            strokeWidth="1.2"
          />
          <path
            d="M162 16 C154 7, 136 6, 126 12 L129 19 H166 Z"
            fill="#b45309"
            stroke="#fbbf24"
            strokeOpacity="0.65"
            strokeWidth="1.2"
          />

          {/* Outer Sculpted DualSense Shell (full, wide ergonomic grips) */}
          <path
            d="M44 15 H150 C166 15 178 26 184 44 L191 74 C195 92 182 103 166 101 C154 99 146 88 139 76 C134 68 126 65 117 65 H77 C68 65 60 68 55 76 C48 88 40 99 28 101 C12 103 -1 92 3 74 L10 44 C16 26 28 15 44 15 Z"
            fill="url(#dsShell)"
            stroke="url(#dsStroke)"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />

          {/* Signature DualSense Two-Tone Inner Bridge / Lower Chin */}
          <path
            d="M52 46 H142 L152 67 C146 74 140 78 134 73 C128 67 121 65 114 65 H80 C73 65 66 67 60 73 C54 78 48 74 42 67 Z"
            fill="url(#dsInner)"
            stroke="#fbbf24"
            strokeOpacity="0.22"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />

          {/* Sculpted Wing Accent Lines */}
          <path
            d="M21 50 C28 58, 36 66, 40 78 M173 50 C166 58, 158 66, 154 78"
            stroke="#fbbf24"
            strokeOpacity="0.24"
            strokeWidth="1.2"
            strokeLinecap="round"
          />

          {/* Center Trapezoid Touchpad */}
          <path
            d="M68 15 H126 L120 43 H74 Z"
            fill="url(#dsTouchpad)"
            stroke="#fbbf24"
            strokeOpacity="0.35"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          {/* Glowing DualSense Lightbars flanking Touchpad */}
          <path
            d="M68 17 L74 42"
            stroke="#fde68a"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M126 17 L120 42"
            stroke="#fde68a"
            strokeWidth="2.1"
            strokeLinecap="round"
          />

          {/* Create & Options small pills */}
          <rect x="57" y="21" width="3.5" height="8" rx="1.7" transform="rotate(-10 57 21)" fill="#fde68a" opacity="0.75" />
          <rect x="133.5" y="21" width="3.5" height="8" rx="1.7" transform="rotate(10 133.5 21)" fill="#fde68a" opacity="0.75" />

          {/* Split PlayStation D-Pad */}
          <g fill="#fbbf24">
            <rect x="36" y="24" width="8" height="10" rx="2.5" />
            <rect x="36" y="42" width="8" height="10" rx="2.5" />
            <rect x="26" y="34" width="10" height="8" rx="2.5" />
            <rect x="44" y="34" width="10" height="8" rx="2.5" />
          </g>

          {/* Symmetrical DualSense Analog Sticks */}
          <g>
            <circle cx="71" cy="56" r="11.5" fill="#1a1007" stroke="#b45309" strokeWidth="1.4" />
            <circle cx="71" cy="56" r="7.5" fill="#2c1b0c" stroke="#fbbf24" strokeOpacity="0.85" strokeWidth="1.3" />
            <circle cx="71" cy="56" r="3" fill="#120a04" />

            <circle cx="123" cy="56" r="11.5" fill="#1a1007" stroke="#b45309" strokeWidth="1.4" />
            <circle cx="123" cy="56" r="7.5" fill="#2c1b0c" stroke="#fb923c" strokeOpacity="0.85" strokeWidth="1.3" />
            <circle cx="123" cy="56" r="3" fill="#120a04" />
          </g>

          {/* Center PS Home & Mic Button */}
          <circle cx="97" cy="55" r="5" fill="#26170b" stroke="#fbbf24" strokeWidth="1.2" />
          <circle cx="97" cy="55" r="2" fill="#fde68a" />
          <rect x="93" y="62.5" width="8" height="2.4" rx="1.2" fill="#f59e0b" opacity="0.8" />

          {/* PlayStation Action Buttons (Triangle, Circle, Cross, Square) */}
          <g>
            {/* Triangle (Top) */}
            <circle cx="154" cy="27" r="5.3" fill="#140c05" stroke="#fde68a" strokeOpacity="0.6" strokeWidth="1" />
            <polygon points="154,23.8 157,29.2 151,29.2" stroke="#fde68a" strokeWidth="1.2" fill="none" />
            {/* Circle (Right) */}
            <circle cx="165" cy="38" r="5.3" fill="#140c05" stroke="#ea580c" strokeOpacity="0.7" strokeWidth="1" />
            <circle cx="165" cy="38" r="2.6" stroke="#fb923c" strokeWidth="1.2" fill="none" />
            {/* Cross (Bottom) */}
            <circle cx="154" cy="49" r="5.3" fill="#140c05" stroke="#fbbf24" strokeOpacity="0.7" strokeWidth="1" />
            <path d="M151.8 46.8 L156.2 51.2 M156.2 46.8 L151.8 51.2" stroke="#fbbf24" strokeWidth="1.3" strokeLinecap="round" />
            {/* Square (Left) */}
            <circle cx="143" cy="38" r="5.3" fill="#140c05" stroke="#f59e0b" strokeOpacity="0.65" strokeWidth="1" />
            <rect x="140.6" y="35.6" width="4.8" height="4.8" rx="0.6" stroke="#fcd34d" strokeWidth="1.2" fill="none" />
          </g>
        </g>
      </svg>
    )
  }

  if (kind === 'document') {
    return (
      <svg
        className="repo-cover-art"
        viewBox="0 0 320 130"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="docSheet" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1e140a" stopOpacity="0.96" />
            <stop offset="100%" stopColor="#100a05" stopOpacity="0.98" />
          </linearGradient>
        </defs>
        {/* Back document page */}
        <rect
          x="104"
          y="22"
          width="148"
          height="104"
          rx="9"
          transform="rotate(-5 104 22)"
          fill="#26190c"
          stroke="#b45309"
          strokeOpacity="0.4"
          strokeWidth="1.2"
        />
        {/* Front document sheet with folded corner */}
        <g transform="translate(132, 12)">
          <path
            d="M0 10 C0 4.5 4.5 0 10 0 H120 L152 32 V102 C152 107.5 147.5 112 142 112 H10 C4.5 112 0 107.5 0 102 Z"
            fill="url(#docSheet)"
            stroke="#fbbf24"
            strokeOpacity="0.45"
            strokeWidth="1.4"
          />
          <path d="M120 0 V22 C120 27.5 124.5 32 130 32 H152 Z" fill="#b45309" fillOpacity="0.5" />
          {/* Document heading + structured lines */}
          <rect x="18" y="20" width="64" height="8" rx="3" fill="#fbbf24" />
          <rect x="18" y="36" width="114" height="5" rx="2.5" fill="#fde68a" opacity="0.82" />
          <rect x="18" y="48" width="96" height="5" rx="2.5" fill="#d4c3aa" opacity="0.65" />
          <rect x="18" y="60" width="108" height="5" rx="2.5" fill="#d4c3aa" opacity="0.5" />
          {/* Highlighted callout box inside doc */}
          <rect
            x="18"
            y="74"
            width="116"
            height="24"
            rx="6"
            fill="#f59e0b"
            fillOpacity="0.14"
            stroke="#f59e0b"
            strokeOpacity="0.4"
          />
          <circle cx="30" cy="86" r="4" fill="#fbbf24" />
          <rect x="40" y="83" width="76" height="5.5" rx="2.5" fill="#fef3c7" opacity="0.85" />
        </g>
        <text
          x="20"
          y="108"
          fill="#fde68a"
          opacity="0.26"
          fontFamily="ui-monospace, monospace"
          fontSize="24"
          fontWeight="800"
        >
          MD
        </text>
      </svg>
    )
  }

  // mixed
  return (
    <svg
      className="repo-cover-art"
      viewBox="0 0 320 130"
      fill="none"
      aria-hidden="true"
    >
      {/* Connecting amber circuit paths */}
      <path
        d="M90 88 H142 V44 H196 M142 88 H212"
        stroke="#fbbf24"
        strokeOpacity="0.35"
        strokeWidth="1.5"
        strokeDasharray="4 4"
      />
      {/* Mini Code Card */}
      <g transform="translate(84, 20)">
        <rect
          width="104"
          height="68"
          rx="8"
          fill="#1b1208"
          stroke="#fbbf24"
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />
        <rect x="12" y="14" width="32" height="5" rx="2.5" fill="#fbbf24" />
        <rect x="12" y="26" width="68" height="4.5" rx="2" fill="#fef3c7" opacity="0.8" />
        <rect x="12" y="37" width="52" height="4.5" rx="2" fill="#fb923c" opacity="0.85" />
        <rect x="12" y="48" width="40" height="4.5" rx="2" fill="#fde68a" opacity="0.6" />
      </g>
      {/* Mini Document + Module Tile */}
      <g transform="translate(174, 38)">
        <rect
          width="112"
          height="74"
          rx="9"
          fill="#140c05"
          stroke="#f59e0b"
          strokeOpacity="0.55"
          strokeWidth="1.4"
        />
        <circle cx="24" cy="24" r="10" fill="#ea580c" fillOpacity="0.28" stroke="#fb923c" />
        <polygon points="22,19 29,24 22,29" fill="#fef3c7" />
        <rect x="44" y="18" width="52" height="5.5" rx="2.5" fill="#fde68a" />
        <rect x="44" y="28" width="36" height="4" rx="2" fill="#a89984" />
        <rect x="14" y="46" width="84" height="5" rx="2.5" fill="#fbbf24" opacity="0.7" />
        <rect x="14" y="57" width="60" height="5" rx="2.5" fill="#d97706" opacity="0.75" />
      </g>
    </svg>
  )
}
