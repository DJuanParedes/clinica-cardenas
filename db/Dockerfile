FROM mysql:8.4
RUN rpm -q mysql-shell && microdnf remove -y mysql-shell; \
    microdnf update -y && microdnf clean all && rm -rf /var/cache/yum /var/cache/dnf
