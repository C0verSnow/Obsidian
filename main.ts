import { App, Notice, Plugin, PluginSettingTab, Setting } from "obsidian";

/**
 * 开源参考记录：
 * - 插件骨架与构建规范参考 obsidianmd/obsidian-sample-plugin (https://github.com/obsidianmd/obsidian-sample-plugin, 0BSD)
 * - Fit 同步命令 ID (`fit:fit-sync`) 与名称 (`Fit Sync`) 核对自 joshuakto/fit (https://github.com/joshuakto/fit, MIT)
 */

export const PREFERRED_FIT_SYNC_COMMAND_ID = "fit:fit-sync";
export const SYNCING_NOTICE_TEXT = "正在自动同步 Fit...";
export const SYNCING_NOTICE_DURATION_MS = 2000;
export const FIT_NOT_FOUND_NOTICE_TEXT =
	"未检测到 Fit 同步命令，请确认已启用 Fit 插件";

export interface AutoSyncOnOpenSettings {
	enabled: boolean;
	delaySeconds: number;
}

export const DEFAULT_SETTINGS: AutoSyncOnOpenSettings = {
	enabled: true,
	delaySeconds: 1.5,
};

export interface ObsidianCommand {
	id: string;
	name?: string;
}

export interface ObsidianCommandRegistry {
	commands?: Record<string, ObsidianCommand>;
	executeCommandById?: (id: string) => boolean;
}

interface AppWithCommands extends App {
	commands?: ObsidianCommandRegistry;
}

export default class AutoSyncOnOpenPlugin extends Plugin {
	settings: AutoSyncOnOpenSettings = { ...DEFAULT_SETTINGS };
	private syncTimerId: number | null = null;

	async onload(): Promise<void> {
		await this.loadSettings();
		this.addSettingTab(new AutoSyncOnOpenSettingTab(this.app, this));

		// 等待工作区与第三方插件加载就绪后再调度同步，避免阻塞启动画面
		this.app.workspace.onLayoutReady(() => {
			this.scheduleAutoSync();
		});
	}

	onunload(): void {
		this.clearPendingTimer();
	}

	async loadSettings(): Promise<void> {
		const rawData: unknown = await this.loadData();
		this.settings = normalizeSettings(rawData);
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}

	private scheduleAutoSync(): void {
		if (!this.settings.enabled) {
			return;
		}

		this.clearPendingTimer();
		const delayMs = Math.round(this.settings.delaySeconds * 1000);
		this.syncTimerId = window.setTimeout(() => {
			this.syncTimerId = null;
			this.triggerFitSync();
		}, delayMs);
	}

	private triggerFitSync(): void {
		try {
			const commandRegistry = (this.app as AppWithCommands).commands;
			const commandId = findFitSyncCommandId(commandRegistry);

			if (
				!commandId ||
				typeof commandRegistry?.executeCommandById !== "function"
			) {
				new Notice(FIT_NOT_FOUND_NOTICE_TEXT);
				return;
			}

			new Notice(SYNCING_NOTICE_TEXT, SYNCING_NOTICE_DURATION_MS);
			const executed = commandRegistry.executeCommandById(commandId);
			if (executed === false) {
				new Notice(FIT_NOT_FOUND_NOTICE_TEXT);
			}
		} catch (error) {
			console.error("[auto-sync-on-open] 自动触发 Fit 同步失败", error);
			new Notice(FIT_NOT_FOUND_NOTICE_TEXT);
		}
	}

	private clearPendingTimer(): void {
		if (this.syncTimerId !== null) {
			window.clearTimeout(this.syncTimerId);
			this.syncTimerId = null;
		}
	}
}

/**
 * 优先精确匹配 `fit:fit-sync`；未命中时回退遍历已注册命令，
 * 匹配 ID 包含 `fit`（不区分大小写）且名称包含 `Sync`（区分大小写，避免误命中 `Explain sync status`）。
 */
export function findFitSyncCommandId(
	commandRegistry?: ObsidianCommandRegistry
): string | null {
	const commands = commandRegistry?.commands;
	if (!commands) {
		return null;
	}

	if (Object.prototype.hasOwnProperty.call(commands, PREFERRED_FIT_SYNC_COMMAND_ID)) {
		return PREFERRED_FIT_SYNC_COMMAND_ID;
	}

	for (const [id, command] of Object.entries(commands)) {
		const name = command?.name ?? "";
		if (id.toLowerCase().includes("fit") && name.includes("Sync")) {
			return id;
		}
	}

	return null;
}

export function normalizeDelaySeconds(value: unknown): number {
	if (typeof value === "string" && value.trim() === "") {
		return DEFAULT_SETTINGS.delaySeconds;
	}
	const parsed = typeof value === "number" ? value : Number(value);
	if (Number.isFinite(parsed) && parsed >= 0) {
		return parsed;
	}
	return DEFAULT_SETTINGS.delaySeconds;
}

function normalizeSettings(raw: unknown): AutoSyncOnOpenSettings {
	if (!raw || typeof raw !== "object") {
		return { ...DEFAULT_SETTINGS };
	}

	const record = raw as Record<string, unknown>;
	return {
		enabled:
			typeof record.enabled === "boolean"
				? record.enabled
				: DEFAULT_SETTINGS.enabled,
		delaySeconds: normalizeDelaySeconds(record.delaySeconds),
	};
}

class AutoSyncOnOpenSettingTab extends PluginSettingTab {
	private readonly plugin: AutoSyncOnOpenPlugin;

	constructor(app: App, plugin: AutoSyncOnOpenPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		new Setting(containerEl)
			.setName("打开时自动同步")
			.setDesc("Obsidian 工作区加载完成后，自动触发 Fit 插件同步。")
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.enabled)
					.onChange(async (value) => {
						this.plugin.settings.enabled = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("启动后延迟执行时间（秒）")
			.setDesc("等待 Fit 插件初始化与网络就绪后再触发同步，须为大于等于 0 的数字。")
			.addText((text) => {
				text.inputEl.type = "number";
				text.inputEl.min = "0";
				text.inputEl.step = "0.5";

				text
					.setPlaceholder(String(DEFAULT_SETTINGS.delaySeconds))
					.setValue(String(this.plugin.settings.delaySeconds))
					.onChange(async (raw) => {
						const trimmed = raw.trim();
						if (trimmed === "") {
							return;
						}
						const parsed = Number(trimmed);
						if (!Number.isFinite(parsed) || parsed < 0) {
							return;
						}
						this.plugin.settings.delaySeconds = parsed;
						await this.plugin.saveSettings();
					});

				// 失焦时将非法或空白输入回填为当前生效值，避免界面与存储值不一致
				text.inputEl.addEventListener("blur", () => {
					text.setValue(String(this.plugin.settings.delaySeconds));
				});
			});
	}
}
