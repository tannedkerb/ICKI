set -x
mkdir -p shots
adb install -r igor.apk && adb shell monkey -p az.igor.bar -c android.intent.category.LAUNCHER 1 && sleep 25
adb exec-out screencap -p > shots/release.png
adb uninstall az.igor.bar
adb install -r debug.apk && adb logcat -c
adb shell monkey -p az.igor.bar -c android.intent.category.LAUNCHER 1 && sleep 20
pid=$(adb shell pidof az.igor.bar | tr -d '\r')
adb forward tcp:9222 localabstract:webview_devtools_remote_$pid
node test/check.mjs; rc=$?
adb logcat -d | grep -iE "AndroidRuntime|FATAL|Capacitor.*(E|error)|PriceWorker|WM-Work" | tail -60 > shots/log.txt
exit $rc
