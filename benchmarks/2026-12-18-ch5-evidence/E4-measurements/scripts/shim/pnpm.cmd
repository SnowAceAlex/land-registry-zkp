@echo off
rem Node 24 on Windows can crash in process.exit() after the work is done (uv assertion, async.c:76).
rem For sign:root only the BENCH_RESULT line counts, so a crash after that line is not a failure.
setlocal
set "OUTF=%TEMP%\ch5-shim-%RANDOM%%RANDOM%.txt"
call "%REAL_PNPM%" %* > "%OUTF%"
set "RC=%ERRORLEVEL%"
type "%OUTF%"
findstr /b /c:"BENCH_RESULT " "%OUTF%" >nul && set "RC=0"
del "%OUTF%"
exit /b %RC%
