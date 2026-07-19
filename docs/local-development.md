# 本地开发启动指南

本文档适用于 Windows PowerShell。本地运行包含四个进程或端口：

- Next.js 前端：`http://localhost:3100`
- Spring Boot 后端：`http://localhost:8080`
- SSH PostgreSQL 转发：`127.0.0.1:15432`
- SSH Redis 转发：`127.0.0.1:16379`

## 首次准备

1. 确认 SSH 配置中存在可连接的 `sub` 主机。
2. 确认远端存在 `nexa-test-postgres` 与 `nexa-test-redis` 容器。
3. 安装 JDK 21、Maven、Node.js、npm 与 OpenSSH。
4. 从模板创建后端环境变量文件：

```powershell
Copy-Item .\backend\.env.example .\backend\.env
```

5. 在 `backend/.env` 中填写真实的数据库密码、JWT 密钥和 AES 密钥。该文件已被 Git 忽略，禁止提交。

脚本会优先使用 `NEXA_JAVA_HOME`，然后检查 `JAVA_HOME` 和 `$HOME/.jdks/jdk-21*`。如果 JDK 21 不在这些位置：

```powershell
$env:NEXA_JAVA_HOME = 'C:\path\to\jdk-21'
```

## 日常启动

在仓库根目录执行：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\dev-start.ps1
```

脚本会依次完成：

1. 启动远端 PostgreSQL/Redis 测试容器。
2. 将测试容器的数据库配置同步到本地 `backend/.env`，同步过程不输出凭据。
3. 启动 SSH 转发监控器并建立 `15432` 与 `16379` 本地转发；连接断开后自动重连。
4. 加载 `backend/.env`。
5. 使用 JDK 21 启动后端。
6. 启动前端开发服务器。
7. 请求 `/api/status` 验证后端。

日志写入 `output/runtime/`，该目录不会提交到 Git。

本地前端应保持 `NEXT_PUBLIC_API_BASE` 为空，浏览器请求地址会显示为
`http://localhost:3100/api/*`，再由 Next.js 服务端转发到 `BACKEND_ORIGIN`。如果浏览器 Network
中出现 `http://localhost:8080/api/*`，说明前端绕过了代理；修改 `frontend/.env` 后必须重启前端。

## 重启和停止

完整重启：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\dev-restart.ps1
```

停止全部本地服务与 SSH 转发：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\dev-stop.ps1
```

脚本只会停止占用目标端口且进程名符合预期的 `node`、`java`、`ssh` 进程，避免误停其他程序。

## 常用参数

SSH 主机不是 `sub` 时：

```powershell
.\scripts\dev-start.ps1 -SshHost my-server
```

数据库和 Redis 已在本机运行，不需要 SSH 转发时：

```powershell
.\scripts\dev-start.ps1 -SkipTunnel
```

前端依赖已安装，希望跳过自动安装检查时：

```powershell
.\scripts\dev-start.ps1 -SkipInstall
```

只重新同步远端测试数据库配置到 `backend/.env`：

```powershell
.\scripts\dev-configure.ps1
```

## 手动启动

需要单独调试时，可手动导入 `.env` 后执行仓库标准命令。后端必须使用 JDK 21：

```powershell
cd backend
mvn spring-boot:run
```

```powershell
cd frontend
npm install
npm run dev
```

修改 `NEXT_PUBLIC_*` 后，生产构建必须重新执行 `npm run build`。

## 故障排查

- 后端无法启动：检查 `output/runtime/backend.stderr.log` 和 `backend.stdout.log`。
- 前端无法启动：检查 `output/runtime/frontend.stderr.log` 和 `frontend.stdout.log`。
- 数据库连接失败：确认 `15432` 可访问，且 `.env` 的 `DB_URL` 指向 `127.0.0.1:15432`。
- Redis 连接失败：确认 `16379` 可访问，且 `.env` 的 `REDIS_HOST/REDIS_PORT` 正确。
- SSH 反复断开：检查 `output/runtime/tunnel.log`；监控器默认每 2 秒重连。
- Maven 报 Java 版本错误：设置 `NEXA_JAVA_HOME` 到 JDK 21。
