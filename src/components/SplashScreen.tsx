const dailyContent = [
  { category: "LEARNING", text: "Every page you read opens a new door." },
  { category: "LIFE", text: "Small steps, repeated with patience, become remarkable progress." },
  { category: "HEALTH", text: "Rest, water and movement help your mind do its best work." },
  { category: "KINDNESS", text: "A kind word can make someone’s whole day brighter." },
  { category: "FUN FACT", text: "Octopuses have three hearts and blue blood." },
  { category: "CURIOSITY", text: "The best questions often lead to the most interesting discoveries." },
  { category: "COURAGE", text: "You do not need to know everything to begin learning something new." },
  { category: "SCIENCE", text: "Light from the Sun takes about eight minutes to reach Earth." },
];

function getDailyContent() {
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Mbabane",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const dayNumber = Number(day.replace(/-/g, ""));
  return dailyContent[dayNumber % dailyContent.length];
}

type Props = { theme?: "dark" | "light"; displayName?: string };

export default function SplashScreen({ theme = "light", displayName = "Mr Zwane" }: Props) {
  const name = displayName.trim();
  const isMonitor = true;
  const today = getDailyContent();

  return (
    <main
      className="studyspace-splash"
      data-theme={theme}
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label="Study Space Monitor is loading"
    >
      <div className="studyspace-splash-glow studyspace-splash-glow-one" />
      <div className="studyspace-splash-glow studyspace-splash-glow-two" />
      <div className="studyspace-splash-content">
        <div className="studyspace-splash-logo-stage">
          <svg className="studyspace-splash-logo" viewBox="0 0 512 512" role="img" aria-label="Study Space graduation cap logo">
            <defs>
              <linearGradient id="studyspace-purple" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#927df5" />
                <stop offset="1" stopColor="#5d45c8" />
              </linearGradient>
            </defs>
            <rect className="studyspace-logo-colour" x="0" y="0" width="512" height="512" rx="112" fill="url(#studyspace-purple)" />
            <g className="studyspace-logo-sketch" fill="none" stroke="#fff" strokeWidth="23" strokeLinecap="round" strokeLinejoin="round">
              <path className="studyspace-logo-cap-top" pathLength="1000" d="M112 215 256 143 400 215 256 288 112 215Z" />
              <path className="studyspace-logo-cap-base" pathLength="1000" d="M164 246v76c0 17 41 42 92 42s92-25 92-42v-76" />
              <path className="studyspace-logo-cap-tassel" pathLength="1000" d="M400 215v112" />
            </g>
          </svg>
          <span className="studyspace-splash-halo" />
        </div>
        <div className="studyspace-splash-wordmark">Study Space<span>.</span></div>
        <div className="studyspace-splash-app-name">HUB</div>
        <div className="studyspace-splash-divider" />
        <p className="studyspace-splash-welcome">
          {name ? `Welcome, ${name}` : isMonitor ? "Your teaching workspace" : "Your learning companion"}
        </p>
        <div className="studyspace-splash-progress" aria-hidden="true"><span /></div>

      </div>
      <aside className="studyspace-daily-content" aria-label="Daily inspiration">
        <span className="studyspace-daily-content-label">{today.category}</span>
        <p>“{today.text}”</p>
      </aside>
      <span className="studyspace-consortium-credit">Powered by Λ Consortium</span>
    </main>
  );
}
