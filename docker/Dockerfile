# Lo que hace falta de Linux para probar Ruster con pantalla y crear los instaladores, igual en cualquier equipo.
# Se usa solo: npm run test:e2e, npm run build:installers. Vale para x64 y para ARM.
FROM node:22-trixie-slim AS tests
RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates curl git unzip zip xz-utils procps python3 ffmpeg openssl \
      xvfb xdotool imagemagick poppler-utils dbus dbus-x11 gnome-keyring xdg-utils fonts-dejavu-core fonts-liberation \
      libgtk-3-0t64 libnotify4 libnss3 libxss1 libxtst6 libatspi2.0-0t64 libuuid1 libsecret-1-0 libgbm1 libasound2t64 \
    && rm -rf /var/lib/apt/lists/*
ENV RUSTER_IN_DOCKER=1 K=/cache HOME=/home/node
COPY entrypoint.sh /entrypoint.sh
ENTRYPOINT ["/bin/bash", "/entrypoint.sh"]
WORKDIR /ruster

# Los cinco instaladores de ordenador.
FROM tests AS desktop
RUN apt-get update && apt-get install -y --no-install-recommends \
      nsis gcc-mingw-w64-x86-64 libz-mingw-w64-dev genisoimage make autotools-dev gcc libc6-dev clang-19 lld-19 \
    && rm -rf /var/lib/apt/lists/*

# Android, iPhone y el escudo. Aparte, porque Rust y Clang ocupan mucho y tardan en bajar.
FROM desktop AS full
RUN apt-get update && apt-get install -y --no-install-recommends \
      gnupg aapt apksigner openjdk-21-jdk-headless llvm-19 \
    && rm -rf /var/lib/apt/lists/*
ENV RUSTUP_HOME=/opt/rustup CARGO_HOME=/opt/cargo PATH=/opt/cargo/bin:$PATH
RUN curl -sSf https://sh.rustup.rs | HOME=/root sh -s -- -y --no-modify-path --profile minimal --default-toolchain 1.85.1
# En pasos sueltos: si uno falla, no hay que volver a bajar los demás.
RUN rustup target add wasm32-unknown-unknown
RUN rustup target add aarch64-linux-android armv7-linux-androideabi x86_64-linux-android
RUN rustup target add aarch64-apple-ios
RUN rustup component add rustfmt clippy && chmod -R a+rwX /opt/cargo /opt/rustup
