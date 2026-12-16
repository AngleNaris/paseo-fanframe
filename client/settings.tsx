import { type PluginSurfaceProps, useSettings } from "@getpaseo/plugin/client";
import {
  Icon,
  SettingsCard,
  SettingsSection,
  SettingsSelect,
  SettingsSwitch,
  TextInput,
} from "@getpaseo/plugin/client/ui";
import { createElement, useEffect, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { mediaAccessSettings } from "../shared/media";
import {
  FANFRAME_COMFORT_BG_SPECS,
  type FanframeComfortBg,
  type FanframePrefs,
  type FanframeXHighlightPreset,
  type FanframeXHighlightScale,
  type FanframeXHighlightVoice,
  readFanframePrefs,
  subscribeFanframePrefs,
  syncFanframeThemeMode,
  updateFanframePrefs,
} from "./web";

const COMFORT_BG_OPTIONS: readonly { label: string; value: FanframeComfortBg }[] = [
  { label: "跟随当前主题（默认 · 深浅自适应）", value: "auto" },
  { label: FANFRAME_COMFORT_BG_SPECS.paper.label, value: "paper" },
  { label: FANFRAME_COMFORT_BG_SPECS.parchment.label, value: "parchment" },
  { label: FANFRAME_COMFORT_BG_SPECS.sage.label, value: "sage" },
  { label: FANFRAME_COMFORT_BG_SPECS.night.label, value: "night" },
  { label: FANFRAME_COMFORT_BG_SPECS.navy.label, value: "navy" },
  { label: FANFRAME_COMFORT_BG_SPECS.oled.label, value: "oled" },
];

const XHIGHLIGHT_PRESET_OPTIONS: readonly { label: string; value: FanframeXHighlightPreset }[] = [
  { label: "主从层级（推荐 · 句首重锚 + 句内递进降阶）", value: "hierarchy" },
  { label: "自适应三档（意群循环染色）", value: "adaptive" },
  { label: "自适应两档（轻交替）", value: "adaptive-v2" },
  { label: "双句交替", value: "two-tone" },
  { label: "仅数量与括号", value: "numbers" },
];

const XHIGHLIGHT_VOICE_OPTIONS: readonly { label: string; value: FanframeXHighlightVoice }[] = [
  { label: "楷体引文点缀（推荐 · 黑体正文 + 楷体引文）", value: "kaiti" },
  { label: "全黑体统一（标题 / 正文 / 表格 / 引文）", value: "sans" },
  { label: "跟随宿主默认字族", value: "auto" },
];

const XHIGHLIGHT_SCALE_OPTIONS: readonly { label: string; value: FanframeXHighlightScale }[] = [
  { label: "均衡（推荐 · 中文 1.80 / 西文 1.55）", value: "balanced" },
  { label: "紧凑（中文 1.70 / 西文 1.50）", value: "compact" },
  { label: "舒展（中文 1.95 / 西文 1.65）", value: "relaxed" },
  { label: "自动（随语种自适应 1.80 / 1.55）", value: "auto" },
];

const XHIGHLIGHT_BLEED_RADIUS_OPTIONS: readonly { label: string; value: string }[] = [
  { label: "0.25em（极窄）", value: "0.25" },
  { label: "0.5em", value: "0.5" },
  { label: "0.75em", value: "0.75" },
  { label: "1em", value: "1" },
  { label: "1.25em（默认）", value: "1.25" },
  { label: "1.5em", value: "1.5" },
  { label: "1.75em", value: "1.75" },
  { label: "2em", value: "2" },
  { label: "2.5em（宽晕）", value: "2.5" },
];

const XHIGHLIGHT_BLEED_STRENGTH_OPTIONS: readonly { label: string; value: string }[] = [
  { label: "20%（微弱）", value: "0.2" },
  { label: "40%", value: "0.4" },
  { label: "60%", value: "0.6" },
  { label: "80%", value: "0.8" },
  { label: "100%（默认）", value: "1" },
  { label: "120%", value: "1.2" },
  { label: "150%（饱和上限）", value: "1.5" },
];

interface SettingsRangeRowProps {
  label: string;
  hint: string;
  ariaLabel: string;
  value: number;
  min: number;
  max: number;
  step: number;
  readout: string;
  isDefault: boolean;
  disabled: boolean;
  colors: {
    foreground: string;
    foregroundMuted: string;
    border: string;
    surface0: string;
    accent: string;
  };
  onChange: (value: number) => void;
  onReset: () => void;
}

function SettingsRangeRow({
  label,
  hint,
  ariaLabel,
  value,
  min,
  max,
  step,
  readout,
  isDefault,
  disabled,
  colors: c,
  onChange,
  onReset,
}: SettingsRangeRowProps) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 18,
        paddingHorizontal: 14,
        paddingVertical: 11,
        borderBottomWidth: 1,
        borderBottomColor: c.border,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Text style={{ color: c.foreground, fontSize: 13.5, fontWeight: "500" }}>{label}</Text>
        <Text style={{ color: c.foregroundMuted, fontSize: 12, lineHeight: 18 }}>{hint}</Text>
      </View>
      <View style={{ width: 320, maxWidth: "52%", gap: 5 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <Text style={{ color: c.foreground, fontSize: 12, fontWeight: "600" }}>{readout}</Text>
          {!isDefault && !disabled ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`重置${label}`}
              onPress={onReset}
              style={{
                paddingHorizontal: 6,
                paddingVertical: 2,
                borderWidth: 1,
                borderColor: c.border,
                backgroundColor: c.surface0,
              }}
            >
              <Text style={{ color: c.foregroundMuted, fontSize: 11 }}>重置</Text>
            </Pressable>
          ) : null}
        </View>
        {Platform.OS === "web"
          ? createElement("input", {
              type: "range",
              "data-ff-range": "true",
              "aria-label": ariaLabel,
              min,
              max,
              step,
              value,
              disabled,
              onChange: (event: { target?: { value?: string } }) => {
                const next = Number(event?.target?.value);
                if (Number.isFinite(next)) onChange(next);
              },
            })
          : null}
      </View>
    </View>
  );
}

