import { ChatIcon, TableIcon, UploadIcon } from "./Icons";

const STEPS = [
  {
    icon: UploadIcon,
    title: "Upload your database",
    text: "Drop any SQLite file (.db, .sqlite, .sqlite3) or explore the built-in Chinook music store sample.",
  },
  {
    icon: ChatIcon,
    title: "Ask in natural language",
    text: "Write questions the way you would ask a colleague, in English or Spanish. IDQA reads the schema for context.",
  },
  {
    icon: TableIcon,
    title: "Get instant answers",
    text: "The model writes and runs read-only SQL, then explains the results with formatted tables and summaries.",
  },
];

const HowItWorks = () => (
  <section className="how" id="how">
    <div className="section-heading">
      <span className="eyebrow">How it works</span>
      <h2>From question to insight in three steps</h2>
    </div>
    <ol className="steps">
      {STEPS.map(({ icon: StepIcon, title, text }, i) => (
        <li className="step" key={title}>
          <div className="step__top">
            <span className="step__icon">
              <StepIcon size={20} />
            </span>
            <span className="step__number">0{i + 1}</span>
          </div>
          <h3>{title}</h3>
          <p>{text}</p>
        </li>
      ))}
    </ol>
  </section>
);

export default HowItWorks;
