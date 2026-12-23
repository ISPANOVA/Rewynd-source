#!/bin/bash
set -e; cd "$(dirname "$0")"; X="x86_64-w64-mingw32-g++-posix -std=c++17 -O2 -s -static -mwindows -Wall -Wno-misleading-indentation -Wno-cast-function-type -Wno-unused-variable -I/tmp/vkh"
$X -o $1/recgame.exe game.cpp -ld3d11 -ldxgi -ld3d9 -lopengl32 -lole32 -luuid -lwinmm -lgdi32 -luser32 -lksuser
$X -o $1/rectest.exe runner.cpp -lpdh -lpsapi -lws2_32 -lole32 -luuid -lksuser -luser32 -lgdi32
