#!/bin/bash
# builds qumrh-record.exe (the new engine) on Linux:  build.sh <out.exe>
set -e; cd "$(dirname "$0")"; O=${TMPDIR:-/tmp}/qrec; mkdir -p $O; X=x86_64-w64-mingw32
F="-std=c++17 -O2 -Wall -Wno-misleading-indentation -Wno-unknown-pragmas -Wno-cast-function-type -municode"
for f in gpu cap enc nv aud main probe; do [ $O/$f.o -nt $f.cpp ] && [ $O/$f.o -nt cap.h ] && [ $O/$f.o -nt enc.h ] && [ $O/$f.o -nt gpu.h ] && [ $O/$f.o -nt mp4.h ] && [ $O/$f.o -nt mix.h ] && [ $O/$f.o -nt aud.h ] && [ $O/$f.o -nt base.h ] || $X-g++-posix $F -c -o $O/$f.o $f.cpp; done
for f in celt_lpc denoise kiss_fft pitch rnn rnn_data; do [ -f $O/rn_$f.o ] || $X-gcc-posix -O2 -w -DRNNOISE_BUILD= -Irnnoise -c -o $O/rn_$f.o rnnoise/$f.c; done
$X-windres -i app.rc -o $O/app.o
$X-g++-posix -municode -mwindows -static -s -Wl,--gc-sections -o "$1" $O/{gpu,cap,enc,nv,aud,main,probe,app}.o $O/rn_*.o -ld3d11 -ldxgi -ldwmapi -lmf -lmfplat -lmfreadwrite -lmfuuid -lole32 -loleaut32 -lruntimeobject -lmmdevapi -lavrt -lpropsys -lversion -lwinmm -luuid -lksuser -lshell32 -lgdi32 -luser32
ls -l "$1"
