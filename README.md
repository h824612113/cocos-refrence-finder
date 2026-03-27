# Cocos Reference Finder 使用文档

## 1. 插件简介

`cocos-reference-finder` 是一个 Cocos Creator 3.x 的项目内资源引用分析工具，支持：

- 全项目索引资源依赖关系
- 以树形方式查看「谁引用了我」和「我依赖了谁」
- 点击结果打开对应资源，并尝试定位到相关节点

---

## 2. 安装与加载

插件目录：

- `extensions/cocos-reference-finder`

在 Cocos Creator 中加载：

1. 打开 `扩展 -> 扩展管理器`
2. 找到 `cocos-reference-finder`
3. 点击重新加载（首次可重启 Creator 一次）

---

## 3. 入口

### 顶部菜单

- `扩展 -> Reference Finder -> Open`
- `扩展 -> Reference Finder -> Find Selected`
- `扩展 -> Reference Finder -> Refresh Index`

### 资源面板右键

- 选中资源后右键：`Find References`

### 快捷键

- 默认：`F7`

---

## 4. 面板按钮说明

面板顶部 4 个按钮含义：

1. `Refresh Index`
   - 全量重建索引（扫描项目资源并重新计算关系）。
   - 数据变动大时建议先点。

2. `Find Selected`
   - 对当前资源面板选中的资源进行查找，并显示结果树。

3. `Reference`
   - 显示“谁引用了当前选中资源”。

4. `Depend`
   - 显示“当前选中资源依赖了谁”。

---

## 5. 推荐使用流程

1. 打开面板：`扩展 -> Reference Finder -> Open`
2. 首次或大改后先点 `Refresh Index`
3. 在资源面板选中一个或多个资源
4. 点 `Find Selected`
5. 在 `Reference` / `Depend` 间切换
6. 点击任意结果行，打开并定位资源

---

## 6. 结果含义

每条结果会显示：

- 资源名、类型、URL
- 状态标签（如 `normal / changed / missing / no-data`）
- 若有节点级信息，会显示：
  - Node 路径
  - Component
  - Property

点击结果后行为：

- 打开对应资源（scene/prefab/asset）
- 若包含节点路径，尝试在场景树中选中对应节点

---

## 7. 性能说明

`Refresh Index` 当前是全量重建，项目较大时卡顿是正常现象。

建议：

- 日常仅查单个资源时，不必每次都点 `Refresh Index`
- 资源大批量修改后，再执行一次 `Refresh Index`

---

## 8. 常见问题

### Q1：点了 `Find Selected` 没结果

- 确认资源面板有选中具体资源（不是空选中）
- 先点一次 `Refresh Index`
- 再执行 `Find Selected`

### Q2：结果面板未刷新

- 已在插件中做主动刷新机制
- 若仍异常，先在扩展管理器重新加载插件

### Q3：点击结果后没定位到节点

- 当前为“尽量定位”，取决于目标资源和节点路径是否可匹配
- 至少会打开对应资源

---

## 9. 版本范围

- 目标编辑器：`Cocos Creator >= 3.0.0`

