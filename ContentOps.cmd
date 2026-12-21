@echo off
setlocal
title ContentOps
pushd "%~dp0" || (
    echo A ContentOps mappa nem erheto el.
    pause
    exit /b 1
)
if not exist "backend\.venv\Scripts\python.exe" (
    echo A Python-kornyezet hianyzik. A projekt mappajaban futtasd egyszer ezt a parancsot:
    echo uv sync --frozen --directory backend
    goto :failed
)
"backend\.venv\Scripts\python.exe" -X utf8 "backend\launcher.py" --shortcut %*
if errorlevel 1 goto :failed
popd
exit /b 0

:failed
echo Segitseg - docs\INDITAS.md
if "%~1"=="" pause
popd
exit /b 1
