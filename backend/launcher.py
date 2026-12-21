"""Supervise the local Windows workspace. Only the API process holds the approval code."""

import argparse
import hashlib
import http.client
import os
import shutil
import socket
import subprocess
import sys
import threading
import time
from contextlib import contextmanager
from pathlib import Path

BACKEND = Path(__file__).resolve().parent
ROOT = BACKEND.parent
HOST = "127.0.0.1"
NEXT = ROOT / "node_modules/next/dist/bin/next"
NODE_FLAGS = getattr(subprocess, "CREATE_NO_WINDOW", 0)


class StartupError(Exception):
    """Fixed, safe operator messages. Never include a child log or configuration value."""


def status(message):
    print(message, flush=True)


def load_api(preview_db, *, personal=False):
    # Settings resolve relative SQLite paths from backend/, just as with uv --directory backend.
    os.chdir(BACKEND)
    if preview_db:
        path = preview_db.resolve()
        if not preview_db.is_absolute() or path.is_relative_to((BACKEND / ".data").resolve()):
            raise StartupError("A próbaadatbázishoz adj meg teljes elérési utat a backend/.data mappán kívül.")
        os.environ.update(
            CONTENTOPS_WORKSPACE="demo", CONTENTOPS_DB_PATH=str(path),
            CONTENTOPS_DATABASE_URL="", CONTENTOPS_DATABASE_SCHEMA="",
            APP_ENV="development", AUTH_MODE="local", MCP_HOST=HOST, MCP_PORT="8001",
        )
    else:
        os.environ.update(CONTENTOPS_WORKSPACE="personal" if personal else "development", APP_ENV="development")
    try:
        from app.main import app, settings
    except ImportError:
        raise StartupError("Hiányos a Python-környezet. Futtasd: uv sync --frozen --directory backend") from None
    except ValueError:
        raise StartupError("Hibás helyi beállítás. Ellenőrizd a backend/.env fájlt az útmutató alapján.") from None
    if settings.auth_mode != "local" or settings.contentops_database_url:
        raise StartupError("Az indító helyi SQLite-adatbázist igényel. Más beállításhoz használd a kézi indítást.")
    app.state.launcher = True
    return app


@contextmanager
def reserve(port):
    """Refuse a second launcher before building or opening the database."""
    with socket.socket() as sock:
        if os.name == "nt":
            sock.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        try:
            sock.bind((HOST, port))
        except OSError:
            raise StartupError(
                f"Foglalt vagy nem használható port: {port}. Ha már fut a ContentOps, "
                "a másik indítóablakban a B gombbal nyithatod meg. Más programot nem állítottam le."
            ) from None
        yield sock


def web_environment(port):
    return {
        **os.environ,
        "PYTHON_BACKEND_URL": f"http://{HOST}:{port}",
        "NODE_ENV": "production",
        "NEXT_TELEMETRY_DISABLED": "1",
        "NEXT_PUBLIC_SUPABASE_URL": "",
        "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY": "",
    }


def build_fingerprint(root):
    # Tie a local-only build to both its inputs and its actual Next build ID.
    digest = hashlib.sha256()
    for name in ("app", "lib", "public", "types", "package.json", "package-lock.json",
                 "next.config.ts", "proxy.ts", "tsconfig.json", ".next/BUILD_ID"):
        path = root / name
        for file in sorted(path.rglob("*")) if path.is_dir() else [path]:
            if file.is_file():
                digest.update(file.relative_to(root).as_posix().encode())
                with file.open("rb") as source:
                    digest.update(hashlib.file_digest(source, "sha256").digest())
    return digest.digest()


