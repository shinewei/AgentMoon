# 制作自己的桌宠角色

望舒用月仪校对历书，星野用黄铜星盘辨认夜路。两位首发伙伴都是成年虚构人物，各有六种透明姿态。桌面版和网页版读取同一份角色清单。你也可以把一只猫、一只幻想生物或一盏灯做成伙伴。[查看两人的动作对照图](../public/characters/pose-sheet.png)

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

望舒与星野的 PNG 立绘、头像和动作对照图由 Codex 为 AgentMoon 生成。贡献者对这些作品持有的权利按 CC BY 4.0 授权，署名 AgentMoon contributors。首版 SVG 与绘制脚本使用 MIT 许可证。新增角色应填写其素材实际采用的许可证。[角色素材许可](../public/characters/LICENSE.txt) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [首版绘制脚本](../public/characters/source/draw.py)
