import { useEffect } from "react";
import "./App.css";
import Navbar from "./Components/Navbar";
import Hero from "./Components/Hero";
import HowItWorks from "./Components/HowItWorks";
import Playground from "./Components/Playground";
import Footer from "./Components/Footer";

function App() {
  // Respeta links directos como /#demo (el ancla no existe hasta que React renderiza)
  useEffect(() => {
    const { hash } = window.location;
    if (hash) document.querySelector(hash)?.scrollIntoView();
  }, []);

  return (
    <div className="app">
      <Navbar />
      <main>
        <Hero />
        <HowItWorks />
        <Playground />
      </main>
      <Footer />
    </div>
  );
}

export default App;
