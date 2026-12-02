import { useEffect, useState } from "react";
import { DatabaseIcon, GithubIcon } from "./Icons";

export const GITHUB_URL = "https://github.com/jbrussa/IDQA";

const Navbar = () => {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`navbar ${scrolled ? "navbar--scrolled" : ""}`}>
      <div className="navbar__inner">
        <a href="#top" className="brand">
          <span className="brand__logo">
            <DatabaseIcon size={18} />
          </span>
          IDQA
        </a>
        <nav className="navbar__links">
          <a href="#how">How it works</a>
          <a href="#demo">Demo</a>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            className="navbar__github"
            aria-label="GitHub repository"
          >
            <GithubIcon size={18} />
          </a>
        </nav>
      </div>
    </header>
  );
};

export default Navbar;
