import { GITHUB_URL } from "./Navbar";
import { DatabaseIcon, GithubIcon } from "./Icons";

const Footer = () => (
  <footer className="footer">
    <div className="footer__inner">
      <div className="brand brand--small">
        <span className="brand__logo">
          <DatabaseIcon size={14} />
        </span>
        IDQA · Intelligent Database Query Assistant
      </div>
      <p>
        Built by Julieta Brussa ·{" "}
        <a href={GITHUB_URL} target="_blank" rel="noreferrer">
          <GithubIcon size={14} /> Source code
        </a>
      </p>
    </div>
  </footer>
);

export default Footer;
