FROM node:24-bookworm-slim
WORKDIR /srv/prooflab
RUN mkdir -p /data && chown node:node /data
COPY --chown=node:node bundle.mjs server.mjs ./
USER node
CMD ["node", "server.mjs"]
