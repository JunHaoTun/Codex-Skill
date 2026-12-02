# 电芯 CT 检测工作台交接

[打开共享 Markdown 正文](references/handoff.md) · [查看 Codex Skill 入口](SKILL.md)

这份交接记录了两款工作台的调试经验。叠片侧面凸起见正文第 2 节，极耳群层位、折角、断片和靠壳判别见第 3 节。做批量检测界面、缓存清理或 Windows 移机验收时，可直接读第 4 至 6 节。案例中的参数与检出数量均有对应批次和版本。

## 在原电脑快速找到正文

在任意能使用此 Skill 的 Codex 项目里，输入 `$battery-ct-handoff 请打开交接文档，列出与当前任务有关的小节`。在 Windows 资源管理器中，也可以把原电脑的下列路径粘贴到地址栏后回车。常读时，把所在的 `references` 文件夹固定到“快速访问”。

```text
D:\CodexData\skills\battery-ct-handoff\references\handoff.md
```

## 换电脑后，在目标项目里使用

1. 在 GitHub 仓库首页点击 **Code → Download ZIP** 并解压。已克隆仓库的人可以直接打开工作副本。在仓库根目录找到 `battery-ct-handoff` 文件夹。
2. 在目标项目根目录依次建立 `.agents` 和 `skills` 文件夹，把整个 `battery-ct-handoff` 复制到 `skills` 中。例如项目在 `D:\Projects\电芯检验`，复制后应能直接打开 `D:\Projects\电芯检验\.agents\skills\battery-ct-handoff\SKILL.md`。更新已有安装时，先保留自己修改过的内容，再将新版本的文件放回同名位置。
3. 在 Codex 打开这个目标项目，新建对话，输入下面的验证请求。若未找到技能，检查 `SKILL.md` 是否多套了一层同名目录，确认已打开正确项目，再重启 Codex。

> $battery-ct-handoff 请读取交接正文第 2 节，解释为什么跨组验证既要核对文件名，也要核对原图上的预警位置。

读到正确版本时，回答可以指出 JP → 高清 SKY 中双方都预警的 8 张图，实际位置匹配为零。只想阅读正文时，在 GitHub 点击本页首行链接或在解压后打开 `references/handoff.md` 即可。

## 让项目中的后续对话都知道这份交接

用资源管理器打开**目标项目根目录**，找到 `AGENTS.md`。用记事本或 VS Code 打开，在原有内容末尾另起一行加入下面这条，再按 `Ctrl+S` 保存。如果项目还没有 `AGENTS.md`，可在该目录新建同名文件，使用 UTF-8 编码；在记事本另存时选择“所有文件”，避免文件名变成 `AGENTS.md.txt`。保存后在该项目新建 Codex 对话使用。

```markdown
- 涉及叠片侧面凸起、极耳群姿态或跨组参数迁移时，先调用 $battery-ct-handoff，阅读交接文档中与当前任务相关的小节。
```

## 项目资料如何对应

仓库提供 Skill 入口、使用说明和交接正文。正文里的“叠片工程”和“极耳工程”标示各自的工程根目录，后接的相对路径用于查找原项目中的报告、代码或脚本。需要复跑某个案例时，把对应工程、原片和标注另行迁移到有访问权限的电脑，按项目根目录查找。更新经验时编辑 `references/handoff.md`；要让另一台电脑取得新版，经仓库同步后重新复制到该项目。

[Codex 技能与安装位置](https://developers.openai.com/codex/skills/) · [项目 AGENTS.md 的读取方式](https://developers.openai.com/codex/guides/agents-md/)
