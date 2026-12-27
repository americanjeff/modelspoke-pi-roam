# Modelspoke for Pi Roam

Modelspoke for Pi Roam discovers models from OpenAI-compatible servers, with first-class support for llama-swap. It maps server-advertised reasoning, thinking levels, context limits, input modalities, and compatibility settings into Pi Roam model definitions.

[![npm version](https://img.shields.io/npm/v/@modelspoke/provider-pi-roam)](https://www.npmjs.com/package/@modelspoke/provider-pi-roam)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

<img src="assets/logo/modelspoke-icon-inline.svg" height="24" alt="Modelspoke logo">

Use it when you want local models to appear automatically in Pi Roam's model picker, with **Thinking level** controls for reasoning models. Each server gets its own provider, and optional API keys are stored in Pi Roam's vault.

## Install

With Pi Roam 1.10.0 or a compatible later release, install the npm package. Pi Roam needs npm available to its Node runtime:

```sh
pi-roam plugin install npm:@modelspoke/provider-pi-roam
```

If Pi Roam cannot find npm beside its Node executable, use a Node distribution that includes npm and restart Pi. If npm is available on `PATH`, you can also try the Git source:

```sh
pi-roam plugin install git:github.com/americanjeff/modelspoke-pi-roam
```

Git installation also uses npm on `PATH` for this package’s `package.json` dependencies.

You can also use **Plugins → Add plugin** with either source.

## Use

1. Open **Home → Global → Models → Add provider** and choose **Modelspoke**.
2. Enter a provider name and the server's base URL, such as `http://localhost:8080`. Add an API key if your server uses one.
3. Choose **Refresh models**, then select a model in **Session defaults** or the model picker. Reasoning models show **Thinking level**.
4. Open **Settings → Models** on the provider to inspect its discovered capabilities. Use **Refresh models** after changing the server's model catalog.

For a non-loopback HTTP server, enable **Allow HTTP on this trusted network**. HTTPS is used otherwise.

