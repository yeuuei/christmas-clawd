# 圣诞版小克 🎄⛷️

一个 Claude Code 的小插件（mod）。输入框上方会出现一只戴圣诞帽的小克：

- 有几个 task 在跑，就有几只小克在滑雪，还会飞跃小雪坡。
- 没有 task 的时候，一只小克站着休息。
- 用鼠标可以把小克抓起来拖走，放手后它会自己跑回去。

## 安装

**最简单的方法：** 打开 Claude app 的 Code 分页，把这个网址贴给 Claude：`https://github.com/yeuuei/christmas-clawd`，跟它说：

> 帮我装这个 Claude Code mod。先读一遍里面的代码，告诉我它会碰我电脑的什么，我同意后再装。如果我装了 crew-band，请先问我要不要关掉它，不然会出现两排小克。

**自己装：** 在 Claude app 的输入框旁边点 **+** → Plugins → Add marketplace，填 `yeuuei/christmas-clawd`，再点 Add plugin。

用终端机的话：

```
claude plugin install christmas-clawd --marketplace yeuuei/christmas-clawd
```

装好后，完全退出 Claude app（Mac 按 ⌘Q）再打开。

## 指令

- `/crew-demo`：把每种动作演一遍
- `/crew-off`：在这个窗口收起来
- `/crew-on`：叫回来

## 移除

```
claude plugin uninstall christmas-clawd@christmas-clawd
```

## 它会碰什么

它会看 Claude 正在用哪个工具、有哪些 task 在跑，在输入框上方画图、弹通知，并在自己的小档案里记录哪些 session 在忙。它不读你的文件，不联网，也不调用模型。

## 授权

改自 [suiyang-meta/crew-band](https://github.com/suiyang-meta/crew-band) 0.3.0，MIT 授权，见 `LICENSE`。小克的样子照的是 Anthropic 的吉祥物 Clawd，角色形象属于 Anthropic，不在这份授权里面。这不是 Anthropic 的官方产品。
