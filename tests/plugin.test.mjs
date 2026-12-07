import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

const notices = [];

class StubNotice {
	constructor(message, duration) {
		notices.push({ message, duration });
	}
}

class StubPlugin {
	constructor(app, manifest) {
		this.app = app;
		this.manifest = manifest;
		this._data = null;
		this._settingTabs = [];
	}

	async loadData() {
		return this._data;
	}

	async saveData(data) {
		this._data = data;
	}

	addSettingTab(tab) {
		this._settingTabs.push(tab);
	}
}

class StubPluginSettingTab {
	constructor(app, plugin) {
		this.app = app;
		this.plugin = plugin;
	}
}

class StubSetting {}

const obsidianStub = {
	App: class {},
	Notice: StubNotice,
	Plugin: StubPlugin,
	PluginSettingTab: StubPluginSettingTab,
	Setting: StubSetting,
};

// package.json 声明了 "type": "module"，但 Obsidian 插件要求 main.js 为 CommonJS；
// 通过受控函数包装执行编译产物，同时校验运行期不依赖任何 Node.js 桌面端专属模块
const bundleCode = fs.readFileSync(path.join(repoRoot, "main.js"), "utf8");
const pluginModule = { exports: {} };
const stubRequire = (id) => {
	if (id === "obsidian") {
		return obsidianStub;
	}
	throw new Error(`Unexpected runtime require in mobile-compatible plugin: ${id}`);
};
const evaluator = new Function(
	"require",
	"module",
	"exports",
	"window",
	bundleCode
);
evaluator(stubRequire, pluginModule, pluginModule.exports, globalThis);
const builtModule = pluginModule.exports;
const AutoSyncOnOpenPlugin = builtModule.default;
const {
	DEFAULT_SETTINGS,
	FIT_NOT_FOUND_NOTICE_TEXT,
	PREFERRED_FIT_SYNC_COMMAND_ID,
	SYNCING_NOTICE_DURATION_MS,
	SYNCING_NOTICE_TEXT,
	findFitSyncCommandId,
	normalizeDelaySeconds,
} = builtModule;

function createMockApp(commands = {}, executeImpl = () => true) {
	let layoutReadyCallback = null;
	const executedIds = [];
	return {
		app: {
			workspace: {
				onLayoutReady(cb) {
					layoutReadyCallback = cb;
				},
			},
			commands: {
				commands,
				executeCommandById(id) {
					executedIds.push(id);
					return executeImpl(id);
				},
			},
		},
		triggerLayoutReady() {
			assert.ok(layoutReadyCallback, "expected onLayoutReady callback to be registered");
			layoutReadyCallback();
		},
		executedIds,
	};
}

test("manifest.json declares cross-platform auto-sync-on-open plugin", () => {
	const manifest = JSON.parse(
		fs.readFileSync(path.join(repoRoot, "manifest.json"), "utf8")
	);
	assert.equal(manifest.id, "auto-sync-on-open");
	assert.equal(manifest.isDesktopOnly, false);
	assert.match(manifest.version, /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/);
});

test("findFitSyncCommandId prefers exact fit:fit-sync over fallback", () => {
	const id = findFitSyncCommandId({
		commands: {
			"custom-fit:sync": { id: "custom-fit:sync", name: "Custom Fit Sync" },
			"fit:fit-sync": { id: "fit:fit-sync", name: "Fit: Fit Sync" },
		},
	});
	assert.equal(id, PREFERRED_FIT_SYNC_COMMAND_ID);
});

test("findFitSyncCommandId falls back to ID containing fit and name containing Sync, ignoring Explain sync status", () => {
	const id = findFitSyncCommandId({
		commands: {
			"fit:fit-explain-status": {
				id: "fit:fit-explain-status",
				name: "Fit: Explain sync status",
			},
			"my-fit-fork:run": {
				id: "my-fit-fork:run",
				name: "Fit Fork: Sync Vault",
			},
		},
	});
	assert.equal(id, "my-fit-fork:run");
});

