#!/bin/sh
# Bump the ?v= cache-busting version on the site's own files so browsers load the newest code after each deploy.
V=$(date +%Y%m%d%H%M)
sed -i -E "s#href=\"style.css(\?v=[0-9]+)?\"#href=\"style.css?v=$V\"#; s#src=\"(config|i18n|app).js(\?v=[0-9]+)?\"#src=\"\1.js?v=$V\"#g" "$(dirname "$0")/../docs/index.html" "$(dirname "$0")/../src/index.html"
