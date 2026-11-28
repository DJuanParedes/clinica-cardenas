# Imagen para compilar el APK sin instalar Android Studio: JDK 17 + Gradle + Android SDK 37 (compila) y 36 (objetivo).
FROM gradle:8.14.8-jdk17

ENV ANDROID_HOME=/opt/android-sdk \
    ANDROID_SDK_ROOT=/opt/android-sdk
ENV PATH=$PATH:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools

RUN apt-get update && apt-get install -y --no-install-recommends wget unzip rsync && rm -rf /var/lib/apt/lists/* \
 && mkdir -p $ANDROID_HOME/cmdline-tools \
 && wget -q https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip -O /tmp/tools.zip \
 && unzip -q /tmp/tools.zip -d $ANDROID_HOME/cmdline-tools \
 && mv $ANDROID_HOME/cmdline-tools/cmdline-tools $ANDROID_HOME/cmdline-tools/latest \
 && rm /tmp/tools.zip \
 && yes | sdkmanager --licenses > /dev/null \
 && sdkmanager "platform-tools" \
 && yes | sdkmanager --licenses > /dev/null
# La plataforma (API 37) y las build-tools que pida el proyecto las descarga Gradle en la primera compilación
# (las licencias ya quedan aceptadas), así la imagen no queda atada a una versión de Android.

COPY construir.sh /usr/local/bin/construir.sh
RUN sed -i 's/\r$//' /usr/local/bin/construir.sh && chmod +x /usr/local/bin/construir.sh
WORKDIR /work
ENTRYPOINT ["/usr/local/bin/construir.sh"]
