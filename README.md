# 项目工作台 · iPad 版（2.2）

把现有的“项目工作台”包装成 iPad 上可安装的 App。界面和数据格式复用 2.2 版本，数据存在 iPad 本地，资料文件复制进 App 沙盒。

- 技术：Capacitor 7 + WKWebView
- 数据：App 沙盒里的 `data.json`，支持导入/导出
- 资料：图片/文字可直接预览，其他格式用系统 App 打开
- 安装：GitHub Actions 构建未签名 IPA → Windows AltStore 免费签名 → iPad
- 同步：**手动导入/导出**（免费签名不支持 iCloud 自动同步）

## 目录

```
www/                前端页面（来自 2.2）
ios/                Capacitor 生成的 Xcode 工程
.github/workflows/  GitHub Actions 构建未签名 IPA
```

## 一、准备账号和工具

1. 注册一个 GitHub 账号：https://github.com
2. Windows 安装：
   - iTunes（Apple 官网版，不要用 Microsoft Store 版）
   - iCloud for Windows（Apple 官网版）
   - AltServer：https://altstore.io
3. iPad 安装：
   - AltStore（通过 AltServer 安装，不是 App Store）
   - 设置 → 隐私与安全性 → 开发者模式 → 打开（会重启）
4. 在电脑上安装 GitHub Desktop（可选，但最省事）：https://desktop.github.com

## 二、把代码放到 GitHub

1. 打开 GitHub Desktop → File → Add local repository
2. 选择这个「项目工作台-iPad版」文件夹
   - 如果提示“不是 Git 仓库”，点“create a repository”，在当前文件夹初始化即可
3. 点 “Publish repository”
   - 建议选 **Private**；如果选 Public，代码公开，但你的项目数据不在代码里
4. 发布后打开 GitHub 网页 → 仓库 → Actions
5. 左侧选 “Build unsigned iPad IPA” → Run workflow
6. 等 5–15 分钟，进入这次运行，下载 artifact `ProjectDesk-unsigned-ipa`
7. 解压得到 `ProjectDesk-unsigned.ipa`

> 如果不用 GitHub Desktop，也可以安装 Git 后用命令行 push。

## 三、用 AltStore 安装到 iPad

1. Windows 上打开 AltServer（托盘图标）
2. iPad 用 USB 连电脑，或和电脑连同一个 Wi-Fi；iPad 上点“信任此电脑”
3. AltServer 托盘菜单 → Install AltStore → 选择你的 iPad
4. 输入你的免费 Apple ID 和密码
5. iPad 上打开 AltStore，完成登录
6. 把 `ProjectDesk-unsigned.ipa` 放到 iPad 的“文件”App（AirDrop 或 iCloud Drive 均可）
7. AltStore → My Apps → 左上角 + → 选择这个 IPA → 安装
8. 首次打开如果提示“未受信任的开发者”：
   - 设置 → 通用 → VPN 与设备管理 → 信任你的 Apple ID
9. 打开「项目工作台」

免费 Apple ID 的有效期是 **7 天**。到期前：

- 电脑开着 AltServer
- iPad 和电脑在同一 Wi-Fi
- AltStore → My Apps → Refresh

数据一般会在刷新后保留，但仍建议定期导出备份。

## 四、把电脑上的数据搬到 iPad

1. 在电脑工作台：设置与备份 → 导出，得到 `data.json`
2. 用 AirDrop、iCloud Drive 或“文件”App 把它放到 iPad
3. iPad 首次打开 App，会弹出「把工作台搬到 iPad」
4. 点「选择 data.json」→ 选这个文件 → 确认导入
5. 项目、阶段、记录、目标的 ID 原样保留

以后电脑上又更新了数据：

- 电脑导出 `data.json` → iPad 设置与备份 → 导入
- 或者 iPad 导出 → 电脑导入
- 导入前 App 会保存当前数据的备份；电脑上的原文件不会被改动

## 五、资料文件

- 项目页 →「资料 N」→「添加文件」
- 文件会复制进 iPad 的 App 沙盒，原文件留在原处
- 图片、txt/md/json/csv 等文字文件可直接预览
- PDF、Word、Excel 等通过系统分享面板打开（不是 App 内嵌预览）
- 单个文件上限 **50MB**；超过会提示未添加
- 移除只从项目移除，App 内的副本会保留（后续版本可做清理）

## 六、当前限制

- **没有 iCloud 自动同步**：免费侧载没有 iCloud 权限；只能手动导入/导出
- **7 天续签**：免费 Apple ID 的限制；想省事需要 Apple Developer Program（99 美元/年），改用 TestFlight
- **没有原生推送提醒**：App 开着时才会检查提醒；关了不会推送
- **文件不是原路径镜像**：iPad 上看到的是复制进 App 的文件
- **不是 App Store 分发包**：未签名 IPA，需要 AltStore 签名安装

## 七、以后想升级

- 有开发者账号后：把 GitHub Actions 的构建改成带签名，上传 TestFlight；再补 iCloud/CloudKit 自动同步
- 没有开发者账号但不想 7 天续签：只能考虑 PWA（需要一台常开的电脑做服务）或换回远程桌面

## 八、常见问题

**Actions 构建失败，pod install 报错**
- 在 workflow 里把 `pod install` 改成 `pod repo update && pod install`
- 确认 macOS runner 的 Xcode 是 16.x

**AltStore 安装失败**
- 确认 iTunes/iCloud 是 Apple 官网版
- 确认 iPad 已开开发者模式、已信任电脑
- 换一个 Bundle ID：修改 `ios/App/App.xcodeproj/project.pbxproj` 里的 `com.workdesk.projectdesk`，同时改 `capacitor.config.json`

**导入后数据不对**
- 先导出当前数据备份
- 确认导入的是电脑上导出的 `data.json`，不是别的 JSON

**电脑上原文件移动了**
- iPad 上看到的是副本，不受影响；电脑版的项目资料会失效
