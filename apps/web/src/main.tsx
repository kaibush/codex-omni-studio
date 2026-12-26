import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { installSharedPluginRuntime } from "./runtime-loader";
import "./styles.css";
import "./workbench.css";
import "./studio.css";

installSharedPluginRuntime();

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(<App />);
}
