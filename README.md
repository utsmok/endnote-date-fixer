# Zotero EndNote Date Fixer

A plugin for Zotero 7 to 11 that corrects the "Date Added" and "Date Modified" fields of items imported from EndNote when used in conjunction with the companion [endnote-exporter](https://github.com/utsmok/endnote-exporter) app.

How to use: Import the .xml file, install this plugin (see below), then click "Fix EndNote Import Dates" button in the `Tools` menu in Zotero.

## Download & Installation

You can download the latest version of the plugin (`.xpi` file) from the **[Releases Page](https://github.com/utsmok/endnote-date-fixer/releases)**.

To install:
1.  Download the `.xpi` file.
2.  In Zotero, go to `Tools` -> `Plugins`.
3.  Click the Gear icon (⚙️) in the top-right and select "Install Plugin From File..."
4.  Choose the `.xpi` file you downloaded.

### Usage Guide

For a complete guide on how to use this plugin with the exporter tool to migrate your library, please see the blog post:

**[Custom tools to export your EndNote library to Zotero](https://libraet.samuelmok.cc/posts/endnote-export/)**


### Releasing

When you release a version, update `version` in `manifest.json` and the version, link, and supported Zotero versions in `updates.json`. Installed copies read `updates.json` on `main` to find updates.
