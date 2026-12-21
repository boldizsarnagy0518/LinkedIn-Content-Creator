"""Exercise the launcher with disposable resources, no browser or real workspace."""

import socket
import subprocess
from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from fastapi.testclient import TestClient

import launcher
from app.main import app


def test_redirected_api_output_never_contains_an_approval_code(capsys):
    with TestClient(app):
        assert app.state.owner_code
        captured = capsys.readouterr()
        assert "local approval code" not in captured.err
        assert not any(app.state.owner_code in stream for stream in captured)
    assert app.state.owner_code is None


def test_launcher_does_not_print_the_code_at_startup(monkeypatch, capsys):
    monkeypatch.setattr(launcher.sys.stderr, "isatty", lambda: True)
    monkeypatch.setattr(app.state, "launcher", True, raising=False)
    with TestClient(app):
        assert not any(app.state.owner_code in stream for stream in capsys.readouterr())


def test_reserved_port_never_replaces_a_listener():
    with socket.socket() as other:
        other.bind((launcher.HOST, 0))
        other.listen()
        address = other.getsockname()
        with pytest.raises(launcher.StartupError, match=str(address[1])), launcher.reserve(address[1]):
            pytest.fail("A second launcher took the port")
        with socket.create_connection(address, timeout=1):
            pass


def test_local_build_tracks_source_changes_and_external_rebuilds(tmp_path, monkeypatch):
    build = tmp_path / ".next"
    build.mkdir()
    build_id = build / "BUILD_ID"
    build_id.write_text("external")
    (build / "required-server-files.json").touch()
    (tmp_path / "app").mkdir()
    page = tmp_path / "app/page.tsx"
    page.write_text("one")
    cli = tmp_path / "next"
    cli.touch()
    monkeypatch.setattr(launcher, "ROOT", tmp_path)
    monkeypatch.setattr(launcher, "NEXT", cli)
    build_next = Mock()
    monkeypatch.setattr(launcher.subprocess, "run", build_next)
    for count, change in [(1, None), (1, None), (2, page), (3, build_id)]:
        if change:
            change.write_text("two")
        launcher.ensure_build("node", {}, False)
        assert build_next.call_count == count


def test_failed_build_produces_a_safe_message_and_no_stamp(tmp_path, monkeypatch):
    cli = tmp_path / "next"
    cli.touch()
    monkeypatch.setattr(launcher, "ROOT", tmp_path)
    monkeypatch.setattr(launcher, "NEXT", cli)
    failed = subprocess.CalledProcessError(1, ["private"], stderr="private")
    monkeypatch.setattr(launcher.subprocess, "run", Mock(side_effect=failed))
    with pytest.raises(launcher.StartupError, match="npm.cmd run build") as error:
        launcher.ensure_build("node", {}, False)
    assert "private" not in str(error.value)
    assert not (tmp_path / ".next/.contentops-local").exists()


def test_frontend_and_workflow_must_both_be_ready(monkeypatch):
    worker = Mock()
    child = Mock()
    child.poll.return_value = None
    monkeypatch.setattr(launcher.subprocess, "Popen", Mock(return_value=child))
    monkeypatch.setattr(launcher.time, "sleep", lambda _: None)
    probe = Mock(side_effect=[False, True, False, True, True])
    monkeypatch.setattr(launcher, "responds", probe)
    with launcher.web_server("node", {}, 1234, worker) as running:
        assert running()
        assert [call.args[1] for call in probe.call_args_list] == [
            "/", "/", "/api/workflow/writing-profile", "/", "/api/workflow/writing-profile",
        ]
    child.stdin.close.assert_called_once()
    child.wait.assert_called_once()
    child.terminate.assert_not_called()


def test_failed_start_closes_only_its_own_child(monkeypatch):
    child = Mock()
    child.poll.return_value = 1
    monkeypatch.setattr(launcher.subprocess, "Popen", Mock(return_value=child))
    with pytest.raises(launcher.StartupError), launcher.web_server("node", {}, 1234, Mock()):
        pytest.fail("Failed frontend marked ready")
    child.stdin.close.assert_called_once()
    child.terminate.assert_not_called()


def test_console_requires_explicit_k_and_erases_the_display(monkeypatch, capsys):
    console = Mock()
    console.getwch.side_effect = ["\xe0", "K", "k", "b", "q"]  # Left Arrow, reveal, browser, stop
    fake = SimpleNamespace(state=SimpleNamespace(owner_code="test-only!"))
    open_page = Mock()
    monkeypatch.setattr(launcher, "open_page", open_page)
    monkeypatch.setattr(launcher.time, "sleep", lambda _: None)
    assert launcher.console_controls(fake, "test-url", lambda: True, console)
    direct = "".join(call.args[0] for call in console.putwch.call_args_list)
    assert direct == "test-only!\r          \r"
    assert not any("test-only!" in stream for stream in capsys.readouterr())
    open_page.assert_called_once_with("test-url")


def test_hidden_console_only_accepts_shutdown(monkeypatch):
    read = Mock(side_effect=[b"k", b"B", b"Q"])
    monkeypatch.setattr(launcher.os, "read", read)
    assert launcher.redirected_controls(lambda: True)
    assert read.call_count == 3


def test_preview_rejects_normal_database_folder(monkeypatch):
    monkeypatch.setattr(launcher.os, "chdir", lambda _: None)
    with pytest.raises(launcher.StartupError, match="backend/.data"):
        launcher.load_api(launcher.BACKEND / ".data/contentops.db")


@pytest.mark.parametrize(("argv", "personal", "ports"), [
    (["--shortcut"], True, (18000, 3000)),
    (["--shortcut", "--no-browser"], True, (18000, 3000)),
    (["--shortcut", "--development"], False, (8000, 3100)),
    (["--shortcut", "--preview-db", "C:/trial/preview.db"], False, (18626, 18627)),
    ([], False, (8000, 3100)),
    (["--no-browser"], False, (8000, 3100)),
])
def test_only_the_shortcut_opens_the_personal_workspace_by_default(argv, personal, ports):
    args = launcher.parse_args(argv)
    assert args.personal is personal
    assert (args.api_port, args.web_port) == ports


@pytest.mark.parametrize("argv", [
    ["--personal", "--development"],
    ["--personal", "--preview-db", "C:/trial/preview.db"],
    ["--development", "--preview-db", "C:/trial/preview.db"],
])
def test_one_workspace_per_launch(argv, capsys):
    with pytest.raises(SystemExit):
        launcher.parse_args(argv)
    assert "Egyszerre csak egy munkatér" in capsys.readouterr().err


def test_shortcut_script_requests_the_personal_default():
    script = (launcher.ROOT / "ContentOps.cmd").read_text(encoding="utf-8")
    assert '"backend\\launcher.py" --shortcut %*' in script
