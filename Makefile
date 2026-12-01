.PHONY: build test lint release install-hooks
build:
	npm run build
test:
	npm test
lint:
	npm run lint
release: lint test build
	mkdir -p artifacts
	cd dist/chrome && zip -qr ../../artifacts/discourse-devtools-chrome.zip .
	cd dist/firefox && zip -qr ../../artifacts/discourse-devtools-firefox.zip .
install-hooks:
	git config core.hooksPath .githooks
