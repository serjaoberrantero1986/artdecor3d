FROM postgres:17.12-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends python3 age \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /lab
COPY qa/q05-2/ /lab/qa/q05-2/
COPY db/ /lab/db/
RUN touch /lab/.q052-disposable
USER postgres
ENTRYPOINT ["/usr/bin/env","-i","PATH=/usr/lib/postgresql/17/bin:/usr/bin:/bin","HOME=/tmp","Q052_MODE=synthetic-ci-only","/bin/bash","/lab/qa/q05-2/phase_b/ci/run.sh"]
