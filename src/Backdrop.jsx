const cables = "M-40 560 Q190 470 440 150 Q760 640 1090 330 Q1250 540 1480 560";

export default function Backdrop() {
  return (
    <svg className="backdrop" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#050505"/><stop offset=".68" stopColor="#6d6d6d"/><stop offset=".69" stopColor="#262626"/><stop offset="1" stopColor="#030303"/></linearGradient>
        <radialGradient id="moon"><stop stopColor="#fff" stopOpacity=".9"/><stop offset="1" stopColor="#fff" stopOpacity="0"/></radialGradient>
      </defs>
      <rect width="1440" height="900" fill="url(#sky)"/>
      <circle cx="1090" cy="250" r="190" fill="url(#moon)" opacity=".55"/>
      <path d="M0 620 Q200 560 380 610 T760 600 T1180 585 T1440 605 V625 H0Z" fill="#1b1b1b"/>
      <g stroke="#e8e8e8" fill="none">
        <path d={cables} strokeWidth="4"/>
        <path d={cables} strokeWidth="300" strokeDasharray="1.5 26" opacity=".12" transform="translate(0 150)"/>
      </g>
      <path d="M-40 640 L1480 560 V582 L-40 672Z" fill="#0a0a0a" stroke="#cfcfcf" strokeWidth="2"/>
      <g stroke="#0c0c0c" strokeWidth="14" fill="none">
        <path d="M418 760V150 M462 760V150 M418 250H462 M418 370H462 M418 500H462"/>
        <path d="M1074 660V330 M1106 660V330 M1074 400H1106 M1074 480H1106"/>
      </g>
      <path d="M80 720H330 M540 760H900 M300 820H620 M960 710H1300 M760 850H1100" stroke="#fff" opacity=".18" strokeWidth="2"/>
      <path d="M0 900V790 Q120 740 250 800 T520 900Z" fill="#000"/>
    </svg>
  );
}
