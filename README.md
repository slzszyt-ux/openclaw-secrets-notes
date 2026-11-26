# Secrets Notes（密钥备注）— OpenClaw Control UI 密钥管理面板

![Screenshot](docs/screenshot-light.png)

为 OpenClaw 密钥库（Secret Store）提供完整的可视化管理面板：条目备注、分组、增删改、批量导入，深浅主题自动跟随 OpenClaw 界面。

> English: a full management panel for the OpenClaw secret store — notes, groups, add/edit/delete, bulk import, with automatic light/dark theme following the Control UI.

## 安装

```bash
openclaw plugins install openclaw-secrets-notes
```

安装后重新加载 Control UI，侧边栏「页面」下会出现**密钥备注**入口。无需修改任何网关全局配置。

## 功能

- **备注**：给每个密钥条目写用途 / 消费者 / 出处，列表一眼看懂；支持搜索与「只看缺备注」过滤
- **分组**：条目按组折叠管理，支持新建 / 重命名 / 删除分组、单条移动与批量移入，未分组条目单独分区
- **密钥管理**：添加、改值、删除（二次确认），访问模式单选（受保护密钥 / 智能体可读环境变量，记住你的默认偏好），出站允许主机设置，`NAME=VALUE` 批量导入
- **主题跟随**：面板直接使用宿主 CSS 变量，OpenClaw 切换浅色 / 深色 / 强调色时即时同步
- **双语界面**：跟随 Control UI 语言设置（中文 / English）

## 数据与安全说明

- 备注与分组保存在独立文件 `<状态目录>/plugins/secrets-notes/data.json`，**不修改官方密钥库表结构**；密钥值本身只通过官方 `secrets.store.*` 网关方法读写，权限校验与原生密钥页完全一致（以当前登录管理员身份执行）
- 插件注册两个自有网关方法：`secretsNotes.data`（读备注分组，operator.read）与 `secretsNotes.write`（写备注分组，operator.admin）
- 删除本插件不影响任何已存储的密钥；备注数据可单独备份

## 与原生密钥页的关系

两者共用同一个密钥库，数据实时一致。原生 Secrets 页仍可使用，本面板作为增强入口（备注、分组、批量操作）。
