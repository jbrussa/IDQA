import { render, screen } from "@testing-library/react";
import App from "./App";

// react-markdown y remark-gfm son ESM puros y Jest (CRA) no los transforma
jest.mock("react-markdown", () => ({ children }) => <div>{children}</div>);
jest.mock("remark-gfm", () => () => {});

beforeEach(() => {
  global.fetch = jest.fn(() => new Promise(() => {}));
});

test("renders the hero title", () => {
  render(<App />);
  expect(screen.getByText(/talk to your database/i)).toBeInTheDocument();
});
