import { spawn } from "node:child_process";
import { once } from "node:events";
import "./session";

// Lance le build de production sur un port libre. Nécessite `next build` avant.
export async function startServer(env: Record<string, string>) {
  const child = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-p", "0"],
    {
      env: { ...process.env, NODE_ENV: "production", ...env },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );

  let output = "";
  const url = await new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`Le serveur ne démarre pas :\n${output}`));
    }, 20_000);
    const read = (chunk: Buffer) => {
      output += chunk;
      const port = output.match(/localhost:(\d+)/)?.[1];
      if (port && output.includes("Ready")) {
        clearTimeout(timer);
        resolve(`http://localhost:${port}`);
      }
    };
    child.stdout.on("data", read);
    child.stderr.on("data", read);
    child.once("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Le serveur s'est arrêté (code ${code}) :\n${output}`));
    });
  });

  return {
    url,
    async stop() {
      if (child.exitCode !== null || child.signalCode !== null) return;
      const exited = once(child, "exit");
      child.kill();
      await exited;
    },
  };
}
