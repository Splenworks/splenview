// Runs libarchive.js's prebuilt worker. Loading it from here lets Vite bundle it and emit
// libarchive.wasm as a hashed asset, so it works in dev, in production and offline (PWA).
import "libarchive.js/dist/worker-bundle.js"

// libarchive.js leaves some failures unhandled inside the worker (e.g. libarchive.wasm failing
// to load, or running out of WebAssembly memory), which would leave the caller waiting forever.
// Rethrowing turns them into "error" events on the Worker, which the main thread listens for.
self.addEventListener("unhandledrejection", (event) => {
  throw event.reason
})
