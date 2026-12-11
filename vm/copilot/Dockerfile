FROM node:24-bookworm-slim

ARG COPILOT_VERSION=1.0.122

RUN apt-get update && apt-get upgrade -y && \
  apt-get install -y --no-install-recommends \
  git bash curl make jq python3 ca-certificates tzdata && \
  rm -rf /var/lib/apt/lists/*
RUN ln -snf /usr/share/zoneinfo/Europe/London /etc/localtime && echo Europe/London > /etc/timezone

RUN groupadd builder \
  && useradd -m -g builder -d /builder -s /bin/bash builder

USER builder
WORKDIR /builder
RUN mkdir -p /builder/.local/bin
RUN npm config set prefix '~/.local/'
RUN npm config set fund false
ENV PATH=/builder/.local/bin/:$PATH
ENV NODE_OPTIONS="--experimental-vm-modules --disable-warning=ExperimentalWarning"
ENV COPILOT_AUTO_UPDATE=false
RUN npm install -g @github/copilot@${COPILOT_VERSION}
RUN echo 'export "PATH=$PROJECT/workspace/node_modules/.bin/:$PATH"' >> /builder/.bashrc
RUN echo 'git config --global --add safe.directory $PROJECT' >> /builder/.bashrc
ENTRYPOINT ["/bin/bash"]
