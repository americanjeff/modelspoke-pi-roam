# Third-party notices

This plugin adapts and vendors the following works.

## modelspoke

The pure discovery, metadata, URL, and canonicalization modules under `vendor/modelspoke/` are adapted from [modelspoke](https://www.npmjs.com/package/modelspoke), copyright 2026 American Jeff, under the MIT License. The local source was `/home/jlb/dev/tools/agent-stuff/modelspoke`.

Modelspoke's discovery code documents its derivation from `@danielmeneses/pi-llama-swap`, copyright Daniel Meneses, under the Apache License 2.0. The corresponding license text is included in `licenses/Apache-2.0.txt`.

## Pi Roam model discovery adapter

The provider, credential, catalog, and settings adapter pattern is adapted from [rtpm/pi-roam-omlx-provider](https://github.com/rtpm/pi-roam-omlx-provider), copyright 2026 Pi Roam Model Discovery contributors, under the MIT License. The implementation was revised for modelspoke discovery, per-server provider things, and Pi Roam 1.10 compatibility.

The MIT license texts for modelspoke and the adapter are in `licenses/MIT-modelspoke.txt` and `licenses/MIT-rtpm.txt`.
