FROM postgres:17.12-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends python3 age tzdata \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /lab
COPY qa/q05/ /lab/qa/q05/
COPY deploy/oracle-backup.sh deploy/oracle-r2-backup.sh deploy/oracle-cd.sh deploy/oracle-rollback-isolated.sh /lab/deploy/
COPY deploy/oracle-m06-prepare.py /lab/deploy/
COPY db/ /lab/db/
COPY docs/recuperacao-de-desastres.md /lab/docs/
RUN touch /lab/.q05-disposable
ENTRYPOINT ["/usr/bin/python3","/lab/qa/q05/test_lab.py"]
