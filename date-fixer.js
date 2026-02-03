DateFixer = {
	id: null,
	version: null,
	rootURI: null,
	initialized: false,
	addedElementIDs: [],

	init({ id, version, rootURI }) {
		if (this.initialized) return;
		this.id = id;
		this.version = version;
		this.rootURI = rootURI;
		this.initialized = true;
	},

	log(msg) {
		Zotero.debug("EndNote Date Fixer: " + msg);
	},

	addToWindow(window) {
		let doc = window.document;

		// Use Fluent for localization
		window.MozXULElement.insertFTLIfNeeded("date-fixer.ftl");

		// Add menu item to the "Tools" menu
		let menuitem = doc.createXULElement('menuitem');
		menuitem.id = 'date-fixer-menu-item';
		menuitem.setAttribute('data-l10n-id', 'date-fixer-menu-item');

		// Add the command listener which contains our core logic
		menuitem.addEventListener('command', () => {
			this.runDateFixer(window);
		});

		// Append to the Tools menu
		doc.getElementById('menu_ToolsPopup').appendChild(menuitem);

		this.storeAddedElement(menuitem);
	},

	addToAllWindows() {
		for (let win of Zotero.getMainWindows()) {
			if (win.ZoteroPane) {
				this.addToWindow(win);
			}
		}
	},

	storeAddedElement(elem) {
		if (!elem.id) {
			throw new Error("Element must have an id");
		}
		this.addedElementIDs.push(elem.id);
	},

	removeFromWindow(window) {
		let doc = window.document;
		for (let id of this.addedElementIDs) {
			doc.getElementById(id)?.remove();
		}
		doc.querySelector('[href="date-fixer.ftl"]')?.remove();
	},

	removeFromAllWindows() {
		for (let win of Zotero.getMainWindows()) {
			if (win.ZoteroPane) {
				this.removeFromWindow(win);
			}
		}
	},

	// This is our main function that runs when the menu item is clicked
	async runDateFixer(window) {
		let updatedCount = 0;
		const createdRegex = /Created: (\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})/;
		const modifiedRegex = /Modified: (\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})/;

		const items = await Zotero.Items.getAll(Zotero.Libraries.userLibraryID, false, true, false);

		for (const item of items) {
			if (!item.isRegularItem()) continue;

			const noteIDs = item.getNotes();
			if (!noteIDs || noteIDs.length === 0) continue;

			let itemWasUpdated = false;
			for (const noteID of noteIDs) {
				const note = await Zotero.Items.getAsync(noteID);
				if (!note) continue;

				const noteContent = note.getNote().replace(/<[^>]*>?/gm, '');
				const createdMatch = noteContent.match(createdRegex);
				const modifiedMatch = noteContent.match(modifiedRegex);

				if (createdMatch || modifiedMatch) {
					if (createdMatch && createdMatch[1]) {
						const localDate = new Date(createdMatch[1]);
						item.dateAdded = localDate.toISOString().slice(0, 19).replace('T', ' ');
						itemWasUpdated = true;
					}
					if (modifiedMatch && modifiedMatch[1]) {
						const localDate = new Date(modifiedMatch[1]);
						item.dateModified = localDate.toISOString().slice(0, 19).replace('T', ' ');
						itemWasUpdated = true;
					}
					if (itemWasUpdated) {
						await item.save({ skipDateModifiedUpdate: true });
						await note.eraseTx(); // Use eraseTx() as it's safe without a manual transaction
						break;
					}
				}
			}
			if (itemWasUpdated) updatedCount++;
		}

		// Get localized strings
		const [reportMessage, title] = await window.document.l10n.formatValues([
			{ id: 'date-fixer-success-message', args: { count: updatedCount } },
			{ id: 'date-fixer-title' }
		]);
		window.alert(reportMessage, title);
	}
};
