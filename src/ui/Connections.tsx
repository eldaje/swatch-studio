import { useState } from "react";
import {
  connections,
  emptyConnections,
  readConnections,
  writeConnections,
} from "../core/connections";
export function Connections() {
  const [value, set] = useState(readConnections),
    [message, say] = useState("");
  function persist(input: typeof value) {
    const result = connections.safeParse(input);
    if (!result.success) {
      say(result.error.issues[0].message);
      return;
    }
    try {
      set(writeConnections(result.data));
      say(
        input.print || input.api
          ? "Configuration saved locally. Providers are offline."
          : "Configuration cleared.",
      );
    } catch {
      say("Browser storage unavailable. Changes were not saved.");
    }
  }
  return (
    <details className="connections">
      <summary>Connections · Offline</summary>
      <p>
        Prepare service addresses for this browser. No provider is connected.
        Saving sends no data.
      </p>
      {(["print", "api"] as const).map((key) => (
        <label key={key}>
          {key === "print" ? "Print service" : "Review API"}
          <input
            type="url"
            autoComplete="off"
            placeholder="https://"
            value={value[key]}
            onChange={(e) => {
              set({ ...value, [key]: e.target.value });
              say("");
            }}
          />
        </label>
      ))}
      <p>Use public endpoint URLs only. Keep keys and tokens on your server.</p>
      <div className="row">
        <button className="primary" onClick={() => persist(value)}>
          Save connections
        </button>
        <button onClick={() => persist(emptyConnections)}>Clear</button>
      </div>
      <p role="status">{message}</p>
    </details>
  );
}