function isAbsoluteDirInput(value: string): boolean {
  const trimmed = value.trim();
  return /^\/.+/.test(trimmed) || /^[a-zA-Z]:[\\/]/.test(trimmed);
}

export function FanframeSettings({ theme, layout }: PluginSurfaceProps) {
  const c = theme.colors;
  const [prefs, setPrefs] = useState<FanframePrefs>(readFanframePrefs);
  const mediaSettings = useSettings(mediaAccessSettings);
  const [dirDraft, setDirDraft] = useState("");
  const [dirError, setDirError] = useState<string | null>(null);

  useEffect(() => {
    syncFanframeThemeMode(theme);
  }, [theme.colors.surface0, theme.colors.foreground]);

  useEffect(() => {
    return subscribeFanframePrefs(() => {
      setPrefs(readFanframePrefs());
    });
  }, []);

  const isWeb = Platform.OS === "web";

  const handleAddAllowedDir = async () => {
    if (mediaSettings.status !== "ready" || mediaSettings.saving) return;
    const candidate = dirDraft.trim().replace(/[\\/]+$/, "");
    if (!candidate) return;
    if (!isAbsoluteDirInput(candidate)) {
      setDirError("请输入完整绝对路径（例如 C:\\Users\\... 或 /home/...）。");
      return;
    }
    const normalized = /^[a-zA-Z]:$/.test(candidate) ? `${candidate}/` : candidate;
    const existing = mediaSettings.values.extraAllowedDirs;
    if (existing.some((entry) => entry.trim().toLowerCase() === normalized.toLowerCase())) {
      setDirError("该目录已在允许列表中。");
      return;
    }
    setDirError(null);
    const saved = await mediaSettings.save(
      { ...mediaSettings.values, extraAllowedDirs: [...existing, normalized] },
      mediaSettings.revision,
    );
    if (saved) {
      setDirDraft("");
    }
  };

  const handleRemoveAllowedDir = async (target: string) => {
    if (mediaSettings.status !== "ready" || mediaSettings.saving) return;
    const nextDirs = mediaSettings.values.extraAllowedDirs.filter((entry) => entry !== target);
    await mediaSettings.save(
      { ...mediaSettings.values, extraAllowedDirs: nextDirs },
      mediaSettings.revision,
    );
  };

  const handleToggleAllowAllPaths = async (value: boolean) => {
    if (mediaSettings.status !== "ready" || mediaSettings.saving) return;
    await mediaSettings.save(
      { ...mediaSettings.values, allowAllPaths: value },
      mediaSettings.revision,
    );
  };

  return (
    <View style={{ gap: layout.compact ? 12 : 16 }}>
      <SettingsSection title="主题说明 · Theme">
        <SettingsCard>
          <View style={{ padding: 12, gap: 6 }}>
            <Text style={{ color: c.foreground, fontSize: 14, fontWeight: "600" }}>
              FanFrame Dark / FanFrame Light
            </Text>
            <Text style={{ color: c.foregroundMuted, fontSize: 13 }}>
              请在「设置 → 外观（Settings → Appearance）」中选择 FanFrame Dark · 繁界深色 或
              FanFrame Light · 繁界浅色。
            </Text>
          </View>
        </SettingsCard>
      </SettingsSection>

      <SettingsSection title="自定义侧栏视图 · Sidebar View">
        <SettingsCard>
          <View style={{ padding: 12, gap: 6 }}>
            <Text style={{ color: c.foreground, fontSize: 14, fontWeight: "600" }}>
              状态 · 按项目分组（Status · By Project）
            </Text>
            <Text style={{ color: c.foregroundMuted, fontSize: 13 }}>
              可在「设置 → 侧边栏 → 侧边栏视图（Settings → Sidebar → Sidebar view）」切换，顶部暂存近期活跃项目（可自定义时间区间），下方按状态与项目左对齐分组，支持时间 / 工作区首字 / 手动三种排序（支持桌面、网页与手机端）。
            </Text>
          </View>
        </SettingsCard>
      </SettingsSection>

      <SettingsSection
        title="媒体预览与文件打开范围 · File & Media Access Scope"
        info="默认仅允许服务端访问当前对话工作区（workspace）内的文件，同时约束媒体预览与「系统默认应用打开对话文件链接」。如需访问工作区外的目录，请在此显式添加绝对路径（按当前主机独立生效）。"
      >
        <SettingsCard>
          {mediaSettings.status === "ready" ? (
            <SettingsSwitch
              label="允许访问本机所有路径（跳过工作区目录限制；媒体预览仍校验格式与体积，可执行文件仅打开所在目录）"
              value={mediaSettings.values.allowAllPaths}
              disabled={mediaSettings.saving}
              onValueChange={(value) => {
                void handleToggleAllowAllPaths(value);
              }}
            />
          ) : null}
          <View style={{ padding: 12, gap: 10 }}>
            {mediaSettings.status === "loading" ? (
              <Text style={{ color: c.foregroundMuted, fontSize: 12.5 }}>正在读取当前主机目录配置...</Text>
            ) : mediaSettings.status === "error" || mediaSettings.status === "invalid" ? (
              <Text style={{ color: c.statusDanger, fontSize: 12.5 }}>
                读取配置失败：{mediaSettings.error}
              </Text>
            ) : (
              <>
                {mediaSettings.values.allowAllPaths ? (
                  <Text style={{ color: c.foregroundMuted, fontSize: 12.5 }}>
                    已开启全路径预览，当前主机可自动预览任意绝对路径下受支持格式的媒体文件；关闭后将恢复仅限工作区与下方白名单目录。
                  </Text>
                ) : mediaSettings.values.extraAllowedDirs.length === 0 ? (
                  <Text style={{ color: c.foregroundMuted, fontSize: 12.5 }}>
                    当前未添加额外目录（仅限当前对话工作区内文件）。
                  </Text>
                ) : (
                  <View style={{ gap: 6 }}>
                    {mediaSettings.values.extraAllowedDirs.map((dir) => (
                      <View
                        key={dir}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 8,
                          paddingHorizontal: 10,
                          paddingVertical: 7,
                          borderWidth: 1,
                          borderColor: c.border,
                          backgroundColor: c.surface0,
                        }}
                      >
                        <Text
                          style={{ color: c.foreground, fontSize: 12.5, flex: 1 }}
                          numberOfLines={2}
                        >
                          {dir}
                        </Text>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`移除允许目录 ${dir}`}
                          disabled={mediaSettings.saving}
                          onPress={() => {
                            void handleRemoveAllowedDir(dir);
                          }}
                          style={{
                            paddingHorizontal: 8,
                            paddingVertical: 4,
                            borderWidth: 1,
                            borderColor: c.border,
                            backgroundColor: c.surface1,
                          }}
                        >
                          <Text style={{ color: c.foregroundMuted, fontSize: 11.5 }}>移除</Text>
                        </Pressable>
                      </View>
                    ))}
                  </View>
                )}

                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <TextInput
                    value={dirDraft}
                    onChangeText={(text) => {
                      setDirDraft(text);
                      if (dirError) setDirError(null);
                    }}
                    placeholder="添加允许目录的绝对路径（如 C:\Users\...\brain）"
                    placeholderTextColor={c.foregroundMuted}
                    editable={!mediaSettings.saving}
                    onSubmitEditing={() => {
                      void handleAddAllowedDir();
                    }}
                    style={{
                      flex: 1,
                      borderWidth: 1,
                      borderColor: c.border,
                      backgroundColor: c.surface0,
                      color: c.foreground,
                      fontSize: 12.5,
                      paddingHorizontal: 10,
                      paddingVertical: 7,
                    }}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="添加允许目录"
                    disabled={mediaSettings.saving || !dirDraft.trim()}
                    onPress={() => {
                      void handleAddAllowedDir();
                    }}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 5,
                      paddingHorizontal: 12,
                      paddingVertical: 7,
                      borderWidth: 1,
                      borderColor: dirDraft.trim() ? c.accent : c.border,
                      backgroundColor: dirDraft.trim() ? c.accent : c.surface2,
                      opacity: mediaSettings.saving ? 0.6 : 1,
                    }}
                  >
                    <Icon
                      name="Plus"
                      size={13}
                      color={dirDraft.trim() ? c.accentForeground : c.foregroundMuted}
                    />
                    <Text
                      style={{
                        color: dirDraft.trim() ? c.accentForeground : c.foregroundMuted,
                        fontSize: 12,
                        fontWeight: "600",
                      }}
                    >
                      添加
                    </Text>
                  </Pressable>
                </View>

                {dirError || mediaSettings.saveError ? (
                  <Text style={{ color: c.statusDanger, fontSize: 12 }}>
                    {dirError ?? mediaSettings.saveError}
                  </Text>
                ) : null}
              </>
            )}
          </View>
        </SettingsCard>
      </SettingsSection>

      <SettingsSection title="正文阅读与排版层级 · Prose & xHighLight">
        <SettingsCard>
          <SettingsSelect
            label="舒适阅读背景色"
            hint="精选低眩光护眼底色（纸白 / 暖纸羊皮 / 浅灰松绿 / 曜石夜墨 / 深海蓝墨 / 静谧纯黑），深浅主题下均可切换并联动正文墨色。"
            value={prefs.comfortBg}
            options={COMFORT_BG_OPTIONS}
            disabled={!isWeb}
            onValueChange={(value) => {
              setPrefs(updateFanframePrefs({ comfortBg: value }));
            }}
          />
          <SettingsSwitch
            label="正文三档亮度分层"
            hint="按段落与句群推进三阶循环明暗节奏，随所选护眼底色自适应保持清晰层次。"
            value={prefs.proseLayering}
            disabled={!isWeb}
            onValueChange={(value) => {
              setPrefs(updateFanframePrefs({ proseLayering: value }));
            }}
          />
          <SettingsSwitch
            label="试用 xHighLight（仅助手回复，关闭恢复经典染色）"
            hint="默认采用方案 E 语义配色（数字绿 / 代码链接蓝 / 标题紫青 / 括注金黄）与等亮度 OKLCH 数字晕散，支持实时零重扫调节饱和度与色相偏移；开启后在下方展开微调项。"
            value={prefs.xhighlightTrial}
            disabled={!isWeb || !prefs.proseLayering}
            onValueChange={(value) => {
              setPrefs(updateFanframePrefs({ xhighlightTrial: value }));
            }}
          />
          {prefs.xhighlightTrial ? (
            <>
              <SettingsSelect
                label="句阶与色彩预设"
                value={prefs.xhighlightPreset}
                options={XHIGHLIGHT_PRESET_OPTIONS}
                disabled={!isWeb || !prefs.proseLayering}
                onValueChange={(value) => {
                  setPrefs(updateFanframePrefs({ xhighlightPreset: value }));
                }}
              />
              <SettingsSelect
                label="字体声部（全黑体打底）"
                hint="标题、正文、列表与表格统一干净黑体；楷体点缀仅作用于引文块与图注，零额外字距。"
                value={prefs.xhighlightVoice}
                options={XHIGHLIGHT_VOICE_OPTIONS}
                disabled={!isWeb || !prefs.proseLayering}
                onValueChange={(value) => {
                  setPrefs(updateFanframePrefs({ xhighlightVoice: value }));
                }}
              />
              <SettingsSelect
                label="排版呼吸尺度"
                value={prefs.xhighlightScale}
                options={XHIGHLIGHT_SCALE_OPTIONS}
                disabled={!isWeb || !prefs.proseLayering}
                onValueChange={(value) => {
                  setPrefs(updateFanframePrefs({ xhighlightScale: value }));
                }}
              />
              <SettingsRangeRow
                label="饱和度调整（chromaScale）"
                hint="锁死原 OKLCH 明度 L 等比例缩放全色板彩度（0.00× 素灰 → 1.00× 默认方案 E → 1.50× 高饱和），拖动实时零重扫生效。"
                ariaLabel="饱和度调整（chromaScale）"
                value={prefs.xhighlightChromaScale}
                min={0}
                max={1.5}
                step={0.05}
                readout={`${prefs.xhighlightChromaScale.toFixed(2)}×${Math.abs(prefs.xhighlightChromaScale - 1) < 0.001 ? "（默认）" : ""}`}
                isDefault={Math.abs(prefs.xhighlightChromaScale - 1) < 0.001}
                disabled={!isWeb || !prefs.proseLayering}
                colors={c}
                onChange={(value) => {
                  setPrefs(updateFanframePrefs({ xhighlightChromaScale: value }));
                }}
                onReset={() => {
                  setPrefs(updateFanframePrefs({ xhighlightChromaScale: 1 }));
                }}
              />
              <SettingsRangeRow
                label="色相比例偏移（hueShift）"
                hint="在 OKLCH 色环按比例旋转全部语义色相（0% 默认方案 E · 50% / +180° 冷暖互换），锁死原明度 L 且实时零重扫生效。"
                ariaLabel="色相比例偏移（hueShift）"
                value={prefs.xhighlightHueShift}
                min={0}
                max={0.99}
                step={0.01}
                readout={`${Math.round(prefs.xhighlightHueShift * 100)}% · ${prefs.xhighlightHueMirror ? "镜像+" : "+"}${Math.round(prefs.xhighlightHueShift * 360)}°`}
                isDefault={prefs.xhighlightHueShift === 0}
                disabled={!isWeb || !prefs.proseLayering}
                colors={c}
                onChange={(value) => {
                  setPrefs(updateFanframePrefs({ xhighlightHueShift: value }));
                }}
                onReset={() => {
                  setPrefs(updateFanframePrefs({ xhighlightHueShift: 0 }));
                }}
              />
              <SettingsSwitch
                label="色相冷暖镜像（hueMirror）"
                hint="绕 152° 冷暖轴镜像全部语义色相，可与色相偏移叠加，保持明度 L 与对比阶梯不变，实时零重扫生效。"
                value={prefs.xhighlightHueMirror}
                disabled={!isWeb || !prefs.proseLayering}
                onValueChange={(value) => {
                  setPrefs(updateFanframePrefs({ xhighlightHueMirror: value }));
                }}
              />
              <SettingsSwitch
                label="话语领起朱墨锚点"
                hint="点亮段首短标签（如「核心原则：」）与句首序列、论证路标（如「首先，」「换言之，」），跳过版本号与端口。"
                value={prefs.xhighlightAnchors}
                disabled={!isWeb || !prefs.proseLayering}
                onValueChange={(value) => {
                  setPrefs(updateFanframePrefs({ xhighlightAnchors: value }));
                }}
              />
              <SettingsSwitch
                label="数字染色晕散（等亮度 OKLCH）"
                hint="数字高亮周围按距离柔和晕染邻字色相与彩度，同时锁死邻字原本亮度 L；自动跳过括注、书名、引语、领起、代码与链接。"
                value={prefs.xhighlightNumberBleed}
                disabled={!isWeb || !prefs.proseLayering}
                onValueChange={(value) => {
                  setPrefs(updateFanframePrefs({ xhighlightNumberBleed: value }));
                }}
              />
              <SettingsSelect
                label="数字晕散半径"
                value={String(prefs.xhighlightNumberBleedRadius)}
                options={XHIGHLIGHT_BLEED_RADIUS_OPTIONS}
                disabled={!isWeb || !prefs.proseLayering || !prefs.xhighlightNumberBleed}
                onValueChange={(value) => {
                  const parsed = Number(value);
                  if (Number.isFinite(parsed)) {
                    setPrefs(updateFanframePrefs({ xhighlightNumberBleedRadius: parsed }));
                  }
                }}
              />
              <SettingsSelect
                label="数字晕散强度"
                value={String(prefs.xhighlightNumberBleedStrength)}
                options={XHIGHLIGHT_BLEED_STRENGTH_OPTIONS}
                disabled={!isWeb || !prefs.proseLayering || !prefs.xhighlightNumberBleed}
                onValueChange={(value) => {
                  const parsed = Number(value);
                  if (Number.isFinite(parsed)) {
                    setPrefs(updateFanframePrefs({ xhighlightNumberBleedStrength: parsed }));
                  }
                }}
              />
              <SettingsSwitch
                label="块级体裁层级"
                hint="统一全块左轴与 1px 夜庭菱钻纯实纹样：H1/hr 双端空心菱钻、H2 底线起端空心菱钻、引文 2px 左脊柱与双端菱钻（其余块不加左竖线）、代码块 1px 框与右上角标及 1px 三线表。"
                value={prefs.xhighlightBlockHierarchy}
                disabled={!isWeb || !prefs.proseLayering}
                onValueChange={(value) => {
                  setPrefs(updateFanframePrefs({ xhighlightBlockHierarchy: value }));
                }}
              />
              <SettingsSwitch
                label="段间对齐渐隐细线"
                hint="按段落对齐轴在相邻正文段间绘制零 DOM 纯色 1px 菱钻纹样短线（左贴左、右贴右、居中双翼，图段上下自动收起），不进入复制选区。"
                value={prefs.xhighlightDividers}
                disabled={!isWeb || !prefs.proseLayering}
                onValueChange={(value) => {
                  setPrefs(updateFanframePrefs({ xhighlightDividers: value }));
                }}
              />
              <SettingsSwitch
                label="转折与条件微底提示"
                hint="在「然而」「除非」等转折与条件词下铺低饱和淡底。"
                value={prefs.xhighlightCues}
                disabled={!isWeb || !prefs.proseLayering}
                onValueChange={(value) => {
                  setPrefs(updateFanframePrefs({ xhighlightCues: value }));
                }}
              />
              <SettingsSwitch
                label="句级提灯与琥珀驻留书签"
                hint="悬停点亮当前句并柔和压暗非当前段；点击句子驻留琥珀书签，聚焦滚动区可按方向键逐句步进、Esc 取消。"
                value={prefs.xhighlightLamp}
                disabled={!isWeb || !prefs.proseLayering}
                onValueChange={(value) => {
                  setPrefs(updateFanframePrefs({ xhighlightLamp: value }));
                }}
              />
            </>
          ) : null}
        </SettingsCard>
      </SettingsSection>

      <SettingsSection title="桌面与网页端视觉增强 · Web / Desktop">
        <SettingsCard>
          <SettingsSwitch
            label="全局哥特直角与实色浮层（去除玻璃模糊与焦点外框）"
            value={prefs.sharpCorners}
            disabled={!isWeb}
            onValueChange={(value) => {
              setPrefs(updateFanframePrefs({ sharpCorners: value }));
            }}
          />
          <SettingsSwitch
            label="Markdown 低饱和染色（深浅双色自适应）"
            value={prefs.markdownPalette}
            disabled={!isWeb}
            onValueChange={(value) => {
              setPrefs(updateFanframePrefs({ markdownPalette: value }));
            }}
          />
          <SettingsSwitch
            label="FanFrame 克制微动效（控件色变 / 浮层淡入 / 展开过渡）"
            value={prefs.smoothMotion}
            disabled={!isWeb}
            onValueChange={(value) => {
              setPrefs(updateFanframePrefs({ smoothMotion: value }));
            }}
          />
          <SettingsSwitch
            label="对话框「传文件」按钮（支持图片压缩与任意文件，发送后桌面与手机端均可见）"
            value={prefs.crossImagePill}
            disabled={!isWeb}
            onValueChange={(value) => {
              setPrefs(updateFanframePrefs({ crossImagePill: value }));
            }}
          />
          <SettingsSwitch
            label="侧边栏顶部菜单三列网格（左图右文、超长省略）"
            value={prefs.sidebarNavGrid}
            disabled={!isWeb}
            onValueChange={(value) => {
              setPrefs(updateFanframePrefs({ sidebarNavGrid: value }));
            }}
          />
          <SettingsSwitch
            label="AI 文本提问自动转为点选卡片（兼容 Antigravity 选项提问）"
            value={prefs.askQuestionPanel}
            disabled={!isWeb}
            onValueChange={(value) => {
              setPrefs(updateFanframePrefs({ askQuestionPanel: value }));
            }}
          />
          <SettingsSwitch
            label="使用系统默认应用打开对话中的文件链接"
            hint="开启后，左键点击对话 Markdown 中的文件链接将调用当前主机系统默认应用打开（复用上方访问范围配置，.exe/.bat/.ps1 等可执行文件改为打开所在目录）；按住 Ctrl 或 Alt 点击仍使用 Paseo 内置查看器。"
            value={prefs.openChatFilesWithDefaultApp}
            disabled={!isWeb}
            onValueChange={(value) => {
              setPrefs(updateFanframePrefs({ openChatFilesWithDefaultApp: value }));
            }}
          />
        </SettingsCard>
      </SettingsSection>
    </View>
  );
}
