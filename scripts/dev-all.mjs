import { spawn, spawnSync } from "node:child_process"
import { createServer } from "node:net"
import { createInterface } from "node:readline"
import { setTimeout as delay } from "node:timers/promises"

const host = "127.0.0.1"
const frontend = 5173
const worker = 8787
const url = `http://${host}:${frontend}`
const windows = process.platform === "win32"
const children = new Set()
let stopping = false

function checkPort(label, port) {
  return new Promise((resolve, reject) => {
    const server = createServer()
    server.once("error", (error) => {
      const reason = error.code === "EADDRINUSE" ? "already in use" : error.code
      reject(new Error(`${label} port ${host}:${port} is ${reason}.`))
    })
    server.listen(port, host, () => server.close(resolve))
  })
}

async function stop(error) {
  if (stopping) return
  stopping = true
  if (error) console.error("[dev]", error.message)
  process.exitCode = error ? 1 : 0
  if (!children.size) return
  console.log("[dev] Stopping managed processes.")
  // Windows may deliver Ctrl+C to the whole console before Node handles it.
  if (windows && !error) await delay(250)
  // Only target process trees created here, never the owner of a port.
  for (const child of children) {
    if (windows) {
      const result = spawnSync(
        "taskkill.exe",
        ["/PID", String(child.pid), "/T", "/F"],
        {
          windowsHide: true,
          stdio: "ignore",
        }
      )
      if (result.status !== 0 && child.kill(0)) {
        process.exitCode = 1
        console.error("[dev] Could not stop process tree", child.pid)
      }
    } else {
      signalGroup(child.pid, "SIGTERM")
    }
  }
  if (!windows && children.size) {
    const groups = [...children].map((child) => child.pid)
    await delay(1500)
    for (const pid of groups) signalGroup(pid, "SIGKILL")
  }
}

function signalGroup(pid, signal) {
  try {
    process.kill(-pid, signal)
  } catch (error) {
    if (error.code !== "ESRCH") console.error("[dev]", error.message)
  }
}

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"])
  process.on(signal, () => stop())

function run(label, ...args) {
  console.log(`[${label}] Starting...`)
  // Reuse npm's CLI without a shell, including on Windows.
  const child = spawn(
    process.execPath,
    [process.env.npm_execpath, "run", ...args],
    {
      detached: true,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    }
  )
  if (child.pid) children.add(child)
  for (const stream of [child.stdout, child.stderr]) {
    createInterface({ input: stream }).on("line", (line) => {
      if (line.trim()) console.log(`[${label}] ${line}`)
    })
  }
  return new Promise((resolve) => {
    child.once("error", (error) => stop(error))
    child.once("exit", (code, signal) => {
      const built = label === "Build" && code === 0
      // On Unix the process group can outlive its leader.
      if (windows || built) children.delete(child)
      if (windows && code === 0xc000013a) stop() // STATUS_CONTROL_C_EXIT
      else if (!built)
        stop(new Error(`${label} exited unexpectedly (${signal ?? code}).`))
      resolve()
    })
  })
}

async function routed(base) {
  const response = await fetch(base + "/api/analyze", {
    signal: AbortSignal.timeout(1500),
    redirect: "error",
  })
  return (
    response.status === 405 &&
    (await response.json()).error?.code === "INVALID_METHOD"
  )
}

async function start() {
  await checkPort("Frontend", frontend)
  await checkPort("Worker", worker)
  if (stopping) return
  await run("Build", "build")
  if (stopping) return
  run("Worker", "worker")
  run(
    "Frontend",
    "dev",
    "--",
    "--host",
    host,
    "--port",
    String(frontend),
    "--strictPort"
  )

  // GET is rejected before analysis. A 405 through Vite proves the proxy is ready.
  const deadline = Date.now() + 60000
  while (!stopping && Date.now() < deadline) {
    await delay(500)
    if (stopping) return
    try {
      if ((await routed(`http://${host}:${worker}`)) && (await routed(url))) {
        if (!stopping) console.log(`[dev] Ready at ${url} (Ctrl+C to stop)`)
        return
      }
    } catch {
      // The servers may still be binding their ports.
    }
  }
  throw new Error("Timed out waiting for the frontend and Worker proxy.")
}

start().catch(stop)
