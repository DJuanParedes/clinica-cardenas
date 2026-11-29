# MySQL 8.4 LTS de la clínica: la imagen oficial sin MySQL Shell (mysqlsh). La clínica no lo usa y trae su propio
# Python con librerías que tienen fallas conocidas (cryptography, urllib3, certifi). También aplica los parches
# del sistema publicados después de la imagen base.
FROM mysql:8.4
RUN rpm -q mysql-shell && microdnf remove -y mysql-shell; \
    microdnf update -y && microdnf clean all && rm -rf /var/cache/yum /var/cache/dnf
