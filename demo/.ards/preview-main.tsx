// Dev-only page created by ARDS: renders the states written in .ards/previews/.
//   /ards.html                              all contracts
//   /ards.html?contract=<id>                every state of one contract
//   /ards.html?contract=<id>&state=<name>   one state, alone (used for screenshots)
//   &still=1                                freeze animations and transitions
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "../src/index.css";

type Preview = { states: Record<string, ReactNode> };

const modules = import.meta.glob<Preview>("./previews/*.preview.tsx", { eager: true });
const previews: Record<string, Preview> = {};
for (const [path, module] of Object.entries(modules)) {
  previews[path.replace("./previews/", "").replace(".preview.tsx", "")] = module;
}

const params = new URLSearchParams(window.location.search);
const contract = params.get("contract");
const state = params.get("state");

if (params.get("still") === "1") {
  const style = document.createElement("style");
  style.textContent = "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}";
  document.head.append(style);
}

function Page() {
  if (contract && !previews[contract]) return <p data-ards-error>No preview for contract "{contract}".</p>;

  if (contract && state) {
    const node = previews[contract].states[state];
    if (node === undefined) return <p data-ards-error>Contract "{contract}" has no previewed state "{state}".</p>;
    return (
      <div data-ards-stage={`${contract}/${state}`} style={{ padding: 24 }}>
        {node}
      </div>
    );
  }

  const shown = contract ? [contract] : Object.keys(previews).sort();
  return (
    <div style={{ padding: 24, display: "grid", gap: 32 }}>
      {shown.length === 0 && <p>No contracts yet.</p>}
      {shown.map((id) => (
        <section key={id}>
          <h2 style={{ fontWeight: 600, marginBottom: 12 }}>
            <a href={`?contract=${id}`}>{id}</a>
          </h2>
          <div style={{ display: "grid", gap: 16 }}>
            {Object.entries(previews[id].states).map(([name, node]) => (
              <div key={name}>
                <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 6 }}>
                  <a href={`?contract=${id}&state=${name}`}>{name}</a>
                </div>
                {node}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

createRoot(document.getElementById("ards-root")!).render(<Page />);
document.documentElement.dataset.ardsReady = "true";
