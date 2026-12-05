# 制作自己的桌宠角色

望舒以月为记，星野以星为记。两个角色各有十套透明服装，默认穿 01「星帆月汐」。每套都有待机、工作、等待、完成、失败和轻点互动六张全身立绘。桌面版和网页版共用服装与角色素材。[01–05 选款图](media/wardrobe-01-05.webp) · [06–10 选款图](media/wardrobe-06-10.webp)

## 内置角色的服装

编号从 `01` 到 `10`，每个编号含望舒（`wangshu`）与星野（`xingye`）的配套服装。待机原画位于 `public/characters/skins/<编号>/<角色 ID>.webp`，其余五张位于 `public/characters/skins/<编号>/<角色 ID>/<姿态>.webp`。例如，望舒换上 03 后，等待时加载 `characters/skins/03/wangshu/waiting.webp`。请将每张图放在同一比例的透明方形画布上，以站立时的脚底和头部尺寸为基准，保留弯腰或低头后的身高变化。[默认服装六姿态对照](media/outfit-01-poses.webp) · [外部程序触发动效](integration.md)

自定义角色仍可提供完整的六张姿态图。下面以这种方式说明如何把一只猫、一只幻想生物或一盏灯做成伙伴。[六姿态素材示例](../public/characters/pose-sheet.png)

## 准备六张图

让同一角色在六张图中的头身比例和脚底位置保持一致，切换动作时就不会忽大忽小或上下跳动。使用透明 PNG、WebP 或 SVG，缩到实际桌宠尺寸，在浅色与深色背景上分别检查发丝、衣摆和边缘。

| `poses` 中的键 | 展示时机 |
| --- | --- |
| `idle` | 桌宠刚启动，等候任务 |
| `working` | Agent 正在执行任务 |
| `waiting` | 任务暂停，等待回应 |
| `completed` | 任务已完成 |
| `failed` | 任务发生错误 |
| `pet` | 用户轻点伙伴后短暂展示 |

## 加入项目

1. 取一个未被使用的小写英文 ID，例如 `my-companion`。在 `public/characters/` 下新建同名目录，放入六张图以及署名和授权说明。
2. 复制模板中的对象，追加到角色索引数组。填写 `id`、中英文名 `name` 和 `nameEn`、介绍 `description`、类别 `category`、作者 `author` 和许可证 `license`。已有分类包括人物、动物、幻想生物和万物。[清单模板](../public/characters/template/manifest-entry.json) · [角色索引](../public/characters/index.json)
3. 在 `poses` 中填写相对 `public/` 的素材路径，例如 `characters/my-companion/idle.png`。如有独立方形头像，可加上 `portrait` 字段，采用相同的路径写法。
4. 运行 `npm test` 检查清单、文件路径与必填字段。用 `npm run web` 启动预览，右键伙伴选择新角色，逐一切换任务状态，轻点人物检查互动姿态。再用 `npm run dev` 检查角色浮在桌面上的实际大小和透明边缘。

## 素材署名

望舒与星野的立绘、头像、服装和配套姿态由 Codex 为 AgentMoon 生成。贡献者对这些作品持有的权利按 CC BY 4.0 授权，署名 AgentMoon contributors。首版 SVG 与绘制脚本使用 MIT 许可证。新增角色应填写其素材实际采用的许可证。[角色素材许可](../public/characters/LICENSE.txt) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [首版绘制脚本](../public/characters/source/draw.py)