def ensure_build(node, env, skip_build):
    build = ROOT / ".next"
    stamp = build / ".contentops-local"
    if not NEXT.is_file():
        raise StartupError("A webes csomagok hiányoznak. Futtasd a projekt mappájában: npm.cmd ci")
    if (build / "BUILD_ID").is_file() and (build / "required-server-files.json").is_file():
        if skip_build or (stamp.exists() and stamp.read_bytes() == build_fingerprint(ROOT)):
            return
    if skip_build:
        raise StartupError("Nincs kész webes felület. Előbb futtasd: npm.cmd run build")
    status("Előkészítem a felületet. Első indításkor és frissítés után ez néhány percig is tarthat.")
    try:
        subprocess.run(
            [node, NEXT, "build"], cwd=ROOT, env=env, creationflags=NODE_FLAGS, timeout=600, check=True,
            stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
    except subprocess.SubprocessError:
        raise StartupError(
            "A felület előkészítése sikertelen. Ellenőrizd a Node.js 24 telepítését, majd futtasd: npm.cmd run build"
        ) from None
    stamp.write_bytes(build_fingerprint(ROOT))


def responds(port, path, expected_type):
    connection = http.client.HTTPConnection(HOST, port, timeout=1.5)
    try:
        connection.request("GET", path)
        with connection.getresponse() as response:
            return response.status == 200 and response.headers.get_content_type() == expected_type
    except (OSError, http.client.HTTPException):
        return False
    finally:
        connection.close()


def wait_until(ready, alive, error, timeout=35):
    deadline = time.monotonic() + timeout
    while alive() and time.monotonic() < deadline:
        if ready() and alive():
            return
        time.sleep(0.2)
    raise StartupError(error)


@contextmanager
def api_server(app, sock, port):
    import uvicorn

    server = uvicorn.Server(uvicorn.Config(
        app, host=HOST, port=port, log_level="error", access_log=False, timeout_graceful_shutdown=10,
    ))
    worker = threading.Thread(target=server.run, kwargs={"sockets": [sock]})
    worker.start()
    try:
        wait_until(
            lambda: server.started and responds(port, "/ready", "application/json"), worker.is_alive,
            "Az API nem állt készen. Ellenőrizd az adatbázis útvonalát és a mappa írási jogosultságát.",
        )
        yield worker
    finally:
        server.should_exit = True
        worker.join()


@contextmanager
def web_server(node, env, port, worker):
    child = subprocess.Popen(
        [node, BACKEND / "launcher-stdin.cjs", "start", "--hostname", HOST, "--port", str(port)],
        cwd=ROOT, env=env, creationflags=NODE_FLAGS,
        stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    try:
        def running():
            return child.poll() is None and worker.is_alive()

        wait_until(
            lambda: responds(port, "/", "text/html")
            and responds(port, "/api/workflow/writing-profile", "application/json"),
            running,
            "A felület nem érte el az API-t. Ellenőrizd a portot és a webes csomagokat a docs/INDITAS.md alapján.",
        )
        yield running
    finally:
        # Never search for or signal a PID by port, name or PID file.
        child.stdin.close()
        try:
            child.wait(timeout=15)
        except subprocess.TimeoutExpired:
            child.terminate()
            child.wait()


def open_page(url):
    try:
        os.startfile(url)
    except (AttributeError, OSError):
        status(f"A böngésző nem nyílt meg. Másold ezt a címet a címsorba: {url}")


def redirected_controls(running):
    # In a redirected preview, accept only shutdown. EOF also stops both services.
    stop = threading.Event()

    def read_stop():
        try:
            while (key := os.read(0, 1)) and key.lower() != b"q":
                pass
        finally:
            stop.set()

    threading.Thread(target=read_stop, daemon=True).start()
    while running():
        if stop.wait(0.2):
            return True
    return False


def console_controls(app, url, running, console):
    status("B  Böngésző megnyitása     K  Jóváhagyási kód     Q  Leállítás")
    status("A kód 15 másodpercig látható. Csak akkor mutasd meg, ha más nem látja a képernyődet.")
    hide_at = 0

    def hide():
        nonlocal hide_at
        if hide_at:
            for char in "\r" + " " * 10 + "\r":
                console.putwch(char)
            hide_at = 0

    try:
        while running():
            if hide_at and time.monotonic() >= hide_at:
                hide()
            if console.kbhit():
                key = console.getwch().lower()
                hide()
                if key in ("\x00", "\xe0"):
                    # The second byte of Left Arrow is also K. Never reveal on navigation.
                    console.getwch()
                    continue
                if key == "q":
                    return True
                if key == "b":
                    open_page(url)
                if key == "k" and app.state.owner_code:
                    # Direct console only, never stdout, a file, clipboard, command line or URL.
                    hide_at = time.monotonic() + 15
                    for char in app.state.owner_code:
                        console.putwch(char)
            time.sleep(0.1)
    finally:
        hide()
    return False


def controls(app, url, running, no_browser):
    status(f"Kész a ContentOps.  {url}")
    if not no_browser:
        open_page(url)
    if os.name == "nt" and sys.stdin.isatty() and sys.stdout.isatty():
        import msvcrt

        stopped = console_controls(app, url, running, msvcrt)
    else:
        stopped = redirected_controls(running)
    if not stopped:
        raise StartupError("Az egyik szolgáltatás leállt. Indítsd újra a ContentOps alkalmazást.")


def launch(args):
    node = shutil.which("node")
    if not node:
        raise StartupError("A Node.js nem található. Telepítsd a Node.js 24-et, majd próbáld újra.")
    if not (1 <= args.api_port <= 65535 and 1 <= args.web_port <= 65535 and args.api_port != args.web_port):
        raise StartupError("Két különböző portot adj meg 1 és 65535 között.")
    with reserve(args.api_port) as sock:
        with reserve(args.web_port):
            status("Indul a ContentOps…")
            status("Munkatér · " + ("személyes" if args.personal else "próba" if args.preview_db else "fejlesztői"))
            app = load_api(args.preview_db, personal=args.personal)
            env = web_environment(args.api_port)
            ensure_build(node, env, args.skip_build)
        status("Ellenőrzöm az adatbázist és a böngészőből elérhető felületet…")
        with api_server(app, sock, args.api_port) as worker, web_server(node, env, args.web_port, worker) as running:
            controls(app, f"http://{HOST}:{args.web_port}", running, args.no_browser)


def parse_args(argv=None):
    parser = argparse.ArgumentParser(description="ContentOps – helyi indítás")
    parser.add_argument("--api-port", type=int)
    parser.add_argument("--web-port", type=int)
    parser.add_argument("--personal", action="store_true", help="A saját munkatér (backend/.data).")
    parser.add_argument("--development", action="store_true", help="Az elkülönített fejlesztői munkatér.")
    parser.add_argument("--preview-db", type=Path)
    parser.add_argument("--no-browser", action="store_true")
    parser.add_argument("--skip-build", action="store_true")
    # Only ContentOps.cmd passes this. A direct `python launcher.py` stays in the development workspace.
    parser.add_argument("--shortcut", action="store_true", help=argparse.SUPPRESS)
    args = parser.parse_args(argv)
    if args.personal + args.development + bool(args.preview_db) > 1:
        parser.error("Egyszerre csak egy munkatér indítható: --personal, --development vagy --preview-db.")
    if args.shortcut and not (args.development or args.preview_db):
        args.personal = True
    if args.api_port is None:
        args.api_port = 18000 if args.personal else 18626 if args.preview_db else 8000
    if args.web_port is None:
        args.web_port = 3000 if args.personal else 18627 if args.preview_db else 3100
    if args.skip_build and not args.preview_db:
        parser.error("--skip-build csak elkülönített próbaadatbázissal használható")
    return args


def main():
    args = parse_args()
    try:
        launch(args)
    except KeyboardInterrupt:
        pass
    except StartupError as error:
        status(str(error))
        return 1
    except OSError:
        status("Nem sikerült egy fájl vagy program megnyitása. Ellenőrizd a telepítést és a jogosultságokat.")
        return 1
    status("A ContentOps leállt.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
