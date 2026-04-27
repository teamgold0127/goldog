export type TemplateId = "vite-react" | "vite-vanilla" | "static-html";

export type TemplateFile = { path: string; content: string };

export type Template = {
  id: TemplateId;
  label: string;
  description: string;
  buildCommand: string;
  publishPath: string;
  files: (projectName: string) => TemplateFile[];
};

const viteReactIndex = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>__NAME__</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`;

const viteReactMain = `import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
`;

const viteReactApp = `export default function App() {
  return (
    <main style={{ fontFamily: "system-ui", padding: "2rem" }}>
      <h1>__NAME__</h1>
      <p>Bootstrapped by Goldog. Deployed by Render.</p>
    </main>
  );
}
`;

const viteReactCss = `:root { color-scheme: light dark; }
body { margin: 0; }
`;

const viteReactConfig = `import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({ plugins: [react()] });
`;

const viteReactTsconfig = `{
  "compilerOptions": {
    "target": "ES2020",
    "useDefineForClassFields": true,
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true
  },
  "include": ["src"]
}
`;

const viteReactPkg = (name: string) => `{
  "name": "${name}",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  },
  "devDependencies": {
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "@vitejs/plugin-react": "^4.3.4",
    "typescript": "^5.6.3",
    "vite": "^6.0.0"
  }
}
`;

const viteReactGitignore = `node_modules
dist
.env
.env.local
*.log
.DS_Store
`;

const staticHtmlIndex = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>__NAME__</title>
    <style>
      body { font-family: system-ui; padding: 2rem; }
    </style>
  </head>
  <body>
    <h1>__NAME__</h1>
    <p>Bootstrapped by Goldog. Deployed by Render.</p>
  </body>
</html>
`;

const viteVanillaMain = `import "./style.css";

document.querySelector<HTMLDivElement>("#app")!.innerHTML = \`
  <h1>__NAME__</h1>
  <p>Bootstrapped by Goldog. Deployed by Render.</p>
\`;
`;

const viteVanillaIndex = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>__NAME__</title>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
`;

const viteVanillaPkg = (name: string) => `{
  "name": "${name}",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "devDependencies": {
    "typescript": "^5.6.3",
    "vite": "^6.0.0"
  }
}
`;

const viteVanillaTsconfig = `{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "skipLibCheck": true,
    "isolatedModules": true,
    "noEmit": true
  },
  "include": ["src"]
}
`;

const viteVanillaCss = `body { margin: 0; font-family: system-ui; padding: 2rem; }
`;

const readme = (name: string, stack: string) => `# ${name}

${stack}

Bootstrapped by Goldog. Push to this repository to trigger a Render deploy.
`;

function render(content: string, name: string) {
  return content.replace(/__NAME__/g, name);
}

export const TEMPLATES: Record<TemplateId, Template> = {
  "vite-react": {
    id: "vite-react",
    label: "Vite + React + TypeScript",
    description: "Vite-based React starter. Builds a static site to ./dist.",
    buildCommand: "npm install && npm run build",
    publishPath: "./dist",
    files: (name) => [
      { path: "package.json", content: viteReactPkg(name) },
      { path: "vite.config.ts", content: viteReactConfig },
      { path: "tsconfig.json", content: viteReactTsconfig },
      { path: "index.html", content: render(viteReactIndex, name) },
      { path: "src/main.tsx", content: viteReactMain },
      { path: "src/App.tsx", content: render(viteReactApp, name) },
      { path: "src/index.css", content: viteReactCss },
      { path: ".gitignore", content: viteReactGitignore },
      { path: "README.md", content: readme(name, "Vite + React + TypeScript") },
    ],
  },
  "vite-vanilla": {
    id: "vite-vanilla",
    label: "Vite + Vanilla TypeScript",
    description: "Minimal Vite + TypeScript starter. Builds to ./dist.",
    buildCommand: "npm install && npm run build",
    publishPath: "./dist",
    files: (name) => [
      { path: "package.json", content: viteVanillaPkg(name) },
      { path: "tsconfig.json", content: viteVanillaTsconfig },
      { path: "index.html", content: render(viteVanillaIndex, name) },
      { path: "src/main.ts", content: render(viteVanillaMain, name) },
      { path: "src/style.css", content: viteVanillaCss },
      { path: ".gitignore", content: viteReactGitignore },
      { path: "README.md", content: readme(name, "Vite + Vanilla TypeScript") },
    ],
  },
  "static-html": {
    id: "static-html",
    label: "Static HTML",
    description: "No build step. Publishes the repository root as-is.",
    buildCommand: "",
    publishPath: "./",
    files: (name) => [
      { path: "index.html", content: render(staticHtmlIndex, name) },
      { path: "README.md", content: readme(name, "Static HTML") },
    ],
  },
};

export function getTemplate(id: TemplateId): Template {
  const t = TEMPLATES[id];
  if (!t) throw new Error(`Unknown template: ${id}`);
  return t;
}
