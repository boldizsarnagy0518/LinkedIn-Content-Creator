// Windows has no POSIX SIGTERM. Give Next its normal graceful shutdown signal
// when the launcher closes its private pipe, even if its console was closed.
function stop() {
  setTimeout(() => process.exit(1), 12000).unref();
  if (!process.emit("SIGTERM", "SIGTERM")) process.exit(0);
}
process.stdin.once("end", stop);
process.stdin.once("error", stop);
process.stdin.resume();
require("next/dist/bin/next");
