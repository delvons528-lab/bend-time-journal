export const equityData = [
  { label: "May 01", equity: 10000 },
  { label: "May 03", equity: 10105 },
  { label: "May 05", equity: 10042 },
  { label: "May 07", equity: 10208 },
  { label: "May 09", equity: 10322 },
  { label: "May 11", equity: 10255 },
  { label: "May 13", equity: 10418 },
  { label: "May 15", equity: 10596 },
  { label: "May 17", equity: 10504 },
  { label: "May 19", equity: 10688 },
  { label: "May 21", equity: 10832 },
  { label: "May 23", equity: 10714 },
  { label: "May 25", equity: 10896 },
  { label: "May 27", equity: 11025 },
  { label: "May 28", equity: 11384 },
  { label: "May 29", equity: 10951 },
  { label: "May 30", equity: 11384 },
  { label: "May 31", equity: 11248 },
];

export const dashboardStats = [
  { label: "Net P&L", value: "+$1,248", note: "This month", tone: "profit" },
  { label: "Win rate", value: "64%", note: "16 of 25 trades", tone: "neutral" },
  { label: "Profit factor", value: "1.82", note: "Gross profit ÷ loss", tone: "neutral" },
  { label: "Expectancy", value: "+0.50R", note: "Per closed trade", tone: "profit" },
] as const;

export const calendarDays = [
  { day: "1", pnl: 84 }, { day: "2", pnl: -42 }, { day: "3", pnl: 0 }, { day: "4", pnl: 126 }, { day: "5", pnl: 0 },
  { day: "6", pnl: 58 }, { day: "7", pnl: 0 }, { day: "8", pnl: -67 }, { day: "9", pnl: 0 }, { day: "10", pnl: 143 }, { day: "11", pnl: 92 }, { day: "12", pnl: 0 },
  { day: "13", pnl: 0 }, { day: "14", pnl: 114 }, { day: "15", pnl: -38 }, { day: "16", pnl: 76 }, { day: "17", pnl: 0 }, { day: "18", pnl: 165 }, { day: "19", pnl: 0 },
  { day: "20", pnl: 0 }, { day: "21", pnl: -54 }, { day: "22", pnl: 132 }, { day: "23", pnl: 89 }, { day: "24", pnl: 0 }, { day: "25", pnl: 0 }, { day: "26", pnl: 156 },
  { day: "27", pnl: -31 }, { day: "28", pnl: 0 }, { day: "29", pnl: 149 }, { day: "30", pnl: 96 }, { day: "31", pnl: 0 },
];

export const breakdowns: Record<"setup" | "session" | "day" | "mistakes", { name: string; value: number }[]> = {
  setup: [
    { name: "Breakout retest", value: 6.4 },
    { name: "Trend pullback", value: 4.1 },
    { name: "Range reversal", value: 2.3 },
    { name: "Other", value: -0.32 },
  ],
  session: [
    { name: "London", value: 6.2 },
    { name: "NY AM", value: 4.1 },
    { name: "Asia", value: 1.8 },
    { name: "NY PM", value: 0.38 },
  ],
  day: [
    { name: "Mon", value: 2.1 },
    { name: "Tue", value: 3.4 },
    { name: "Wed", value: 2.9 },
    { name: "Thu", value: 5.2 },
    { name: "Fri", value: -1.12 },
  ],
  mistakes: [
    { name: "Early entry", value: -2.8 },
    { name: "Moved stop", value: -1.9 },
    { name: "No confirmation", value: -1.2 },
    { name: "Oversized", value: -0.8 },
  ],
};

export const features = [
  { icon: "NotebookPen", title: "Detailed trade logging", description: "Record symbol, direction, session, planned and filled entry, SL/TP, lot size, fees, and exit reason." },
  { icon: "Calculator", title: "Automatic metrics", description: "See R-multiple, planned versus actual risk/reward, and trade duration update as you log." },
  { icon: "Layers3", title: "Multi-account tracking", description: "Keep personal and prop accounts separate, each with its own balance and risk limits." },
  { icon: "Brain", title: "Psychology tracking", description: "Track pre/post-trade emotion, plan compliance, execution rating, and the mistakes worth reviewing." },
  { icon: "PanelsTopLeft", title: "Trade case studies", description: "Pair your pre-entry thesis with post-exit notes and chart context for every setup." },
  { icon: "FileUp", title: "CSV broker import", description: "Bring trades in from any broker statement that can be exported as a CSV file." },
  { icon: "ListChecks", title: "Playbook & checklist", description: "Write down your setup rules and check the conditions before committing to a trade." },
  { icon: "ShieldCheck", title: "Risk guardrails", description: "Keep daily and maximum drawdown progress in view alongside your monthly target." },
] as const;

export const faqItems = [
  { question: "Is Bend Time Journal built for prop-firm challenges?", answer: "The mock account view includes configurable daily and maximum drawdown limits, so you can use the journal to review those boundaries while you trade." },
  { question: "Can I track multiple accounts?", answer: "Yes. The product concept supports separate personal and prop accounts, each with its own balance, limits, and monthly target." },
  { question: "Which brokers can I import from?", answer: "Any broker that exports a CSV statement. Import mapping details will depend on the columns in your broker's file." },
  { question: "How is R-multiple calculated?", answer: "R-multiple is net trade P&L divided by the initial monetary risk recorded for that trade." },
  { question: "Can I add chart screenshots to a trade?", answer: "The case-study workflow is designed to pair before-entry and after-exit chart context with your notes." },
  { question: "Is there a dark mode?", answer: "Yes. Dark mode is the default, and the page includes a light and dark appearance toggle." },
  { question: "Is my data private?", answer: "This page is a static product preview and does not collect trade data. Privacy details for the journal product will be published with its release." },
] as const;

export const playbookCriteria = [
  "Higher-timeframe direction is clear",
  "London session has swept a prior level",
  "Price retested the breakout zone",
  "Stop and target give at least 1:2 R:R",
];
