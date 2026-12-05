# GitHub CLI

仓库是 <https://github.com/Chilfish/hono-ncm>。这一页记录用 `gh` 做的事，不重复 `git` 的基础操作。

## 当前仓库

`origin` 指向 `git@github.com:Chilfish/hono-ncm.git`。仓库改名后旧地址会重定向，但本地 remote 要手动改：

```bash
git remote set-url origin git@github.com:Chilfish/hono-ncm.git
git remote -v
```

`gh` 也按远端地址识别仓库，改完 remote 后 `gh repo view` 就会指向新仓库：

```bash
gh repo view --web
```

## 部署

Worker 用 `wrangler` 部署，不经过 GitHub Actions：

```bash
bun run deploy
```

`wrangler` 首次运行会在浏览器里走 OAuth 授权。CI 里改用 API Token，见下文。

## Secrets

账号凭据不能进仓库。`NCM_COOKIE` 通过 Worker secret 配置：

```bash
echo "$NCM_COOKIE" | wrangler secret put NCM_COOKIE
wrangler secret list
```

不要把 Cookie 写进 `.dev.vars` 后提交。`.dev.vars*` 已在 `.gitignore` 里。

## 在 CI 里跑 wrangler

GitHub Actions 里需要两个仓库 Secret：

```bash
gh secret set CLOUDFLARE_API_TOKEN --body "<token>"
gh secret set CLOUDFLARE_ACCOUNT_ID --body "<account id>"
```

工作流里对应的环境变量是 `secrets.CLOUDFLARE_API_TOKEN` 与 `secrets.CLOUDFLARE_ACCOUNT_ID`。Token 在 Cloudflare Dashboard 的 `My Profile → API Tokens` 创建，权限选 `Edit Cloudflare Workers`。

## Pull Request

```bash
gh pr create --title "feat(playlist): add tag listing" --body-file /tmp/pr.md
gh pr checks
gh pr merge --squash
```

- 标题遵循提交信息格式，见 [git-workflow](./git-workflow.md)。
- 契约变化要在 PR 描述里指向 [接口参考](../reference/api.md) 的改动。

## Issue

```bash
gh issue list --state open
gh issue create --title "..." --body "..."
```

安全问题不要开 public issue，走 [SECURITY.md](../../SECURITY.md) 里的 Advisories 链接：

```bash
gh api repos/Chilfish/hono-ncm/security-advisories --method POST -f summary="..." 
```

## 仓库改名后的检查

改名会影响所有硬编码的地址。改完跑一遍：

```bash
# 本地 remote
git remote -v

# 文档与配置里的地址
rg -n "github.com/Chilfish" --glob '!node_modules' .

# llms.txt 里的仓库链接
curl -s https://hono-ncm.chilfish.top/llms.txt | grep github.com
```

`package.json` 的 `homepage` / `repository` / `bugs`、`SECURITY.md` 的 Advisories 链接、`src/openapi/llms.ts` 里的文档链接都要一起改。
