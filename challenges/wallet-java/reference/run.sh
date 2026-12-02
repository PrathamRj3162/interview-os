#!/bin/sh
# Compile app + runner + whatever tests exist, then run. A compile error prints an empty result set (= all fail).
rm -rf out && mkdir out
if ! javac -d out src/*.java runner/*.java $(find tests -name '*.java') 2> out/compile.log; then
  cat out/compile.log; echo '@@RESULTS@@{"results":[]}'; exit 0
fi
exec java -cp out TestRunner
