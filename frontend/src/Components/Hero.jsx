import background from "../assets/section5-background.png";
import { GITHUB_URL } from "./Navbar";
import { GithubIcon, SendIcon, SparkIcon } from "./Icons";

const STACK = ["React", "FastAPI", "SQLite", "OpenAI tool calling"];

// Datos reales de la base de ejemplo (Chinook): ventas por género
const PREVIEW_ROWS = [
  ["Rock", "835", "$826.65"],
  ["Latin", "386", "$382.14"],
  ["Metal", "264", "$261.36"],
];

const Hero = () => (
  <section className="hero" id="top">
    <img className="hero__bg" src={background} alt="" />
    <div className="hero__overlay" />

    <div className="hero__inner">
      <div className="hero__copy reveal">
        <span className="pill">
          <SparkIcon size={14} /> AI-powered SQL assistant
        </span>
        <h1 className="hero__title">
          Talk to your database
          <br />
          <span className="gradient-text">in plain language.</span>
        </h1>
        <p className="hero__subtitle">
          IDQA turns everyday questions into SQL, runs them on your SQLite
          database and answers with clear tables and insights. No query
          language, no setup.
        </p>
        <div className="hero__actions">
          <a href="#demo" className="btn btn--primary">
            Try the live demo <SendIcon size={16} />
          </a>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            className="btn btn--ghost"
          >
            <GithubIcon size={16} /> View source
          </a>
        </div>
        <ul className="stack">
          {STACK.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>

      <div className="hero__preview reveal reveal--delay" aria-hidden="true">
        <div className="preview-card">
          <div className="preview-card__bar">
            <span />
            <span />
            <span />
            <p>IDQA · Chinook sample</p>
          </div>
          <div className="preview-card__body">
            <div className="bubble bubble--user">
              Which music genres generate the most revenue?
            </div>
            <div className="bubble bubble--bot">
              <p>
                <strong>Rock</strong> leads by far, with more than twice the
                revenue of the next genre:
              </p>
              <table>
                <thead>
                  <tr>
                    <th>Genre</th>
                    <th>Tracks sold</th>
                    <th>Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {PREVIEW_ROWS.map((row) => (
                    <tr key={row[0]}>
                      {row.map((cell) => (
                        <td key={cell}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
);

export default Hero;
