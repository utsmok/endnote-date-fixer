var DateFixer;

function log(msg) {
	Zotero.debug("EndNote Date Fixer: " + msg);
}

function install() {
	log("Installed");
}

async function startup({ id, version, rootURI }) {
	log("Starting");

	// Load the main logic file
	Services.scriptloader.loadSubScript(rootURI + 'date-fixer.js');
	DateFixer.init({ id, version, rootURI });
	DateFixer.addToAllWindows();
}

function onMainWindowLoad({ window }) {
	DateFixer.addToWindow(window);
}

function onMainWindowUnload({ window }) {
	DateFixer.removeFromWindow(window);
}

function shutdown() {
	log("Shutting down");
	DateFixer.removeFromAllWindows();
	DateFixer = undefined;
}

function uninstall() {
	log("Uninstalled");
}