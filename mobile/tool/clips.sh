#!/bin/bash
# Two small game-like clips for the editor's test (made here, not anyone's video).
set -e; cd "$(dirname "$0")/.."; t=$(mktemp -d)
ffmpeg -v error -y -f lavfi -i "testsrc2=s=1280x720:r=60:d=6" -f lavfi -i "sine=f=440:d=6" -c:v libx264 -preset veryfast -crf 30 -pix_fmt yuv420p -c:a aac $t/a.mp4
ffmpeg -v error -y -f lavfi -i "smptebars=s=640x480:r=30:d=4" -f lavfi -i "sine=f=880:d=4" -c:v libx264 -preset veryfast -crf 30 -pix_fmt yuv420p -c:a aac $t/b.mp4
ffmpeg -v error -y -f lavfi -i "sine=f=220:d=5" -c:a aac $t/m.m4a
{ for x in a.mp4 b.mp4 m.m4a; do echo "const ${x%.*}64 = '$(base64 -w0 $t/$x)';"; done; } > integration_test/clips.g.dart