test("findFitSyncCommandId returns null when no Fit sync command exists", () => {
	assert.equal(findFitSyncCommandId(undefined), null);
	assert.equal(
		findFitSyncCommandId({
			commands: {
				"fit:fit-explain-status": {
					id: "fit:fit-explain-status",
					name: "Fit: Explain sync status",
				},
			},
		}),
		null
	);
});

test("normalizeDelaySeconds validates non-negative finite numbers", () => {
	assert.equal(normalizeDelaySeconds(0), 0);
	assert.equal(normalizeDelaySeconds(2.5), 2.5);
	assert.equal(normalizeDelaySeconds("3"), 3);
	assert.equal(normalizeDelaySeconds(-1), DEFAULT_SETTINGS.delaySeconds);
	assert.equal(normalizeDelaySeconds("abc"), DEFAULT_SETTINGS.delaySeconds);
	assert.equal(normalizeDelaySeconds(""), DEFAULT_SETTINGS.delaySeconds);
	assert.equal(normalizeDelaySeconds(Number.NaN), DEFAULT_SETTINGS.delaySeconds);
});

test("onload triggers Fit sync after onLayoutReady and configured delay", async () => {
	notices.length = 0;
	const { app, triggerLayoutReady, executedIds } = createMockApp({
		"fit:fit-sync": { id: "fit:fit-sync", name: "Fit: Fit Sync" },
	});
	const plugin = new AutoSyncOnOpenPlugin(app, {});
	plugin._data = { enabled: true, delaySeconds: 0.02 };

	await plugin.onload();
	triggerLayoutReady();
	assert.equal(executedIds.length, 0);

	await new Promise((resolve) => setTimeout(resolve, 60));
	assert.deepEqual(executedIds, ["fit:fit-sync"]);
	assert.deepEqual(notices, [
		{ message: SYNCING_NOTICE_TEXT, duration: SYNCING_NOTICE_DURATION_MS },
	]);
});

test("missing Fit command shows friendly notice without throwing", async () => {
	notices.length = 0;
	const { app, triggerLayoutReady, executedIds } = createMockApp({});
	const plugin = new AutoSyncOnOpenPlugin(app, {});
	plugin._data = { enabled: true, delaySeconds: 0 };

	await plugin.onload();
	triggerLayoutReady();
	await new Promise((resolve) => setTimeout(resolve, 20));

	assert.equal(executedIds.length, 0);
	assert.deepEqual(notices, [
		{ message: FIT_NOT_FOUND_NOTICE_TEXT, duration: undefined },
	]);
});

test("disabled setting skips auto sync", async () => {
	notices.length = 0;
	const { app, triggerLayoutReady, executedIds } = createMockApp({
		"fit:fit-sync": { id: "fit:fit-sync", name: "Fit: Fit Sync" },
	});
	const plugin = new AutoSyncOnOpenPlugin(app, {});
	plugin._data = { enabled: false, delaySeconds: 0 };

	await plugin.onload();
	triggerLayoutReady();
	await new Promise((resolve) => setTimeout(resolve, 20));

	assert.equal(executedIds.length, 0);
	assert.equal(notices.length, 0);
});

test("onunload clears pending timer so sync does not run after unload", async () => {
	notices.length = 0;
	const { app, triggerLayoutReady, executedIds } = createMockApp({
		"fit:fit-sync": { id: "fit:fit-sync", name: "Fit: Fit Sync" },
	});
	const plugin = new AutoSyncOnOpenPlugin(app, {});
	plugin._data = { enabled: true, delaySeconds: 0.05 };

	await plugin.onload();
	triggerLayoutReady();
	plugin.onunload();

	await new Promise((resolve) => setTimeout(resolve, 80));
	assert.equal(executedIds.length, 0);
	assert.equal(notices.length, 0);
});
