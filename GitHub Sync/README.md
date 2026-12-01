# GitHub Sync

在 Codex 里用 `$github-sync` 把本地项目上传到 GitHub。首次发布时生成使用说明，后续同步时一并更新。你可以把多个自建 Skill 放在同一私有仓库，每个 Skill 都有自己的说明页。

## 快速开始

需要 Git、已登录 GitHub 的 GitHub CLI（`gh`），以及目标仓库的写入权限。在终端运行 `gh api user --jq .login` 可以核对当前账号。在这台电脑上，`github-sync` 已安装为个人 Skill，可以在不同项目的 Codex 聊天中调用。

| 想做的事 | 在对应项目的 Codex 聊天中输入 |
| --- | --- |
| 发布自建 Skill | `$github-sync 把当前自建 Skill 上传到我的 Codex-Skill 合集，生成使用说明。` |
| 更新已发布的 Skill | `$github-sync 同步这个 Skill 的本次修改，同时更新它的 README。` |
| 发布普通项目 | `$github-sync 把当前项目上传到 JunHaoTun/my-demo。` |
| 先看本次会上传什么 | `$github-sync 预览这次同步的目标、文件和 README 变更。` |

把示例仓库名换成你的目标即可。上传或同步时，已有仓库直接复用，缺少的仓库会自动创建为私有仓库。预览只展示计划。同步成功后，Codex 会给出目标分支、提交链接和 README 链接。打开提交可以核对实际上传的文件。

## 在哪里找使用说明

这个账号的自建 Skill 默认发布到 `JunHaoTun/Codex-Skill`。下面用 `example-skill` 表示另一个 Skill，展示各自的文件位置。

```text
Codex-Skill/
├── GitHub Sync/
│   ├── SKILL.md
│   └── README.md       ← 你正在阅读的文件
└── example-skill/
    ├── SKILL.md
    └── README.md
```

新 Skill 默认使用其 `SKILL.md` 中的 `name` 作为子目录名；已发布的 Skill 继续使用原目录。每次发布只维护目标子目录。仓库根目录的 `README.md` 可单独用作合集首页。普通项目独占仓库时，使用说明放在仓库根目录。

## 后续同步

每次同步都会核对使用方法、示例和注意事项。比如，某个 Skill 新增了必填参数，README 里的调用示例也要在同一提交中更新。需要图片解释界面或操作时，图片随对应 Skill 一起提交，README 用相对路径引用。如果说明仍然准确，Codex 会告知已核对。

若希望完成一次开发任务后就同步，可明确要求 Codex 把仓库、分支和触发条件写进该项目的 `AGENTS.md`。这个约定在 Codex 执行项目任务时生效。

## 上传前留意

- **确认目的地。** 多账号环境下，核对 GitHub 账号、仓库、分支和 Skill 子目录。遇到重名或目录归属不明，先确定正确位置。
- **检查待推送的历史。** 首次推送可能包含以前提交、后来删除的文件。发现凭据、无关草稿或无法安全分开的改动时，Codex 会暂停并说明原因。私有仓库里的截图也应先脱敏。
- **保留远端改动。** 遇到分支分叉、受保护分支或写入权限不足时，Codex 会报告原因。需要审查流程时，可以另行要求创建 PR。

完整执行规则见同目录的 [SKILL.md](./SKILL.md)。
